// Unmounted HTTPS API adapter. Host must verify bearer tokens, role/tenant
// membership and entitlements; provide a distributed rate limiter and secure logs.
const PREFIX='/api/administration-support'
function createSupportHttpHandler({authenticate,verifyMutation,rateLimit,service,allowedOrigin}){
 if([authenticate,verifyMutation,rateLimit,service?.getConfig,service?.saveConfig,service?.getGuide,service?.replaceCredential,service?.removeCredential,service?.testConnection,service?.run].some(f=>typeof f!=='function'))throw Error('Trusted support HTTP dependencies required')
 const origin=new URL(allowedOrigin)
 if(origin.protocol!=='https:'||origin.origin!==allowedOrigin||origin.username||origin.password)throw Error('Explicit HTTPS origin required')
 function reply(res,status,value){res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value))}
 async function read(req,keys){
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw Error()
  const parts=[];let size=0
  for await(const part of req){const b=Buffer.from(part);size+=b.length;if(size>8192)throw Error();parts.push(b)}
  const value=JSON.parse(Buffer.concat(parts).toString('utf8'))
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k)))throw Error()
  return value
 }
 const posts=Object.freeze({
  '/config':{method:'saveConfig',keys:['settings','expectedVersion']},
  '/credential':{method:'replaceCredential',keys:['provider','apiKey']},
  '/credential/remove':{method:'removeCredential',keys:['provider']},
  '/connection':{method:'testConnection',keys:['expectedVersion']},
  '/run':{method:'run',keys:['topic','approvedProvider','expectedVersion']}
 })
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('Vary','Origin');res.setHeader('X-Content-Type-Options','nosniff')
  if(req.headers.origin!==allowedOrigin)return reply(res,403,{error:'Origin not allowed'})
  res.setHeader('Access-Control-Allow-Origin',allowedOrigin)
  if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, X-Portal-Tenant, X-Portal-Support');res.statusCode=204;return res.end()}
  try{
   const url=new URL(req.url,'http://localhost')
   if(!url.pathname.startsWith(PREFIX+'/'))return reply(res,404,{error:'Unknown support endpoint'})
   const path=url.pathname.slice(PREFIX.length)
   if(typeof req.headers.authorization!=='string'||!req.headers.authorization.startsWith('Bearer ')||!req.headers.authorization.slice(7))return reply(res,401,{error:'Secure portal session required'})
   const identity=await authenticate(req)
   if(!identity?.actor||typeof identity.tenantId!=='string'||!identity.tenantId)return reply(res,401,{error:'Secure portal session required'})
   const {actor,tenantId}=identity
   if(!await rateLimit({actor,tenantId,path,method:req.method}))return reply(res,429,{error:'Support request limit reached'})
   if(req.method==='GET'&&path==='/config'&&!url.search)return reply(res,200,await service.getConfig({actor,tenantId}))
   if(req.method==='GET'&&path==='/guide'&&[...url.searchParams.keys()].length===1&&url.searchParams.has('topic'))return reply(res,200,await service.getGuide({actor,tenantId,topic:url.searchParams.get('topic')}))
   if(req.method!=='POST'||url.search||!Object.hasOwn(posts,path))return reply(res,404,{error:'Unknown support endpoint'})
   if(req.headers['x-portal-support']!=='1'||!await verifyMutation(req,identity))return reply(res,403,{error:'Support mutation not authorized'})
   const {method,keys}=posts[path]
   const data=await read(req,keys)
   return reply(res,200,await service[method]({...data,actor,tenantId}))
  }catch{
   // Never include exception text, raw request body, headers, credentials, or upstream errors.
   return reply(res,409,{error:'Support request unavailable. Check authorization, configuration, budget and connection.'})
  }
 }
}
module.exports={createSupportHttpHandler}
