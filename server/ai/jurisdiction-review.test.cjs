const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const {buildJurisdictionPlan,projectLegalFindings,createTenantJurisdictionReview}=require('./jurisdiction-review.cjs')
const {TOPICS}=require('./covenant-profile.cjs')
const {analyze}=require('./orchestrator.cjs')
const today='2026-12-31'
const digest=s=>crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex')
const make=()=>{
 const documents=['a','b','c','d'].map(id=>({id,title:'Synthetic covenant '+id,sha256:'a'.repeat(64),extractionStatus:'complete',pageCount:1,pages:[{page:1,text:'Synthetic covenant text for test only: owners review proposed change.'}]}))
 const jurisdictions=[
 {id:'s',level:'state',name:'Synthetic state',applicability:'All test lots',documentIds:['a','b','c','d'],officialHosts:['state.example']},
 {id:'c1',level:'county',parentId:'s',name:'Synthetic county A',municipalStatus:'incorporated',applicability:'Test group A',documentIds:['a','b'],officialHosts:['county-a.example']},
 {id:'c2',level:'county',parentId:'s',name:'Synthetic county B',municipalStatus:'unincorporated',applicability:'Test group B',documentIds:['c','d'],officialHosts:['county-b.example']},
 {id:'m1',level:'municipal',parentId:'c1',name:'Synthetic town',applicability:'Test group A',documentIds:['a','b'],officialHosts:['town.example']}]
 const authorities=jurisdictions.map(j=>{const text='Synthetic test authority; not real legislation.';return {id:'law-'+j.id,jurisdictionId:j.id,authority:j.name,citation:'Synthetic section 1',title:'Test authority',url:'https://'+j.officialHosts[0]+'/code',text,excerptDigest:digest(text),verificationStatus:'verified_official_excerpt',retrievedOn:today,verifiedOn:today,effectiveOn:'2026-01-01',expiresOn:null,ignoredSecret:'DO NOT INCLUDE'}})
 return {country:'US',jurisdictionsVerified:true,jurisdictionVerifiedOn:today,documents,jurisdictions,authorities}
}
test('all four jurisdictions and four covenants, correct applicability and official metadata',()=>{
 const plan=buildJurisdictionPlan(make(),{today})
 assert.equal(plan.stages.length,4)
 assert.equal(plan.stages[0].request.sources.filter(s=>s.id.startsWith('ccr-')).length,4)
 assert.deepEqual(plan.stages[1].request.sources.map(s=>s.id),['ccr-a-1','ccr-b-1','law-law-c1'])
 assert.deepEqual(plan.stages[2].request.sources.map(s=>s.id),['ccr-c-1','ccr-d-1','law-law-c2'])
 assert.equal(plan.manifest.length,4);assert.ok(plan.manifest[0].url.startsWith('https:'))
 assert.doesNotMatch(JSON.stringify(plan),/DO NOT INCLUDE/)
})
test('missing, stale, tampered, unverified, future, wrong jurisdiction and unsafe source fail closed',()=>{
 const mutations=[
 b=>b.jurisdictionsVerified=false,
 b=>b.jurisdictions[1].municipalStatus='unknown',
 b=>b.jurisdictions.pop(),
 b=>b.authorities.pop(),
 b=>b.authorities[0].url='https://evil.example/code',
 b=>b.authorities[0].text='Modified text',
 b=>b.authorities[0].retrievedOn='2025-01-01',
 b=>b.authorities[0].effectiveOn='2027-01-01',
 b=>b.authorities[0].verificationStatus='unverified',
 b=>b.jurisdictions[2].documentIds=['a'],
 b=>b.documents[0].extractionStatus='incomplete'
 ]
 for(const mutate of mutations){const b=make();mutate(b);assert.throws(()=>buildJurisdictionPlan(b,{today}))}
})
const findings=req=>Object.keys(TOPICS).map(topic=>({topic,kind:'observation',analysis:'Synthetic potential difference requiring counsel.',evidence:[req.sources[0],req.sources.at(-1)].map(s=>({sourceId:s.id,quote:s.text}))}))
test('real orchestrator with synthetic provider, exact scope/citations and no live calls',async()=>{
 const stage=buildJurisdictionPlan(make(),{today}).stages[0]
 const result=await analyze(stage.request,{adapters:{claude:async()=>({text:JSON.stringify({findings:findings(stage.request)}),model:'mock'})},assignments:{legal_research:['claude']}})
 const p=projectLegalFindings(stage,result,['claude'])
 assert.equal(p[0].missingTopics.length,0)
 assert.equal(p[0].findings[0].evidence[1].page,null)
 const bad=structuredClone(result);bad.reports[0].findings[0].evidence.pop()
 assert.throws(()=>projectLegalFindings(stage,bad,['claude']),/Both/)
 bad.reports[0].findings[0].evidence[0].quote='invented'
 assert.throws(()=>projectLegalFindings(stage,bad,['claude']),/Unverified/)
})
test('tenant authorization, disclosure, settings version, and draft-only result',async()=>{
 let loads=0,runs=0,saves=0
 const service=createTenantJurisdictionReview({authorize:async({actor,tenantId})=>actor==='admin'&&tenantId==='a',clock:()=>today,loadVerifiedBundle:async()=>{loads++;return make()},tenantAiService:{
  getSettings:async()=>({version:2,settings:{monthlyBudgetCents:1000,assignments:{legal_research:[{provider:'claude'}]}}}),
  run:async({request,expectedSettingsVersion})=>{runs++;assert.equal(expectedSettingsVersion,2);return {status:'ready_for_review',reports:[{provider:'claude',status:'ok',findings:findings(request)}]}}
 },saveDraft:async({draft})=>{saves++;assert.equal(draft.published,false);return 'draft'}})
 await assert.rejects(service({actor:'resident',tenantId:'a',approvedProviders:['claude']}),/authorized/);assert.equal(loads,0)
 await assert.rejects(service({actor:'admin',tenantId:'b',approvedProviders:['claude']}),/authorized/)
 await assert.rejects(service({actor:'admin',tenantId:'a',approvedProviders:[]}),/approved/i);assert.equal(runs,0)
 const r=await service({actor:'admin',tenantId:'a',approvedProviders:['claude']})
 assert.equal(r.status,'ready_for_review');assert.equal(r.requiresAttorneyReview,true);assert.equal(r.results.length,4);assert.equal(runs,4);assert.equal(saves,1)
})
