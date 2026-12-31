const {test}=require('node:test')
const assert=require('node:assert/strict')
const {createBootstrapHost}=require('./support-entry.cjs')
test('bootstrap exposes only status; support, database and auth routes remain unavailable',async()=>{
 const server=createBootstrapHost()
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 try{
  const base='http://127.0.0.1:'+server.address().port
  const health=await fetch(base+'/health')
  assert.equal(health.status,200)
  assert.deepEqual(await health.json(),{status:'ok',mode:'bootstrap',supportEnabled:false})
  assert.equal(health.headers.get('cache-control'),'no-store')
  for(const path of ['/api/administration-support/config','/auth/callback?code=synthetic','/api/db/shared/changes','/health?extra=true']){
   assert.equal((await fetch(base+path)).status,404)
  }
  assert.equal((await fetch(base+'/health',{method:'POST'})).status,404)
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
})

const {config,createProbe}=require('./support-auth-probe.cjs')
const {createHash}=require('node:crypto')
const origin='https://dev.example.test',issuer='https://id.example.test'
const env={
 PORTAL_SUPPORT_DEV_ONLY:'yes',PORTAL_SUPPORT_GENERATION_ENABLED:'no',
 PORTAL_SUPPORT_IDENTITY_PROVIDER:'zitadel',PORTAL_SUPPORT_TOKEN_ISSUER:issuer,
 PORTAL_SUPPORT_INTROSPECTION_URL:issuer+'/oauth/v2/introspect',
 PORTAL_SUPPORT_ALLOWED_ORIGIN:origin,PORTAL_SUPPORT_TOKEN_AUDIENCE:'1001',
 PORTAL_SUPPORT_INTROSPECTION_CLIENT_ID:'1002',PORTAL_SUPPORT_TOKEN_CLIENT_ID:'1003',
 PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT:'1004',PORTAL_SUPPORT_INTROSPECTION_SECRET:'synthetic-secret'
}
test('probe requires explicit development, disabled generation and all separate identifiers',()=>{
 assert.equal(config({...env,PORTAL_SUPPORT_INTROSPECTION_SECRET:''}),null)
 assert.equal(config({...env,PORTAL_SUPPORT_GENERATION_ENABLED:'yes'}),null)
 for(const patch of [{PORTAL_SUPPORT_TOKEN_CLIENT_ID:'1002'},{PORTAL_SUPPORT_ALLOWED_ORIGIN:'https://tbaggett1222.github.io'},{PORTAL_SUPPORT_INTROSPECTION_URL:'https://evil.example.test/oauth/v2/introspect'}])assert.throws(()=>config({...env,...patch}))
})
test('one-shot PKCE login validates state, exact project/client/subject, then revokes the token',async()=>{
 let challenge,subject='1004',calls=[],logs=[],scopeOverride=null,membershipAllowed=true,membershipThrows=false,membershipCalls=0
 const cfg=config(env),json=v=>new Response(JSON.stringify(v),{headers:{'Content-Type':'application/json'}})
 const server=createBootstrapHost(createProbe(cfg,{logger:code=>logs.push(code),membershipCheck:async identity=>{membershipCalls++;assert.equal(identity.subject,'1004');if(membershipThrows)throw Error('synthetic private error');return membershipAllowed},fetchImpl:async(url,options)=>{
  calls.push(url)
  assert.equal(options.redirect,'error')
  const form=new URLSearchParams(options.body)
  if(url.endsWith('/token')){
   assert.equal(form.get('client_id'),'1003')
   assert.equal(form.get('redirect_uri'),origin+'/auth/callback')
   assert.equal(createHash('sha256').update(form.get('code_verifier')).digest('base64url'),challenge)
   return json({access_token:'synthetic-token',token_type:'Bearer',id_token:'ignored'})
  }
  if(url.endsWith('/introspect')){
   assert.equal(form.get('token'),'synthetic-token')
   assert.match(options.headers.Authorization,/^Basic /)
   return json({active:true,iss:issuer,sub:subject,client_id:'1003',aud:['1001'],exp:Math.floor(Date.now()/1000)+120,scope:scopeOverride??('openid '+cfg.scope)})
  }
  if(url.endsWith('/revoke')){assert.equal(form.get('token'),'synthetic-token');return new Response(null,{status:200})}
  throw Error('unexpected URL')
 }}))
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const base='http://127.0.0.1:'+server.address().port
 const request=(path,opts={})=>new Promise((resolve,reject)=>{
  const req=require('node:http').request(base+path,{method:opts.method||'GET',headers:{Host:'dev.example.test',...opts.headers}},r=>{
   const chunks=[];r.on('data',c=>chunks.push(c));r.on('end',()=>{
    const body=Buffer.concat(chunks).toString()
    resolve({status:r.statusCode,headers:{get:k=>r.headers[k],getSetCookie:()=>r.headers['set-cookie']||[]},text:async()=>body})
   })
  });req.on('error',reject);req.end()
 })
 const start=async()=>{
  const r=await request('/auth/login',{method:'POST',headers:{Origin:origin}})
  assert.equal(r.status,303,await r.text())
  const u=new URL(r.headers.get('location'));challenge=u.searchParams.get('code_challenge')
  assert.equal(u.searchParams.get('code_challenge_method'),'S256')
  assert.equal(u.searchParams.get('scope'),'openid '+cfg.scope)
  const set=r.headers.getSetCookie()[0];assert.match(set,/Secure; HttpOnly; SameSite=Lax/)
  return {state:u.searchParams.get('state'),cookie:set.split(';')[0]}
 }
 const callback=async(tx,state=tx.state)=>request('/auth/callback?code=synthetic&state='+state,{headers:{Cookie:tx.cookie}})
 const result=async(r)=>{
  assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/auth/result')
  const c=r.headers.getSetCookie().find(v=>v.startsWith('__Host-portal-probe-result=')).split(';')[0]
  return request('/auth/result',{headers:{Cookie:c}})
 }
 try{
  const tracked=await request('/?utm_source=chatgpt.com')
  assert.equal(tracked.status,200)
  assert.match(await tracked.text(),/Test ZITADEL sign-in/)
  assert.match(tracked.headers.get('content-security-policy'),/form-action 'self' https:\/\/id.example.test/)
  assert.equal(tracked.headers.get('referrer-policy'),'same-origin')
  assert.equal((await request('/auth/login',{method:'POST',headers:{Origin:'https://bad.example.test'}})).status,403)
  let tx=await start()
  assert.equal((await result(await callback(tx,'invalid'))).status,400)
  assert.equal(calls.length,0)
  tx=await start()
  const passed=await result(await callback(tx))
  assert.equal(passed.status,200)
  assert.match(await passed.text(),/Login verification passed/)
  assert.equal(calls.length,3)
  assert.equal((await result(await callback(tx))).status,400)
  assert.equal(calls.length,3)
  subject='1005';tx=await start()
  assert.equal((await result(await callback(tx))).status,400)
  assert.equal(calls.length,6)
  subject='1004';scopeOverride='openid';tx=await start()
  assert.equal((await result(await callback(tx))).status,400)
  assert.equal(calls.length,9)
  assert.equal(membershipCalls,1)
  scopeOverride=null;membershipAllowed=false;tx=await start()
  assert.equal((await result(await callback(tx))).status,400)
  assert.equal(calls.length,12)
  membershipThrows=true;tx=await start()
  assert.equal((await result(await callback(tx))).status,400)
  assert.equal(calls.length,15)
  assert.equal(membershipCalls,3)
  assert.deepEqual(logs,['state_mismatch','membership_verified_and_cross_tenant_denied','identity_membership_verified_and_revoked','transaction_missing_or_expired','subject_mismatch','scope_missing','membership_rejected','membership_check_unavailable'])
  assert.ok(!JSON.stringify(logs).includes('synthetic'))
  assert.equal((await request('/api/administration-support/config')).status,404)
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
})

const {checkIntrospectionCredentials}=require('./support-auth-probe.cjs')
test('startup checks credentials with a fake token and allowlisted diagnostics only',async()=>{
 const cfg=config(env),logs=[]
 await checkIntrospectionCredentials(cfg,{logger:v=>logs.push(v),fetchImpl:async(url,opts)=>{
  assert.equal(url,issuer+'/oauth/v2/introspect')
  assert.match(new URLSearchParams(opts.body).get('token'),/^invalid-probe-/)
  return new Response(JSON.stringify({error:'invalid_client',error_description:'DO NOT LOG THIS SECRET'}),{status:400,headers:{'Content-Type':'application/json'}})
 }})
 await checkIntrospectionCredentials(cfg,{logger:v=>logs.push(v),fetchImpl:async()=>new Response(JSON.stringify({active:false}),{headers:{'Content-Type':'application/json'}})})
 assert.deepEqual(logs,['startup_check_introspection_http_400_invalid_client','startup_check_inactive'])
})

const {checkDatabaseConnections}=require('./support-db-probe.cjs')
test('DB probe is development-only, checks both independent roles and closes pools',async()=>{
 const host='ep-broad-glade-blln9o1k.c-17.us-east-1.aws.neon.tech',roles=['communityportal_dev_identity_reader','communityportal_dev_support_runtime'],events=[],logs=[]
 const cfg={...env,PORTAL_DB_ENV:'development',PORTAL_EXPECTED_DB_HOST:host,PORTAL_SUPPORT_IDENTITY_DATABASE_URL:'synthetic-identity',PORTAL_SUPPORT_DATABASE_URL:'synthetic-support'}
 const deps={logger:v=>logs.push(v),load:()=>({Pool:class {constructor(opts){this.opts=opts}on(){}async end(){events.push('closed')}},connectionOptions:(env,key)=>({user:key.includes('IDENTITY')?roles[0]:roles[1],host,database:'communityportal_dev',ssl:{rejectUnauthorized:true}}),verifyPool:async(pool,role)=>{assert.equal(pool.opts.user,role);events.push(role)}})}
 await checkDatabaseConnections({...cfg,PORTAL_EXPECTED_DB_HOST:'wrong'},deps)
 assert.deepEqual(logs,['configuration_rejected']);assert.equal(events.length,0)
 await checkDatabaseConnections(cfg,deps)
 assert.deepEqual(logs.slice(1),['identity_role_verified','support_role_verified','connections_and_permissions_verified'])
 assert.deepEqual(events,[...roles,'closed','closed'])
})

const {createMembershipCheck}=require('./support-membership-probe.cjs')
test('membership probe checks exactly the expected identity and denies unrelated test membership',async()=>{
 const host='ep-broad-glade-blln9o1k.c-17.us-east-1.aws.neon.tech',cfg={...env,PORTAL_SUPPORT_MEMBERSHIP_PROBE:'yes',PORTAL_DB_ENV:'development',PORTAL_EXPECTED_DB_HOST:host},queries=[],closed=[]
 let otherResult=null
 const deps={load:()=>({Pool:class{on(){}async end(){closed.push(true)}},connectionOptions:()=>({user:'communityportal_dev_identity_reader',host,database:'communityportal_dev',ssl:{rejectUnauthorized:true}}),createMembershipRepository:()=>async q=>{queries.push(q);return q.tenantId==='communityportal-dev-test'&&q.subject==='1004'?{tenantId:q.tenantId,active:true,tenantActive:true,role:'full_admin',actorId:'00000000-0000-4000-8000-000000000001'}:q.tenantId==='communityportal-dev-denied'?otherResult:null}})}
 assert.equal(createMembershipCheck({...cfg,PORTAL_SUPPORT_MEMBERSHIP_PROBE:'no'},deps),null)
 assert.throws(()=>createMembershipCheck({...cfg,PORTAL_SUPPORT_GENERATION_ENABLED:'yes'},deps))
 const check=createMembershipCheck(cfg,deps),identity={issuer,subject:'1004',expiresAt:Date.now()+120000}
 assert.equal(await check({...identity,subject:'wrong'}),false);assert.equal(queries.length,0)
 assert.equal(await check(identity),true);assert.equal(queries.length,3);assert.equal(closed.length,1)
 otherResult={tenantId:'communityportal-dev-denied'};assert.equal(await check(identity),false);assert.equal(closed.length,2)
})

test('opt-in synthetic sessions require live membership and token checks, expire and sign out',async()=>{
 let time=Date.now(),active=true,allowed=true,subject='1004',challenge,tokenCount=0,issuedToken,revoked=[],logs=[],checks=0,operationsCalls=0,summary={totalLots:3,contactedLots:1,notContactedLots:2,registry:{approvedRegistrations:2,pendingRegistrations:1,revokedRegistrations:1,primaryAssignedLots:2,secondaryAssignments:1}},operationsFail=false,registryWrites=0,registryReads=0,reviewCalls=0
 const sessionEnv={...env,PORTAL_SUPPORT_SESSION_TEST:'yes',PORTAL_SUPPORT_MEMBERSHIP_PROBE:'yes'}
 assert.equal(config(env).sessionTest,false)
 assert.equal(config({...sessionEnv,PORTAL_SUPPORT_MEMBERSHIP_PROBE:'no'}).sessionTest,false)
 const cfg=config(sessionEnv)
 assert.equal(cfg.sessionTest,true)
 const json=v=>new Response(JSON.stringify(v),{headers:{'Content-Type':'application/json'}})
 const server=createBootstrapHost(createProbe(cfg,{now:()=>time,logger:v=>logs.push(v),
  reviewCheck:async identity=>{reviewCalls++;assert.equal(identity.subject,'1004');return {...require('./support-review-check.cjs').verified,privateDetail:'DO-NOT-EXPOSE'}},
  databaseInfo:Object.freeze({provider:'Neon PostgreSQL',environment:'Development',host:'example-db.test',database:'communityportal_dev',port:5432,apiOrigin:origin,registryConfigured:true}),
  membershipCheck:async identity=>{checks++;assert.equal(identity.subject,'1004');return allowed},
  registryCheck:async(identity,command)=>{assert.equal(identity.subject,'1004');if(command){registryWrites++;assert.deepEqual(command,{action:'approve',actor:'00000000-0000-4000-8000-000000000013',lot:null,access:null});return {updated:true}}registryReads++;return {residents:[{actor:'00000000-0000-4000-8000-000000000013',status:'pending'}],lots:['synthetic-01'],assignments:[],audit:[]}},
  operationsCheck:async identity=>{operationsCalls++;assert.equal(identity.subject,'1004');if(operationsFail)throw Error('sensitive internal error');return summary},
  fetchImpl:async(url,opts)=>{
   const form=new URLSearchParams(opts.body)
   if(url.endsWith('/token')){
    assert.equal(createHash('sha256').update(form.get('code_verifier')).digest('base64url'),challenge)
    issuedToken='synthetic-session-token-'+(++tokenCount)
    return json({access_token:issuedToken,token_type:'Bearer'})
   }
   if(url.endsWith('/introspect'))return json({active,iss:issuer,sub:subject,client_id:cfg.client,aud:[cfg.project],exp:Math.floor(time/1000)+600,scope:'openid '+cfg.scope})
   if(url.endsWith('/revoke')){revoked.push(form.get('token'));return new Response(null,{status:200})}
   throw Error('unexpected upstream')
  }}))
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const base='http://127.0.0.1:'+server.address().port
 const request=(path,method='GET',cookies='',originHeader=origin,body='')=>new Promise((resolve,reject)=>{
  const req=require('node:http').request(base+path,{method,headers:{Host:'dev.example.test',Origin:originHeader,Cookie:cookies,...(body?{'Content-Type':'application/x-www-form-urlencoded','Content-Length':Buffer.byteLength(body)}:{})}},r=>{
   const chunks=[];r.on('data',c=>chunks.push(c));r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,body:Buffer.concat(chunks).toString()}))
  });req.on('error',reject);req.end(body)
 })
 const start=async()=>{
  const r=await request('/auth/session/login','POST')
  assert.equal(r.status,303)
  const u=new URL(r.headers.location);challenge=u.searchParams.get('code_challenge')
  return {state:u.searchParams.get('state'),cookie:r.headers['set-cookie'][0].split(';')[0]}
 }
 const callback=tx=>request('/auth/callback?code=synthetic&state='+tx.state,'GET',tx.cookie)
 const login=async()=>{
  const tx=await start(),r=await callback(tx)
  assert.equal(r.status,303);assert.equal(r.headers.location,'/session')
  const set=r.headers['set-cookie'].find(x=>x.startsWith('__Host-portal-dev-session='))
  assert.match(set,/Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=300/)
  assert.ok(!JSON.stringify(r).includes(issuedToken))
  return set.split(';')[0]
 }
 try{
  assert.match((await request('/')).body,/Test secure session/)
  assert.equal((await request('/session')).status,401)
  assert.equal((await request('/session/operations')).status,401);assert.equal((await request('/dashboard')).status,401);assert.equal(operationsCalls,0)
  assert.equal((await request('/auth/session/login','POST','','https://evil.example.test')).status,403)
  let cookie=await login()
  assert.equal(revoked.length,0)
  const check=await request('/session','GET',cookie)
  assert.equal(check.status,200);assert.match(check.body,/Development session active/)
  assert.ok(!JSON.stringify(check).includes(issuedToken))
  assert.equal(checks,2)
  assert.match(check.body,/Open development dashboard/);assert.match(check.body,/Manage test residents and lots/)
  assert.match(check.body,/Test secure review API/)
  assert.equal((await request('/api/covenant-review/status')).status,401)
  assert.equal(reviewCalls,0)
  const review=await request('/api/covenant-review/status','GET',cookie)
  assert.equal(review.status,200);assert.equal(JSON.parse(review.body).queue,'verified')
  assert.doesNotMatch(review.body,/DO-NOT-EXPOSE/)
  assert.equal((await request('/api/covenant-review/status?tenant=other','GET',cookie)).status,404)
  assert.equal((await request('/api/covenant-review/run','POST',cookie)).status,404)
  assert.equal((await request('/admin/review','GET',cookie)).status,200)
  assert.equal(reviewCalls,2)

  const operations=await request('/session/operations','GET',cookie);assert.equal(operations.status,200);assert.match(operations.body,/Total active lots: 3/);assert.equal(operationsCalls,1)
  assert.equal((await request('/session/operations?tenant=communityportal-dev-denied','GET',cookie)).status,404);assert.equal(operationsCalls,1)
  const dashboard=await request('/dashboard','GET',cookie)
  assert.equal(dashboard.status,200);assert.match(dashboard.body,/Community dashboard/)
  assert.match(dashboard.body,/33\.3%/);assert.match(dashboard.body,/Approved registrations/);assert.match(dashboard.body,/Lots with designated primary/);assert.match(dashboard.body,/1 of 3 active lots contacted/)
  assert.match(dashboard.body,/Not connected in this development stage/)
  assert.equal(dashboard.headers['cache-control'],'no-store');assert.match(dashboard.headers['content-security-policy'],/default-src 'none'/)
  assert.doesNotMatch(dashboard.body,/localStorage|synthetic-session-token|<script/)
  assert.equal(operationsCalls,2)
  assert.equal((await request('/dashboard?tenant=communityportal-dev-denied','GET',cookie)).status,404)
  assert.equal((await request('/dashboard','POST',cookie)).status,404);assert.equal(operationsCalls,2)
  summary={totalLots:5,contactedLots:2,notContactedLots:3}
  assert.match((await request('/dashboard','GET',cookie)).body,/2 of 5 active lots contacted/);assert.equal(operationsCalls,3)
  summary={totalLots:0,contactedLots:0,notContactedLots:0}
  assert.match((await request('/dashboard','GET',cookie)).body,/No active lots are available/)
  assert.equal(operationsCalls,4)
  summary={totalLots:3,contactedLots:4,notContactedLots:0}
  const invalid=await request('/dashboard','GET',cookie);assert.equal(invalid.status,403);assert.doesNotMatch(invalid.body,/Community dashboard/)
  operationsFail=true
  const failed=await request('/dashboard','GET',cookie);assert.equal(failed.status,503);assert.doesNotMatch(failed.body,/sensitive internal error|Community dashboard/)
  assert.equal(operationsCalls,6);operationsFail=false;summary={totalLots:3,contactedLots:1,notContactedLots:2}

  assert.equal((await request('/admin/registry')).status,401);assert.equal(registryReads,0)
  const registry=await request('/admin/registry','GET',cookie);assert.equal(registry.status,200);assert.match(registry.body,/Resident and lot administration/);assert.equal(registryReads,1)
  const csrf=registry.body.match(/name="csrf" value="([A-Za-z0-9_-]{43})"/)[1]
  const body=new URLSearchParams({csrf,action:'approve',actor:'00000000-0000-4000-8000-000000000013'}).toString()
  assert.equal((await request('/admin/registry','POST',cookie,'https://evil.example.test',body)).status,403)
  assert.equal((await request('/admin/registry','POST',cookie,origin,body+'&tenant=communityportal-dev-denied')).status,403)
  assert.equal((await request('/admin/registry','POST',cookie,origin,body.replace(csrf,'x'.repeat(43)))).status,403)
  assert.equal(registryWrites,0)
  const saved=await request('/admin/registry','POST',cookie,origin,body);assert.equal(saved.status,303);assert.equal(saved.headers.location,'/admin/registry');assert.equal(registryWrites,1)
  assert.equal((await request('/admin/registry','POST',cookie,origin,body)).status,403);assert.equal(registryWrites,1)
  assert.equal((await request('/admin')).status,401)
  assert.equal((await request('/admin/database')).status,401)
  assert.equal(operationsCalls,6)
  const admin=await request('/admin','GET',cookie)
  assert.equal(admin.status,200);assert.match(admin.body,/Administration Center/);assert.match(admin.body,/href="\/admin\/database"/)
  const db=await request('/admin/database','GET',cookie)
  assert.equal(db.status,200);assert.equal(db.headers['cache-control'],'no-store')
  assert.match(db.body,/example-db.test/);assert.match(db.body,/Operational read verified/);assert.match(db.body,/Restricted administration read/)
  assert.doesNotMatch(db.body,/synthetic-session-token|synthetic-secret|00000000-0000-4000-8000-000000000013|<script/)
  assert.equal((await request('/admin/database?tenant=communityportal-dev-denied','GET',cookie)).status,404)
  assert.equal((await request('/admin/database','POST',cookie)).status,404)
  operationsFail=true
  const badDb=await request('/admin/database','GET',cookie)
  assert.equal(badDb.status,503);assert.match(badDb.body,/No counts available/);assert.doesNotMatch(badDb.body,/sensitive internal error|Active lots/)
  operationsFail=false
  assert.equal(operationsCalls,8)
  assert.equal((await request('/session/logout','POST',cookie,'https://evil.example.test')).status,403)
  const logout=await request('/session/logout','POST',cookie)
  assert.equal(logout.status,200);assert.match(logout.body,/revocation was accepted/)
  assert.equal(revoked.length,1)
  assert.equal((await request('/session','GET',cookie)).status,401)
  assert.equal((await request('/admin/registry','GET',cookie)).status,401)
  assert.equal((await request('/admin/database','GET',cookie)).status,401)
  assert.equal((await request('/api/covenant-review/status','GET',cookie)).status,401);assert.equal(reviewCalls,2)
  assert.equal((await request('/session/operations','GET',cookie)).status,401);assert.equal((await request('/dashboard','GET',cookie)).status,401);assert.equal(operationsCalls,8)
  cookie=await login();allowed=false
  assert.equal((await request('/dashboard','GET',cookie)).status,401);assert.equal(operationsCalls,8)
  allowed=true
  assert.equal((await request('/session','GET',cookie)).status,401)
  cookie=await login();active=false
  assert.equal((await request('/dashboard','GET',cookie)).status,401);assert.equal(operationsCalls,8)
  active=true;cookie=await login();time+=301000
  assert.equal((await request('/dashboard','GET',cookie)).status,401);assert.equal(operationsCalls,8)
  const bad=await start();subject='1005'
  const rejected=await callback(bad)
  assert.equal(rejected.headers.location,'/auth/result')
  assert.ok(!rejected.headers['set-cookie'].some(x=>x.startsWith('__Host-portal-dev-session=')))
  assert.equal((await callback(bad)).headers.location,'/auth/result')
  assert.equal((await request('/api/administration-support/config')).status,404)
  assert.equal((await request('/api/db/shared/changes')).status,404)
  assert.ok(!JSON.stringify(logs).includes('synthetic-session-token'))
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
})

