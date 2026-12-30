const test=require('node:test')
const assert=require('node:assert/strict')
const {createSupportModule,validateSupportSettings,defaultSettings}=require('./support-module.cjs')
const {createSupportSecretStore}=require('./support-secret-store.cjs')
const {createTenantModuleService}=require('../config/module-policy.cjs')
const {buildAdminSupportRequest}=require('./admin-support.cjs')
const crypto=require('node:crypto')
const policy={supportMaxMonthlyBudgetCents:1200,supportProviders:{grok:{models:['grok-test'],billing:['byok','platform']},openai:{models:['test-openai'],billing:['byok']}}}
const byok={mode:'byok',provider:'grok',model:'grok-test',monthlyBudgetCents:500}
const platform={...byok,mode:'platform'}
const secretA='synthetic-credential-a'
const secretB='synthetic-credential-b'
const secretPlatform='synthetic-platform-credential'
function fixture(){
 const records=new Map(),settings=new Map(),reports=new Map(),calls=[],reservations=[],usage=[]
 const vault=createSupportSecretStore({masterKey:crypto.randomBytes(32),repository:{get:async id=>records.get(id),put:async(id,row)=>records.set(id,row),remove:async id=>records.delete(id)}})
 let enabled=true,allowedBudget=true
 const service=createSupportModule({
  authorize:async({actor,tenantId,action})=>actor==='admin-'+tenantId&&(action!=='support.live'||enabled),
  loadPolicy:async()=>policy,
  repositoryForTenant:async id=>({
   getSettings:async()=>settings.get(id),
   saveSettings:async(s,v)=>{if((settings.get(id)?.version||0)!==v)throw Error('conflict');settings.set(id,{settings:s,version:v+1});return v+1},
   appendReport:async report=>{reports.set(id,report);return 'test-report'}
  }),secretStore:vault,
  reserveBudget:async r=>{reservations.push(r);return allowedBudget?'test-reservation':null},
  recordUsage:async r=>usage.push(r),
  fetchImpl:async(url,opts)=>{
   calls.push({url,opts})
   if(opts.method==='GET')return {ok:true,json:async()=>({id:'grok-test'})}
   const source=buildAdminSupportRequest({task:'administration_support',topic:'database'}).sources[0]
   return {ok:true,json:async()=>({status:'completed',model:'grok-test',output:[{content:[{type:'output_text',text:JSON.stringify({findings:[{topic:'database',kind:'observation',analysis:'Review configuration.',evidence:[{sourceId:source.id,quote:source.text}]}]})}]}]})}
  }
 })
 return {service,vault,records,settings,reports,calls,reservations,usage,enable:v=>enabled=v,budget:v=>allowedBudget=v}
}
const ctx=tenantId=>({tenantId,actor:'admin-'+tenantId})
test('standard default; separate paid route validates model, payer, budget and rejects keys',()=>{
 assert.deepEqual(validateSupportSettings(defaultSettings,policy),defaultSettings)
 for(const s of [{...byok,monthlyBudgetCents:1201},{...byok,model:'unapproved'},{...byok,apiKey:'not-a-field'},{...byok,mode:'free'},{...defaultSettings,provider:'grok'}])
 assert.throws(()=>validateSupportSettings(s,policy))
 assert.deepEqual(validateSupportSettings(byok,policy),byok)
})
test('support configuration requires entitlement; live support independent of covenant AI',async()=>{
 const svc=createTenantModuleService({authorize:async({actor})=>actor==='admin',loadEntitlements:async id=>id==='a'?['support']:[],repositoryForTenant:async()=>({getSettings:async()=>({settings:{support:true,ai:false}})})})
 const check=(tenantId,action,actor='admin')=>svc.authorizeAction({actor,tenantId,action})
 assert.equal(await check('a','support.live'),true)
 assert.equal(await check('a','support.configure'),true)
 assert.equal(await check('a','support.run'),false)
 assert.equal(await check('b','support.configure'),false)
 assert.equal(await check('a','support.configure','resident'),false)
})
test('tenants select distinct payer, provider and budget; stale version and cross-tenant access rejected',async()=>{
 const {service}=fixture()
 assert.deepEqual((await service.getConfig(ctx('a'))).settings,defaultSettings)
 assert.equal((await service.saveConfig({...ctx('a'),settings:byok,expectedVersion:0})).version,1)
 await service.saveConfig({...ctx('b'),settings:{...byok,provider:'openai',model:'test-openai',monthlyBudgetCents:250},expectedVersion:0})
 assert.equal((await service.getConfig(ctx('a'))).settings.provider,'grok')
 assert.equal((await service.getConfig(ctx('b'))).settings.provider,'openai')
 await assert.rejects(service.getConfig({actor:'admin-a',tenantId:'b'}),/Not authorized/)
 await assert.rejects(service.saveConfig({...ctx('a'),settings:platform,expectedVersion:0}),/conflict/)
})
test('credentials encrypted, scoped, never returned; swapping ciphertext or deleting cannot cross tenant',async()=>{
 const {service,records,vault}=fixture()
 for(const [id,apiKey] of [['a',secretA],['b',secretB]])assert.deepEqual(await service.replaceCredential({...ctx(id),provider:'grok',apiKey}),{provider:'grok',status:'saved'})
 const scope=id=>({purpose:'administration_support',tenantId:id,provider:'grok',billing:'byok'})
 assert.equal(await vault.resolve(scope('a')),secretA)
 assert.equal(await vault.resolve(scope('b')),secretB)
 assert.doesNotMatch(JSON.stringify([...records.values()]),/synthetic-credential/)
 const ids=[...records.keys()]
 records.set(ids[0],records.get(ids[1]))
 await assert.rejects(vault.resolve(scope('a')),/unavailable/)
 await service.removeCredential({...ctx('a'),provider:'grok'})
 assert.equal(await vault.resolve(scope('a')),null)
 assert.equal(await vault.resolve(scope('b')),secretB)
 await assert.rejects(service.replaceCredential({actor:'admin-a',tenantId:'b',provider:'grok',apiKey:secretA}),/Not authorized/)
})
test('guide works without paid route; live runs fail closed on disabled, stale, no consent, missing key or budget',async()=>{
 const f=fixture(),s=f.service,a=ctx('a')
 const run=()=>s.run({...a,topic:'database',approvedProvider:'grok',expectedVersion:1})
 assert.equal((await s.getGuide({...a,topic:'database'})).generatedByAI,false)
 await assert.rejects(s.run({...a,topic:'database',approvedProvider:'grok',expectedVersion:0}),/disabled/)
 await s.saveConfig({...a,settings:byok,expectedVersion:0})
 await assert.rejects(run(),/credential/)
 await s.replaceCredential({...a,provider:'grok',apiKey:secretA})
 f.enable(false);await assert.rejects(run(),/authorized/);f.enable(true)
 await assert.rejects(s.run({...a,topic:'database',approvedProvider:'openai',expectedVersion:1}),/disclosure/)
 await assert.rejects(s.run({...a,topic:'database',approvedProvider:'grok',expectedVersion:0}),/changed/)
 f.budget(false);await assert.rejects(run(),/budget/)
 assert.equal(f.calls.length,0)
})
test('BYOK and platform live requests use selected credentials, fixed provider endpoint, separate budget; metadata GET only',async()=>{
 const f=fixture(),s=f.service,a=ctx('a'),b=ctx('b')
 await s.saveConfig({...a,settings:byok,expectedVersion:0})
 await s.saveConfig({...b,settings:platform,expectedVersion:0})
 await s.replaceCredential({...a,provider:'grok',apiKey:secretA})
 await f.vault.put({purpose:'administration_support',tenantId:null,provider:'grok',billing:'platform'},secretPlatform)
 const testResult=await s.testConnection({...a,expectedVersion:1})
 assert.equal(testResult.status,'metadata_visible')
 assert.equal(f.calls[0].url,'https://api.x.ai/v1/models/grok-test')
 assert.equal(f.calls[0].opts.method,'GET')
 assert.equal(f.reservations.length,0)
 for(const [c,key] of [[a,secretA],[b,secretPlatform]]){
  const result=await s.run({...c,topic:'database',approvedProvider:'grok',expectedVersion:1})
  assert.equal(result.status,'ready_for_review');assert.equal(result.advisoryOnly,true)
  const call=f.calls.at(-1);assert.equal(call.url,'https://api.x.ai/v1/responses')
  assert.equal(call.opts.headers.Authorization,'Bearer '+key)
  assert.equal(JSON.parse(call.opts.body).store,false)
  assert.doesNotMatch(call.opts.body,/synthetic-credential|synthetic-platform/)
  assert.doesNotMatch(JSON.stringify(result),/synthetic-credential|synthetic-platform/)
 }
 assert.equal(f.reservations[0].purpose,'administration_support')
 assert.equal(f.reservations[0].route.billing,'byok')
 assert.equal(f.reservations[1].route.billing,'platform')
 assert.equal(f.usage.length,2)
})
