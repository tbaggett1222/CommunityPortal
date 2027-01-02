const test=require('node:test'),assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto'),{Readable}=require('node:stream')
const {createFixtureWorkspace,createDocumentWorkspace,renderWorkspace,failureCode}=require('./support-document-workspace.cjs')
const {syntheticPdf}=require('./support-document-storage.cjs')
const tenantId='communityportal-dev-test',identity={actor:{id:'synthetic-admin'},tenantId,expiresAt:1000}
function setup(malwareScan=null){
 const rows=[],objects=new Map(),calls=[]
 const catalog={tenantId,async reserve(m){const row={...m,tenantId,versionId:randomUUID(),state:'upload_pending'};rows.push(row);return {...row}},async get(id,v){const r=rows.find(r=>r.id===id&&r.versionId===v);if(!r)throw Error('Absent');return {...r}},async markStored(id,v){const row=rows.find(r=>r.id===id&&r.versionId===v);row.state='scan_pending';return {...row}},async recordScan(id,v,verdict){const row=rows.find(r=>r.id===id&&r.versionId===v);row.state=verdict;return {...row}}}
 const storage={async putImmutable({key,body}){calls.push('put');if(objects.has(key))throw Error('Immutable');objects.set(key,Buffer.from(body))},async openObject({key}){calls.push('get');if(!objects.has(key))throw Error('Absent');return Readable.from([objects.get(key)])}}
 let allowed=true,finance=true
 const authorize=async({tenantId:t,action})=>allowed&&t===tenantId&&(finance||!action.includes('finance'))
 const workspace=createFixtureWorkspace({authorize,catalog,storage,list:async()=>rows,malwareScan,now:()=>0})
 return {workspace,rows,objects,calls,revoke:()=>allowed=false,denyFinance:()=>finance=false}
}
test('known CC&R, ACC and invoice flow through real intake and fixture scanner adapters',async()=>{
 const s=setup()
 for(const category of ['ccr','acc_guidelines','contractor_invoice'])assert.deepEqual(await s.workspace(identity,{action:'create',category}),{created:true})
 assert.equal(s.rows.length,3);assert.ok(s.rows.every(r=>r.state==='clean'))
 const result=await s.workspace(identity);assert.equal(result.records.length,3)
 for(const row of s.rows){assert.deepEqual((await s.workspace(identity,{action:'open',id:row.id,versionId:row.versionId})).bytes,syntheticPdf())}
 assert.deepEqual(s.calls,['put','get','put','get','put','get','get','get','get'])
 assert.match(renderWorkspace(result,'abc'),/Review PDF/);assert.match(renderWorkspace(result,'abc'),/real uploads and AI are disabled/)
})
test('unauthorized cross-tenant and finance access never reads private bytes',async()=>{
 const s=setup();await s.workspace(identity,{action:'create',category:'contractor_invoice'})
 const row=s.rows[0],request={action:'open',id:row.id,versionId:row.versionId}
 s.denyFinance();const n=s.calls.length
 await assert.rejects(s.workspace(identity,request));await assert.rejects(s.workspace({...identity,tenantId:'other'},request));await assert.rejects(s.workspace(identity,{action:'create',category:'tax'}))
 assert.equal(s.calls.length,n);assert.equal((await s.workspace(identity)).records.length,0)
 s.revoke();await assert.rejects(s.workspace(identity,{action:'create',category:'ccr'}))
})
test('tampered or quarantined PDF is never returned',async()=>{
 const s=setup();await s.workspace(identity,{action:'create',category:'ccr'})
 const row=s.rows[0],request={action:'open',id:row.id,versionId:row.versionId},key=[...s.objects.keys()][0]
 row.state='scan_pending';await assert.rejects(s.workspace(identity,request));row.state='clean'
 s.objects.set(key,Buffer.alloc(syntheticPdf().length,65));await assert.rejects(s.workspace(identity,request),/integrity/)
})
test('workspace opt-in and explicit isolated storage required',()=>{
 assert.equal(createDocumentWorkspace({}, {load(){throw Error('should not load')}}),null)
 assert.throws(()=>createDocumentWorkspace({PORTAL_SUPPORT_DOCUMENT_WORKSPACE:'yes'}),/Development/)
})
test('mounted document routes require authenticated membership and same-origin one-use CSRF',async()=>{
 const http=require('node:http'),{createProbe,config}=require('./support-auth-probe.cjs'),{createBootstrapHost}=require('./support-entry.cjs')
 const origin='https://dev.example.test',issuer='https://issuer.example.test',time=Date.now()
 const cfg=config({PORTAL_SUPPORT_DEV_ONLY:'yes',PORTAL_SUPPORT_GENERATION_ENABLED:'no',PORTAL_SUPPORT_IDENTITY_PROVIDER:'zitadel',PORTAL_SUPPORT_TOKEN_ISSUER:issuer,PORTAL_SUPPORT_INTROSPECTION_URL:issuer+'/oauth/v2/introspect',PORTAL_SUPPORT_ALLOWED_ORIGIN:origin,PORTAL_SUPPORT_TOKEN_AUDIENCE:'1001',PORTAL_SUPPORT_INTROSPECTION_CLIENT_ID:'1002',PORTAL_SUPPORT_TOKEN_CLIENT_ID:'1003',PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT:'1004',PORTAL_SUPPORT_INTROSPECTION_SECRET:'fake-test-only',PORTAL_SUPPORT_SESSION_TEST:'yes',PORTAL_SUPPORT_MEMBERSHIP_PROBE:'yes'})
 let allowed=true;const calls=[]
 const json=v=>new Response(JSON.stringify(v),{headers:{'Content-Type':'application/json'}})
 const server=createBootstrapHost(createProbe(cfg,{now:()=>time,logger:()=>{},membershipCheck:async()=>allowed,documentWorkspace:async(identity,cmd)=>{
  calls.push(cmd.action);assert.equal(identity.subject,'1004')
  return cmd.action==='list'?{records:[],allowed:['ccr']}:['create','upload'].includes(cmd.action)?{created:true}:{bytes:syntheticPdf()}
 },fetchImpl:async url=>url.endsWith('/token')?json({access_token:'fake-token',token_type:'Bearer'}):url.endsWith('/introspect')?json({active:true,iss:issuer,sub:cfg.subject,client_id:cfg.client,aud:[cfg.project],exp:Math.floor(time/1000)+600,scope:'openid '+cfg.scope}):new Response(null,{status:200})}))
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const request=(path,method='GET',cookie='',body='',source=origin,type='application/x-www-form-urlencoded')=>new Promise((resolve,reject)=>{
  const req=http.request('http://127.0.0.1:'+server.address().port+path,{method,headers:{Host:'dev.example.test',Origin:source,Cookie:cookie,'Content-Type':type}},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString()}))})
  req.on('error',reject);req.end(body)
 })
 try{
  assert.equal((await request('/admin/documents')).status,401);assert.equal(calls.length,0)
  const start=await request('/auth/session/login','POST'),url=new URL(start.headers.location)
  const login=await request('/auth/callback?code=fake-code&state='+url.searchParams.get('state'),'GET',start.headers['set-cookie'][0].split(';')[0])
  const cookie=login.headers['set-cookie'].find(c=>c.startsWith('__Host-portal-dev-session=')).split(';')[0]
  const page=await request('/admin/documents','GET',cookie);assert.equal(page.status,200);assert.equal(page.headers['referrer-policy'],'same-origin')
  const csrf=page.body.match(/name="csrf" value="([^"]+)"/)[1],form='csrf='+encodeURIComponent(csrf)+'&category=ccr'
  assert.equal((await request('/admin/documents','POST',cookie,form,'https://evil.example.test')).status,403)
  const nullOrigin=await request('/admin/documents','POST',cookie,form,'null');assert.equal(nullOrigin.status,403);assert.match(nullOrigin.body,/form origin was not verified/)
  assert.equal((await request('/admin/documents','POST',cookie,form+'&file=private')).status,403)
  assert.equal((await request('/admin/documents','POST',cookie,form)).status,303)
  assert.equal((await request('/admin/documents','POST',cookie,form)).status,403)
  assert.deepEqual(calls,['list','create'])
  const id='synthetic-doc-00000000-0000-4000-8000-000000000001',v='00000000-0000-4000-8000-000000000002'
  assert.equal((await request('/admin/documents/file/'+id+'/'+v+'?download=1','GET',cookie)).headers['content-type'],'application/pdf')
  const uploadPage=await request('/admin/documents','GET',cookie)
  const uploadCsrf=uploadPage.body.match(/name="csrf" value="([^"]+)"/)[1]
  const formData=new FormData();formData.set('csrf',uploadCsrf);formData.set('category','ccr');formData.set('pdf',new Blob([syntheticPdf()],{type:'application/pdf'}),'test.pdf')
  const uploadRequest=new Request(origin+'/admin/documents/upload',{method:'POST',body:formData})
  const uploadBody=Buffer.from(await uploadRequest.arrayBuffer()),type=uploadRequest.headers.get('content-type')
  assert.equal((await request('/admin/documents/upload','POST','',uploadBody,origin,type)).status,401)
  assert.equal((await request('/admin/documents/upload','POST',cookie,uploadBody,'null',type)).status,403)
  assert.equal((await request('/admin/documents/upload','POST',cookie,uploadBody,origin,type)).status,303)
  assert.equal((await request('/admin/documents/upload','POST',cookie,uploadBody,origin,type)).status,403)
  assert.equal(calls.filter(a=>a==='upload').length,1)
  allowed=false;assert.equal((await request('/admin/documents','GET',cookie)).status,401)
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
})

