// Private worker adapter only. No HTTP route, credentials or public URLs.
// All dependencies are trusted server services; never supply client assertions.
const {createHash}=require('node:crypto')
const {createWriteStream}=require('node:fs')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {Transform}=require('node:stream')
const {pipeline}=require('node:stream/promises')
const {extractDocument,MAX_PDF_BYTES,MAX_EXTRACTED_CHARS}=require('../ai/extract-covenants.cjs')
const id=/^[a-zA-Z0-9_-]{1,60}$/
const MAX_BUNDLE_BYTES=300*1024*1024
function objectKey(tenantId,documentId,versionId){
  if(![tenantId,documentId,versionId].every(x=>typeof x==='string'&&id.test(x)))throw Error('Invalid storage identifier')
  return 'tenants/'+tenantId+'/documents/'+documentId+'/'+versionId+'.pdf'
}
function validateRecord(row,tenantId){
  if(!row||row.tenantId!==tenantId||(row.category!==undefined&&row.category!=='ccr')||row.mediaType!=='application/pdf'||row.scanStatus!=='clean'||
     typeof row.title!=='string'||!row.title.trim()||row.title.length>300||
     !Number.isSafeInteger(row.sizeBytes)||row.sizeBytes<5||row.sizeBytes>MAX_PDF_BYTES||
     typeof row.sha256!=='string'||!/^[a-f0-9]{64}$/.test(row.sha256))throw Error('Document metadata is invalid or scan pending')
  return {...row,key:objectKey(tenantId,row.id,row.versionId)}
}
async function downloadVerified({row,openObject,file}){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),120000)
  try{
    // Store must open the immutable private version for this exact key, not a caller URL.
    const stream=await openObject({key:row.key,signal:controller.signal})
    const hash=createHash('sha256')
    let size=0,head=Buffer.alloc(0)
    const guard=new Transform({transform(chunk,enc,cb){
      size+=chunk.length
      if(size>row.sizeBytes||size>MAX_PDF_BYTES)return cb(Error('Document exceeds declared size'))
      if(head.length<5)head=Buffer.concat([head,chunk.subarray(0,5-head.length)])
      hash.update(chunk);cb(null,chunk)
    }})
    await pipeline(stream,guard,createWriteStream(file,{flags:'wx',mode:0o600}),{signal:controller.signal})
    if(size!==row.sizeBytes||head.toString()!=='%PDF-'||hash.digest('hex')!==row.sha256)throw Error('Document integrity check failed')
  }finally{clearTimeout(timer)}
}
// Compatible with createTenantCovenantWorkflow({ loadBundle, ... }).
// Catalog must return one current immutable version of each selected document,
// with verified SHA-256, length and malware scan status, under the authorized tenant.
function createStoredCovenantLoader({authorize,listSelectedDocuments,openObject,extract=extractDocument,mode="cross_document"}){
  if(!['single_document','cross_document'].includes(mode))throw Error('Invalid review mode')
  if([authorize,listSelectedDocuments,openObject,extract].some(f=>typeof f!=='function'))throw Error('Trusted document services required')
  return async ({actor,tenantId,documentId})=>{
    if(typeof tenantId!=='string'||!id.test(tenantId)||!actor||
       !await authorize({actor,tenantId,action:'unity.write'})||
       !await authorize({actor,tenantId,action:'ai.run'}))throw Error('Not authorized')
    const records=await listSelectedDocuments({actor,tenantId,...(mode==="single_document"?{documentId}:{})})
    if(!Array.isArray(records)||(mode==='single_document'?records.length!==1||!documentId||records[0]?.id!==documentId||records[0]?.category!=='ccr':records.length<2||records.length>10))throw Error(mode==='single_document'?'Select exactly one governing document':'Select 2–10 governing documents')
    const rows=records.map(r=>validateRecord(r,tenantId))
    if(new Set(rows.map(r=>r.id)).size!==rows.length||new Set(rows.map(r=>r.title)).size!==rows.length||
       rows.reduce((n,r)=>n+r.sizeBytes,0)>MAX_BUNDLE_BYTES)throw Error('Duplicate document or bundle byte limit exceeded')
    const temp=await fs.mkdtemp(path.join(os.tmpdir(),'portal-covenants-'))
    const documents=[]
    let totalChars=0
    try{
      for(const row of rows){
        const file=path.join(temp,'source.pdf')
        try{
          await downloadVerified({row,openObject,file})
          const doc=await extract({id:row.id,title:row.title,file},{ocr:true})
          if(doc.sha256!==row.sha256||doc.id!==row.id||doc.title!==row.title||
             doc.extractionStatus!=='complete')throw Error('Document extraction incomplete or changed; review OCR')
          totalChars+=doc.pages.reduce((n,p)=>n+p.text.length,0)
          if(totalChars>MAX_EXTRACTED_CHARS)throw Error('Extracted text exceeds bundle limit')
          documents.push(mode==='single_document'?{...doc,category:'ccr'}:doc)
        }finally{await fs.rm(file,{force:true})}
      }
      return {documents}
    }finally{await fs.rm(temp,{recursive:true,force:true})}
  }
}
module.exports={createStoredCovenantLoader,objectKey,MAX_BUNDLE_BYTES}
