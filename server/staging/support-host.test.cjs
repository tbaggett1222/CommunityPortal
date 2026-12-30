const test=require('node:test')
const assert=require('node:assert/strict')
const crypto=require('node:crypto')
const {parsePolicy,createQuote,createGrokFetch,createTenantRateLimit,createSupportHost,createServer}=require('./support-host.cjs')
const {parseConfig,verifyPool,IDENTITY_ROLE,SUPPORT_ROLE}=require('./support-api.cjs')
const origin='https://staging.example.test',issuer='https://identity.example.test',model='grok-test'
const policyJSON=JSON.stringify({tenants:[{id:'hoa-a',enabled:true,monthlyCapCents:100}],model,quote:{maxCents:3,expiresAt:Date.now()+60000}})
const policy=()=>parsePolicy(policyJSON)
const env=()=>({PORTAL_SUPPORT_DEV_ONLY:'yes',PORTAL_DB_ENV:'development',PORTAL_EXPECTED_DB_HOST:'db.example.test',
 PORTAL_SUPPORT_IDENTITY_DATABASE_URL:'postgresql://'+IDENTITY_ROLE+':synthetic-password@db.example.test/communityportal_dev?sslmode=require',
 PORTAL_SUPPORT_DATABASE_URL:'postgresql://'+SUPPORT_ROLE+':synthetic-password@db.example.test/communityportal_dev?sslmode=require',
 PORTAL_SUPPORT_ALLOWED_ORIGIN:origin,PORTAL_SUPPORT_MASTER_KEY:crypto.randomBytes(32).toString('base64'),PORTAL_SUPPORT_DEV_POLICY:policyJSON,
 PORTAL_SUPPORT_INTROSPECTION_URL:issuer+'/introspect',PORTAL_SUPPORT_TOKEN_ISSUER:issuer,PORTAL_SUPPORT_TOKEN_AUDIENCE:'portal-api',
 PORTAL_SUPPORT_INTROSPECTION_CLIENT_ID:'reader',PORTAL_SUPPORT_INTROSPECTION_SECRET:'synthetic-reader-secret',PORTAL_SUPPORT_TOKEN_CLIENT_ID:'staging-client'})
