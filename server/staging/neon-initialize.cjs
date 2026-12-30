const {initialize}=require('./initialize.cjs')
const {DEV_DB}=require('./connection.cjs')

const API='https://console.neon.tech/api/v2'
const OWNER='neondb_owner'
const validId=(value,prefix='')=>typeof value==='string'&&value.startsWith(prefix)&&/^[a-z0-9][a-z0-9-]{2,127}$/.test(value)
const validHost=host=>typeof host==='string'&&/^ep-[a-z0-9.-]+\.neon\.tech$/.test(host)&&!host.includes('-pooler')
class SetupError extends Error{}
const stop=message=>{throw new SetupError(message)}
function one(list,predicate,message){
  const matches=Array.isArray(list)?list.filter(predicate):[]
  if(matches.length!==1)stop(message)
  return matches[0]
}
function neonReader(key,fetcher){
  return async(path,params={})=>{
    const url=new URL(API+path)
    for(const [k,v] of Object.entries(params))url.searchParams.set(k,v)
    let response
    try{
      response=await fetcher(url,{method:'GET',headers:{Accept:'application/json',Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(20000)})
    }catch{stop('Could not reach Neon management API. Check integration connectivity.')}
    if(!response.ok){
      if(response.status===401||response.status===403)stop('Neon integration key rejected or lacks access to this project.')
      if(response.status===404)stop('Neon project or development resource not found. Check the integration.')
      if(response.status===429)stop('Neon API rate limit reached. Try again later.')
      stop('Neon management API request failed. No response details printed.')
    }
    try{return await response.json()}catch{stop('Unexpected Neon API response.')}
  }
}
async function discoverDevelopment(env,fetcher=fetch){
  if(env.PORTAL_DB_ENV!=='development'||env.PORTAL_CONFIRM_DEVELOPMENT_MIGRATION!==DEV_DB)stop('Development-only confirmation required.')
  if(!validId(env.NEON_PROJECT_ID))stop('NEON_PROJECT_ID variable missing or invalid. Confirm Neon GitHub integration.')
  if(typeof env.NEON_API_KEY!=='string'||!env.NEON_API_KEY.trim())stop('NEON_API_KEY secret missing. Confirm Neon GitHub integration.')
  const projectId=env.NEON_PROJECT_ID
  const get=neonReader(env.NEON_API_KEY,fetcher)
  const prefix='/projects/'+projectId
  const project=(await get(prefix)).project
  if(project?.id!==projectId||project?.name?.toLowerCase()!=='communityportal')stop('The connected Neon project is not CommunityPortal.')
  const branches=await get(prefix+'/branches',{limit:'100'})
  if(branches.pagination?.next)stop('Too many branches to verify this development target safely.')
  const production=one(branches.branches,b=>b.name==='production','Expected one production branch.')
  const development=one(branches.branches,b=>b.name==='development','Expected one existing development branch.')
  if(!validId(production.id,'br-')||!validId(development.id,'br-')||production.id===development.id||development.parent_id!==production.id||development.default===true||development.primary===true)stop('Development branch is not a non-default child of production.')
  if((production.project_id&&production.project_id!==projectId)||(development.project_id&&development.project_id!==projectId))stop('Unexpected Neon branch project.')
  const branchPath=prefix+'/branches/'+development.id
  const dbs=await get(branchPath+'/databases')
  one(dbs.databases,d=>d.name===DEV_DB,'Development database not found. Create communityportal_dev on the development branch only.')
  const endpoints=await get(branchPath+'/endpoints')
  const endpoint=one(endpoints.endpoints,e=>e.type==='read_write'&&e.branch_id===development.id,'Expected one read-write endpoint on development.')
  if(!validId(endpoint.id,'ep-')||!validHost(endpoint.host))stop('Development endpoint is not a valid direct Neon hostname.')
  const result=await get(prefix+'/connection_uri',{branch_id:development.id,endpoint_id:endpoint.id,database_name:DEV_DB,role_name:OWNER,pooled:'false'})
  let uri
  try{uri=new URL(result.uri)}catch{stop('Neon returned an invalid connection URI.')}
  if(!['postgres:','postgresql:'].includes(uri.protocol)||uri.hostname!==endpoint.host||uri.pathname!=='/'+DEV_DB||uri.username!==OWNER||!uri.password)stop('Neon connection URI failed independent development endpoint verification.')
  return {PORTAL_DB_ENV:'development',PORTAL_CONFIRM_DEVELOPMENT_MIGRATION:DEV_DB,PORTAL_EXPECTED_DB_HOST:endpoint.host,PORTAL_MIGRATION_DATABASE_URL:uri.toString(),PORTAL_RUNTIME_PASSWORD:env.PORTAL_RUNTIME_PASSWORD}
}
async function run(env=process.env,{fetcher=fetch,init=initialize,log=console.log}={}){
  let resolved
  try{
    resolved=await discoverDevelopment(env,fetcher)
    log('Neon integration resolved the existing development branch and database.')
    // Non-secret host only, independently verified, so Render can use it later.
    log('Verified development hostname: '+resolved.PORTAL_EXPECTED_DB_HOST)
    // Do not pass the management API key or project ID to the PostgreSQL initializer.
    return await init(resolved,{log})
  }catch(error){
    return {ok:false,stage:'Neon integration lookup',reason:error instanceof SetupError?error.message:'Unexpected failure; no credentials or API response details printed.'}
  }
}
if(require.main===module)run().then(result=>{
  if(!result.ok){
    console.error(result.stage+': '+result.reason)
    if(result.stage==='Restricted runtime verification')console.error('Schema migration completed, but runtime verification failed. Do not deploy.')
    process.exitCode=1
  }
}).catch(()=>{console.error('Unexpected integration failure. No credentials printed.');process.exitCode=1})
module.exports={discoverDevelopment,run}
