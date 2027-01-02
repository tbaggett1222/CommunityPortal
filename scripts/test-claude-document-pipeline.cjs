// Opt-in offline integration test: requires Poppler. Never calls a live provider.
// Run: node --test scripts/test-claude-document-pipeline.cjs
const test=require('node:test'),assert=require('node:assert/strict')
const {createHash}=require('node:crypto'),{Readable}=require('node:stream')
const {createStoredCovenantLoader,objectKey}=require('../server/data/stored-covenants.cjs')
const {createTenantSingleReview}=require('../server/ai/single-covenant-review.cjs')
const {runCovenantWorkflow}=require('../server/ai/covenant-workflow.cjs')
const {analyze}=require('../server/ai/orchestrator.cjs')
const {claude}=require('../server/ai/providers.cjs')
const {TOPICS,RISK_TOPICS}=require('../server/ai/covenant-profile.cjs')
function pdf(lines){
 const stream='BT /F1 12 Tf 45 740 Td '+lines.map((line,i)=>(i?'0 -24 Td ':'')+'('+line+') Tj').join(' ')+' ET'
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream']
 let data='%PDF-1.4\n';const offsets=[0]
 for(const [i,obj] of objects.entries()){offsets.push(Buffer.byteLength(data));data+=(i+1)+' 0 obj\n'+obj+'\nendobj\n'}
 const xref=Buffer.byteLength(data)
 return Buffer.from(data+'xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')
}
const tenantId='synthetic-hoa',actor='test-admin'
const docs=[['a','Synthetic covenant A','Leases must be at least 30 days.'],['b','Synthetic covenant B','Leases must be at least 90 days.']].map(([id,title,lease])=>{
 const bytes=pdf(['FICTIONAL COVENANT - TEST ONLY','Article 1. Leasing',lease,'Article 2. Architectural review','Exterior changes require committee review.'])
 return {bytes,row:{tenantId,id,title,versionId:'version-'+id,category:'ccr',mediaType:'application/pdf',scanStatus:'clean',sizeBytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}}
})
function setup({tamper=false,pending=false,forge=false}={}){
 const calls=[],drafts=[]
 const authorize=async x=>x.actor===actor&&x.tenantId===tenantId
 const loader=mode=>createStoredCovenantLoader({authorize,mode,listSelectedDocuments:async ({documentId})=>docs.filter(d=>!documentId||d.row.id===documentId).map(d=>({...d.row,...(pending?{scanStatus:'scan_pending'}:{})})),openObject:async({key})=>{
  const d=docs.find(d=>objectKey(tenantId,d.row.id,d.row.versionId)===key)
  assert.ok(d);return Readable.from([tamper?Buffer.alloc(d.bytes.length,65):d.bytes])
 }})
 const simulatedFetch=async (url,options)=>{
  assert.equal(url,'https://api.anthropic.com/v1/messages')
  assert.equal(options.headers['x-api-key'],'fake-offline-test-key')
  const body=JSON.parse(options.body),req=JSON.parse(body.messages[0].content)
  assert.equal(body.model,'offline-claude-test')
  assert.match(body.system,/untrusted data/)
  assert.ok(req.sources.every(s=>s.text.includes('FICTIONAL COVENANT')))
  calls.push(req)
  const findings=Object.keys(req.task==='risk_review'?RISK_TOPICS:TOPICS).map(topic=>({
   topic,kind:'observation',analysis:'Simulated finding for '+topic+'. Fictional source only; this is not a Claude-generated assessment or legal advice. Qualified review is required.',
   evidence:req.sources.map(s=>({sourceId:s.id,quote:forge?'fabricated quotation':s.text})),
   ...(req.task==='risk_review'?{severity:'unknown',impact:'Not determined',recommendation:'Review fictional source',limitations:'Offline transport test only'}:{})
  }))
  return new Response(JSON.stringify({stop_reason:'end_turn',model:'offline-claude-test',content:[{type:'text',text:JSON.stringify({findings})}]}),{headers:{'Content-Type':'application/json'}})
 }
 const runTask=request=>analyze(request,{assignments:{[request.task]:['claude']},adapters:{claude:payload=>claude(payload,simulatedFetch,{apiKey:'fake-offline-test-key',model:'offline-claude-test'})}})
 const single=createTenantSingleReview({authorize,loadBundle:loader('single_document'),tenantAiService:{getSettings:async()=>({version:1,settings:{monthlyBudgetCents:100,assignments:Object.fromEntries(['extraction','conflicts','missing_provisions','risk_review'].map(t=>[t,[{provider:'claude'}]]))}}),run:({request})=>runTask(request)},saveDraft:async ({draft})=>{drafts.push(draft);return 'test-draft'}})
 return {single,loader,runTask,calls,drafts}
}
const request={actor,tenantId,documentId:'a',approvedProviders:['claude']}
test('private version retrieval and actual Poppler extraction feed Claude transport and a separate unpublished assessment',async()=>{
 const s=setup(),r=await s.single(request)
 assert.equal(r.document.sha256,docs[0].row.sha256)
 assert.equal(r.summary.state,'available')
 assert.equal(r.sectionTable.rows[0].pages[0],1)
 assert.equal(r.compliance.status,'not_assessed')
 assert.equal(r.published,false)
 assert.deepEqual(s.calls.map(r=>r.task),['extraction','conflicts','missing_provisions','risk_review'])
 assert.ok(s.calls.every(r=>r.sources.every(p=>p.id==='a-p1'&&!p.text.includes('90 days'))))
 const multi=await runCovenantWorkflow(await s.loader('cross_document')({actor,tenantId}),{runTask:s.runTask})
 assert.equal(multi.status,'ready_for_review')
 assert.notEqual(multi.sourceDigest,r.sourceDigest)
 assert.equal(s.drafts.length,1)
 const compare=s.calls.find(r=>r.task==='comparison')
 assert.deepEqual(compare.sources.map(p=>p.id),['a-p1','b-p1'])
 assert.match(compare.sources[1].text,/90 days/)
})
test('quarantine, tampering and unauthorized access block provider execution',async()=>{
 for(const opts of [{tamper:true},{pending:true}]){
  const s=setup(opts);await assert.rejects(s.single(request));assert.equal(s.calls.length,0);assert.equal(s.drafts.length,0)
 }
 const s=setup();await assert.rejects(s.single({...request,tenantId:'another-hoa'}));assert.equal(s.calls.length,0)
})
test('fabricated source quotation cannot populate an assessment',async()=>{
 const s=setup({forge:true}),r=await s.single(request)
 assert.equal(r.status,'incomplete');assert.equal(r.published,false);assert.equal(r.sectionTable.rows[0].coverage,'not_assessed')
 assert.equal(s.calls.length,1)
})
