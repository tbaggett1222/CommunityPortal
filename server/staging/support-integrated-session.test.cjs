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
for(const persistence of [false,true])test('integrated review route denies unauthenticated requests, checks CSRF and role, and starts once (persistence '+persistence+')',async()=>{
 let challenge,allowed=true,available=true,calls=0,time=Date.now(),pipelineCalls=0,roleAllowed=true
 let persisted=null
 const documentWorkspace=async(identity,command)=>{
  if(command.action==='pipeline-status'){
   assert.equal(persistence,true)
   return {states:{single:persisted?{state:'verified',result:persisted}:{state:'ready'},comparison:{state:'ready'}}}
  }
  pipelineCalls++;assert.equal(command.action,'pipeline');assert.equal(command.mode,'single')
  persisted={syntheticOnly:true,mode:command.mode,review:{summary:'Fictional verified draft',rows:[]}}
  return persisted
 }
 documentWorkspace.pipelineEnabled=true
 documentWorkspace.pipelinePersistence=persistence
 const json=v=>new Response(JSON.stringify(v),{headers:{'Content-Type':'application/json'}})
 const server=createBootstrapHost(createProbe(cfg,{now:()=>time,logger:()=>{},membershipCheck:async()=>allowed,documentWorkspace,
  roleCheck:async identity=>{
   calls++;assert.equal(identity.subject,cfg.subject)
   if(!available)throw Error('internal-details-not-for-client')
   return {state:'verified',policyVersion:1,tenantIsolation:'verified',syntheticOnly:true,readOnly:true,capabilities:['permissions.read','permissions.configure','acc.read_all','acc.review','documents.finance.read','vote.cast','legal.assigned.read'].map((action,i)=>({action,configured:i===1?roleAllowed:[0,2,4].includes(i)})),privateDetail:'internal-details-not-for-client'}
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
 const request=(path,method='GET',cookie='',body='',requestOrigin=origin)=>new Promise((resolve,reject)=>{
  const req=http.request('http://127.0.0.1:'+server.address().port+path,{method,headers:{Host:'dev.example.test',Origin:requestOrigin,Cookie:cookie,'Content-Type':'application/x-www-form-urlencoded'}},res=>{
   const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString()}))
  });req.on('error',reject);req.end(body)
 })
 const login=async()=>{
  const start=await request('/auth/session/login','POST');assert.equal(start.status,303)
  const url=new URL(start.headers.location);challenge=url.searchParams.get('code_challenge')
  const result=await request('/auth/callback?code=fake-code&state='+url.searchParams.get('state'),'GET',start.headers['set-cookie'][0].split(';')[0])
  assert.equal(result.headers.location,'/session')
  return result.headers['set-cookie'].find(c=>c.startsWith('__Host-portal-dev-session=')).split(';')[0]
 }
 try{
  assert.equal((await request('/admin/document-intelligence')).status,401)
  let cookie=await login()
  roleAllowed=false
  assert.equal((await request('/admin/document-intelligence','GET',cookie)).status,403)
  roleAllowed=true
  const view=await request('/admin/document-intelligence','GET',cookie)
  assert.equal(view.status,200)
  const csrf=view.body.match(/name="csrf" value="([^"]+)"/)[1]
  const data=new URLSearchParams({csrf,mode:'single'}).toString()
  assert.equal((await request('/admin/document-intelligence','POST',cookie,data,'https://other.example.test')).status,403)
  assert.equal((await request('/admin/document-intelligence','POST',cookie,'csrf=bad&mode=single')).status,403)
  assert.equal(pipelineCalls,0)
  assert.equal((await request('/admin/document-intelligence','POST',cookie,data)).status,303)
  assert.equal((await request('/admin/document-intelligence','POST',cookie,data)).status,403)
  const result=await request('/admin/document-intelligence','GET',cookie)
  assert.match(result.body,/Fictional verified draft/)
  assert.equal(pipelineCalls,1)
  const reopened=await request('/admin/document-intelligence','GET',cookie)
  assert.match(reopened.body,/Fictional verified draft/)
  assert.equal(pipelineCalls,1)
  allowed=false
  assert.equal((await request('/admin/document-intelligence','GET',cookie)).status,401)
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
})
