// Operator CLI, local files only. Requires Poppler; optional Tesseract. No AI or network.
const fs=require('node:fs/promises')
const {createReadStream}=require('node:fs')
const path=require('node:path')
const os=require('node:os')
const crypto=require('node:crypto')
const {execFile}=require('node:child_process')
const {promisify}=require('node:util')
const exec=promisify(execFile)
const command=async(file,args)=> (await exec(file,args,{timeout:60000,maxBuffer:8*1024*1024,windowsHide:true})).stdout
const MAX_PDF_BYTES=100*1024*1024
const MAX_PDF_PAGES=1000
const MAX_EXTRACTED_CHARS=10_000_000
async function extractDocument(spec,{ocr=false,run=command}={}){
  if(!spec||typeof spec.id!=='string'||!/^[a-zA-Z0-9_-]{1,60}$/.test(spec.id)||typeof spec.title!=='string'||!spec.title.trim()||typeof spec.file!=='string')throw Error('Invalid manifest document')
  const file=path.resolve(spec.file)
  const stat=await fs.stat(file)
  if(!stat.isFile()||stat.size<5||stat.size>MAX_PDF_BYTES)throw Error('Expected PDF up to 100 MiB')
  const handle=await fs.open(file,'r')
  try {const head=Buffer.alloc(5);await handle.read(head,0,5,0);if(head.toString()!=='%PDF-')throw Error('Expected PDF file')} finally {await handle.close()}
  const hash=crypto.createHash('sha256')
  let bytes=0
  for await(const chunk of createReadStream(file)){bytes+=chunk.length;if(bytes>MAX_PDF_BYTES)throw Error('PDF exceeds byte limit');hash.update(chunk)}
  const sha256=hash.digest('hex')
  const info=await run('pdfinfo',[file])
  const count=Number(String(info).match(/^Pages:\s+(\d+)/m)?.[1])
  if(!Number.isSafeInteger(count)||count<1||count>MAX_PDF_PAGES)throw Error('Invalid or unsupported PDF page count')
  const pages=[]
  let chars=0
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'covenant-ocr-'))
  try {
    for(let page=1;page<=count;page++){
      let text=String(await run('pdftotext',['-f',String(page),'-l',String(page),'-layout','-enc','UTF-8',file,'-'])).replace(/\f/g,'').trim()
      let method='pdf-text'
      if(text.length<20&&ocr){
        const target=path.join(temp,'page')
        await run('pdftoppm',['-f',String(page),'-l',String(page),'-scale-to','2400','-png','-singlefile',file,target])
        try {text=String(await run('tesseract',[target+'.png','stdout','-l','eng'])).trim();method='ocr'} finally {await fs.rm(target+'.png',{force:true})}
      }
      chars+=text.length
      if(chars>MAX_EXTRACTED_CHARS)throw Error('Extracted text exceeds document limit')
      pages.push({page,text,method})
    }
  } finally {await fs.rm(temp,{recursive:true,force:true})}
  const missingPages=pages.filter(p=>p.text.trim().length<20).map(p=>p.page)
  return {id:spec.id,title:spec.title,sha256,
    extractionStatus:missingPages.length?'incomplete':'complete',pageCount:count,missingPages,pages}
}
async function main(){
  const [manifestPath,out,...flags]=process.argv.slice(2)
  if(!manifestPath||!out||flags.some(f=>f!=='--ocr'))throw Error('Usage: node server/ai/extract-covenants.cjs manifest.json sources.json [--ocr]')
  const manifest=JSON.parse(await fs.readFile(manifestPath,'utf8'))
  if(!Array.isArray(manifest.documents)||manifest.documents.length<2||manifest.documents.length>10)throw Error('Provide 2–10 PDF documents')
  const documents=[]
  for(const doc of manifest.documents) documents.push(await extractDocument({...doc,file:path.resolve(path.dirname(path.resolve(manifestPath)),doc.file)},{ocr:flags.includes('--ocr')}))
  await fs.writeFile(out,JSON.stringify({documents},null,2)+'\n',{flag:'wx',mode:0o600})
  const incomplete=documents.filter(d=>d.extractionStatus!=='complete')
  console.log('Extracted '+documents.length+' documents. '+incomplete.length+' incomplete. Verify extracted text and OCR before AI analysis.')
  if(incomplete.length)process.exitCode=2
}
if(require.main===module)main().catch(e=>{console.error('Extraction failed. Check local PDF paths, manifest and Poppler/Tesseract installation. No source text logged.');process.exitCode=1})
module.exports={extractDocument,MAX_PDF_BYTES,MAX_PDF_PAGES,MAX_EXTRACTED_CHARS}
