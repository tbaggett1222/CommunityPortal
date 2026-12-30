const test=require('node:test')
const assert=require('node:assert/strict')
const {createTenantAccess}=require('./tenant-access.cjs')
const {createIntrospectionVerifier}=require('./token-introspection.cjs')
const {createMembershipRepository}=require('../data/membership-repository.cjs')
const {createTenantModuleService}=require('../config/module-policy.cjs')
const {createSupportHttpHandler}=require('../ai/support-http.cjs')
const {createSupportModule}=require('../ai/support-module.cjs')
const origin='https://portal.example.test'
const issuer='https://identity.example.test'
const config={endpoint:issuer+'/introspect',issuer,audience:'portal-api',clientId:'test-reader',clientSecret:'synthetic-test',expectedTokenClientId:'portal-client',now:()=>100000}
const claims={active:true,iss:issuer,sub:'test-subject',aud:['portal-api'],client_id:'portal-client',exp:200,scope:'portal.access',token_type:'Bearer'}
const json=v=>new Response(JSON.stringify(v),{headers:{'content-type':'application/json'}})
test('introspection validates all required claims and sends token only to configured HTTPS endpoint',async()=>{
 const verify=createIntrospectionVerifier({...config,fetchImpl:async(url,options)=>{
  assert.equal(url,config.endpoint);assert.equal(options.redirect,'error')
  assert.equal(options.method,'POST');assert.match(options.headers.Authorization,/^Basic /)
  assert.equal(new URLSearchParams(options.body).get('token'),'test-token')
  return json(claims)
 }})
 assert.deepEqual(await verify('test-token'),{issuer,subject:'test-subject',expiresAt:200000})
 assert.equal(await verify('test token'),null)
 for(const patch of [{active:false},{iss:'wrong'},{sub:''},{aud:'wrong'},{client_id:'wrong'},{exp:100},{exp:Number.MAX_SAFE_INTEGER},{scope:'other'},{nbf:101},{token_type:'Basic'},{active:'true'}]){
  const check=createIntrospectionVerifier({...config,fetchImpl:async()=>json({...claims,...patch})})
  assert.equal(await check('test-token'),null,JSON.stringify(patch))
 }
})
test('introspection fails closed on transport, content type, oversized data and bad configuration',async()=>{
 for(const fetchImpl of [async()=>{throw Error('synthetic-secret')},async()=>new Response('bad'),async()=>json({...claims,padding:'x'.repeat(17000)}),async()=>new Response('{}',{status:302}),async()=>new Response('bad',{headers:{'content-type':'application/json'}})]){
  assert.equal(await createIntrospectionVerifier({...config,fetchImpl})('test-token'),null)
 }
 assert.throws(()=>createIntrospectionVerifier({...config,endpoint:'http://identity.example.test'}))
 assert.throws(()=>createIntrospectionVerifier({...config,endpoint:'https://u:p@identity.example.test'}))
})
const actorId='00000000-0000-4000-8000-000000000001'
function fixture(){
 let role='full_admin',active=true,tenantActive=true,time=100000,fail=false
 const access=createTenantAccess({allowedOrigin:origin,now:()=>time,verifyAccessToken:async t=>t==='test-token'?{issuer,subject:'test-subject',expiresAt:200000}:null,
 findMembership:async q=>{if(fail)throw Error('synthetic');return q.tenantId==='hoa-a'&&q.issuer===issuer&&q.subject==='test-subject'?{actorId,tenantId:'hoa-a',role,active,tenantActive}:null}})
 const request=(headers={})=>({method:'POST',headers:{origin,authorization:'Bearer test-token','x-portal-tenant':'hoa-a',...headers}})
 return {access,request,role:v=>role=v,active:v=>active=v,tenantActive:v=>tenantActive=v,time:v=>time=v,fail:v=>fail=v}
}
test('only verified active administrators may access support, with strict tenant and mutation binding',async()=>{
 const f=fixture(),req=f.request(),id=await f.access.authenticate(req)
 assert.ok(id);assert.deepEqual(id.actor,{id:actorId})
 for(const action of ['support.configure','support.read','support.live','support.run'])assert.equal(await f.access.authorize({...id,action}),true)
 for(const action of ['vote.cast','modules.configure','unknown','__proto__'])assert.equal(await f.access.authorize({...id,action}),false)
 assert.equal(await f.access.authorize({...id,tenantId:'hoa-b',action:'support.live'}),false)
 assert.equal(await f.access.authorize({...id,actor:{id:actorId},action:'support.live'}),false)
 assert.equal(await f.access.verifyMutation(req,id),true)
 assert.equal(await f.access.verifyMutation(f.request(),id),false)
 assert.equal(await f.access.verifyMutation(req,{...id,tenantId:'hoa-b'}),false)
 for(const role of ['resident','read_only_admin','operations_admin']){
  f.role(role);assert.equal(await f.access.authorize({...id,action:'support.configure'}),false)
  assert.equal(await f.access.verifyMutation(req,id),false)
 }
 f.role('full_admin');f.active(false);assert.equal(await f.access.authorize({...id,action:'support.live'}),false)
 f.active(true);f.tenantActive(false);assert.equal(await f.access.authorize({...id,action:'support.live'}),false)
 f.tenantActive(true);f.fail(true);assert.equal(await f.access.authorize({...id,action:'support.live'}),false)
 f.fail(false);f.time(200000);assert.equal(await f.access.authorize({...id,action:'support.live'}),false)
})
test('invalid tokens, tenant selections, origins and role claims cannot authenticate',async()=>{
 const f=fixture()
 for(const headers of [{authorization:'Bearer invalid'},{authorization:undefined},{'x-portal-tenant':'hoa-b'},{'x-portal-tenant':'../hoa-a'},{origin:'https://wrong.example.test'},{authorization:['Bearer test-token']}]){
  assert.equal(await f.access.authenticate(f.request(headers)),null)
 }
 f.role('resident');const id=await f.access.authenticate(f.request({'x-portal-role':'full_admin'}))
 assert.equal(await f.access.authorize({...id,action:'support.live'}),false)
 f.role('__proto__');assert.equal(await f.access.authenticate(f.request()),null)
})
test('membership lookup uses read-only transaction, tenant scope and parameters; rollback discards bad connection',async()=>{
 let calls=[],released,fail=false,rollbackFail=false
 const pool={connect:async()=>({query:async(sql,params)=>{calls.push([sql,params]);if(sql==='ROLLBACK'&&rollbackFail)throw Error('rollback');if(sql.startsWith('SELECT m.')){if(fail)throw Error('query');return {rows:[{actorId}]}}},release:v=>{released=v}})}
 const find=createMembershipRepository(pool)
 assert.deepEqual(await find({issuer,subject:"test' OR 1=1 --",tenantId:'hoa-a'}),{actorId})
 assert.equal(calls[0][0],'BEGIN READ ONLY')
 assert.deepEqual(calls[1][1],['hoa-a'])
 assert.deepEqual(calls[2][1],['hoa-a',issuer,"test' OR 1=1 --"])
 assert.doesNotMatch(calls[2][0],/OR 1=1/)
 assert.equal(calls[3][0],'COMMIT')
 assert.equal(released,undefined)
 calls=[];fail=true;rollbackFail=true
 await assert.rejects(find({issuer,subject:'test',tenantId:'hoa-a'}))
 assert.equal(calls.at(-1)[0],'ROLLBACK');assert.equal(released,true)
 calls=[];assert.equal(await find({issuer,subject:'test',tenantId:'../bad'}),null);assert.equal(calls.length,0)
})
test('composition with existing module and support HTTP rejects cross-HOA, wrong roles and unentitled access',async()=>{
 const f=fixture();let enabled=true,entitled=true
 const modules=createTenantModuleService({authorize:f.access.authorize,loadEntitlements:async()=>entitled?['support']:[],repositoryForTenant:async()=>({getSettings:async()=>({settings:{support:enabled,ai:false}})})})
 const service=createSupportModule({authorize:modules.authorizeAction,loadPolicy:async()=>({supportProviders:{},supportMaxMonthlyBudgetCents:0}),repositoryForTenant:async()=>({getSettings:async()=>null}),secretStore:{put:async()=>{},resolve:async()=>{},remove:async()=>{}},reserveBudget:async()=>{throw Error('No live spend allowed')},recordUsage:async()=>{}})
 const handler=createSupportHttpHandler({allowedOrigin:origin,authenticate:f.access.authenticate,verifyMutation:f.access.verifyMutation,rateLimit:async()=>true,service})
 const get=async(headers={})=>{
  const req={...f.request(headers),method:'GET',url:'/api/administration-support/config'}
  let body
  const res={setHeader(){},end(v){body=JSON.parse(v)}}
  await handler(req,res);return {status:res.statusCode,body}
 }
 assert.equal((await get()).status,200)
 assert.equal((await get({'x-portal-tenant':'hoa-b'})).status,401)
 f.role('resident');assert.equal((await get()).status,409)
 f.role('full_admin');entitled=false;assert.equal((await get()).status,409)
 entitled=true;enabled=false
 const id=await f.access.authenticate(f.request())
 assert.equal(await modules.authorizeAction({...id,action:'support.live'}),false)
 assert.equal(await modules.authorizeAction({...id,action:'support.configure'}),true)
})
