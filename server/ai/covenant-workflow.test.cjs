const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {buildPlan,runCovenantWorkflow,createTenantCovenantWorkflow}=require('./covenant-workflow.cjs')
const {TOPICS,RISK_TOPICS,PROFILE_ID}=require('./covenant-profile.cjs')
const {analyze}=require('./orchestrator.cjs')
const {extractDocument}=require('./extract-covenants.cjs')
const {compareBenchmark}=require('../../scripts/compare-covenant-benchmark.cjs')
const bundle={documents:['a','b','c'].map((id,i)=>({id,title:'Synthetic '+[2008,2014,2021][i],sha256:'a'.repeat(64),extractionStatus:'complete',pageCount:1,pages:[{page:1,text:'Synthetic source document with example covenants.'}]}))}
function fakeReport(req){
  const topics=req.task==='risk_review'?RISK_TOPICS:TOPICS
  const findings=Object.keys(topics).map(topic=>({topic,kind:'observation',analysis:'Synthetic only',...(req.task==='risk_review'?{severity:'unknown',impact:'Potential synthetic impact',recommendation:'Review example',limitations:'Synthetic data'}:{}),evidence:req.sources.map(s=>({sourceId:s.id,document:s.document,section:s.section,page:s.page,quote:s.text}))}))
  return {status:'ready_for_review',reports:[{provider:'claude',status:'ok',findings}]}
}
test('whole source plan, no benchmark inputs, all three extraction and four cross-document tasks',()=>{
  const plan=buildPlan(bundle)
  assert.equal(plan.stages.length,7)
  assert.equal(plan.stages[0].request.sources.length,1)
  assert.equal(plan.stages[3].request.sources.length,3)
  assert.equal(plan.stages[3].request.profile,PROFILE_ID)
  assert.ok(!JSON.stringify(plan).includes('Falling Waters'))
  assert.throws(()=>buildPlan({...bundle,documents:[bundle.documents[0]]}))
  const bad=structuredClone(bundle);bad.documents[1].pages[0].text='';assert.throws(()=>buildPlan(bad),/Incomplete/)
  bad.documents[1].pages[0].text='x'.repeat(300001);assert.throws(()=>buildPlan(bad),/300,000/)
})
test('one draft shares stages across pages; incomplete stage stops remaining calls',async()=>{
  let calls=0
  const draft=await runCovenantWorkflow(bundle,{runTask:async r=>{calls++;return fakeReport(r)}})
  assert.equal(calls,7);assert.equal(draft.status,'ready_for_review');assert.equal(draft.requiresHumanReview,true)
  assert.deepEqual(draft.views.documents,['extract:a','extract:b','extract:c'])
  assert.deepEqual(draft.views.risks,['risk_review']); assert.doesNotMatch(JSON.stringify(draft),/Falling Waters/)
  calls=0
  const failed=await runCovenantWorkflow(bundle,{runTask:async()=>{calls++;return {status:'incomplete',reports:[]}}})
  assert.equal(calls,1);assert.equal(failed.status,'incomplete')
})
test('missing topics and comparison document coverage are explicit',async()=>{
  const draft=await runCovenantWorkflow(bundle,{runTask:async req=>{
    const report=fakeReport(req);if(req.task==='comparison'){report.reports[0].findings.pop();report.reports[0].findings[0].evidence.pop()}return report
  }})
  const c=draft.stages.find(s=>s.id==='comparison')
  assert.equal(draft.status,'incomplete');assert.ok(c.coverage.reviews[0].missingTopics.includes('other'));assert.ok(c.coverage.reviews[0].unresolvedTopics.includes('adoption'))
})
test('profile parser verifies risk severity and exact page evidence, not benchmark',async()=>{
  const req=buildPlan(bundle).stages.at(-1).request
  const good={topic:'title_sales',severity:'unknown',impact:'Possible concern',recommendation:'Review source',limitations:'Synthetic only',kind:'observation',analysis:'Potential concern',evidence:[{sourceId:req.sources[0].id,quote:req.sources[0].text}]}
  let input
  const adapter=async p=>{input=p;return {text:JSON.stringify({findings:[good]}),model:'mock'}}
  const report=await analyze(req,{adapters:{claude:adapter},assignments:{risk_review:['claude']}})
  assert.equal(report.reports[0].findings[0].severity,'unknown')
  assert.match(input.instructions,/Stable topic identifiers/);assert.doesNotMatch(input.input,/Falling Waters/)
  const bad=async()=>({text:JSON.stringify({findings:[{...good,severity:'guaranteed'}]})})
  assert.equal((await analyze(req,{adapters:{claude:bad},assignments:{risk_review:['claude']}})).status,'incomplete')
})
test('trusted workflow checks admin/entitlements, disclosure and config version before paid runs',async()=>{
  let loads=0,runs=0,saves=0
  const settings={version:2,settings:{monthlyBudgetCents:1000,assignments:Object.fromEntries(['extraction','comparison','conflicts','missing_provisions','risk_review'].map(t=>[t,[{provider:'claude'}]]))}}
  const svc=createTenantCovenantWorkflow({authorize:async({actor,tenantId})=>actor==='admin'&&tenantId==='a',
    loadBundle:async()=>{loads++;return bundle},tenantAiService:{getSettings:async()=>settings,run:async({request,expectedSettingsVersion})=>{assert.equal(expectedSettingsVersion,2);runs++;return fakeReport(request)}},saveDraft:async()=>{saves++;return 'draft-id'}})
  await assert.rejects(svc({actor:'resident',tenantId:'a',approvedProviders:['claude']}),/authorized/)
  assert.equal(loads,0)
  await assert.rejects(svc({actor:'admin',tenantId:'a',approvedProviders:[]}),/approved/)
  assert.equal(runs,0)
  const result=await svc({actor:'admin',tenantId:'a',approvedProviders:['claude']})
  assert.equal(result.id,'draft-id');assert.equal(runs,7);assert.equal(saves,1)
})
test('benchmark is separate and reports candidate coverage, not accuracy',async()=>{
  const draft=await runCovenantWorkflow(bundle,{runTask:async r=>fakeReport(r)})
  const actual=compareBenchmark(draft)
  assert.equal(actual.total,22);assert.equal(actual.requiresHumanReview,true)
  assert.ok(actual.candidateMatches<actual.total)
  assert.ok(actual.checks.some(c=>c.status==='difference_or_uncertainty'))
})
test('PDF extraction uses page-aware tools; blank page fails closed without OCR',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'test-pdf-'))
  try{
    const file=path.join(dir,'test.pdf');await fs.writeFile(file,'%PDF- synthetic')
    const spec={id:'a',title:'Example',file}
    const run=async(bin,args)=>bin==='pdfinfo'?'Pages: 2':bin==='pdftotext'?(args[1]==='1'?'Page one has useful text.':''):''
    const d=await extractDocument(spec,{run})
    assert.equal(d.pageCount,2);assert.equal(d.extractionStatus,'incomplete');assert.deepEqual(d.missingPages,[2])
    const ocr=await extractDocument(spec,{ocr:true,run:async(bin,args)=>bin==='tesseract'?'OCR recovered page two text.':run(bin,args)})
    assert.equal(ocr.extractionStatus,'complete');assert.equal(ocr.pages[1].method,'ocr')
  }finally{await fs.rm(dir,{recursive:true,force:true})}
})