test('session feature fails closed without membership verification',async()=>{
 const cfg=config({...env,PORTAL_SUPPORT_SESSION_TEST:'yes',PORTAL_SUPPORT_MEMBERSHIP_PROBE:'yes'})
 const server=createBootstrapHost(createProbe(cfg,{logger:()=>{},fetchImpl:async()=>{throw Error('no upstream expected')}}))
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 try{
  const base='http://127.0.0.1:'+server.address().port
  const response=await new Promise((resolve,reject)=>{
   const req=require('node:http').request(base+'/session',{headers:{Host:'dev.example.test'}},resolve)
   req.on('error',reject);req.end()
  })
  assert.equal(response.statusCode,404);response.resume()
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
})

const {createOperationsCheck}=require('./support-operations-probe.cjs')
test('operational probe verifies distinct restricted development credentials and refuses unsafe role before read',async()=>{
 const host='ep-broad-glade-blln9o1k.c-17.us-east-1.aws.neon.tech'
 const conf={...env,PORTAL_SUPPORT_SESSION_TEST:'yes',PORTAL_SUPPORT_MEMBERSHIP_PROBE:'yes',PORTAL_SUPPORT_OPERATIONS_PROBE:'yes',PORTAL_DB_ENV:'development',PORTAL_EXPECTED_DB_HOST:host}
 const roles=['communityportal_dev_identity_reader','communityportal_dev_operations_reader']
 let unsafe=false,closed=0,reads=0
 const deps={load:()=>({
  Pool:class{constructor(opts){this.opts=opts}on(){}async end(){closed++}async query(){assert.equal(this.opts.user,roles[1]);return {rows:[{role:roles[1],db:'communityportal_dev',owner:'migration-owner',relrowsecurity:true,relforcerowsecurity:true,registry_safe:!unsafe,can_read:true,rolsuper:false,rolbypassrls:false,rolcreaterole:false,rolcreatedb:false,rolinherit:false,rolreplication:false,has_membership:false,schema_create:false,can_write:unsafe,can_read_identity:false,can_read_credentials:false}]}}},
  connectionOptions:(_env,key)=>({user:key.includes('IDENTITY')?roles[0]:roles[1],host,database:'communityportal_dev',ssl:{rejectUnauthorized:true}}),
  createMembershipRepository:()=>async()=>null,
  createOperationalSummary:()=>async({tenantId})=>{assert.equal(tenantId,'communityportal-dev-test');reads++;return {totalLots:3,contactedLots:1,notContactedLots:2}}
 })}
 assert.equal(createOperationsCheck({...conf,PORTAL_SUPPORT_OPERATIONS_PROBE:'no'},deps),null)
 assert.throws(()=>createOperationsCheck({...conf,PORTAL_SUPPORT_GENERATION_ENABLED:'yes'},deps))
 const run=createOperationsCheck(conf,deps),verified={issuer,subject:'1004',expiresAt:Date.now()+120000}
 assert.equal(await run({...verified,subject:'wrong'}),null);assert.equal(reads,0)
 assert.deepEqual(await run(verified),{totalLots:3,contactedLots:1,notContactedLots:2});assert.equal(reads,1);assert.equal(closed,2)
 unsafe=true;await assert.rejects(run(verified),/role verification failed/);assert.equal(reads,1);assert.equal(closed,4)
})

test('database information allowlists verified development metadata, never credentials',()=>{
 const {createDatabaseInfo,renderDatabaseInfo}=require('./support-database-info.cjs')
 const host='ep-broad-glade-blln9o1k.c-17.us-east-1.aws.neon.tech'
 const config={...env,PORTAL_SUPPORT_ALLOWED_ORIGIN:'https://communityportal-support-dev.onrender.com',PORTAL_DB_ENV:'development',PORTAL_EXPECTED_DB_HOST:host,PORTAL_SUPPORT_MEMBERSHIP_PROBE:'yes',PORTAL_SUPPORT_SESSION_TEST:'yes',PORTAL_SUPPORT_OPERATIONS_PROBE:'yes',PORTAL_SUPPORT_REGISTRY_ADMIN:'yes'}
 const deps={load:()=>((_env,key)=>({host,database:'communityportal_dev',user:key.includes('IDENTITY')?'communityportal_dev_identity_reader':key.includes('OPERATIONS')?'communityportal_dev_operations_reader':'communityportal_dev_registry_writer',password:'SECRET-PASSWORD',connectionString:'postgresql://SECRET-PASSWORD@example.test',ssl:{rejectUnauthorized:true}}))}
 const info=createDatabaseInfo(config,deps)
 assert.equal(info.host,host);assert.equal(info.registryConfigured,true);assert.equal(info.port,5432)
 assert.doesNotMatch(JSON.stringify(info),/SECRET-PASSWORD|postgresql:\/\/|communityportal_dev_identity_reader/)
 assert.equal(createDatabaseInfo({...config,PORTAL_DB_ENV:'production'},deps),null)
 assert.throws(()=>createDatabaseInfo({...config,PORTAL_EXPECTED_DB_HOST:'other.test'},deps))
 for(const patch of [{ssl:{rejectUnauthorized:false}},{host:'other.test'},{user:'owner'},{database:'production'}])assert.throws(()=>createDatabaseInfo(config,{load:()=>((e,k)=>({...deps.load()(e,k),...patch}))}))
 const html=renderDatabaseInfo(info,{summary:null,registryStatus:'failed',checkedAt:'2026-12-30T00:00:00Z'})
 assert.match(html,/Connection check failed/);assert.doesNotMatch(html,/SECRET-PASSWORD|postgresql:\/\/|Active lots/)
 assert.match(html,/Provider switching, credential changes, backups and restores are not enabled/)
})

test('review check validates restricted role, deduplication, claims, tenant scope and rollback',async()=>{
 const {createReviewCheck,validReviewCheck}=require('./support-review-check.cjs')
 const e={PORTAL_SUPPORT_REVIEW_PROBE:'yes',PORTAL_SUPPORT_DEV_ONLY:'yes',PORTAL_SUPPORT_GENERATION_ENABLED:'no',PORTAL_SUPPORT_SESSION_TEST:'yes',PORTAL_SUPPORT_MEMBERSHIP_PROBE:'yes',PORTAL_DB_ENV:'development',PORTAL_EXPECTED_DB_HOST:'example.test',PORTAL_SUPPORT_TOKEN_ISSUER:'https://id.example.test',PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT:'123'}
 const sql=[];let inserts=0,job,tenant,closed=0,unsafe=false
 const row={role:'communityportal_dev_review_runtime',db:'communityportal_dev',owner:'owner',relrowsecurity:true,relforcerowsecurity:true,can_read:true,can_insert:true,can_update:true,rolsuper:false,rolbypassrls:false,rolcreaterole:false,rolcreatedb:false,rolinherit:false,rolreplication:false,has_membership:false,schema_create:false,excessive:false,can_read_identity:false,can_read_credentials:false}
 const load=()=>({connectionOptions:()=>({user:row.role,database:row.db,host:'example.test',ssl:{rejectUnauthorized:true}}),Pool:class{
  on(){}async end(){closed++}async connect(){return {release(){},async query(q,p=[]){sql.push(q)
   if(q.includes('FROM pg_roles r JOIN'))return {rows:[{...row,excessive:unsafe}]}
   if(q.startsWith('INSERT')){inserts++;if(inserts===1){tenant=p[0];job=p[1];return {rows:[{job_id:job}]}}return {rows:[]}}
   if(q.startsWith('UPDATE')){assert.equal(p[0],tenant);return {rows:[{job_id:job}]}}
   return {rows:[]}
  }}}
 }})
 const reviewLogs=[]
 const probe=createReviewCheck(e,{load,logger:code=>reviewLogs.push(code)})
 assert.equal(await probe({issuer:e.PORTAL_SUPPORT_TOKEN_ISSUER,subject:'bad',expiresAt:Date.now()+60000}),null)
 assert.equal(sql.length,0)
 const identity={issuer:e.PORTAL_SUPPORT_TOKEN_ISSUER,subject:'123',expiresAt:Date.now()+60000}
 assert.equal(validReviewCheck(await probe(identity)),true)
 assert.equal(inserts,2);assert.ok(sql.filter(q=>q==='ROLLBACK').length>=2);assert.equal(closed,1)
 unsafe=true;assert.equal(await probe(identity),null);assert.equal(inserts,2);assert.equal(closed,2)
 assert.deepEqual(reviewLogs,['failed_permissions_other'])
 const badConnection=createReviewCheck(e,{logger:code=>reviewLogs.push(code),load:()=>({...load(),Pool:class{on(){}async end(){}async connect(){throw Object.assign(new Error('SECRET-PASSWORD'),{code:'28P01'})}}})})
 assert.equal(await badConnection(identity),null);assert.equal(reviewLogs.at(-1),'failed_connect_authentication');assert.doesNotMatch(JSON.stringify(reviewLogs),/SECRET-PASSWORD/)
 assert.throws(()=>createReviewCheck({...e,PORTAL_SUPPORT_GENERATION_ENABLED:'yes'},{load}))
})

test('storage probe writes only fixed synthetic PDF, checks hash, privacy and overwrite denial',async()=>{
 const {createDocumentStorageCheck,syntheticPdf}=require('./support-document-storage.cjs')
 const origin='https://br-test.storage.c-17.us-east-1.aws.neon.tech'
 const path='/uploads/tenants/synthetic-storage-probe/documents/probe/12345678-1234-1234-1234-123456789abc.pdf'
 const e={PORTAL_SUPPORT_STORAGE_PROBE:'yes',PORTAL_SUPPORT_DEV_ONLY:'yes',PORTAL_DB_ENV:'development',PORTAL_SUPPORT_GENERATION_ENABLED:'no',PORTAL_SUPPORT_SESSION_TEST:'yes',PORTAL_SUPPORT_MEMBERSHIP_PROBE:'yes',PORTAL_SUPPORT_TOKEN_ISSUER:'https://example.test',PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT:'123',PORTAL_SUPPORT_STORAGE_PROBE_ORIGIN:origin,PORTAL_SUPPORT_STORAGE_PROBE_PUT:origin+path+'?X-Amz-Signature=secret-put',PORTAL_SUPPORT_STORAGE_PROBE_GET:origin+path+'?X-Amz-Signature=secret-get'}
 const i={issuer:e.PORTAL_SUPPORT_TOKEN_ISSUER,subject:'123',expiresAt:Date.now()+60000}
 let writes=0;const logs=[]
 const check=createDocumentStorageCheck(e,{logger:c=>logs.push(c),fetchImpl:async(url,opts)=>{
  if(opts.method==='PUT'){assert.equal(opts.headers['If-None-Match'],'*');assert.deepEqual(opts.body,syntheticPdf());return new Response(null,{status:++writes===1?200:412})}
  if(url.includes('?'))return new Response(syntheticPdf(),{status:200})
  return new Response(null,{status:403})
 }})
 assert.equal(await check({...i,subject:'wrong'}),null)
 assert.deepEqual(await check(i),{upload:true,integrity:true,overwriteDenied:true,privateRead:true,syntheticOnly:true})
 assert.equal(writes,2);await check(i);assert.equal(writes,2);assert.deepEqual(logs,['verified'])
 assert.throws(()=>createDocumentStorageCheck({...e,PORTAL_SUPPORT_STORAGE_PROBE_PUT:'https://example.test/?X-Amz-Signature=secret-put'}))
 assert.throws(()=>createDocumentStorageCheck({...e,PORTAL_DB_ENV:'production'}))
})
