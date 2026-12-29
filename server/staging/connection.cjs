const {Pool}=require('pg')
const DEV_DB='communityportal_dev'
const RUNTIME_ROLE='communityportal_dev_runtime'
function connectionOptions(env,key,{runtime=false}={}) {
  if(env.PORTAL_DB_ENV!=='development')throw Error('Development environment confirmation required')
  let url
  try {url=new URL(env[key])} catch {throw Error('Missing or invalid database URL')}
  if(!['postgres:','postgresql:'].includes(url.protocol)||!url.hostname||url.hostname!==env.PORTAL_EXPECTED_DB_HOST||
      url.pathname!==`/${DEV_DB}`||!url.username||!url.password||url.hash|| (url.port&&url.port!=='5432'))throw Error('Connection must target the explicit development host and database')
  if(runtime&&decodeURIComponent(url.username)!==RUNTIME_ROLE)throw Error('Restricted runtime role required')
  const sslmode=url.searchParams.get('sslmode')
  if(sslmode&&!['require','verify-ca','verify-full'].includes(sslmode))throw Error('Verified TLS required')
  if([...url.searchParams.keys()].some(k=>!['sslmode','channel_binding'].includes(k)))throw Error('Unexpected database URL option')
  const binding=url.searchParams.get('channel_binding');if(binding&&!['require','prefer'].includes(binding))throw Error('Insecure channel binding option')
  if(url.searchParams.getAll('sslmode').length>1||url.searchParams.getAll('channel_binding').length>1)throw Error('Duplicate connection option')
  // Use explicit verified TLS, never URL options that overwrite the SSL object or certificates.
  const username=decodeURIComponent(url.username),password=decodeURIComponent(url.password)
  return {host:url.hostname,port:5432,database:DEV_DB,user:username,password,
    ssl:{rejectUnauthorized:true},enableChannelBinding:true,connectionTimeoutMillis:10000,max:2,
    statement_timeout:15000,query_timeout:20000,idleTimeoutMillis:5000,application_name:'communityportal-development-check'}
}
function makePool(env,key,options){return new Pool(connectionOptions(env,key,options))}
async function verifyDatabase(client){
  const q=await client.query('SELECT current_database() AS db,current_user AS role')
  if(q.rows[0]?.db!==DEV_DB)throw Error('Wrong database')
  return q.rows[0].role
}
async function verifyRestrictedRole(client){
  const r=await client.query(`SELECT r.rolname,r.rolsuper,r.rolbypassrls,r.rolcreaterole,r.rolcreatedb,r.rolreplication,r.rolcanlogin,
    EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) AS has_membership FROM pg_roles r WHERE r.rolname=current_user`)
  const role=r.rows[0];if(!role||role.rolname!==RUNTIME_ROLE||role.rolsuper||role.rolbypassrls||role.rolcreaterole||role.rolcreatedb||role.rolreplication||!role.rolcanlogin||role.has_membership)throw Error('Runtime role not restricted')
  const result=await client.query(`SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity,pg_get_userbyid(c.relowner) AS owner
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('communityportal_ai_settings','communityportal_ai_reports')`)
  if(result.rows.length!==2||result.rows.some(r=>!r.relrowsecurity||!r.relforcerowsecurity||r.owner===RUNTIME_ROLE))throw Error('RLS or table ownership not ready')
  const grants=await client.query(`SELECT has_schema_privilege(current_user,'public','CREATE') AS schema_create,
    has_table_privilege(current_user,'public.communityportal_ai_settings','TRUNCATE') AS truncate_settings,
    has_table_privilege(current_user,'public.communityportal_ai_reports','TRUNCATE') AS truncate_reports,
    has_table_privilege(current_user,'public.communityportal_ai_settings','DELETE') AS delete_settings,
    has_table_privilege(current_user,'public.communityportal_ai_reports','DELETE') AS delete_reports`)
  if(Object.values(grants.rows[0]||{}).some(Boolean))throw Error('Excess runtime privileges')
}
module.exports={DEV_DB,RUNTIME_ROLE,connectionOptions,makePool,verifyDatabase,verifyRestrictedRole}
