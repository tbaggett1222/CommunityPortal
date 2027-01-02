// Isolated development login and opt-in synthetic session diagnostic. No live HOA data.
const {randomBytes,createHash,timingSafeEqual}=require('node:crypto')
const {validSummary,renderDashboard}=require('./support-dashboard.cjs')
const {validCommand,renderRegistry}=require('./support-registry.cjs')
const {renderAdministrationCenter,renderDatabaseInfo}=require('./support-database-info.cjs')
const {createIntrospectionVerifier,tokenPattern}=require('../security/token-introspection.cjs')
const rand=()=>randomBytes(32).toString('base64url')
const idPattern=/^[A-Za-z0-9_-]{43}$/
const TTL=5*60*1000, MAX_TRANSACTIONS=32
const txCookie='__Host-portal-probe', resultCookie='__Host-portal-probe-result', sessionCookie='__Host-portal-dev-session'
const SESSION_TTL=5*60*1000,MAX_SESSIONS=16
const cookie=(name,value,age)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age
function readCookie(req,name){
 const values=(req.headers.cookie||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(name+'=')).map(s=>s.slice(name.length+1))
 return values.length===1&&idPattern.test(values[0])?values[0]:null
}
function equal(a,b){return typeof a==='string'&&typeof b==='string'&&idPattern.test(a)&&idPattern.test(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b))}
function httpsOrigin(v){const u=new URL(v);if(u.protocol!=='https:'||u.origin!==v)throw Error('Invalid HTTPS origin');return v}
function config(env){
 if(env.PORTAL_SUPPORT_DEV_ONLY!=='yes'||env.PORTAL_SUPPORT_GENERATION_ENABLED!=='no')return null
 if(!env.PORTAL_SUPPORT_INTROSPECTION_SECRET)return null
 const issuer=httpsOrigin(env.PORTAL_SUPPORT_TOKEN_ISSUER),origin=httpsOrigin(env.PORTAL_SUPPORT_ALLOWED_ORIGIN)
 const project=env.PORTAL_SUPPORT_TOKEN_AUDIENCE,api=env.PORTAL_SUPPORT_INTROSPECTION_CLIENT_ID,client=env.PORTAL_SUPPORT_TOKEN_CLIENT_ID,subject=env.PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT
 if(origin==='https://tbaggett1222.github.io'||![project,api,client,subject].every(v=>typeof v==='string'&&/^[0-9]{1,32}$/.test(v))||new Set([project,api,client,subject]).size!==4||env.PORTAL_SUPPORT_INTROSPECTION_URL!==issuer+'/oauth/v2/introspect'||env.PORTAL_SUPPORT_IDENTITY_PROVIDER!=='zitadel')throw Error('Invalid probe configuration')
 return {issuer,origin,project,api,client,subject,sessionTest:env.PORTAL_SUPPORT_SESSION_TEST==='yes'&&env.PORTAL_SUPPORT_MEMBERSHIP_PROBE==='yes',secret:env.PORTAL_SUPPORT_INTROSPECTION_SECRET,scope:'urn:zitadel:iam:org:project:id:'+project+':aud'}
}
async function readJSON(response){
 if(!response.ok||!response.body||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))throw Error('Token response rejected')
 const reader=response.body.getReader();let total=0;const chunks=[]
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>65536)throw Error('Response too large');chunks.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
function headers(res,{sameOriginForms=false}={}){
 res.setHeader('Content-Type','text/html; charset=utf-8')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy',sameOriginForms?'same-origin':'no-referrer')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Content-Security-Policy',"default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; style-src 'unsafe-inline'")
}
function page(res,status,title,body,loginIssuer=null,sameOriginForms=false,layout='default'){
 headers(res,{sameOriginForms})
 if(loginIssuer){
  res.setHeader('Referrer-Policy','same-origin')
  res.setHeader('Content-Security-Policy',"default-src 'none'; form-action 'self' "+loginIssuer+"; base-uri 'none'; frame-ancestors 'none'; style-src 'unsafe-inline'")
 }
 res.writeHead(status)
 res.end('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+title+'</title><style>body{margin:0;background:#f5f2eb;color:#173528;font:16px system-ui}main{max-width:580px;margin:12vh auto;padding:32px;background:#fff;border:1px solid #d5d9d5;border-radius:14px}h1{font:700 30px Georgia,serif}button,a{color:#fff;background:#173528;padding:12px 18px;border:0;border-radius:8px;display:inline-block;text-decoration:none;font:inherit;cursor:pointer}p{line-height:1.5}.review-layout{max-width:1180px;margin:32px auto;padding:clamp(16px,3vw,32px);box-sizing:border-box}.review-layout h1{margin:0 0 16px}.review-notice{padding:14px 16px;background:#f5f2eb;border:1px solid #d5d9d5;border-radius:8px}.review-nav{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}.review-layout .review-secondary{background:#fff;color:#173528;border:1px solid #708477}.review-mode{border:1px solid #d5d9d5;border-radius:12px;padding:clamp(12px,2vw,22px);margin:20px 0;scroll-margin-top:16px}.review-mode-header,.review-finding header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px}.review-mode h2,.review-finding h3,.review-summary h3{margin:0;font-size:1.25rem}.review-status,.review-risk{border-radius:6px;padding:5px 9px;font-size:13px;font-weight:700;background:#f5f2eb;color:#173528}.review-verified,.review-risk-low{background:#e1f2e7;color:#155633}.review-failed,.review-risk-high{background:#fce4e3;color:#92241c}.review-running,.review-risk-medium{background:#fff0d8;color:#784400}.review-summary{margin:16px 0;padding:16px;background:#f5f2eb;border-radius:8px}.review-summary p,.review-finding p{margin:6px 0 0;overflow-wrap:anywhere}.review-findings{display:grid;gap:14px}.review-finding{border:1px solid #d5d9d5;border-radius:8px;padding:16px;min-width:0}.review-finding h4{margin:14px 0 6px;font-size:14px}.review-sources,.review-assessment{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:12px}.review-sources blockquote{margin:0;padding:12px;border-left:3px solid #708477;background:#f5f2eb;min-width:0;overflow-wrap:anywhere}.review-assessment section{min-width:0}.review-layout button:disabled{opacity:.55;cursor:not-allowed}.review-layout a:focus-visible,.review-layout button:focus-visible{outline:3px solid #995e14;outline-offset:2px}@media(max-width:600px){.review-layout{margin:0;border:0;border-radius:0;max-width:100%;padding:14px}.review-layout h1{font-size:25px}.review-nav a{flex:1 1 auto;text-align:center}.review-mode,.review-finding{padding:12px}.review-mode h2{font-size:19px}}</style><main'+(layout==='review'?' class="review-layout"':'')+'><h1>'+title+'</h1>'+body+'</main></html>')
}
function redirect(res,target){headers(res);res.writeHead(303,{Location:target});res.end()}
function makeVerifier(cfg,fetchImpl,now,log){
 return createIntrospectionVerifier({endpoint:cfg.issuer+'/oauth/v2/introspect',issuer:cfg.issuer,audience:cfg.project,clientId:cfg.api,clientSecret:cfg.secret,expectedTokenClientId:cfg.client,requiredScope:cfg.scope,fetchImpl,now,onReject:log})
}
// One startup check per process, using an intentionally invalid random token.
// A valid credential pair should be able to query the introspection endpoint.
async function checkIntrospectionCredentials(cfg,{fetchImpl=fetch,logger=code=>console.info("CommunityPortal auth probe: "+code)}={}){
 const log=code=>{try{logger('startup_check_'+code)}catch{}}
 const verify=makeVerifier(cfg,fetchImpl,Date.now,log)
 const result=await verify('invalid-probe-'+rand())
 if(result)log('unexpected_active_token')
}
function createProbe(cfg,{fetchImpl=fetch,now=Date.now,membershipCheck=null,operationsCheck=null,registryCheck=null,databaseInfo=null,reviewCheck=null,storageCheck=null,roleCheck=null,documentWorkspace=null,claudeCheck=null,logger=code=>console.info("CommunityPortal auth probe: "+code)}={}){
 // Only fixed stage labels; no request data, IDs, provider messages or tokens.
 const log=code=>{try{logger(code)}catch{}}
 const tx=new Map(),results=new Map(),sessions=new Map()
 const pipelineStates={single:{state:'ready'},comparison:{state:'ready'}}
 let localPipelineRunning=false
 const sessionEnabled=cfg.sessionTest===true&&typeof membershipCheck==='function'
 const digest=value=>createHash('sha256').update(value).digest('hex')
 const verify=makeVerifier(cfg,fetchImpl,now,log)
 function prune(m){for(const [k,v] of m)if(v.exp<=now())m.delete(k)}
 async function revoke(token){
  try{
   const r=await fetchImpl(cfg.issuer+'/oauth/v2/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:cfg.client,token,token_type_hint:'access_token'}).toString(),redirect:'error',signal:AbortSignal.timeout(8000)})
   return r.ok
  }catch{return false}
 }
 function removeSession(key,record){
  if(sessions.get(key)!==record)return false
  sessions.delete(key);clearTimeout(record.timer);return true
 }
 async function revokeSession(key,record){
  if(!removeSession(key,record))return false
  const ok=await revoke(record.token);log(ok?'session_revocation_accepted':'session_revocation_unconfirmed');return ok
 }
 function issueSession(req,res,identity,token){
  const exp=Math.min(now()+SESSION_TTL,identity.expiresAt),duration=Math.floor((exp-now())/1000)
  if(duration<1||sessions.size>=MAX_SESSIONS)return false
  const previous=readCookie(req,sessionCookie)
  if(previous){const key=digest(previous),record=sessions.get(key);if(record)void revokeSession(key,record)}
  const sid=rand(),key=digest(sid),record={token,exp,busy:false,timer:null}
  record.timer=setTimeout(()=>{void revokeSession(key,record)},Math.max(1,exp-now()))
  record.timer.unref();sessions.set(key,record)
  log('synthetic_session_issued')
  res.setHeader('Set-Cookie',[cookie(txCookie,'',0),cookie(resultCookie,'',0),cookie(sessionCookie,sid,duration)])
  redirect(res,'/session');return true
 }
 async function sessionPage(req,res,view='session'){
  const sid=readCookie(req,sessionCookie),key=sid&&digest(sid),record=key&&sessions.get(key)
  const denied=()=>{res.setHeader('Set-Cookie',cookie(sessionCookie,'',0));return page(res,401,'Session not active','<p>Sign in again to verify the test session.</p><a href="/">Return</a>')}
  if(!record)return denied()
  if(record.exp<=now()){void revokeSession(key,record);return denied()}
  if(record.busy)return page(res,429,'Try again','<p>A session check is already in progress.</p>')
  record.busy=true
  try{
   const identity=await verify(record.token)
   const ok=identity?.subject===cfg.subject&&await membershipCheck(identity)===true
   if(!ok||record.exp<=now()||sessions.get(key)!==record){void revokeSession(key,record);return denied()}
   log('synthetic_session_revalidated')
   if(view==='document-intelligence'||view==='document-intelligence-run'){
    const {validRoleCheck}=require('./support-role-check.cjs')
    const {renderPipeline}=require('./support-integrated-review.cjs')
    const roles=typeof roleCheck==='function'?await roleCheck(identity):null
    if(!documentWorkspace?.pipelineEnabled||!validRoleCheck(roles)||!roles.capabilities.some(x=>x.action==='permissions.configure'&&x.configured))return page(res,403,'Test access denied','<a href="/session">Return</a>')
    if(record.exp<=now()||sessions.get(key)!==record)return denied()
    if(documentWorkspace.pipelinePersistence&&!localPipelineRunning){
     const saved=await documentWorkspace({...identity,expiresAt:Math.min(identity.expiresAt,record.exp)},{action:'pipeline-status'})
     if(!saved?.states||!['single','comparison'].every(m=>['ready','running','failed','verified'].includes(saved.states[m]?.state)))return page(res,503,'Saved reviews unavailable','<p>No new analysis was started. Check the development review database.</p><a href="/session">Return</a>')
     if(record.exp<=now()||sessions.get(key)!==record)return denied()
     for(const m of ['single','comparison'])pipelineStates[m]=saved.states[m]
    }
    if(view==='document-intelligence-run'){
     if(record.exp<=now()+180000||req.headers.origin!==cfg.origin||!/^application\/x-www-form-urlencoded(?:;.*)?$/i.test(req.headers['content-type']||''))return page(res,403,'Invalid or expiring session','<p>Sign in again before starting the review.</p><a href="/session">Return</a>')
     let raw='',size=0
     for await(const chunk of req){size+=chunk.length;if(size>512)return page(res,413,'Request too large','');raw+=chunk.toString('utf8')}
     const form=new URLSearchParams(raw),mode=form.get('mode'),keys=[...form.keys()]
     if(keys.length!==2||new Set(keys).size!==2||keys.some(k=>!['mode','csrf'].includes(k))||!Object.hasOwn(pipelineStates,mode)||!equal(form.get('csrf'),record.pipelineCsrf)||record.exp<=now()+180000||sessions.get(key)!==record)return page(res,403,'Invalid form','')
     record.pipelineCsrf=null
     if(pipelineStates[mode].state!=='ready'||Object.values(pipelineStates).some(s=>s.state==='running'))return redirect(res,'/admin/document-intelligence')
     pipelineStates[mode]={state:'running'}
     localPipelineRunning=true
     // One explicit paid request per mode; release HTTP while work runs.
     Promise.resolve().then(()=>documentWorkspace({...identity,expiresAt:Math.min(identity.expiresAt,record.exp)},{action:'pipeline',mode})).then(result=>{
      pipelineStates[mode]=result?.syntheticOnly===true&&result.mode===mode?{state:'verified',result}:{state:'failed',code:result?.pipelineStage}
     }).catch(()=>{pipelineStates[mode]={state:'failed'}}).finally(()=>{localPipelineRunning=false})
     return redirect(res,'/admin/document-intelligence')
    }
    record.pipelineCsrf=rand()
    return page(res,200,'Integrated document intelligence — development',renderPipeline(pipelineStates,record.pipelineCsrf,documentWorkspace.pipelinePersistence),null,true,'review')
   }
   if(view==='claude-test'||view==='claude-test-run'){
    const {validRoleCheck}=require('./support-role-check.cjs')
    const {renderClaudeCheck}=require('./support-claude-check.cjs')
    const roles=typeof roleCheck==='function'?await roleCheck(identity):null
    if(!validRoleCheck(roles)||!roles.capabilities.some(x=>x.action==='permissions.configure'&&x.configured))return page(res,403,'Test access denied','<a href="/session">Return</a>')
    if(record.exp<=now()||sessions.get(key)!==record)return denied()
    if(view==='claude-test-run'){
     if(record.exp<=now()+100000)return page(res,401,'Session expiring','<p>Sign in again before running the test.</p><a href="/">Return</a>')
     if(req.headers.origin!==cfg.origin||!/^application\/x-www-form-urlencoded(?:;.*)?$/i.test(req.headers['content-type']||''))return page(res,403,'Invalid form','')
     let raw='',size=0
     for await(const chunk of req){size+=chunk.length;if(size>150)return page(res,413,'Request too large','');raw+=chunk.toString('utf8')}
     const form=new URLSearchParams(raw)
     if([...form.keys()].length!==1||!equal(form.get('csrf'),record.claudeCsrf)||record.exp<=now()+100000||sessions.get(key)!==record)return page(res,403,'Invalid form','')
     record.claudeCsrf=null
     await claudeCheck.run()
     if(record.exp<=now()||sessions.get(key)!==record)return denied()
     return redirect(res,'/admin/claude-test')
    }
    record.claudeCsrf=rand()
    return page(res,200,'Claude document intelligence — development',renderClaudeCheck(claudeCheck.status(),record.claudeCsrf),null,true)
   }
   if(view==='review'||view==='review-api'){
    let result=null
    try{result=await reviewCheck(identity)}catch{}
    if(record.exp<=now()||sessions.get(key)!==record)return denied()
    const {validReviewCheck,verified}=require('./support-review-check.cjs')
    const ok=validReviewCheck(result)
    log(ok?'synthetic_review_queue_verified':'synthetic_review_queue_unavailable')
    if(view==='review-api'){
     res.setHeader('Content-Type','application/json; charset=utf-8')
     res.setHeader('Cache-Control','no-store')
     res.writeHead(ok?200:503)
     return res.end(JSON.stringify(ok?verified:{state:'unavailable',generationEnabled:false}))
    }
    return page(res,ok?200:503,'Secure review API — development',ok?'<p><strong>Database connection verified.</strong> The restricted review queue accepted a synthetic job, rejected a duplicate, isolated the other tenant and completed the job. All test changes were rolled back. No document data or AI calls were used.</p><p>Document storage, provider execution and publication are not enabled.</p><a href="/admin/review">Retest secure queue</a> <a href="/api/covenant-review/status">View API result</a> <a href="/session">Return</a>':'<p>Review connection unavailable. No AI or document operation was performed.</p><a href="/session">Return</a>')
   }

   if(view==='documents'||view==='documents-write'||view==='documents-upload'||view==='documents-file'){
    const {renderWorkspace}=require('./support-document-workspace.cjs')
    if(view==='documents-upload'){
     if(record.exp<=now()+30000)return page(res,401,'Session expiring','<p>Sign in again before uploading a test PDF.</p><a href="/">Return</a>')
     if(req.headers.origin!==cfg.origin)return page(res,403,'Invalid request','<a href="/admin/documents">Return</a>')
     const {readFixtureUpload}=require('./support-document-upload.cjs')
     let form
     try{form=await readFixtureUpload(req)}catch{return page(res,400,'Test upload rejected','<p>Only the exact downloaded synthetic PDF is accepted. No attachment was stored.</p><a href="/admin/documents">Return</a>')}
     if(!equal(form.csrf,record.documentCsrf)||record.exp<=now()+30000||sessions.get(key)!==record)return page(res,403,'Invalid or expired form','<a href="/admin/documents">Return</a>')
     record.documentCsrf=null
     const result=await documentWorkspace(identity,{action:'upload',category:form.category,bytes:form.bytes})
     if(record.exp<=now()||sessions.get(key)!==record)return denied()
     return result?.created===true?redirect(res,'/admin/documents'):page(res,503,'Test upload unavailable',renderWorkspace(result,null))
    }
    if(view==='documents-write'){
     if(record.exp<=now()+30000)return page(res,401,'Session expiring','<p>Sign in again before creating a synthetic document.</p><a href="/">Return</a>')
     if(req.headers.origin!==cfg.origin)return page(res,403,'Invalid request','<p>The form origin was not verified. Reload the secure document workspace.</p><a href="/admin/documents">Return</a>')
     if(!/^application\/x-www-form-urlencoded(?:;.*)?$/i.test(req.headers['content-type']||''))return page(res,403,'Invalid request','<p>The document form encoding was not accepted.</p><a href="/admin/documents">Return</a>')
     let raw='',size=0
     for await(const chunk of req){size+=chunk.length;if(size>512)return page(res,413,'Request too large','');raw+=chunk.toString('utf8')}
     const f=new URLSearchParams(raw),keys=[...f.keys()]
     if(keys.length!==2||new Set(keys).size!==2||keys.some(k=>!['csrf','category'].includes(k))||!equal(f.get('csrf'),record.documentCsrf))return page(res,403,'Invalid form','<a href="/admin/documents">Return</a>')
     record.documentCsrf=null
     const result=await documentWorkspace(identity,{action:'create',category:f.get('category')})
     if(record.exp<=now()||sessions.get(key)!==record)return denied()
     return result?.created===true?redirect(res,'/admin/documents'):page(res,503,'Fixture unavailable',renderWorkspace(result,null))
    }
    if(view==='documents-file'){
     const match=req.url.match(/^\/admin\/documents\/file\/(synthetic-doc-(?:upload-|scan-)?[a-f0-9-]{36})\/([a-f0-9-]{36})(\?download=1)?$/)
     if(!match)return page(res,404,'File unavailable','')
     const result=await documentWorkspace(identity,{action:'open',id:match[1],versionId:match[2]})
     if(record.exp<=now()||sessions.get(key)!==record)return denied()
     if(!Buffer.isBuffer(result?.bytes))return page(res,404,'File unavailable','')
     res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',(match[3]?'attachment':'inline')+'; filename="synthetic-document.pdf"')
     res.setHeader('Content-Security-Policy',"sandbox; default-src 'none'; frame-ancestors 'none'")
     res.writeHead(200);return res.end(result.bytes)
    }
    const data=await documentWorkspace(identity,{action:'list'})
    if(record.exp<=now()||sessions.get(key)!==record)return denied()
    record.documentCsrf=rand()
    return page(res,data&&!data.unavailable?200:503,'Secure document workspace — development',renderWorkspace(data,record.documentCsrf)+(documentWorkspace.pipelineEnabled?'<p><a href="/admin/document-intelligence">Run integrated document intelligence</a></p>':''),null,true)
   }
   if(view==='roles'){
    let result=null
    try{result=await roleCheck(identity)}catch{}
    if(record.exp<=now()||sessions.get(key)!==record)return denied()
    const {validRoleCheck,renderRoleCheck}=require('./support-role-check.cjs')
    const verified=validRoleCheck(result)
    log(verified?'synthetic_roles_verified':'synthetic_roles_unavailable')
    return page(res,verified?200:503,'Roles &amp; Permissions — development',renderRoleCheck(result))
   }
   if(view==='storage'){
    const result=await storageCheck(identity)
    if(record.exp<=now()||sessions.get(key)!==record)return denied()
    const verified=result?.upload===true&&result?.integrity===true&&result?.overwriteDenied===true&&result?.privateRead===true&&result?.syntheticOnly===true
    return page(res,verified?200:503,'Private document storage — development',
     verified?'<p><strong>Private storage verified.</strong> A synthetic PDF was uploaded and downloaded with matching SHA-256; overwrite and anonymous access were denied.</p><p>No real documents, malware scans or AI calls were performed.</p><a href="/session">Return</a>':
     '<p>Private storage test '+(result?'partially verified. Upload: '+(result.upload===true?'passed':'unverified')+'; integrity: '+(result.integrity===true?'passed':'unverified')+'; overwrite denial: '+(result.overwriteDenied===true?'passed':'unverified')+'; anonymous access denial: '+(result.privateRead===true?'passed':'unverified'):'unavailable')+'. No real documents or AI calls were used.</p><a href="/session">Return</a>')
   }
   if(view==='admin')return page(res,200,'Administration Center',renderAdministrationCenter({registryEnabled:!!registryCheck,databaseEnabled:!!databaseInfo})+(roleCheck?'<p><a href="/admin/roles">Roles &amp; Permissions</a></p>':''))
   if(view==='database'){
    const [ops,registry]=await Promise.allSettled([Promise.resolve().then(()=>operationsCheck(identity)),typeof registryCheck==='function'?Promise.resolve().then(()=>registryCheck(identity)):Promise.resolve(null)])
    if(record.exp<=now()||sessions.get(key)!==record){void revokeSession(key,record);return denied()}
    const summary=ops.status==='fulfilled'&&validSummary(ops.value)?ops.value:null
    const registryStatus=typeof registryCheck!=='function'?'disabled':registry.status==='fulfilled'&&Array.isArray(registry.value?.residents)&&Array.isArray(registry.value?.assignments)?'verified':'failed'
    log(summary?'synthetic_database_information_verified':'synthetic_database_information_unavailable')
    return page(res,summary&&registryStatus!=='failed'?200:503,'Database &amp; Integrations',renderDatabaseInfo(databaseInfo,{summary,registryStatus,checkedAt:new Date(now()).toISOString()}))
   }
   if(view==='registry'||view==='registry-write'){
    if(record.exp<=now()+15000)return page(res,401,'Session expiring','<p>Sign in again before making a registry change.</p><a href="/">Return</a>')
    if(view==='registry-write'){
     if(req.headers.origin!==cfg.origin||!/^application\/x-www-form-urlencoded(?:;.*)?$/i.test(req.headers['content-type']||''))return page(res,403,'Invalid request','')
     let raw='',size=0
     for await(const chunk of req){size+=chunk.length;if(size>2048)return page(res,413,'Request too large','');raw+=chunk.toString('utf8')}
     const f=new URLSearchParams(raw),keys=[...f.keys()]
     if(new Set(keys).size!==keys.length||keys.some(k=>!['csrf','action','actor','lot','access'].includes(k))||!equal(f.get('csrf'),record.csrf))return page(res,403,'Invalid form','<a href="/admin/registry">Reload registry</a>')
     record.csrf=null
     const command={action:f.get('action'),actor:f.get('actor'),lot:f.get('lot'),access:f.get('access')}
     if(!validCommand(command))return page(res,400,'Invalid registry command','<a href="/admin/registry">Reload registry</a>')
     if(record.exp<=now()+15000||sessions.get(key)!==record)return denied()
     try{const result=await registryCheck(identity,command);if(result?.updated!==true)return page(res,403,'Registry change denied','<a href="/admin/registry">Reload registry</a>');log('synthetic_registry_change_verified');return redirect(res,'/admin/registry')}
     catch{log('synthetic_registry_change_rejected');return page(res,409,'Registry change not accepted','<p>Check registration status, existing primary designation, or active lot. Refresh before retrying.</p><a href="/admin/registry">Reload registry</a>')}
    }
    try{const data=await registryCheck(identity);if(!data||record.exp<=now()||sessions.get(key)!==record)return denied();record.csrf=rand();return page(res,200,'Resident and lot administration',renderRegistry(data,record.csrf,!!databaseInfo),null,true)}
    catch{return page(res,503,'Registry unavailable','<a href="/session">Return</a>')}
   }
   if(view==='operations'||view==='dashboard'){
    let summary
    try{summary=await operationsCheck(identity)}catch{log('operations_unavailable');return page(res,503,'Development data unavailable','<p>No operational data was returned.</p><a href="/session">Return</a>')}
    if(record.exp<=now()||sessions.get(key)!==record){void revokeSession(key,record);return denied()}
    if(!validSummary(summary)){log('operations_denied');return page(res,403,'Development data denied','<p>No operational data was returned.</p><a href="/session">Return</a>')}
    log('synthetic_operations_read_verified')
    if(view==='dashboard'){
     headers(res,{sameOriginForms:true});res.writeHead(200);return res.end(renderDashboard(summary,{adminEnabled:!!databaseInfo}))
    }
    return page(res,200,'Test HOA operational summary','<p>Synthetic development records only.</p><p>Total active lots: '+summary.totalLots+'</p><p>Contacted lots: '+summary.contactedLots+'</p><p>Not contacted: '+summary.notContactedLots+'</p><a href="/session">Return to session</a>')
   }
   return page(res,200,'Development session active','<p>Test identity and active test HOA membership verified. Access to the other test HOA remains denied.</p><p>No real HOA data or automatic AI generation are available. This short session expires automatically.</p><a href="/session">Recheck session</a> '+(operationsCheck?'<a href="/dashboard">Open development dashboard</a> <a href="/session/operations">View test HOA summary</a> ':'')+(databaseInfo?'<a href="/admin">Administration Center</a> ':'')+(registryCheck?'<a href="/admin/registry">Manage test residents and lots</a> ':'')+(reviewCheck?'<a href="/admin/review">Test secure review API</a> ':'')+(storageCheck?'<a href="/admin/storage">View private storage test</a> ':'')+(roleCheck?'<a href="/admin/roles">Test roles and permissions</a> ':'')+(documentWorkspace?'<a href="/admin/documents">Secure document workspace</a> ':'')+(documentWorkspace?.pipelineEnabled?'<a href="/admin/document-intelligence">Integrated document intelligence</a> ':'')+(claudeCheck?'<a href="/admin/claude-test">Test Claude document intelligence</a> ':'')+'<form method="post" action="/session/logout" style="display:inline"><button>Sign out</button></form>',null,true)
  }catch{void revokeSession(key,record);return denied()}
  finally{record.busy=false}
 }
 async function logout(req,res){
  const sid=readCookie(req,sessionCookie),key=sid&&digest(sid),record=key&&sessions.get(key)
  if(record?.busy)return page(res,429,'Session busy','<p>Complete the current request before signing out.</p><a href="/session">Return</a>')
  res.setHeader('Set-Cookie',cookie(sessionCookie,'',0))
  const revoked=record?await revokeSession(key,record):false
  return page(res,200,'Signed out',revoked?'<p>The local session ended and token revocation was accepted.</p><p>Identity-provider sign-out is separate.</p><a href="/">Return</a>':'<p>No local session remains. Token revocation was not confirmed.</p><a href="/">Return</a>')
 }
 function fail(res,reason){log(reason);return finish(res,false)}
 function finish(res,ok){
  prune(results)
  if(results.size>=MAX_TRANSACTIONS){page(res,503,'Try again','<p>Too many tests in progress.</p>');return}
  const key=rand();results.set(key,{ok,exp:now()+TTL})
  res.setHeader('Set-Cookie',[cookie(txCookie,'',0),cookie(resultCookie,key,300)])
  redirect(res,'/auth/result')
 }
 return async function handle(req,res){
  // Only the intended development origin may initiate or complete a test.
  if(req.headers.host!==new URL(cfg.origin).host){page(res,403,'Invalid host','<p>Use the registered development URL.</p>');return}
  const url=new URL(req.url,cfg.origin)
  if(url.origin!==cfg.origin){page(res,400,'Invalid request','');return}
  if(req.method==='GET'&&url.pathname==='/'){
   return page(res,200,'CommunityPortal Development','<p>Verify secure sign-in with the test account. No HOA records or live AI services are available.</p><form method="post" action="/auth/login"><button>Test ZITADEL sign-in</button></form>'+ (sessionEnabled?'<p>Or test a short server-side session using the same test identity.</p><form method="post" action="/auth/session/login"><button>Test secure session</button></form>':''),cfg.issuer)
  }
  if(sessionEnabled&&req.method==='GET'&&req.url==='/session')return sessionPage(req,res)
  if(sessionEnabled&&documentWorkspace?.pipelineEnabled&&req.url==='/admin/document-intelligence'&&req.method==='GET')return sessionPage(req,res,'document-intelligence')
  if(sessionEnabled&&documentWorkspace?.pipelineEnabled&&req.url==='/admin/document-intelligence'&&req.method==='POST')return sessionPage(req,res,'document-intelligence-run')
  if(sessionEnabled&&claudeCheck&&req.url==='/admin/claude-test'&&req.method==='GET')return sessionPage(req,res,'claude-test')
  if(sessionEnabled&&claudeCheck&&req.url==='/admin/claude-test'&&req.method==='POST')return sessionPage(req,res,'claude-test-run')
  if(sessionEnabled&&typeof documentWorkspace==='function'&&req.url==='/admin/documents'&&req.method==='GET')return sessionPage(req,res,'documents')
  if(sessionEnabled&&typeof documentWorkspace==='function'&&req.url==='/admin/documents'&&req.method==='POST')return sessionPage(req,res,'documents-write')
  if(sessionEnabled&&typeof documentWorkspace==='function'&&req.url==='/admin/documents/upload'&&req.method==='POST')return sessionPage(req,res,'documents-upload')
  if(sessionEnabled&&typeof documentWorkspace==='function'&&req.method==='GET'&&req.url.startsWith('/admin/documents/file/'))return sessionPage(req,res,'documents-file')
  if(sessionEnabled&&typeof roleCheck==='function'&&req.method==='GET'&&req.url==='/admin/roles')return sessionPage(req,res,'roles')
  if(sessionEnabled&&typeof storageCheck==='function'&&req.method==='GET'&&req.url==='/admin/storage')return sessionPage(req,res,'storage')
  if(sessionEnabled&&typeof reviewCheck==='function'&&req.method==='GET'&&req.url==='/admin/review')return sessionPage(req,res,'review')
  if(sessionEnabled&&typeof reviewCheck==='function'&&req.method==='GET'&&req.url==='/api/covenant-review/status')return sessionPage(req,res,'review-api')

  if(sessionEnabled&&typeof operationsCheck==='function'&&req.method==='GET'&&req.url==='/session/operations')return sessionPage(req,res,'operations')
  if(sessionEnabled&&typeof operationsCheck==='function'&&req.method==='GET'&&req.url==='/dashboard')return sessionPage(req,res,'dashboard')
  if(sessionEnabled&&databaseInfo&&req.method==='GET'&&req.url==='/admin')return sessionPage(req,res,'admin')
  if(sessionEnabled&&databaseInfo&&typeof operationsCheck==='function'&&req.method==='GET'&&req.url==='/admin/database')return sessionPage(req,res,'database')
  if(sessionEnabled&&typeof registryCheck==='function'&&req.url==='/admin/registry'&&req.method==='GET')return sessionPage(req,res,'registry')
  if(sessionEnabled&&typeof registryCheck==='function'&&req.url==='/admin/registry'&&req.method==='POST')return sessionPage(req,res,'registry-write')
  if(sessionEnabled&&req.method==='POST'&&req.url==='/session/logout'){
   if(req.headers.origin!==cfg.origin)return page(res,403,'Invalid origin','')
   return logout(req,res)
  }
  if(req.method==='POST'&&(req.url==='/auth/login'||(sessionEnabled&&req.url==='/auth/session/login'))){
   if(req.headers.origin!==cfg.origin){page(res,403,'Invalid origin','');return}
   prune(tx);if(tx.size>=MAX_TRANSACTIONS){page(res,503,'Try again','<p>Too many tests in progress.</p>');return}
   const key=rand(),state=rand(),verifier=rand()
   tx.set(key,{state,verifier,session:req.url==='/auth/session/login',exp:now()+TTL})
   const auth=new URL(cfg.issuer+'/oauth/v2/authorize')
   auth.search=new URLSearchParams({client_id:cfg.client,response_type:'code',redirect_uri:cfg.origin+'/auth/callback',scope:'openid '+cfg.scope,state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',prompt:'login'}).toString()
   res.setHeader('Set-Cookie',cookie(txCookie,key,300))
   return redirect(res,auth.href)
  }
  if(req.method==='GET'&&url.pathname==='/auth/callback'){
   const key=readCookie(req,txCookie),entry=key&&tx.get(key)
   // Never exchange a code without a matching single-use transaction.
   if(!entry||entry.exp<=now())return fail(res,'transaction_missing_or_expired')
   if(url.searchParams.getAll('state').length!==1||!equal(entry.state,url.searchParams.get('state')))return fail(res,'state_mismatch')
   tx.delete(key)
   const code=url.searchParams.get('code')
   if(url.searchParams.has('error'))return fail(res,'provider_denied')
   if(url.searchParams.getAll('code').length!==1||!code||code.length>8192)return fail(res,'code_invalid')
   let stage='token_exchange'
   try{
    const response=await fetchImpl(cfg.issuer+'/oauth/v2/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:new URLSearchParams({grant_type:'authorization_code',client_id:cfg.client,redirect_uri:cfg.origin+'/auth/callback',code,code_verifier:entry.verifier}).toString(),redirect:'error',signal:AbortSignal.timeout(8000)})
    if(!response.ok)return fail(res,'token_http_failure')
    const token=await readJSON(response)
    if(typeof token.access_token!=='string'||!tokenPattern.test(token.access_token)||typeof token.token_type!=='string'||token.token_type.toLowerCase()!=='bearer')return fail(res,'token_response_invalid')
    // Never trust or persist the ID token. The verified access token alone is used for this diagnostic.
    stage='introspection'
    const identity=await verify(token.access_token)
    let ok=identity?.subject===cfg.subject
    if(identity&&!ok)log('subject_mismatch')
    if(ok&&membershipCheck){
     try{ok=await membershipCheck(identity)===true;log(ok?'membership_verified_and_cross_tenant_denied':'membership_rejected')}
     catch{ok=false;log('membership_check_unavailable')}
    }
    if(ok&&entry.session&&sessionEnabled&&issueSession(req,res,identity,token.access_token))return
    // A refused session must not turn into a successful one-shot result.
    if(entry.session)ok=false
    stage='revocation'
    // Revoke the one-shot token; never expose it to the browser or log it.
    const revoked=await fetchImpl(cfg.issuer+'/oauth/v2/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:cfg.client,token:token.access_token,token_type_hint:'access_token'}).toString(),redirect:'error',signal:AbortSignal.timeout(8000)})
    if(!revoked.ok)return fail(res,'revocation_http_failure')
    if(ok)log(membershipCheck?'identity_membership_verified_and_revoked':'verified_and_revoked')
    return finish(res,ok)
   }catch{return fail(res,stage+'_network_or_response_failure')}
  }
  if(req.method==='GET'&&req.url==='/auth/result'){
   const key=readCookie(req,resultCookie),value=key&&results.get(key)
   if(key)results.delete(key)
   res.setHeader('Set-Cookie',cookie(resultCookie,'',0))
   if(!value||value.exp<=now())log('result_missing_or_expired')
   const ok=value&&value.exp>now()&&value.ok
   return page(res,ok?200:400,ok?'Login verification passed':'Login verification not completed',ok?(membershipCheck?'<p>The test identity, active test HOA membership and denial of access to the other test HOA were verified. Token revocation was accepted. No portal session was issued.</p><a href="/">Return</a>':'<p>The registered development test identity and project-scoped access token were verified and revocation was accepted. No portal session was issued.</p><a href="/">Return</a>'):'<p>The test was declined or could not be verified. No portal session was issued.</p><a href="/">Try again</a>')
  }
  page(res,404,'Not available','')
 }
}
module.exports={config,createProbe,checkIntrospectionCredentials}
