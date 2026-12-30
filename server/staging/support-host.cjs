// Development-only composition of reviewed support adapters. No default live spend.
const http=require('node:http')
const {createTenantAccess,tenantPattern}=require('../security/tenant-access.cjs')
const {createMembershipRepository}=require('../data/membership-repository.cjs')
const {createTenantModuleService}=require('../config/module-policy.cjs')
const {createSupportPostgres}=require('../data/support-postgres.cjs')
const {createSupportSecretStore}=require('../ai/support-secret-store.cjs')
const {createSupportModule}=require('../ai/support-module.cjs')
const {createSupportHttpHandler}=require('../ai/support-http.cjs')
const {validModelId}=require('../ai/model-availability.cjs')
const MAX_REQUEST_BYTES=32768,MAX_INPUT_CHARS=16000
const positive=v=>Number.isSafeInteger(v)&&v>0&&v<=2147483647
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))
function parsePolicy(raw){
 if(typeof raw!=='string'||raw.length>16384)throw Error('Missing development support policy')
 const p=JSON.parse(raw)
 if(!exact(p,['tenants','model','quote'])||!validModelId(p.model)||!Array.isArray(p.tenants)||p.tenants.length<1||p.tenants.length>20)throw Error('Invalid development support policy')
 const tenants=new Map()
 for(const row of p.tenants){
  if(!exact(row,['id','enabled','monthlyCapCents'])||typeof row.id!=='string'||!tenantPattern.test(row.id)||tenants.has(row.id)||typeof row.enabled!=='boolean'||!positive(row.monthlyCapCents))throw Error('Invalid tenant approval')
  tenants.set(row.id,Object.freeze({...row}))
 }
 if(p.quote!==null&&(!exact(p.quote,['maxCents','expiresAt'])||!positive(p.quote.maxCents)||!Number.isSafeInteger(p.quote.expiresAt)))throw Error('Invalid approved quote')
 return {tenants,model:p.model,quote:p.quote&&Object.freeze({...p.quote})}
}
function createQuote(policy,enabled,now=Date.now){
 return async ({provider,model,billing,maxOutputTokens,inputCharacters})=>{
  const q=policy.quote
  if(!enabled||provider!=='grok'||model!==policy.model||billing!=='byok'||!q||q.expiresAt<=now()||!positive(q.maxCents)||!Number.isInteger(maxOutputTokens)||maxOutputTokens<256||maxOutputTokens>2048||!Number.isInteger(inputCharacters)||inputCharacters<1||inputCharacters>MAX_INPUT_CHARS)return null
  return q.maxCents
 }
}
// Restrict network access to the approved xAI model metadata and Responses
// resource. Guard the complete outgoing body and do not follow redirects.
function createGrokFetch({model,allowGeneration,quoteMaxCents,fetchImpl=fetch}){
 if(!validModelId(model)||typeof quoteMaxCents!=='function')throw Error('Invalid provider configuration')
 return async (url,opts)=>{
  const metadata=url==='https://api.x.ai/v1/models/'+encodeURIComponent(model)&&opts?.method==='GET'&&opts.body===undefined
  const generation=url==='https://api.x.ai/v1/responses'&&opts?.method==='POST'
  if(!metadata&&!generation)throw Error('Support upstream blocked')
  if(generation){
   if(!allowGeneration||typeof opts.body!=='string'||Buffer.byteLength(opts.body)>MAX_REQUEST_BYTES)throw Error('Support generation blocked')
   const b=JSON.parse(opts.body)
   if(!exact(b,['model','input','max_output_tokens','store'])||b.model!==model||b.store!==false||!Array.isArray(b.input)||b.input.length!==2||
     !b.input.every((m,i)=>exact(m,['role','content'])&&m.role===(i===0?'system':'user')&&typeof m.content==='string')||
     !await quoteMaxCents({provider:'grok',model,billing:'byok',maxOutputTokens:b.max_output_tokens,inputCharacters:b.input[1].content.length}))throw Error('Unapproved provider request')
  }
  const r=await fetchImpl(url,{...opts,redirect:'error',signal:AbortSignal.timeout(metadata?10000:90000)})
  if(!r.ok){await r.body?.cancel().catch(()=>{});return {ok:false,status:r.status}}
  if(!r.body||!/^application\/json(?:;|$)/i.test(r.headers.get('content-type')||''))throw Error('Invalid support response')
  const reader=r.body.getReader(),parts=[];let size=0
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>262144)throw Error('Support response too large');parts.push(Buffer.from(value))}}
  finally{await reader.cancel().catch(()=>{})}
  const b=JSON.parse(Buffer.concat(parts).toString('utf8'))
  if(metadata)return {ok:true,json:async()=>({id:b.id})}
  const usage={}
  for(const k of ['input_tokens','output_tokens','total_tokens','prompt_tokens','completion_tokens','reasoning_tokens'])if(Number.isSafeInteger(b.usage?.[k])&&b.usage[k]>=0&&b.usage[k]<=2147483647)usage[k]=b.usage[k]
  return {ok:true,json:async()=>({status:b.status,model,usage,output:b.output})}
 }
}
// Shared database rate limiter, one row per tenant, no actor/IP/token stored.
function createTenantRateLimit(pool,{limit=12}={}){
 if(typeof pool?.connect!=='function'||!Number.isInteger(limit)||limit<1||limit>60)throw Error('Invalid rate limiter')
 return async tenantId=>{
  if(typeof tenantId!=='string'||!tenantPattern.test(tenantId))return false
  let c,discard=false
  try{
   c=await pool.connect();await c.query('BEGIN')
   await c.query("SELECT set_config('portal.tenant_id',$1,true)",[tenantId])
   const result=await c.query(`INSERT INTO public.communityportal_support_rate (tenant_id,window_start,request_count)
     VALUES ($1,date_trunc('minute',clock_timestamp()),1) ON CONFLICT (tenant_id) DO UPDATE SET
     window_start=GREATEST(communityportal_support_rate.window_start,EXCLUDED.window_start),
     request_count=CASE WHEN EXCLUDED.window_start>communityportal_support_rate.window_start THEN 1 ELSE communityportal_support_rate.request_count+1 END
     WHERE EXCLUDED.window_start>communityportal_support_rate.window_start OR communityportal_support_rate.request_count<$2
     RETURNING request_count`,[tenantId,limit])
   await c.query('COMMIT');return result.rows.length===1
  }catch{if(c)try{await c.query('ROLLBACK')}catch{discard=true}return false}
  finally{if(c)c.release(discard?true:undefined)}
 }
}
function createSupportHost({identityPool,supportPool,policy,allowedOrigin,masterKey,verifyAccessToken,allowGeneration=false,fetchImpl=fetch,now=Date.now}){
 const access=createTenantAccess({verifyAccessToken,findMembership:createMembershipRepository(identityPool),allowedOrigin,now})
 const modulePolicy=createTenantModuleService({
  authorize:access.authorize,
  loadEntitlements:async id=>policy.tenants.has(id)?['support']:[],
  repositoryForTenant:async id=>({getSettings:async()=>({settings:{support:policy.tenants.get(id)?.enabled===true,ai:false}})})
 })
 const quoteMaxCents=createQuote(policy,allowGeneration,now)
 const persistence=createSupportPostgres({pool:supportPool,quoteMaxCents})
 const secretStore=createSupportSecretStore({masterKey,repository:persistence.credentialRepository})
 const limiter=createTenantRateLimit(supportPool)
 const service=createSupportModule({
  authorize:modulePolicy.authorizeAction,
  loadPolicy:async id=>{const p=policy.tenants.get(id);return p?{supportMaxMonthlyBudgetCents:p.monthlyCapCents,supportProviders:{grok:{models:[policy.model],billing:['byok']}}}:null},
  repositoryForTenant:persistence.repositoryForTenant,secretStore,reserveBudget:persistence.reserveBudget,recordUsage:persistence.recordUsage,
  fetchImpl:createGrokFetch({model:policy.model,allowGeneration,quoteMaxCents,fetchImpl})
 })
 // The existing support mutation adapter checks CSRF marker and request identity.
 // All actions also require the operator-approved development tenant.
 const exposedService={...service, getConfig:async ctx=>{
  const config=await service.getConfig(ctx)
  const generationEnabled=policy.tenants.get(ctx.tenantId)?.enabled===true &&
    !!await quoteMaxCents({provider:'grok',model:policy.model,billing:'byok',maxOutputTokens:2048,inputCharacters:MAX_INPUT_CHARS})
  return {...config,generationEnabled}
 }}
 const handler=createSupportHttpHandler({allowedOrigin,service:exposedService,
  authenticate:async req=>policy.tenants.has(req.headers['x-portal-tenant'])?access.authenticate(req):null,
  verifyMutation:access.verifyMutation,
  rateLimit:async ctx=>await modulePolicy.authorizeAction({...ctx,action:'support.configure'})&&await limiter(ctx.tenantId)
 })
 return createServer({handler,allowedOrigin})
}
const routes=new Set(['/config','/guide','/credential','/credential/remove','/connection','/run'])
function createServer({handler,allowedOrigin,maxInflight=8,now=Date.now}){
 let inflight=0,windowStart=now(),requests=0
 const server=http.createServer({maxHeaderSize:16384},async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff')
  function send(status,error){res.setHeader('Content-Type','application/json');res.statusCode=status;res.end(JSON.stringify({status:error}))}
  if(req.url==='/health'&&req.method==='GET')return send(200,'ok')
  const prefix='/api/administration-support'
  const path=req.url?.split('?')[0]?.slice(prefix.length)
  if(!req.url?.startsWith(prefix+'/')||!routes.has(path))return send(404,'not_found')
  if(req.headers.origin!==allowedOrigin)return send(403,'origin_not_allowed')
  if(!['GET','POST','OPTIONS'].includes(req.method))return send(405,'method_not_allowed')
  if(req.method==='OPTIONS')return handler(req,res)
  if(req.method==='POST'&&Number(req.headers['content-length'])>8192)return send(413,'request_too_large')
  if(now()-windowStart>=60000){windowStart=now();requests=0}
  // Pre-auth process-local load shedding; the hosting edge must also rate limit.
  if(inflight>=maxInflight||requests>=120)return send(429,'request_limit')
  requests++;inflight++
  try{await handler(req,res)}catch{if(!res.headersSent)send(503,'unavailable');else res.destroy()}
  finally{inflight--}
 })
 server.requestTimeout=15000;server.headersTimeout=10000;server.keepAliveTimeout=5000
 server.maxRequestsPerSocket=100
 return server
}
module.exports={parsePolicy,createQuote,createGrokFetch,createTenantRateLimit,createSupportHost,createServer}