test('development failure diagnostics use fixed codes and never render raw errors',()=>{
 const password='secret-not-for-output'
 assert.equal(failureCode('database_role',{code:'28P01',message:password}),'database_auth')
 assert.equal(failureCode('database_role',{code:'ETIMEDOUT',message:password}),'database_connect')
 assert.equal(failureCode('storage_write',{name:'AccessDenied',message:password}),'storage_write')
 assert.equal(failureCode(password,{}),'workspace')
 assert.match(renderWorkspace({unavailable:'database_auth'}),/database_auth/)
 assert.match(renderWorkspace({unavailable:'storage_write'}),/storage_write/)
 assert.doesNotMatch(renderWorkspace({unavailable:password}),/secret-not-for-output/)
})
test('document DB authentication failure is reported without attempting storage or membership',async()=>{
 const logs=[]
 const env={PORTAL_SUPPORT_DOCUMENT_WORKSPACE:'yes',PORTAL_SUPPORT_DEV_ONLY:'yes',PORTAL_SUPPORT_GENERATION_ENABLED:'no',PORTAL_SUPPORT_SESSION_TEST:'yes',PORTAL_SUPPORT_MEMBERSHIP_PROBE:'yes',PORTAL_DB_ENV:'development',PORTAL_SUPPORT_DOCUMENT_STORAGE_ORIGIN:'https://br-calm-river-blkx24oo.storage.c-17.us-east-1.aws.neon.tech',PORTAL_SUPPORT_DOCUMENT_STORAGE_ACCESS_KEY:'fake',PORTAL_SUPPORT_DOCUMENT_STORAGE_SECRET_KEY:'fake',PORTAL_EXPECTED_DB_HOST:'test-db',PORTAL_SUPPORT_TOKEN_ISSUER:'issuer',PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT:'subject'}
 class Pool{on(){} async query(){throw Object.assign(Error('private connection details'),{code:'28P01'})}async end(){}}
 class S3Client{send(){assert.fail('storage must not be used')}}
 const run=createDocumentWorkspace(env,{now:()=>0,logger:code=>logs.push(code),load:()=>({Pool,S3Client,PutObjectCommand:class{},GetObjectCommand:class{},connectionOptions:(_,key)=>({user:key.includes('IDENTITY')?'communityportal_dev_identity_reader':'communityportal_dev_document_runtime',database:'communityportal_dev',host:'test-db',ssl:{rejectUnauthorized:true}}),readRoles:()=>assert.fail('membership read must not run'),createMembershipCheck:()=>async()=>true})})
 assert.deepEqual(await run({issuer:'issuer',subject:'subject',expiresAt:1000},{action:'list'}),{unavailable:'database_auth'})
 assert.deepEqual(logs,['database_auth'])
})

