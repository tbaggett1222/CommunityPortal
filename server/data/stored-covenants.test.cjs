const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {Readable}=require('node:stream')
const {createHash}=require('node:crypto')
const {createStoredCovenantLoader,objectKey}=require('./stored-covenants.cjs')
const {extractDocument}=require('../ai/extract-covenants.cjs')
const {createTenantCovenantWorkflow}=require('../ai/covenant-workflow.cjs')
const {TOPICS,RISK_TOPICS}=require('../ai/covenant-profile.cjs')
const PDF=Buffer.from('%PDF- synthetic only')
const sha256=createHash('sha256').update(PDF).digest('hex')
const rows=['one','two','three'].map(id=>({tenantId:'hoa-a',id,versionId:'v1',title:'Example '+id,mediaType:'application/pdf',sizeBytes:PDF.length,sha256,scanStatus:'clean'}))
function fixture(overrides={}){
  const seen={keys:[],files:[],ocr:[],catalog:0}
  const deps={
    authorize:async({actor,tenantId})=>actor==='admin'&&tenantId==='hoa-a',
    listSelectedDocuments:async()=>{seen.catalog++;return rows},
    openObject:async({key})=>{seen.keys.push(key);return Readable.from([PDF.subarray(0,2),PDF.subarray(2)])},
    extract:async(spec,opts)=>{
      seen.files.push(spec.file);seen.ocr.push(opts.ocr)
      assert.deepEqual(await fs.readFile(spec.file),PDF)
      return extractDocument(spec,{...opts,run:async(bin)=>bin==='pdfinfo'?'Pages: 2':bin==='pdftotext'?'':bin==='tesseract'?'Synthetic OCR extracted covenant text for this page.':''})
    },
    ...overrides
  }
  return {load:createStoredCovenantLoader(deps),seen,deps}
}
const context={actor:'admin',tenantId:'hoa-a'}
test('private versioned streaming, verification, automatic OCR and cleanup',async()=>{
  const {load,seen}=fixture()
  const bundle=await load(context)
  assert.deepEqual(seen.keys,rows.map(r=>objectKey(r.tenantId,r.id,r.versionId)))
  assert.deepEqual(seen.ocr,[true,true,true])
  assert.equal(bundle.documents.length,3)
  assert.ok(bundle.documents.every(d=>d.sha256===sha256&&d.pageCount===2&&d.pages.every(p=>p.method==='ocr')))
  for(const file of seen.files)await assert.rejects(fs.stat(file),{code:'ENOENT'})
})
test('nonadmin never reaches catalog or store',async()=>{
  const {load,seen}=fixture()
  await assert.rejects(load({...context,actor:'resident'}),/authorized/)
  assert.equal(seen.catalog,0);assert.equal(seen.keys.length,0)
})
test('reject cross-tenant, unscanned, traversal, duplicates and byte limit before opening objects',async()=>{
  for(const changed of [
    [{...rows[0],tenantId:'hoa-b'},rows[1]],
    [{...rows[0],scanStatus:'pending'},rows[1]],
    [{...rows[0],versionId:'../v1'},rows[1]],
    [rows[0],rows[0]],
    [ {...rows[0],sizeBytes:101*1024*1024},rows[1]]
  ]){
    const {load,seen}=fixture({listSelectedDocuments:async()=>changed})
    await assert.rejects(load(context));assert.equal(seen.keys.length,0)
  }
})
test('wrong size, digest, magic and incomplete extraction fail closed',async()=>{
  for(const data of [Buffer.concat([PDF,Buffer.from('x')]),PDF.subarray(0,5),Buffer.alloc(PDF.length,65)]){
    let extracts=0
    const {load}=fixture({openObject:async()=>Readable.from([data]),extract:async()=>{extracts++}})
    await assert.rejects(load(context));assert.equal(extracts,0)
  }
  const {load}=fixture({extract:async()=>({sha256,extractionStatus:'incomplete'})})
  await assert.rejects(load(context),/incomplete/)
})
test('stored OCR sources feed existing hybrid AI draft service without publishing',async()=>{
  const {load,deps}=fixture()
  const tasks=['extraction','comparison','conflicts','missing_provisions','risk_review']
  const calls=[]
  const workflow=createTenantCovenantWorkflow({
    authorize:deps.authorize,loadBundle:load,
    tenantAiService:{
      getSettings:async()=>({version:1,settings:{monthlyBudgetCents:1000,assignments:Object.fromEntries(tasks.map(t=>[t,[{provider:'claude'},{provider:'gemini'}]]))}}),
      run:async({request})=>{
        calls.push(request.task)
        return {status:'ready_for_review',reports:['claude','gemini'].map(provider=>({provider,status:'ok',findings:Object.keys(request.task==='risk_review'?RISK_TOPICS:TOPICS).map(topic=>({topic,kind:'observation',evidence:request.sources.map(s=>({document:s.document,page:s.page,quote:s.text}))}))}))}
      }
    },
    saveDraft:async()=> 'draft-test'
  })
  const result=await workflow({...context,approvedProviders:['claude','gemini']})
  assert.equal(result.status,'ready_for_review');assert.equal(result.requiresHumanReview,true);assert.equal(result.id,'draft-test')
  assert.deepEqual(calls,['extraction','extraction','extraction','comparison','conflicts','missing_provisions','risk_review'])
})
