const test=require('node:test'),assert=require('node:assert/strict')
const {createHash}=require('node:crypto'),{Readable}=require('node:stream')
const {createAutomaticCovenantReview}=require('./automatic-covenant-review.cjs')
const {buildReviewPlan}=require('./covenant-workflow.cjs')
const {TOPICS,RISK_TOPICS}=require('./covenant-profile.cjs')
const PDF=Buffer.from('%PDF- synthetic only'),sha256=createHash('sha256').update(PDF).digest('hex')
const versionId='00000000-0000-4000-8000-000000000001',doc={id:'a',title:'Synthetic covenant',sha256,extractionStatus:'complete',pageCount:1,pages:[{page:1,text:'Synthetic document text for the test. This is not a real covenant.'}]}
function setup(){
 const policy={tenantId:'hoa-a',actor:'admin',enabled:true,version:1,approvedProviders:['claude']}
 const settings={version:1,settings:{monthlyBudgetCents:100,assignments:Object.fromEntries(['extraction','conflicts','missing_provisions','risk_review'].map(task=>[task,[{provider:'claude'}]]))}}
 const row={tenantId:'hoa-a',id:'a',title:doc.title,versionId,category:'ccr',sha256,sizeBytes:PDF.length,mediaType:'application/pdf',scanStatus:'clean'}
 let queued=null,claimed=false,authorized=true,changed=false
 const calls=[],finished=[]
 const queue={tenantId:'hoa-a',async enqueueClean(p){if(queued)return 0;queued={...p,id:'test-job',claimId:'test-claim',documentId:'a',versionId,sha256};return 1},async claim(){if(claimed||!queued)return null;claimed=true;return queued},async finish(x){finished.push(x)}}
 const deps={authorize:async({tenantId,actor})=>authorized&&tenantId==='hoa-a'&&actor==='admin',loadAutomaticPolicy:async()=>policy,catalogForTenant:async()=>({tenantId:'hoa-a',getCleanCovenant:async()=>row}),queueForTenant:async()=>queue,openObject:async()=>Readable.from([PDF]),extract:async()=>doc,loadVerifiedJurisdiction:async()=>({}),clock:()=> '2027-01-01',
 tenantAiService:{getSettings:async()=>settings,run:async({request})=>{
  calls.push(request);if(changed)policy.version++
  return {status:'ready_for_review',reports:[{provider:'claude',status:'ok',findings:Object.keys(request.task==='risk_review'?RISK_TOPICS:TOPICS).map(topic=>({topic,kind:'observation',analysis:'Synthetic finding on '+topic+'. The test source shows an example procedure. Human verification is still required and no legal compliance conclusion is intended.',...(request.task==='risk_review'?{severity:'unknown',impact:'Conditional impact',recommendation:'Counsel review',limitations:'Synthetic only'}:{}),evidence:request.sources.map(s=>({sourceId:s.id,quote:s.text}))}))}]}
 }}}
 return {worker:createAutomaticCovenantReview(deps),policy,settings,row,queue,calls,finished,revoke:()=>{authorized=false},changeDuringRun:()=>{changed=true}}
}
test('automatic reconciliation is idempotent; single draft stays separate from multi-document plan',async()=>{
 const s=setup()
 assert.deepEqual(await s.worker.reconcile('hoa-a'),{state:'enabled',enqueued:1})
 assert.equal((await s.worker.reconcile('hoa-a')).enqueued,0)
 assert.equal((await s.worker.processNext('hoa-a')).state,'incomplete') // no verified jurisdiction
 assert.deepEqual(s.calls.map(x=>x.task),['extraction','conflicts','missing_provisions','risk_review'])
 assert.ok(s.calls.every(x=>x.sources.every(r=>r.document===doc.title)))
 const d=s.finished[0].draft;assert.equal(d.document.versionId,versionId);assert.equal(d.published,false);assert.equal(d.compliance.status,'not_assessed')
 assert.equal(await s.worker.processNext('hoa-a'),null)
 const multi=buildReviewPlan({documents:[doc,{...doc,id:'b',title:'Synthetic second covenant'}]})
 assert.ok(multi.stages.some(r=>r.request.task==='comparison'));assert.equal(multi.documents.length,2)
})
test('disabled, revoked or cross-tenant consent never queues or executes',async()=>{
 const s=setup();s.policy.enabled=false;assert.equal((await s.worker.reconcile('hoa-a')).state,'disabled');assert.equal(await s.worker.processNext('hoa-a'),null)
 s.policy.enabled=true;s.revoke();await assert.rejects(s.worker.reconcile('hoa-a'),/authorized/)
 const t=setup();await assert.rejects(t.worker.reconcile('hoa-b'),/policy/);assert.equal(t.calls.length,0)
})
test('version, hash, category and settings change fail closed before provider call',async()=>{
 for(const mutate of [s=>s.row.versionId='00000000-0000-4000-8000-000000000002',s=>s.row.sha256='a'.repeat(64),s=>s.row.category='tax',s=>s.settings.version++,s=>s.policy.version++]){
  const s=setup();await s.worker.reconcile('hoa-a');mutate(s)
  assert.equal((await s.worker.processNext('hoa-a')).state,'failed');assert.equal(s.calls.length,0);assert.equal(s.finished[0].draft,undefined)
 }
})
test('revocation/configuration changed during provider execution stops additional calls and suppresses draft',async()=>{
 const s=setup();await s.worker.reconcile('hoa-a');s.changeDuringRun()
 assert.equal((await s.worker.processNext('hoa-a')).state,'failed');assert.equal(s.calls.length,1);assert.equal(s.finished[0].draft,undefined)
})
