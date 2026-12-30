// Isolated one-shot login diagnostic. Never creates a portal session or reads HOA data.
const {randomBytes,createHash,timingSafeEqual}=require('node:crypto')
const {createIntrospectionVerifier,tokenPattern}=require('../security/token-introspection.cjs')
const rand=()=>randomBytes(32).toString('base64url')
const idPattern=/^[A-Za-z0-9_-]{43}$/
const TTL=5*60*1000, MAX_TRANSACTIONS=32
const txCookie='__Host-portal-probe', resultCookie='__Host-portal-probe-result'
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
 return {issuer,origin,project,api,client,subject,secret:env.PORTAL_SUPPORT_INTROSPECTION_SECRET,scope:'urn:zitadel:iam:org:project:id:'+project+':aud'}
}
async function readJSON(response){
 if(!response.ok||!response.body||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))throw Error('Token response rejected')
 const reader=response.body.getReader();let total=0;const chunks=[]
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>65536)throw Error('Response too large');chunks.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
function headers(res){
 res.setHeader('Content-Type','text/html; charset=utf-8')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Content-Security-Policy',"default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; style-src 'unsafe-inline'")
}
function page(res,status,title,body,loginIssuer=null){
 headers(res)
 if(loginIssuer){
  res.setHeader('Referrer-Policy','same-origin')
  res.setHeader('Content-Security-Policy',"default-src 'none'; form-action 'self' "+loginIssuer+"; base-uri 'none'; frame-ancestors 'none'; style-src 'unsafe-inline'")
 }
 res.writeHead(status)
 res.end('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+title+'</title><style>body{margin:0;background:#f5f2eb;color:#173528;font:16px system-ui}main{max-width:580px;margin:12vh auto;padding:32px;background:#fff;border:1px solid #d5d9d5;border-radius:14px}h1{font:700 30px Georgia,serif}button,a{color:#fff;background:#173528;padding:12px 18px;border:0;border-radius:8px;display:inline-block;text-decoration:none;font:inherit;cursor:pointer}p{line-height:1.5}</style><main><h1>'+title+'</h1>'+body+'</main></html>')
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
function createProbe(cfg,{fetchImpl=fetch,now=Date.now,membershipCheck=null,logger=code=>console.info("CommunityPortal auth probe: "+code)}={}){
 // Only fixed stage labels; no request data, IDs, provider messages or tokens.
 const log=code=>{try{logger(code)}catch{}}
 const tx=new Map(),results=new Map()
 const verify=makeVerifier(cfg,fetchImpl,now,log)
 function prune(m){for(const [k,v] of m)if(v.exp<=now())m.delete(k)}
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
   return page(res,200,'CommunityPortal Development','<p>Verify secure sign-in with the test account. No HOA records or live AI services are available.</p><form method="post" action="/auth/login"><button>Test ZITADEL sign-in</button></form>',cfg.issuer)
  }
  if(req.method==='POST'&&req.url==='/auth/login'){
   if(req.headers.origin!==cfg.origin){page(res,403,'Invalid origin','');return}
   prune(tx);if(tx.size>=MAX_TRANSACTIONS){page(res,503,'Try again','<p>Too many tests in progress.</p>');return}
   const key=rand(),state=rand(),verifier=rand()
   tx.set(key,{state,verifier,exp:now()+TTL})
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
