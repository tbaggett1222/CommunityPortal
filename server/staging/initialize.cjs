const {migrate}=require('./migrate.cjs')
const {check}=require('./check.cjs')
const {connectionOptions,RUNTIME_ROLE}=require('./connection.cjs')

// Use the explicitly confirmed owner endpoint only to initialize the development schema.
// The runtime probe uses a distinct restricted role. No URL is printed or persisted.
function runtimeEnvironment(env){
  const config=connectionOptions(env,'PORTAL_MIGRATION_DATABASE_URL')
  if(config.host.includes('-pooler'))throw Error('Direct development host required')
  const password=env.PORTAL_RUNTIME_PASSWORD
  if(typeof password!=='string'||! /^[A-Za-z0-9_-]{32,128}$/.test(password))throw Error('URL-safe runtime password required')
  if(password===config.password)throw Error('Use a distinct runtime password')
  const url=new URL('postgresql://'+config.host+'/communityportal_dev')
  url.username=RUNTIME_ROLE;url.password=password
  url.searchParams.set('sslmode','require');url.searchParams.set('channel_binding','require')
  return {PORTAL_DB_ENV:'development',PORTAL_EXPECTED_DB_HOST:config.host,PORTAL_RUNTIME_DATABASE_URL:url.toString()}
}
async function initialize(env=process.env){
  const runtime=runtimeEnvironment(env)
  await migrate(env)
  await check(runtime)
}
if(require.main===module)initialize().then(()=>console.log('Development schema v1 initialized; restricted-role isolation probe passed and rolled back.')).catch(()=>{console.error('Development initialization or verification failed. Schema may already be applied; check the direct endpoint, credentials and role grants. No credentials printed.');process.exitCode=1})
module.exports={runtimeEnvironment,initialize}
