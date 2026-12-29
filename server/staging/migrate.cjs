const fs=require('node:fs')
const path=require('node:path')
const crypto=require('node:crypto')
const {escapeLiteral}=require('pg')
const {makePool,verifyDatabase,RUNTIME_ROLE}=require('./connection.cjs')
const migration=fs.readFileSync(path.join(__dirname,'001_ai_schema.sql'),'utf8')
const checksum=crypto.createHash('sha256').update(migration).digest('hex')
async function migrate(env=process.env){
  if(env.PORTAL_CONFIRM_DEVELOPMENT_MIGRATION!=='communityportal_dev')throw Error('Migration confirmation missing')
  const password=env.PORTAL_RUNTIME_PASSWORD
  if(typeof password!=='string'||password.length<32||password.length>256||password.includes('\0'))throw Error('Runtime password must be a generated secret of at least 32 characters')
  const pool=makePool(env,'PORTAL_MIGRATION_DATABASE_URL');let client
  try{
    client=await pool.connect();const role=await verifyDatabase(client)
    if(role===RUNTIME_ROLE)throw Error('Separate migration role required')
    await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(62180421)')
    const lookup=await client.query(`SELECT r.*,EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) AS has_membership FROM pg_roles r WHERE rolname=$1`,[RUNTIME_ROLE])
    const existing=lookup.rows[0]
    if(existing){if(existing.rolsuper||existing.rolbypassrls||existing.rolcreaterole||existing.rolcreatedb||existing.rolreplication||!existing.rolcanlogin||existing.has_membership)throw Error('Existing runtime role is not restricted');}
    else await client.query(`CREATE ROLE ${RUNTIME_ROLE} LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB NOREPLICATION NOINHERIT PASSWORD ${escapeLiteral(password)}`)
    await client.query('CREATE TABLE IF NOT EXISTS public.communityportal_schema_migrations (version integer PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())')
    await client.query('REVOKE ALL ON public.communityportal_schema_migrations FROM PUBLIC')
    const applied=await client.query('SELECT checksum FROM public.communityportal_schema_migrations WHERE version=1')
    if(applied.rows[0]){if(applied.rows[0].checksum!==checksum)throw Error('Migration checksum mismatch')}
    else {await client.query(migration);await client.query('INSERT INTO public.communityportal_schema_migrations(version,checksum) VALUES(1,$1)',[checksum])}
    // Never use the owner connection at runtime. Grants only match the current AI repository.
    await client.query(`GRANT USAGE ON SCHEMA public TO ${RUNTIME_ROLE}`)
    await client.query(`REVOKE ALL ON public.communityportal_ai_settings, public.communityportal_ai_reports, public.communityportal_schema_migrations FROM ${RUNTIME_ROLE}`)
    await client.query(`GRANT SELECT, INSERT, UPDATE ON public.communityportal_ai_settings TO ${RUNTIME_ROLE}`)
    await client.query(`GRANT SELECT, INSERT ON public.communityportal_ai_reports TO ${RUNTIME_ROLE}`)
    await client.query('COMMIT');return {version:1,createdRole:!existing}
  } catch(e){if(client)try{await client.query('ROLLBACK')}catch{};throw e}
  finally{if(client)client.release();await pool.end()}
}
if(require.main===module)migrate().then(result=>console.log('Development AI schema ready; migration version '+result.version+'. Runtime role '+(result.createdRole?'created':'already existed; password not changed')+'.')).catch(()=>{console.error('Development migration failed. Check host, database, permissions, and environment inputs. No credentials or SQL errors printed.');process.exitCode=1})
module.exports={migrate}
