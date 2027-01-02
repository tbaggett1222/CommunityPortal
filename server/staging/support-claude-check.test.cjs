const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http')
const {createClaudeCheck,renderClaudeCheck,sources,MODEL,MAX_TOKENS}=require('./support-claude-check.cjs')
const {config,createProbe}=require('./support-auth-probe.cjs')
const {createBootstrapHost}=require('./support-entry.cjs')
const env={PORTAL_SUPPORT_CLAUDE_TEST:'yes',PORTAL_SUPPORT_DEV_ONLY:'yes',PORTAL_DB_ENV:'development',PORTAL_SUPPORT_GENERATION_ENABLED:'no',PORTAL_SUPPORT_SESSION_TEST:'yes',PORTAL_SUPPORT_MEMBERSHIP_PROBE:'yes',PORTAL_SUPPORT_ROLE_CHECK:'yes',ANTHROPIC_API_KEY:'fake-key-test-only'}
const json=v=>new Response(JSON.stringify(v),{headers:{'Content-Type':'application/json'}})
function reply(forge=false){return json({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({summary:'Fictional analysis <script>',rows:sources.map(s=>({sourceId:s.id,quote:forge?'not in text':s.text,summary:'Example summary',concern:'Example concern',risk:'unknown',recommendedAction:'Review first'}))})}]})}
test('opt-in only, fixed input and model; one request only, safely rendered',async()=>{
 assert.equal(createClaudeCheck({}),null)
 assert.throws(()=>createClaudeCheck({...env,PORTAL_DB_ENV:'production'}))
 let calls=0
 const check=createClaudeCheck(env,{logger:()=>{},fetchImpl:async(url,opts)=>{
  calls++;assert.equal(url,'https://api.anthropic.com/v1/messages');assert.equal(opts.redirect,'error');assert.equal(opts.headers['x-api-key'],env.ANTHROPIC_API_KEY)
  const b=JSON.parse(opts.body);assert.equal(b.model,MODEL);assert.equal(b.max_tokens,MAX_TOKENS);assert.deepEqual(JSON.parse(b.messages[0].content),{fictional:true,sources})
  return reply()
 }})
 assert.equal(check.status().state,'ready');assert.equal(calls,0)
 await Promise.all([check.run(),check.run()]);assert.equal(calls,1);assert.equal(check.status().state,'verified')
 await check.run();assert.equal(calls,1)
 const html=renderClaudeCheck(check.status());assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/fake-key-test-only|<script>/)
})
test('reject fabricated quotations and safely classify billing without retries',async()=>{
 const bad=createClaudeCheck(env,{logger:()=>{},fetchImpl:async()=>reply(true)});assert.equal((await bad.run()).code,'format')
 const billing=createClaudeCheck(env,{logger:()=>{},fetchImpl:async()=>new Response(JSON.stringify({error:{message:'credit balance secret-private-details'}}),{status:400})})
 assert.equal((await billing.run()).code,'billing');assert.doesNotMatch(renderClaudeCheck(billing.status()),/secret-private-details/)
})
test('live route requires test session, admin policy, same origin and one-use CSRF',async()=>{
 const origin='https://dev.example.test',issuer='https://issuer.example.test'
 const cfg=config({...env,PORTAL_SUPPORT_IDENTITY_PROVIDER:'zitadel',PORTAL_SUPPORT_TOKEN_ISSUER:issuer,PORTAL_SUPPORT_INTROSPECTION_URL:issuer+'/oauth/v2/introspect',PORTAL_SUPPORT_ALLOWED_ORIGIN:origin,PORTAL_SUPPORT_TOKEN_AUDIENCE:'1001',PORTAL_SUPPORT_INTROSPECTION_CLIENT_ID:'1002',PORTAL_SUPPORT_TOKEN_CLIENT_ID:'1003',PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT:'1004',PORTAL_SUPPORT_INTROSPECTION_SECRET:'fake-test-only'})
 let calls=0,admin=true,member=true
 const check=createClaudeCheck(env,{logger:()=>{},fetchImpl:async()=>{calls++;return reply()}})
 const server=createBootstrapHost(createProbe(cfg,{logger:()=>{},membershipCheck:async()=>member,claudeCheck:check,roleCheck:async()=>({state:'verified',policyVersion:1,tenantIsolation:'verified',syntheticOnly:true,readOnly:true,capabilities:['permissions.read','permissions.configure','acc.read_all','acc.review','documents.finance.read','vote.cast','legal.assigned.read'].map((action,i)=>({action,configured:i===0||(i===1&&admin)}))}),fetchImpl:async url=>url.endsWith('/token')?json({access_token:'fake-token',token_type:'Bearer'}):url.endsWith('/introspect')?json({active:true,iss:issuer,sub:cfg.subject,client_id:cfg.client,aud:[cfg.project],exp:Math.floor(Date.now()/1000)+600,scope:'openid '+cfg.scope}):new Response(null,{status:200})}))
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const request=(path,method='GET',cookie='',body='',source=origin)=>new Promise((resolve,reject)=>{
  const req=http.request('http://127.0.0.1:'+server.address().port+path,{method,headers:{Host:'dev.example.test',Origin:source,Cookie:cookie,'Content-Type':'application/x-www-form-urlencoded'}},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString()}))});req.on('error',reject);req.end(body)
 })
 try{
  assert.equal((await request('/admin/claude-test')).status,401)
  const start=await request('/auth/session/login','POST'),url=new URL(start.headers.location)
  const login=await request('/auth/callback?code=fake-code&state='+url.searchParams.get('state'),'GET',start.headers['set-cookie'][0].split(';')[0])
  const cookie=login.headers['set-cookie'].find(c=>c.startsWith('__Host-portal-dev-session=')).split(';')[0]
  admin=false;assert.equal((await request('/admin/claude-test','GET',cookie)).status,403);admin=true
  const page=await request('/admin/claude-test','GET',cookie);assert.equal(page.status,200);assert.equal(calls,0)
  const csrf=page.body.match(/name="csrf" value="([^"]+)"/)[1],form='csrf='+csrf
  assert.equal((await request('/admin/claude-test','POST',cookie,form,'https://evil.example.test')).status,403)
  assert.equal((await request('/admin/claude-test','POST',cookie,form+'&text=real')).status,403)
  assert.equal(calls,0);assert.equal((await request('/admin/claude-test','POST',cookie,form)).status,303)
  assert.equal((await request('/admin/claude-test','POST',cookie,form)).status,403)
  assert.equal(calls,1);assert.match((await request('/admin/claude-test','GET',cookie)).body,/Live Claude response verified/)
  member=false;assert.equal((await request('/admin/claude-test','GET',cookie)).status,401)
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
})