test('development configuration requires separate roles, database and origin; generation defaults off',()=>{
 const c=parseConfig(env());assert.equal(c.allowGeneration,false);assert.equal(c.supportOptions.ssl.rejectUnauthorized,true);assert.equal(c.masterKey.length,32)
 assert.equal(parseConfig({...env(),PORTAL_SUPPORT_GENERATION_ENABLED:'yes'}).allowGeneration,true)
 for(const patch of [{PORTAL_SUPPORT_DEV_ONLY:'no'},{PORTAL_DB_ENV:'production'},{PORTAL_SUPPORT_ALLOWED_ORIGIN:'https://tbaggett1222.github.io'},{PORTAL_SUPPORT_ALLOWED_ORIGIN:'http://staging.example.test'},{PORTAL_SUPPORT_DATABASE_URL:'postgresql://owner:p@db.example.test/communityportal_dev'},{PORTAL_SUPPORT_IDENTITY_DATABASE_URL:'postgresql://'+IDENTITY_ROLE+':p@db.example.test/communityportal'},{XAI_API_KEY:'synthetic'},{PORTAL_SUPPORT_MASTER_KEY:'invalid'},{PORTAL_SUPPORT_GENERATION_ENABLED:'maybe'}])assert.throws(()=>parseConfig({...env(),...patch}))
 assert.throws(()=>parsePolicy(JSON.stringify({tenants:[{id:'../bad',enabled:true,monthlyCapCents:1}],model,quote:null})))
 assert.throws(()=>parsePolicy(JSON.stringify({tenants:[{id:'hoa-a',enabled:true,monthlyCapCents:1},{id:'hoa-a',enabled:false,monthlyCapCents:1}],model,quote:null})))
})
test('ZITADEL mode uses project audience scope, separate clients and issuer-bound introspection',async()=>{
 const z={...env(),PORTAL_SUPPORT_IDENTITY_PROVIDER:'zitadel',PORTAL_SUPPORT_TOKEN_AUDIENCE:'1001',
  PORTAL_SUPPORT_INTROSPECTION_CLIENT_ID:'1002',PORTAL_SUPPORT_TOKEN_CLIENT_ID:'1003@portal',
  PORTAL_SUPPORT_INTROSPECTION_URL:issuer+'/oauth/v2/introspect'}
 const scoped='urn:zitadel:iam:org:project:id:1001:aud'
 const valid={active:true,iss:issuer,sub:'synthetic-subject',client_id:'1003@portal',aud:['1001'],exp:Math.floor(Date.now()/1000)+60,scope:'openid '+scoped}
 let payload=valid
 const c=parseConfig(z,{fetchImpl:async(url,opts)=>{
  assert.equal(url,issuer+'/oauth/v2/introspect')
  assert.equal(opts.redirect,'error')
  assert.equal(new URLSearchParams(opts.body).get('token'),'synthetic-token')
  return new Response(JSON.stringify(payload),{headers:{'content-type':'application/json'}})
 }})
 assert.equal((await c.verifyAccessToken('synthetic-token')).subject,'synthetic-subject')
 for(const patch of [{scope:'openid'},{scope:'portal.access'},{scope:'urn:zitadel:iam:org:project:id:9999:aud'},{aud:['9999']},{client_id:'1002'},{iss:'https://wrong.example.test'},{active:false},{exp:1}]){
  payload={...valid,...patch};assert.equal(await c.verifyAccessToken('synthetic-token'),null)
 }
 for(const patch of [{PORTAL_SUPPORT_IDENTITY_PROVIDER:'unknown'},{PORTAL_SUPPORT_TOKEN_AUDIENCE:'wrong'},{PORTAL_SUPPORT_TOKEN_CLIENT_ID:'1002'},{PORTAL_SUPPORT_TOKEN_CLIENT_ID:'1001'},{PORTAL_SUPPORT_INTROSPECTION_URL:'https://wrong.example.test/oauth/v2/introspect'},{PORTAL_SUPPORT_TOKEN_ISSUER:issuer+'/path'}])assert.throws(()=>parseConfig({...z,...patch}))
})
test('quote requires explicit activation, approved model, bounded request and current price',async()=>{
 const p=policy(),r={provider:'grok',model,billing:'byok',maxOutputTokens:2048,inputCharacters:100}
 assert.equal(await createQuote(p,false)(r),null);assert.equal(await createQuote(p,true)(r),3)
 for(const patch of [{model:'unapproved'},{provider:'openai'},{billing:'platform'},{maxOutputTokens:2049},{inputCharacters:16001}])assert.equal(await createQuote(p,true)({...r,...patch}),null)
 assert.equal(await createQuote(p,true,()=>p.quote.expiresAt)(r),null)
})
const generationBody={model,input:[{role:'system',content:'fixed guide'},{role:'user',content:'fixed topic'}],max_output_tokens:2048,store:false}
const json=v=>new Response(JSON.stringify(v),{headers:{'content-type':'application/json'}})
test('Grok egress is exact-host/model, no extra tools or redirects, strips raw usage, caps response',async()=>{
 let calls=0
 const f=createGrokFetch({model,allowGeneration:true,quoteMaxCents:createQuote(policy(),true),fetchImpl:async(url,opts)=>{
  calls++;assert.equal(opts.redirect,'error')
  return opts.method==='GET'?json({id:model,other:'not returned'}):json({status:'completed',model:'untrusted-model',usage:{input_tokens:4,raw:'synthetic secret'},output:[]})
 }})
 const post=b=>f('https://api.x.ai/v1/responses',{method:'POST',body:JSON.stringify(b)})
 assert.deepEqual(await (await f('https://api.x.ai/v1/models/'+model,{method:'GET'})).json(),{id:model})
 assert.deepEqual(await (await post(generationBody)).json(),{status:'completed',model,usage:{input_tokens:4},output:[]})
 for(const b of [{...generationBody,store:true},{...generationBody,tools:[]},{...generationBody,model:'other'},{...generationBody,input:[{role:'system',content:'x'.repeat(33000)},{role:'user',content:'y'}]}])await assert.rejects(post(b))
 await assert.rejects(f('https://evil.example.test/v1/responses',{method:'POST',body:JSON.stringify(generationBody)}))
 const disabled=createGrokFetch({model,allowGeneration:false,quoteMaxCents:async()=>3,fetchImpl:async()=>{throw Error('should not call')}})
 await assert.rejects(disabled('https://api.x.ai/v1/responses',{method:'POST',body:JSON.stringify(generationBody)}),/blocked/)
 const huge=createGrokFetch({model,allowGeneration:true,quoteMaxCents:async()=>3,fetchImpl:async()=>json({id:'a'.repeat(270000)})})
 await assert.rejects(huge('https://api.x.ai/v1/models/'+model,{method:'GET'}),/too large/)
 assert.equal(calls,2)
})
test('shared rate adapter parameterizes tenant and cap; database outage denies',async()=>{
 let calls=[],release,fail=false,rollbackFail=false
 const pool={connect:async()=>({query:async(sql,p)=>{calls.push({sql,p});if(sql==='ROLLBACK'&&rollbackFail)throw Error();if(sql.startsWith('INSERT')){if(fail)throw Error();return {rows:[{request_count:1}]}}},release:v=>{release=v}})}
 const limit=createTenantRateLimit(pool,{limit:12})
 assert.equal(await limit('hoa-a'),true);assert.deepEqual(calls[2].p,['hoa-a',12]);assert.match(calls[2].sql,/ON CONFLICT/)
 assert.equal(await limit('../bad'),false);fail=true;rollbackFail=true
 assert.equal(await limit('hoa-a'),false);assert.equal(release,true)
})
test('pool preflight blocks wrong roles and unexpected privileges',async()=>{
 const pool={connect:async()=>({query:async()=>({rows:[{db:'communityportal_dev',role:'owner',rolsuper:true}]}),release(){}})}
 await assert.rejects(verifyPool(pool,SUPPORT_ROLE),/restricted/)
 await assert.rejects(verifyPool(pool,'owner'),/Unknown/)
})
async function withServer(server,testFn){
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 try{await testFn('http://127.0.0.1:'+server.address().port)}finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
}
test('HTTP host rejects unexpected paths/origins, oversized bodies and overload',async()=>{
 let calls=0
 await withServer(createServer({allowedOrigin:origin,handler:async(req,res)=>{calls++;res.statusCode=200;res.end('ok')}}),async base=>{
  const path='/api/administration-support/config',headers={Origin:origin}
  assert.equal((await fetch(base+'/health')).status,200)
  assert.equal((await fetch(base+'/api/db/shared/changes',{headers})).status,404)
  assert.equal((await fetch(base+path)).status,403)
  assert.equal((await fetch(base+path,{method:'DELETE',headers})).status,405)
  assert.equal((await fetch(base+path,{method:'POST',headers,body:'x'.repeat(8193)})).status,413)
  assert.equal((await fetch(base+path,{headers})).status,200)
  assert.equal(calls,1)
 })
})
test('composed HTTP config requires verified membership and approved tenant; no upstream on config',async()=>{
 let role='full_admin',providerCalls=0
 const actorId='00000000-0000-4000-8000-000000000001'
 const pool={connect:async()=>({query:async(sql,p)=>{
  if(sql.startsWith('SELECT m.'))return {rows:p[0]==='hoa-a'&&p[2]==='subject'?[{actorId,tenantId:'hoa-a',role,active:true,tenantActive:true}]:[]}
  if(sql.startsWith('INSERT INTO public.communityportal_support_rate'))return {rows:[{request_count:1}]}
  if(sql.startsWith('SELECT version, settings'))return {rows:[]}
  return {rows:[]}
 },release(){}})}
 const server=createSupportHost({identityPool:pool,supportPool:pool,policy:policy(),allowedOrigin:origin,masterKey:crypto.randomBytes(32),
 verifyAccessToken:async token=>token==='synthetic-token'?{issuer,subject:'subject',expiresAt:Date.now()+60000}:null,
 fetchImpl:async()=>{providerCalls++;throw Error('no provider') }})
 await withServer(server,async base=>{
  const url=base+'/api/administration-support/config',headers={Origin:origin,Authorization:'Bearer synthetic-token','X-Portal-Tenant':'hoa-a'}
  const res=await fetch(url,{headers});assert.equal(res.status,200)
  const body=await res.json();assert.equal(body.settings.mode,'standard');assert.equal(body.generationEnabled,false);assert.deepEqual(body.options,[{provider:'grok',model,billing:['byok']}])
  assert.equal((await fetch(url,{headers:{...headers,'X-Portal-Tenant':'hoa-b'}})).status,401)
  assert.equal((await fetch(url,{headers:{...headers,Authorization:'Bearer invalid'}})).status,401)
  role='resident';assert.equal((await fetch(url,{headers})).status,429)
  assert.equal(providerCalls,0)
 })
})
test('composed paid path calls only mocked Grok when explicitly enabled and budget reserved',async()=>{
 const actorId='00000000-0000-4000-8000-000000000001'
 const {buildAdminSupportRequest}=require('../ai/admin-support.cjs')
 const source=buildAdminSupportRequest({task:'administration_support',topic:'database'}).sources[0]
 let row,encrypted,held=0,finalized=0,generated=0,metadata=0
 const pool={connect:async()=>({query:async(sql,p)=>{
  if(sql.startsWith('SELECT m.'))return {rows:[{actorId,tenantId:'hoa-a',role:'full_admin',active:true,tenantActive:true}]}
  if(sql.startsWith('INSERT INTO public.communityportal_support_rate'))return {rows:[{request_count:1}]}
  if(sql.startsWith('SELECT version, settings'))return {rows:row?[row]:[]}
  if(sql.startsWith('INSERT INTO public.communityportal_support_settings')){row={settings:JSON.parse(p[1]),version:1};return {rows:[row]}}
  if(sql.startsWith('INSERT INTO public.communityportal_support_credentials')){encrypted=JSON.parse(p[2]);return {rows:[]}}
  if(sql.startsWith('SELECT envelope'))return {rows:[{envelope:encrypted}]}
  if(sql.startsWith('SELECT settings'))return {rows:[row]}
  if(sql.includes('SUM(reserved_cents)'))return {rows:[{used:String(held)}]}
  if(sql.startsWith('INSERT INTO public.communityportal_support_usage')){held+=p[5];return {rows:[]}}
  if(sql.startsWith('UPDATE public.communityportal_support_usage')){finalized++;return {rows:[{reservation_id:p[1]}]}}
  return {rows:[]}
 },release(){}})}
 const auth=async t=>t==='synthetic-token'?{issuer,subject:'subject',expiresAt:Date.now()+60000}:null
 const p=policy(),masterKey=crypto.randomBytes(32)
 const upstream=async(url,opts)=>{
  assert.equal(opts.headers.Authorization,'Bearer synthetic-key-for-hoa-a')
  if(opts.method==='GET'){metadata++;return json({id:model})}
  generated++;assert.equal(held,3)
  return json({status:'completed',model,usage:{input_tokens:10,output_tokens:7},output:[{content:[{type:'output_text',text:JSON.stringify({findings:[{topic:'database',kind:'observation',analysis:'Review the configuration.',evidence:[{sourceId:source.id,quote:source.text}]}]})}]}]})
 }
 const make=allowGeneration=>createSupportHost({identityPool:pool,supportPool:pool,policy:p,allowedOrigin:origin,masterKey,verifyAccessToken:auth,allowGeneration,fetchImpl:upstream})
 const headers={Origin:origin,Authorization:'Bearer synthetic-token','X-Portal-Tenant':'hoa-a','X-Portal-Support':'1','Content-Type':'application/json'}
 const post=(base,path,body)=>fetch(base+'/api/administration-support'+path,{method:'POST',headers,body:JSON.stringify(body)})
 const run={topic:'database',approvedProvider:'grok',expectedVersion:1}
 await withServer(make(false),async base=>{
  assert.equal((await post(base,'/config',{settings:{mode:'byok',provider:'grok',model,monthlyBudgetCents:3},expectedVersion:0})).status,200)
  assert.equal((await post(base,'/credential',{provider:'grok',apiKey:'synthetic-key-for-hoa-a'})).status,200)
  assert.doesNotMatch(JSON.stringify(encrypted),/synthetic-key/)
  assert.equal((await (await post(base,'/connection',{expectedVersion:1})).json()).status,'metadata_visible')
  assert.equal(metadata,1);assert.equal((await post(base,'/run',run)).status,409);assert.equal(generated,0);assert.equal(held,0)
 })
 await withServer(make(true),async base=>{
  const cfg=await fetch(base+'/api/administration-support/config',{headers});assert.equal((await cfg.json()).generationEnabled,true)
  const r=await post(base,'/run',run);assert.equal(r.status,200)
  assert.equal((await r.json()).status,'ready_for_review')
  assert.equal(generated,1);assert.equal(finalized,1)
  assert.equal((await post(base,'/run',run)).status,409);assert.equal(generated,1)
 })
})
