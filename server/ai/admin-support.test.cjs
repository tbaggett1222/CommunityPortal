const test=require('node:test')
const assert=require('node:assert/strict')
const {buildAdminSupportRequest}=require('./admin-support.cjs')
const {createTenantAiService}=require('./tenant-service.cjs')
const {validateModules,createTenantModuleService}=require('../config/module-policy.cjs')
const old={core:true,unity:true,connect:false,vote:false,insights:false,ai:false}
test('old module settings fail closed to support off; support is entitlement gated',async()=>{
 assert.equal(validateModules(old,['unity']).support,false)
 assert.throws(()=>validateModules({...old,support:true},['unity']),/unentitled/)
 let settings={...old,support:true}
 const svc=createTenantModuleService({authorize:async({actor,tenantId})=>actor==='admin'&&tenantId==='a',loadEntitlements:async()=>['unity','support','ai'],repositoryForTenant:async()=>({getSettings:async()=>({settings})})})
 const check=(actor,action)=>svc.authorizeAction({actor,tenantId:'a',action})
 assert.equal(await check('admin','support.read'),true)
 assert.equal(await check('admin','support.run'),false)
 settings={...settings,ai:true}
 assert.equal(await check('admin','support.run'),true)
 assert.equal(await check('resident','support.run'),false)
})
test('only known support topic is accepted, never raw question, log or tenant data',()=>{
 const good=buildAdminSupportRequest({task:'administration_support',topic:'database'})
 assert.ok(good.sources.every(s=>s.document==='CommunityPortal support guide'))
 for(const r of [
  {task:'administration_support',topic:'__proto__'},
  {task:'administration_support',topic:'database',question:'private'},
  {task:'administration_support',topic:'database',sources:['private']},
  {task:'administration_support',topic:'database',logs:'private'}
 ])assert.throws(()=>buildAdminSupportRequest(r))
})
test('support uses approved provider/payer, separate permission, source disclosure, budget and stored report',async()=>{
 let allowed=false,paid=false,calls=0,saved=0
 const settings={version:1,settings:{monthlyBudgetCents:1000,assignments:{administration_support:[{provider:'grok',model:'test-grok',billing:'platform'}]}}}
 const svc=createTenantAiService({
  authorize:async({actor,tenantId,action})=>actor==='admin'&&tenantId==='a'&&(action!=='support.run'||allowed),
  loadPolicy:async()=>({maxMonthlyBudgetCents:1000,providers:{grok:{models:['test-grok'],billing:['platform']}}}),
  repositoryForTenant:async()=>({getSettings:async()=>settings,appendReport:async()=>{saved++;return 'draft'}}),
  resolveSecret:async()=> 'test-secret',reserveBudget:async()=>paid?'reservation':null,recordUsage:async()=>{},
  fetchImpl:async(url,params)=>{
   calls++;assert.equal(url,'https://api.x.ai/v1/responses')
   const data=JSON.parse(params.body);assert.match(JSON.stringify(data),/CommunityPortal support guide/)
   assert.doesNotMatch(JSON.stringify(data),/test-secret/)
   const source=buildAdminSupportRequest({task:'administration_support',topic:'database'}).sources[0]
   const text=JSON.stringify({findings:[{topic:'database',kind:'observation',analysis:'Review database configuration.',evidence:[{sourceId:source.id,quote:source.text}]}]})
   return {ok:true,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text}]}]})}
  }
 })
 const ctx={actor:'admin',tenantId:'a',request:{task:'administration_support',topic:'database'},approvedProviders:['grok']}
 await assert.rejects(svc.run(ctx),/Not authorized/)
 allowed=true
 await assert.rejects(svc.run({...ctx,tenantId:'b'}),/Not authorized/)
 await assert.rejects(svc.run({...ctx,approvedProviders:[]}),/disclosure/)
 await assert.rejects(svc.run(ctx),/Budget/)
 assert.equal(calls,0)
 paid=true
 const result=await svc.run(ctx);assert.equal(result.status,'ready_for_review');assert.equal(calls,1);assert.equal(saved,1)
})
