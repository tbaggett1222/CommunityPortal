const {migrate}=require('./migrate.cjs')
const {check}=require('./check.cjs')
const {connectionOptions,RUNTIME_ROLE,DEV_DB}=require('./connection.cjs')

const CONFIG_MESSAGES=new Map([
  ['Development environment confirmation required','Development environment confirmation missing.'],
  ['Migration confirmation missing','Development migration confirmation missing.'],
  ['Expected development hostname missing or invalid','Set PORTAL_EXPECTED_DB_HOST to the direct hostname only (no scheme, path, or port).'],
  ['Owner URL missing','Set the PORTAL_MIGRATION_DATABASE_URL environment secret.'],
  ['Owner URL invalid','Owner secret must be a plain PostgreSQL URL, not a psql command.'],
  ['Wrong development database','Select communityportal_dev in the development branch Connect window.'],
  ['Host mismatch','The hostname in the owner URL must exactly match PORTAL_EXPECTED_DB_HOST.'],
  ['Missing or invalid database URL','Owner connection URL is missing or malformed.'],
  ['Connection must target the explicit development host and database','Owner URL must contain the intended direct development host, database, role and password.'],
  ['Direct development host required','Turn Connection pooling off in Neon and copy the direct connection.'],
  ['URL-safe runtime password required','Set PORTAL_RUNTIME_PASSWORD to 32–128 random letters, digits, hyphens or underscores, without spaces.'],
  ['Use a distinct runtime password','Generate a runtime password different from the owner password.'],
  ['Verified TLS required','Use a TLS-enabled connection URL.'],
  ['Unexpected database URL option','Use the standard direct Neon connection URL.'],
  ['Insecure channel binding option','Use the standard secure channel binding option.'],
  ['Duplicate connection option','The connection URL contains duplicate options.'],
  ['Separate migration role required','Use the development owner role for initialization.'],
  ['Wrong database','The server reported an unexpected database; stop and verify the development endpoint.'],
  ['Existing runtime role is not restricted','The existing runtime role has unexpected privileges; review it before proceeding.'],
  ['Migration checksum mismatch','Migration ledger checksum differs; stop and review migration history.'],
  ['Runtime role not restricted','The runtime role has unexpected privileges or memberships.'],
  ['RLS or table ownership not ready','Required AI tables, forced row-level security or ownership checks failed.'],
  ['Excess runtime privileges','Runtime role has unexpected schema or destructive table privileges.'],
  ['Round trip failed','Synthetic settings read/write check failed.'],
  ['Cross-tenant read leak','Synthetic tenant isolation read check failed; stop.'],
  ['Cross-tenant write not denied','Synthetic tenant isolation write check failed; stop.'],
])
const CODE_MESSAGES=new Map([
  ['28P01','Database login rejected the username/password. Check the secret for this stage.'],
  ['28000','Database login or access authorization failed.'],
  ['3D000','Target database does not exist on the selected endpoint.'],
  ['42501','Database permission or row-level security check failed.'],
  ['42704','A required database object or role was not found.'],
  ['42P01','A required table was not found.'],
  ['42710','A database object or role already exists unexpectedly.'],
  ['23505','Unexpected duplicate database entry.'],
  ['57014','Database operation timed out or was canceled.'],
  ['ENOTFOUND','Database hostname could not be resolved.'],
  ['EAI_AGAIN','Temporary DNS resolution failure.'],
  ['ETIMEDOUT','Database network connection timed out.'],
  ['ECONNREFUSED','Database network connection was refused.'],
  ['ECONNRESET','Database connection was reset.'],
  ['CERT_HAS_EXPIRED','TLS certificate validation failed.'],
  ['UNABLE_TO_VERIFY_LEAF_SIGNATURE','TLS certificate validation failed.'],
  ['UNABLE_TO_GET_ISSUER_CERT_LOCALLY','TLS certificate validation failed.'],
  ['ERR_TLS_CERT_ALTNAME_INVALID','TLS hostname validation failed.'],
])
// Never print errors, error messages, stack traces, URLs, usernames, server detail or
// values from the environment. Only fixed strings selected from allowlists.
function safeFailure(error){
  return CONFIG_MESSAGES.get(error?.message)||CODE_MESSAGES.get(error?.code)||'Unclassified failure; review the stage and configuration. No database error details emitted.'
}
function runtimeEnvironment(env){
  const host=env.PORTAL_EXPECTED_DB_HOST
  if(typeof host!=='string'||! /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(host)||!host.includes('.'))throw Error('Expected development hostname missing or invalid')
  const owner=env.PORTAL_MIGRATION_DATABASE_URL
  if(!owner)throw Error('Owner URL missing')
  if(!/^postgres(?:ql)?:\/\//.test(owner)||owner.trim()!==owner)throw Error('Owner URL invalid')
  let url
  try{url=new URL(owner)}catch{throw Error('Owner URL invalid')}
  if(url.hostname.includes('-pooler')||host.includes('-pooler'))throw Error('Direct development host required')
  if(url.pathname!=='/'+DEV_DB)throw Error('Wrong development database')
  if(url.hostname!==host)throw Error('Host mismatch')
  const config=connectionOptions(env,'PORTAL_MIGRATION_DATABASE_URL')
  const password=env.PORTAL_RUNTIME_PASSWORD
  if(typeof password!=='string'||! /^[A-Za-z0-9_-]{32,128}$/.test(password))throw Error('URL-safe runtime password required')
  if(password===config.password)throw Error('Use a distinct runtime password')
  const runtimeUrl=new URL('postgresql://'+config.host+'/'+DEV_DB)
  runtimeUrl.username=RUNTIME_ROLE;runtimeUrl.password=password
  runtimeUrl.searchParams.set('sslmode','require');runtimeUrl.searchParams.set('channel_binding','require')
  return {PORTAL_DB_ENV:'development',PORTAL_EXPECTED_DB_HOST:config.host,PORTAL_RUNTIME_DATABASE_URL:runtimeUrl.toString()}
}
async function initialize(env=process.env,{apply=migrate,probe=check,log=console.log}={}){
  let stage='Configuration preflight'
  try{
    const runtime=runtimeEnvironment(env)
    log('Configuration preflight passed.')
    stage='Owner migration'
    await apply(env)
    log('Owner migration completed.')
    stage='Restricted runtime verification'
    await probe(runtime)
    log('Development schema v1 initialized; restricted-role isolation probe passed and rolled back.')
    return {ok:true}
  }catch(error){
    return {ok:false,stage,reason:safeFailure(error)}
  }
}
if(require.main===module)initialize().then(result=>{
  if(!result.ok){
    console.error(result.stage+': '+result.reason)
    if(result.stage==='Restricted runtime verification')console.error('Schema migration completed, but the runtime probe failed. Do not deploy.')
    else if(result.stage==='Owner migration')console.error('Schema may already be applied; check migration history before retrying.')
    process.exitCode=1
  }
}).catch(()=>{console.error('Unexpected initialization failure. No credentials printed.');process.exitCode=1})
module.exports={runtimeEnvironment,initialize,safeFailure}
