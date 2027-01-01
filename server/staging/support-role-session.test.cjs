const test=require('node:test'),assert=require('node:assert/strict')
const http=require('node:http')
const {createHash}=require('node:crypto')
const {createBootstrapHost}=require('./support-entry.cjs')
const {config,createProbe}=require('./support-auth-probe.cjs')
const origin='https://dev.example.test',issuer='https://issuer.example.test'
const cfg=config({PORTAL_SUPPORT_DEV_ONLY:'yes',PORTAL_SUPPORT_GENERATION_ENABLED:'no',PORTAL_SUPPORT_IDENTITY_PROVIDER:'zitadel',
 PORTAL_SUPPORT_TOKEN_ISSUER:issuer,PORTAL_SUPPORT_INTROSPECTION_URL:issuer+'/oauth/v2/introspect',PORTAL_SUPPORT_ALLOWED_ORIGIN:origin,
 PORTAL_SUPPORT_TOKEN_AUDIENCE:'1001',PORTAL_SUPPORT_INTROSPECTION_CLIENT_ID:'1002',PORTAL_SUPPORT_TOKEN_CLIENT_ID:'1003',
 PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT:'1004',PORTAL_SUPPORT_INTROSPECTION_SECRET:'fake-test-only',PORTAL_SUPPORT_SESSION_TEST:'yes',PORTAL_SUPPORT_MEMBERSHIP_PROBE:'yes'})
test('authenticated role route is read-only, revalidates session membership, and never returns raw identities',async()=>{
 let challenge,allowed=true,available=true,calls=0,time=Date.now()
 const json=v=>new Response(JSON.stringify(v),{headers:{'Content-Type':'application/json'}})
 const server=createBootstrapHost(createProbe(cfg,{now:()=>time,logger:()=>{},membershipCheck:async()=>allowed,
  roleCheck:async identity=>{
   calls++;assert.equal(identity.subject,cfg.subject)
   if(!available)throw Error('internal-details-not-for-client')
   return {state:'verified',policyVersion:1,tenantIsolation:'verified',syntheticOnly:true,readOnly:true,capabilities:['permissions.read','permissions.configure','acc.read_all','acc.review','documents.finance.read','vote.cast','legal.assigned.read'].map((action,i)=>({action,configured:[0,1,2,4].includes(i)})),privateDetail:'internal-details-not-for-client'}
  },
  fetchImpl:async(url,opts)=>{
   if(url.endsWith('/token')){
    const form=new URLSearchParams(opts.body)
    assert.equal(createHash('sha256').update(form.get('code_verifier')).digest('base64url'),challenge)
    return json({access_token:'fake-token-for-test',token_type:'Bearer'})
   }
   if(url.endsWith('/introspect'))return json({active:true,iss:issuer,sub:cfg.subject,client_id:cfg.client,aud:[cfg.project],exp:Math.floor(time/1000)+600,scope:'openid '+cfg.scope})
   if(url.endsWith('/revoke'))return new Response(null,{status:200})
   throw Error('Unexpected provider route')
  }
 }))
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const request=(path,method='GET',cookie='')=>new Promise((resolve,reject)=>{
  const req=http.request('http://127.0.0.1:'+server.address().port+path,{method,headers:{Host:'dev.example.test',Origin:origin,Cookie:cookie}},res=>{
   const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString()}))
  });req.on('error',reject);req.end()
 })
 const login=async()=>{
  const start=await request('/auth/session/login','POST');assert.equal(start.status,303)
  const url=new URL(start.headers.location);challenge=url.searchParams.get('code_challenge')
  const result=await request('/auth/callback?code=fake-code&state='+url.searchParams.get('state'),'GET',start.headers['set-cookie'][0].split(';')[0])
  assert.equal(result.headers.location,'/session')
  return result.headers['set-cookie'].find(c=>c.startsWith('__Host-portal-dev-session=')).split(';')[0]
 }
 try{
  assert.equal((await request('/admin/roles')).status,401);assert.equal(calls,0)
  let cookie=await login()
  assert.match((await request('/session','GET',cookie)).body,/Test roles and permissions/)
  const page=await request('/admin/roles','GET',cookie)
  assert.equal(page.status,200);assert.match(page.body,/Verified session and database-backed role policy/)
  assert.match(page.body,/Other test HOA access denied/);assert.doesNotMatch(page.body,/internal-details-not-for-client|fake-token-for-test/)
  assert.equal(page.headers['cache-control'],'no-store')
  assert.equal((await request('/admin/roles?tenant=other','GET',cookie)).status,404)
  assert.equal((await request('/admin/roles','POST',cookie)).status,404)
  assert.equal(calls,1)
  available=false;const failure=await request('/admin/roles','GET',cookie);assert.equal(failure.status,503);assert.doesNotMatch(failure.body,/internal-details-not-for-client/)
  available=true
  const logout=await request('/session/logout','POST',cookie);assert.equal(logout.status,200)
  assert.equal((await request('/admin/roles','GET',cookie)).status,401);assert.equal(calls,2)
  cookie=await login();allowed=false
  assert.equal((await request('/admin/roles','GET',cookie)).status,401);assert.equal(calls,2)
  allowed=true;cookie=await login();time+=301000
  assert.equal((await request('/admin/roles','GET',cookie)).status,401);assert.equal(calls,2)
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
})
