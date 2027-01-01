const test=require('node:test'),assert=require('node:assert/strict'),{createHash}=require('node:crypto')
const {buildSinglePlan,createTenantSingleReview}=require('./single-covenant-review.cjs')
const {buildJurisdictionPlan}=require('./jurisdiction-review.cjs')
const {TOPICS,RISK_TOPICS}=require('./covenant-profile.cjs')
const {CATEGORIES,canAccessDocument}=require('../data/document-categories.cjs')
const today='2026-12-31'
const document={category:'ccr',id:'a',title:'Synthetic CC&R',sha256:'a'.repeat(64),pageCount:1,extractionStatus:'complete',pages:[{page:1,text:'Synthetic covenant source text for testing only. Owners review the example procedure and potential concerns.'}]}
const bundle={country:'US',jurisdictionsVerified:true,jurisdictionVerifiedOn:today,documents:[document],
 jurisdictions:[{id:'s',level:'state',name:'Test state',applicability:'Synthetic HOA',documentIds:['a'],officialHosts:['state.example']},{id:'c',level:'county',parentId:'s',name:'Test county',municipalStatus:'incorporated',applicability:'Synthetic HOA',documentIds:['a'],officialHosts:['county.example']},{id:'m',level:'municipal',parentId:'c',name:'Test city',applicability:'Synthetic HOA',documentIds:['a'],officialHosts:['town.example']}]}
bundle.authorities=bundle.jurisdictions.map(j=>{const text='Synthetic authority excerpt, not actual law.';return {id:'law-'+j.id,jurisdictionId:j.id,authority:j.name,citation:'Synthetic section',title:'Synthetic authority',url:'https://'+j.officialHosts[0]+'/code',text,excerptDigest:createHash('sha256').update(JSON.stringify(text)).digest('hex'),verificationStatus:'verified_official_excerpt',retrievedOn:today,verifiedOn:today,effectiveOn:'2026-01-01',expiresOn:null}})
function report(req){
 return {status:'ready_for_review',reports:[{provider:'claude',status:'ok',findings:Object.keys(req.task==='risk_review'?RISK_TOPICS:TOPICS).map(topic=>({topic,kind:'observation',analysis:'Synthetic finding on '+topic+'. This example describes the relevant passage and its potential implications for the association. It requires human validation before any decision and does not establish legal compliance.',...(req.task==='risk_review'?{severity:'unknown',impact:'Conditional impact',recommendation:'Counsel review',limitations:'Synthetic only'}:{}),evidence:req.sources.map(s=>({sourceId:s.id,quote:s.text}))}))}]}
}
function setup(input,modify=x=>x){
 const calls=[];let loads=0,saved=0
 const svc=createTenantSingleReview({authorize:async({actor,tenantId})=>actor==='admin'&&tenantId==='a',clock:()=>today,loadBundle:async()=>{loads++;return structuredClone(input)},
 tenantAiService:{getSettings:async()=>({version:1,settings:{monthlyBudgetCents:1000,assignments:Object.fromEntries(['extraction','conflicts','missing_provisions','risk_review','legal_research'].map(t=>[t,[{provider:'claude'}]]))}}),run:async({request,expectedSettingsVersion})=>{assert.equal(expectedSettingsVersion,1);calls.push(request);return modify(report(request),request)}},
 saveDraft:async({draft})=>{saved++;assert.equal(draft.published,false);assert.equal(draft.kind,'single_covenant_assessment_draft');return 'draft'}
 })
 return {svc,calls,loads:()=>loads,saved:()=>saved}
}
const input={actor:'admin',tenantId:'a',documentId:'a',approvedProviders:['claude']}
test('one covenant review with verified state, county and city sources; never cross comparison or legal determination',async()=>{
 const p=buildSinglePlan(bundle,{today});assert.equal(p.stages.length,4);assert.equal(p.legal.stages.length,3)
 assert.throws(()=>buildJurisdictionPlan(bundle,{today}))
 assert.throws(()=>buildSinglePlan({...bundle,documents:[document,document]},{today}))
 assert.throws(()=>buildSinglePlan({...bundle,documents:[{...document,category:'tax'}]},{today}))
 const s=setup(bundle);const r=await s.svc(input)
 assert.equal(r.summary.state,'available');assert.equal(r.status,'ready_for_review');assert.equal(r.compliance.determination,'not_determined');assert.equal(r.compliance.status,'review_required')
 assert.deepEqual(s.calls.map(c=>c.task),['extraction','conflicts','missing_provisions','risk_review','legal_research','legal_research','legal_research'])
 assert.equal(r.compliance.legalSources.length,3);assert.equal(r.published,false)
 assert.equal(r.sectionTable.rows.length,1);assert.equal(r.sectionTable.rows[0].coverage,'source_observations');assert.equal(r.sectionTable.published,false)
})
test('unverified legal sources remain not assessed; internal document findings can still be produced',async()=>{
 const b=structuredClone(bundle);b.authorities[0].text='tampered'
 const s=setup(b),r=await s.svc(input)
 assert.equal(s.calls.length,4);assert.equal(r.compliance.status,'not_assessed');assert.equal(r.status,'incomplete');assert.equal(r.summary.state,'available')
})
test('no provider use before authorization, exact selection and approval; evidence mismatch remains incomplete',async()=>{
 const s=setup(bundle);await assert.rejects(s.svc({...input,actor:'resident'}),/authorized/);assert.equal(s.loads(),0)
 await assert.rejects(s.svc({...input,documentId:'other'}),/Wrong selected/);await assert.rejects(s.svc({...input,approvedProviders:[]}),/Approved provider/);assert.equal(s.calls.length,0)
 const bad=setup(bundle,r=>{r.reports[0].findings[0].evidence[0].quote='fabricated';return r});const d=await bad.svc(input);assert.equal(d.status,'incomplete');assert.equal(bad.calls.length,1)
})
test('repository categories enforce distinct access, sensitive records are not automatically available',async()=>{
 for(const k of ['ccr','acc_guidelines','building_requirements','contractor_invoice','tax','maintenance'])assert.ok(CATEGORIES[k])
 const permissions=new Set(['documents.read','documents.governance.read'])
 const authorize=async({action})=>permissions.has(action)
 assert.equal(await canAccessDocument({authorize,actor:'test',tenantId:'a',category:'ccr',operation:'read'}),true)
 assert.equal(await canAccessDocument({authorize,actor:'test',tenantId:'a',category:'contractor_invoice',operation:'read'}),false)
 assert.equal(await canAccessDocument({authorize,actor:'test',tenantId:'a',category:'tax',operation:'read'}),false)
 assert.equal(await canAccessDocument({authorize,actor:'test',tenantId:'a',category:'maintenance',operation:'read'}),false)
})
