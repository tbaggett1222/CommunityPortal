const test=require('node:test')
const assert=require('node:assert/strict')
const crypto=require('node:crypto')
const {createSupportPostgres}=require('./support-postgres.cjs')
const {createSupportSecretStore}=require('../ai/support-secret-store.cjs')
const {createSupportModule}=require('../ai/support-module.cjs')
const settings={mode:'byok',provider:'grok',model:'grok-test',monthlyBudgetCents:10}
const route={billing:'byok',provider:'grok',model:'grok-test'}
const request={tenantId:'hoa-a',purpose:'administration_support',route,monthlyBudgetCents:10,maxOutputTokens:2048,inputCharacters:100}
function fixture(){
 const configs=new Map(),credentials=new Map(),reports=[],reservations=new Map(),calls=[]
 let price=4,fail=false,rollbackFail=false,releaseValue,locked=Promise.resolve()
 const pool={connect:async()=>{
  let tenant,unlock
  return {release(v){releaseValue=v},async query(sql,p=[]){
   calls.push({sql,p})
   if(sql.startsWith('BEGIN'))return {rows:[]}
   if(sql.startsWith('SELECT set_config')){tenant=p[0];return {rows:[]}}
   if(sql==='COMMIT'||sql==='ROLLBACK'){unlock?.();if(sql==='ROLLBACK'&&rollbackFail)throw Error('rollback error');return {rows:[]}}
   assert.equal(p[0],tenant)
   if(fail)throw Error('synthetic db secret')
   if(sql.includes('support_settings')){
    if(sql.includes('FOR UPDATE')){const prior=locked;locked=new Promise(r=>unlock=r);await prior}
    if(sql.startsWith('SELECT'))return {rows:configs.has(tenant)?[configs.get(tenant)]:[]}
    const old=configs.get(tenant)
    if(sql.startsWith('INSERT')?!!old:old?.version!==p[2])return {rows:[]}
    const row={version:(old?.version||0)+1,settings:JSON.parse(p[1])};configs.set(tenant,row);return {rows:[row]}
   }
   if(sql.includes('support_credentials')){
    const key=JSON.stringify(p.slice(0,2))
    if(sql.startsWith('SELECT'))return {rows:credentials.has(key)?[{envelope:credentials.get(key)}]:[]}
    if(sql.startsWith('INSERT'))credentials.set(key,JSON.parse(p[2]))
    if(sql.startsWith('DELETE'))credentials.delete(key)
    return {rows:[]}
   }
   if(sql.includes('support_reports')){reports.push(p);return {rows:[]}}
   if(sql.includes('SUM(reserved_cents)'))return {rows:[{used:String([...reservations.values()].filter(r=>r.tenant===tenant).reduce((a,r)=>a+r.cents,0))}]}
   if(sql.startsWith('INSERT INTO public.communityportal_support_usage')){reservations.set(p[1],{tenant,provider:p[2],model:p[3],billing:p[4],cents:p[5],status:'reserved'});return {rows:[]}}
   if(sql.startsWith('UPDATE public.communityportal_support_usage')){
    const r=reservations.get(p[1])
    if(!r||r.tenant!==tenant||r.provider!==p[2]||r.model!==p[3]||r.billing!==p[4]||r.status!=='reserved')return {rows:[]}
    r.status=p[5];r.usage=JSON.parse(p[6]);return {rows:[{reservation_id:p[1]}]}
   }
   throw Error('Unexpected query')
  }}
 }}
 const db=createSupportPostgres({pool,quoteMaxCents:async()=>price})
 const vault=createSupportSecretStore({masterKey:crypto.randomBytes(32),repository:db.credentialRepository})
 return {db,vault,configs,credentials,reports,reservations,calls,price:v=>price=v,fail:v=>fail=v,rollbackFail:v=>rollbackFail=v,release:()=>releaseValue}
}
test('support settings versioned, separate tenant scopes and invalid extras rejected',async()=>{
 const f=fixture(),a=f.db.repositoryForTenant('hoa-a'),b=f.db.repositoryForTenant('hoa-b')
 assert.equal(await a.getSettings(),null);assert.equal(await a.saveSettings(settings,0),1)
 assert.equal(await b.getSettings(),null)
 assert.equal(await a.saveSettings({...settings,monthlyBudgetCents:9},1),2)
 await assert.rejects(a.saveSettings(settings,1),/unavailable/)
 assert.throws(()=>a.saveSettings({...settings,apiKey:'not-allowed'},2))
 assert.throws(()=>f.db.repositoryForTenant('../bad'))
 assert.deepEqual((await a.getSettings()).settings,{...settings,monthlyBudgetCents:9})
})
test('AES-GCM encrypted BYOK repository isolates tenants and prevents platform writes/reads',async()=>{
 const f=fixture(),scope=tenantId=>({purpose:'administration_support',billing:'byok',tenantId,provider:'grok'})
 await f.vault.put(scope('hoa-a'),'synthetic-key-for-hoa-a')
 await f.vault.put(scope('hoa-b'),'synthetic-key-for-hoa-b')
 assert.equal(await f.vault.resolve(scope('hoa-a')),'synthetic-key-for-hoa-a')
 assert.equal(await f.vault.resolve(scope('hoa-b')),'synthetic-key-for-hoa-b')
 assert.doesNotMatch(JSON.stringify(f.calls),/synthetic-key-for/)
 const [a,b]=[...f.credentials.keys()]
 f.credentials.set(a,f.credentials.get(b))
 await assert.rejects(f.vault.resolve(scope('hoa-a')),/unavailable/)
 await f.vault.remove(scope('hoa-a'))
 assert.equal(await f.vault.resolve(scope('hoa-a')),null)
 assert.equal(await f.vault.resolve(scope('hoa-b')),'synthetic-key-for-hoa-b')
 for(const fn of [()=>f.vault.put({...scope(null),billing:'platform'},'synthetic-platform-key'),()=>f.vault.resolve({...scope(null),billing:'platform'})])await assert.rejects(fn(),/credential address/)
 assert.throws(()=>f.db.credentialRepository.put(JSON.stringify(['administration_support','byok','hoa-a','grok']),{version:1,iv:'raw',tag:'raw',ciphertext:'raw'}))
})
test('reservation locks tenant settings row and totals all reservations before allowing spend',async()=>{
 const f=fixture()
 assert.equal(await f.db.reserveBudget(request),null)
 await f.db.repositoryForTenant('hoa-a').saveSettings(settings,0)
 const result=await Promise.all([1,2,3].map(()=>f.db.reserveBudget(request)))
 assert.equal(result.filter(Boolean).length,2)
 assert.equal(result.filter(x=>x===null).length,1)
 assert.ok(f.calls.some(c=>c.sql.includes('FOR UPDATE')))
 assert.ok(f.calls.some(c=>c.sql.includes("CURRENT_TIMESTAMP AT TIME ZONE 'UTC'")))
 await f.db.repositoryForTenant('hoa-b').saveSettings(settings,0)
 assert.ok(await f.db.reserveBudget({...request,tenantId:'hoa-b'}))
 assert.equal(await f.db.reserveBudget({...request,route:{...route,provider:'other'}}),null)
 assert.equal(await f.db.reserveBudget({...request,monthlyBudgetCents:100}),null)
})
test('unapproved quote or platform payer cannot reserve; usage finalized only once and no refund on errors',async()=>{
 const f=fixture(),repo=f.db.repositoryForTenant('hoa-a')
 await repo.saveSettings(settings,0)
 for(const price of [null,-1,0,11,1.5,Infinity]){
  f.price(price);assert.equal(await f.db.reserveBudget(request),null)
 }
 f.price(4)
 assert.equal(await f.db.reserveBudget({...request,route:{...route,billing:'platform'}}),null)
 const reservation=await f.db.reserveBudget(request)
 const update={...request,reservation,report:[{provider:'grok',status:'ok',usage:{input_tokens:42,output_tokens:7,secret:'not stored',total_tokens:-1}}]}
 await assert.rejects(f.db.recordUsage({...update,tenantId:'hoa-b'}),/unavailable/)
 await f.db.recordUsage(update)
 assert.deepEqual(f.reservations.get(reservation).usage,{input_tokens:42,output_tokens:7})
 await assert.rejects(f.db.recordUsage(update),/unavailable/)
 const second=await f.db.reserveBudget(request)
 await f.db.recordUsage({...update,reservation:second,report:[]})
 assert.equal(f.reservations.get(second).status,'uncertain')
 assert.equal(await f.db.reserveBudget(request),null)
})
test('database error is generic; failed rollback discards connection',async()=>{
 const f=fixture();f.fail(true);f.rollbackFail(true)
 await assert.rejects(f.db.repositoryForTenant('hoa-a').getSettings(),e=>e.message==='Support persistence unavailable')
 assert.equal(f.release(),true)
})
test('existing support service composes storage, credential encryption and ledger without live provider calls',async()=>{
 const f=fixture(),ctx={tenantId:'hoa-a',actor:'synthetic-admin'}
 const service=createSupportModule({authorize:async ({tenantId,actor})=>tenantId==='hoa-a'&&actor===ctx.actor,loadPolicy:async()=>({supportMaxMonthlyBudgetCents:10,supportProviders:{grok:{models:['grok-test'],billing:['byok']}}}),repositoryForTenant:f.db.repositoryForTenant,secretStore:f.vault,reserveBudget:f.db.reserveBudget,recordUsage:f.db.recordUsage,fetchImpl:async()=>{throw Error('No upstream access')}})
 await service.saveConfig({...ctx,settings,expectedVersion:0})
 await service.replaceCredential({...ctx,provider:'grok',apiKey:'synthetic-key-for-hoa-a'})
 const result=await service.run({...ctx,topic:'database',approvedProvider:'grok',expectedVersion:1})
 assert.equal(result.status,'incomplete')
 assert.equal(f.reports.length,1)
 assert.equal([...f.reservations.values()][0].status,'uncertain')
 assert.doesNotMatch(JSON.stringify(f.calls),/synthetic-key-for/)
 await assert.rejects(service.getConfig({...ctx,tenantId:'hoa-b'}),/authorized/)
})
