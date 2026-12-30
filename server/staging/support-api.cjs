// Separate development-only service. Run from repository root:
// npm ci --prefix server/staging && node server/staging/support-api.cjs
const {Pool}=require('pg')
const {connectionOptions,DEV_DB}=require('./connection.cjs')
const {parsePolicy,createSupportHost}=require('./support-host.cjs')
const {createIntrospectionVerifier}=require('../security/token-introspection.cjs')
const IDENTITY_ROLE='communityportal_dev_identity_reader'
const SUPPORT_ROLE='communityportal_dev_support_runtime'
const tables={
 [IDENTITY_ROLE]:{
  communityportal_tenants:['SELECT'],communityportal_memberships:['SELECT']
 },
 [SUPPORT_ROLE]:{
  communityportal_support_settings:['SELECT','INSERT','UPDATE'],
  communityportal_support_credentials:['SELECT','INSERT','UPDATE','DELETE'],
  communityportal_support_reports:['INSERT'],
  communityportal_support_usage:['SELECT','INSERT'],
  communityportal_support_rate:['SELECT','INSERT','UPDATE']
 }
}
function parseConfig(env,{fetchImpl=fetch}={}){
 if(env.PORTAL_SUPPORT_DEV_ONLY!=='yes'||env.PORTAL_DB_ENV!=='development'||env.PORTAL_MIGRATION_DATABASE_URL||env.PORTAL_RUNTIME_PASSWORD||env.PORTAL_CONFIRM_DEVELOPMENT_MIGRATION||env.XAI_API_KEY)throw Error('Development-only support configuration required')
 const identityOptions=connectionOptions(env,'PORTAL_SUPPORT_IDENTITY_DATABASE_URL')
 const supportOptions=connectionOptions(env,'PORTAL_SUPPORT_DATABASE_URL')
 if(identityOptions.user!==IDENTITY_ROLE||supportOptions.user!==SUPPORT_ROLE)throw Error('Dedicated restricted database roles required')
 const allowedOrigin=env.PORTAL_SUPPORT_ALLOWED_ORIGIN
 const u=new URL(allowedOrigin)
 if(u.protocol!=='https:'||u.origin!==allowedOrigin||u.origin==='https://tbaggett1222.github.io')throw Error('Separate HTTPS development frontend required')
 const key=env.PORTAL_SUPPORT_MASTER_KEY||''
 if(!/^[A-Za-z0-9+/]{43}=$/.test(key))throw Error('Support encryption key required')
 const masterKey=Buffer.from(key,'base64')
 if(masterKey.length!==32||masterKey.toString('base64')!==key)throw Error('Invalid support encryption key')
 const policy=parsePolicy(env.PORTAL_SUPPORT_DEV_POLICY)
 const allowGeneration=env.PORTAL_SUPPORT_GENERATION_ENABLED==='yes'
 if(env.PORTAL_SUPPORT_GENERATION_ENABLED!==undefined&&!['yes','no'].includes(env.PORTAL_SUPPORT_GENERATION_ENABLED))throw Error('Invalid generation flag')
 if(allowGeneration&&(!policy.quote||policy.quote.expiresAt<=Date.now()))throw Error('Unexpired reviewed quote required')
 // Preserve the original provider contract unless ZITADEL is explicitly selected.
 const provider=env.PORTAL_SUPPORT_IDENTITY_PROVIDER??'generic'
 let requiredScope='portal.access'
 if(provider==='zitadel'){
  const issuer=env.PORTAL_SUPPORT_TOKEN_ISSUER
  const audience=env.PORTAL_SUPPORT_TOKEN_AUDIENCE
  const apiClient=env.PORTAL_SUPPORT_INTROSPECTION_CLIENT_ID
  const webClient=env.PORTAL_SUPPORT_TOKEN_CLIENT_ID
  const u=new URL(issuer)
  if(u.origin!==issuer||u.protocol!=='https:'||
     env.PORTAL_SUPPORT_INTROSPECTION_URL!==issuer+'/oauth/v2/introspect'||
     typeof audience!=='string'||!/^[0-9]{1,32}$/.test(audience)||
     ![apiClient,webClient].every(v=>typeof v==='string'&&/^[A-Za-z0-9._@-]{1,255}$/.test(v))||
     new Set([audience,apiClient,webClient]).size!==3)throw Error('Invalid ZITADEL project or client configuration')
  requiredScope='urn:zitadel:iam:org:project:id:'+audience+':aud'
 }else if(provider!=='generic')throw Error('Unsupported identity provider')
 const verifyAccessToken=createIntrospectionVerifier({
  endpoint:env.PORTAL_SUPPORT_INTROSPECTION_URL,issuer:env.PORTAL_SUPPORT_TOKEN_ISSUER,audience:env.PORTAL_SUPPORT_TOKEN_AUDIENCE,
  clientId:env.PORTAL_SUPPORT_INTROSPECTION_CLIENT_ID,clientSecret:env.PORTAL_SUPPORT_INTROSPECTION_SECRET,
  expectedTokenClientId:env.PORTAL_SUPPORT_TOKEN_CLIENT_ID,requiredScope,fetchImpl
 })
 const port=Number(env.PORT||10000)
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid service port')
 return {identityOptions,supportOptions,allowedOrigin,masterKey,policy,allowGeneration,verifyAccessToken,port}
}
async function verifyPool(pool,role){
 if(!Object.hasOwn(tables,role))throw Error('Unknown runtime role')
 const c=await pool.connect()
 try{
  const who=(await c.query(`SELECT current_database() AS db,current_user AS role,r.rolsuper,r.rolbypassrls,r.rolcreaterole,r.rolcreatedb,r.rolreplication,r.rolcanlogin,
   EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) AS has_membership,
   has_schema_privilege(current_user,'public','CREATE') AS schema_create FROM pg_roles r WHERE r.rolname=current_user`)).rows[0]
  if(!who||who.db!==DEV_DB||who.role!==role||who.rolcanlogin!==true||['rolsuper','rolbypassrls','rolcreaterole','rolcreatedb','rolreplication','has_membership','schema_create'].some(k=>who[k]!==false))throw Error('Database role not restricted')
  for(const [table,allowed] of Object.entries(tables[role])){
   const qualified='public.'+table
   const row=(await c.query(`SELECT c.relrowsecurity,c.relforcerowsecurity,pg_get_userbyid(c.relowner) AS owner
     FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=$1`,[table])).rows[0]
   if(!row||row.relrowsecurity!==true||row.relforcerowsecurity!==true||row.owner===role)throw Error('Required RLS missing')
   for(const privilege of ['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']){
    const grant=(await c.query('SELECT has_table_privilege(current_user,$1,$2) AS granted',[qualified,privilege])).rows[0]?.granted
    if(grant!==allowed.includes(privilege))throw Error('Unexpected table privileges')
    if(!allowed.includes(privilege)&&['SELECT','INSERT','UPDATE','REFERENCES'].includes(privilege)&&!(table==='communityportal_support_usage'&&privilege==='UPDATE')){
     const columnGrant=(await c.query('SELECT has_any_column_privilege(current_user,$1,$2) AS granted',[qualified,privilege])).rows[0]?.granted
     if(columnGrant!==false)throw Error('Unexpected column privileges')
    }
   }
   // The ledger may finalize a reservation, but may not rewrite amounts or scope.
   if(table==='communityportal_support_usage'){
    for(const column of ['tenant_id','reservation_id','budget_month','provider','model','billing','reserved_cents','status','usage','created_at','finalized_at']){
     const grant=(await c.query("SELECT has_column_privilege(current_user,$1,$2,'UPDATE') AS granted",[qualified,column])).rows[0]?.granted
     if(grant!==['status','usage','finalized_at'].includes(column))throw Error('Unexpected usage permissions')
    }
   }
  }
  // Prevent cross-use of the other pool's tables.
  const other=role===IDENTITY_ROLE?SUPPORT_ROLE:IDENTITY_ROLE
  for(const table of Object.keys(tables[other])){
   const grants=(await c.query("SELECT has_table_privilege(current_user,$1,'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') AS granted,has_any_column_privilege(current_user,$1,'SELECT, INSERT, UPDATE, REFERENCES') AS column_granted",['public.'+table])).rows[0]
   if(!grants||grants.granted!==false||grants.column_granted!==false)throw Error('Cross-role privilege')
  }
 }finally{c.release()}
}
async function start(env=process.env){
 const cfg=parseConfig(env)
 const identityPool=new Pool({...cfg.identityOptions,max:4,application_name:'communityportal-support-identity-dev'})
 const supportPool=new Pool({...cfg.supportOptions,max:4,application_name:'communityportal-support-runtime-dev'})
 for(const pool of [identityPool,supportPool])pool.on('error',()=>console.error('Development support database idle connection ended'))
 try{
  await verifyPool(identityPool,IDENTITY_ROLE)
  await verifyPool(supportPool,SUPPORT_ROLE)
  const server=createSupportHost({...cfg,identityPool,supportPool})
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(cfg.port,'0.0.0.0',resolve)})
  console.log('Development support service listening; generation '+(cfg.allowGeneration?'explicitly enabled':'disabled'))
  function stop(){server.close(()=>Promise.allSettled([identityPool.end(),supportPool.end()]).finally(()=>process.exit(0)));setTimeout(()=>process.exit(1),15000).unref()}
  process.once('SIGTERM',stop);process.once('SIGINT',stop)
  return server
 }catch(e){await Promise.allSettled([identityPool.end(),supportPool.end()]);throw e}
}
if(require.main===module)start().catch(()=>{console.error('Development support startup rejected or prerequisites missing. No credentials printed.');process.exitCode=1})
module.exports={parseConfig,verifyPool,start,IDENTITY_ROLE,SUPPORT_ROLE}