test('browser fixture upload cannot persist arbitrary bytes; unavailable configured scanner quarantines',async()=>{
 const s=setup(async()=>{throw Error('scanner offline')})
 const changed=Buffer.from(syntheticPdf());changed[changed.length-1]^=1
 await assert.rejects(s.workspace(identity,{action:'upload',category:'ccr',bytes:changed}))
 assert.equal(s.rows.length,0)
 await assert.rejects(s.workspace(identity,{action:'upload',category:'ccr',bytes:syntheticPdf()}))
 assert.equal(s.rows.length,1);assert.equal(s.rows[0].state,'scan_pending')
 assert.match(s.rows[0].id,/^synthetic-doc-scan-/)
 await assert.rejects(s.workspace(identity,{action:'open',id:s.rows[0].id,versionId:s.rows[0].versionId}))
})
test('browser fixture upload without scanner remains labeled fixture only',async()=>{
 const s=setup()
 assert.deepEqual(await s.workspace(identity,{action:'upload',category:'acc_guidelines',bytes:syntheticPdf()}),{created:true})
 const result=await s.workspace(identity)
 assert.match(result.records[0].id,/^synthetic-doc-upload-/)
 assert.equal(result.scannerConfigured,false)
 assert.match(renderWorkspace(result,'nonce'),/Malware scanner not connected/)
 const scanned=setup(async()=> 'clean')
 assert.deepEqual(await scanned.workspace(identity,{action:'upload',category:'ccr',bytes:syntheticPdf()}),{created:true})
 assert.match(renderWorkspace(await scanned.workspace(identity),'nonce'),/Fixture and scanner verified/)
})
