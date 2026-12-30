const test=require('node:test')
const assert=require('node:assert/strict')
const {buildReviewPlan,runCovenantWorkflow,createTenantCovenantWorkflow}=require('./covenant-workflow.cjs')
const {TOPICS,RISK_TOPICS,PROFILE_ID}=require('./covenant-profile.cjs')
const {analyze,validateInput}=require('./orchestrator.cjs')
const {projectReview}=require('./review-projection.cjs')
const {createReviewPublication}=require('./review-publication.cjs')
const {collectEvidence}=require('./large-corpus-review.cjs')
function corpus(pages=110,chars=1000){
 return {documents:['a','b','c'].map(id=>({id,title:'Synthetic '+id,sha256:'a'.repeat(64),extractionStatus:'complete',pageCount:pages,pages:Array.from({length:pages},(_,i)=>({page:i+1,text:('Source '+id+' page '+(i+1)+' covenant. ').padEnd(chars,'x')}))}))}
}
function report(req){
 const topics=req.task==='risk_review'?RISK_TOPICS:TOPICS
 return {status:'ready_for_review',reports:['claude','gemini'].map(provider=>({provider,status:'ok',findings:Object.keys(topics).map(topic=>({topic,kind:'observation',analysis:'Synthetic observation',...(req.task==='risk_review'?{severity:'medium',impact:'Potential effect',recommendation:'Review text',limitations:'Partial source'}:{}),evidence:[...new Map(req.sources.map(s=>[s.document,s])).values()].map(s=>({sourceId:s.id,quote:s.text.slice(0,40),document:s.document,page:s.page,section:s.section}))}))}))}
}
test('large corpus scans all 330 pages, then synthesizes verified excerpts carrying page citations',async()=>{
 const bundle=corpus(),plan=buildReviewPlan(bundle)
 assert.equal(plan.mode,'batched_evidence')
 const scans=plan.stages.filter(s=>s.request.task==='extraction').flatMap(s=>s.request.sources)
 assert.equal(scans.length,330)
 assert.equal(new Set(scans.map(s=>s.id)).size,330)
 for(const s of plan.stages){validateInput(s.request);assert.equal(s.request.sourceScope,'batch')}
 const calls=[]
 const draft=await runCovenantWorkflow(bundle,{runTask:async req=>{calls.push(req);return report(req)}})
 assert.equal(draft.batchProgress.completedScans,plan.stages.length)
 assert.equal(draft.batchProgress.completedFinal,4)
 assert.equal(draft.batchProgress.reason,'evidence_review_required')
 assert.equal(draft.status,'incomplete')
 assert.equal(draft.sourceDigest,plan.sourceDigest)
 assert.equal(calls.length,plan.maxStages)
 const final=calls.at(-1);assert.equal(final.sourceScope,'selected_evidence')
 for(const s of final.sources){
  const doc=bundle.documents.find(d=>d.title===s.document)
  assert.ok(doc.pages[s.page-1].text.includes(s.text))
 }
 const view=projectReview(draft)
 assert.ok(view.documents.every(d=>d.findings.length>0))
 assert.equal(view.risks.length,11);assert.ok(view.risks.every(r=>r.severity==='unknown'))
 assert.equal(view.batchProgress.completedFinal,4)
})
test('oversized individual pages are split with overlap, not silently shortened',()=>{
 const bundle=corpus(1,125000)
 const plan=buildReviewPlan(bundle)
 const parts=plan.stages.filter(s=>s.request.task==='extraction'&&s.documentId==='a').flatMap(s=>s.request.sources)
 assert.equal(parts.length,3)
 assert.equal(parts[0].text+parts[1].text.slice(1000)+parts[2].text.slice(1000),bundle.documents[0].pages[0].text)
 assert.ok(parts.every(s=>s.page===1))
})
test('more than 1000 passages routes to batching even if text fits',()=>{
 assert.equal(buildReviewPlan(corpus(340,45)).mode,'batched_evidence')
})
test('incomplete batch prevents synthesis, and evidence missing a document prevents it too',async()=>{
 const failed=await runCovenantWorkflow(corpus(),{runTask:async()=>({status:'incomplete',reports:[]})})
 assert.equal(failed.batchProgress.completedScans,0);assert.equal(failed.batchProgress.completedFinal,0)
 const missing=await runCovenantWorkflow(corpus(),{runTask:async req=>{
  const r=report(req);if(req.sources[0].document==='Synthetic c')for(const p of r.reports)for(const f of p.findings){f.kind='uncertainty';f.evidence=[];if(req.task==='risk_review')f.severity='unknown'}
  return r
 }})
 assert.equal(missing.batchProgress.reason,'document_evidence_missing');assert.equal(missing.batchProgress.completedFinal,0)
})
test('synthesis rejects unverified evidence and refuses excess repeated quote occurrences',()=>{
 const source={id:'a-p1',document:'Synthetic A',page:1,section:'',text:'x'.repeat(12000)}
 const make=quote=>[{stage:{request:{sources:[source]}},report:{reports:[{findings:[{evidence:[{sourceId:source.id,quote}]}]}]}}]
 assert.throws(()=>collectEvidence(make('not found')),/Unverified/)
 assert.throws(()=>collectEvidence(make('x')),/occurrences/)
})
test('partial scope survives input normalization and disallows omission or low risk',async()=>{
 const req={task:'risk_review',profile:PROFILE_ID,sourceScope:'selected_evidence',sources:[{id:'a',document:'A',page:1,section:'',text:'Synthetic covenant evidence.'}]}
 const base={topic:Object.keys(RISK_TOPICS)[0],kind:'observation',analysis:'Example',severity:'low',impact:'Example',recommendation:'Review',limitations:'Partial',evidence:[{sourceId:'a',quote:'Synthetic'}]}
 let payload
 const run=async f=>analyze(req,{assignments:{risk_review:['claude']},adapters:{claude:async p=>{payload=p;return {text:JSON.stringify({findings:[f]})}}}})
 assert.equal((await run(base)).status,'incomplete')
 assert.equal((await run({...base,severity:'medium',kind:'potential_omission'})).status,'incomplete')
 assert.equal((await run({...base,severity:'medium'})).status,'ready_for_review')
 assert.equal(JSON.parse(payload.input).sourceScope,'selected_evidence');assert.match(payload.instructions,/PARTIAL SOURCE SCOPE/)
})
test('tenant preflights downstream provider routes before any scan or charge',async()=>{
 let calls=0
 const svc=createTenantCovenantWorkflow({authorize:async()=>true,loadBundle:async()=>corpus(),saveDraft:async()=> 'draft',tenantAiService:{
  getSettings:async()=>({version:1,settings:{monthlyBudgetCents:1000,assignments:{extraction:[{provider:'claude'}],risk_review:[{provider:'claude'}]}}}),
  run:async()=>{calls++}
 }})
 await assert.rejects(svc({actor:'admin',tenantId:'a',approvedProviders:['claude']}),/approved provider route/)
 assert.equal(calls,0)
})
test('batched draft cannot publish even if status is changed to ready',async()=>{
 const draft=await runCovenantWorkflow(corpus(),{runTask:async req=>report(req)})
 draft.status='ready_for_review'
 const svc=createReviewPublication({authorize:async()=>true,repositoryForTenant:async()=>({getReport:async()=>({kind:'covenant_review_draft',draft})}),getCurrentSourceDigest:async()=>draft.sourceDigest})
 await assert.rejects(svc.publish({actor:'admin',tenantId:'a',id:'12345678-1234-1234-1234-123456789abc',acknowledged:true}),/Incomplete/)
})
