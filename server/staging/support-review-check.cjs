// Development-only secure API smoke check. No actual document data or provider calls.
// Synthetic queue rows exist only inside a transaction which always rolls back.
const {randomUUID}=require('node:crypto')
const ROLE='communityportal_dev_review_runtime'
function createReviewCheck(env,{load=()=>({Pool:require('pg').Pool,connectionOptions:require('./connection.cjs').connectionOptions}),now=Date.now,logger=code=>console.info("CommunityPortal review probe: "+code)}={}){
 if(env.PORTAL_SUPPORT_REVIEW_PROBE!=='yes')return null
 if(env.PORTAL_SUPPORT_DEV_ONLY!=='yes'||env.PORTAL_SUPPORT_GENERATION_ENABLED!=='no'||env.PORTAL_SUPPORT_SESSION_TEST!=='yes'||env.PORTAL_SUPPORT_MEMBERSHIP_PROBE!=='yes'||env.PORTAL_DB_ENV!=='development')throw Error('Development review verification only')
 const {Pool,connectionOptions}=load()
 const opts=connectionOptions(env,'PORTAL_SUPPORT_REVIEW_DATABASE_URL')
 if(opts.user!==ROLE||opts.database!=='communityportal_dev'||opts.host!==env.PORTAL_EXPECTED_DB_HOST||opts.ssl?.rejectUnauthorized!==true)throw Error('Restricted review database required')
 const log=code=>{try{logger(code)}catch{}}
 let busy=false
 return async identity=>{
  if(identity?.issuer!==env.PORTAL_SUPPORT_TOKEN_ISSUER||identity?.subject!==env.PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT||!Number.isSafeInteger(identity.expiresAt)||identity.expiresAt<=now()||busy)return null
  busy=true
  let pool,client,stage="connect"
  try{
   pool=new Pool({...opts,max:1,application_name:'communityportal-review-probe-dev'})
   pool.on('error',()=>{})
   client=await pool.connect()
   stage='transaction'
   await client.query('BEGIN')
   stage='permissions'
   const v=await client.query(`SELECT current_user AS role,current_database() AS db,r.rolsuper,r.rolbypassrls,r.rolcreaterole,r.rolcreatedb,r.rolinherit,r.rolreplication,
   EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) AS has_membership,
   c.relrowsecurity,c.relforcerowsecurity,pg_get_userbyid(c.relowner) AS owner,
   has_schema_privilege(current_user,'public','CREATE') AS schema_create,
   has_table_privilege(current_user,c.oid,'SELECT') AS can_read,
   has_table_privilege(current_user,c.oid,'INSERT') AS can_insert,
   has_table_privilege(current_user,c.oid,'UPDATE') AS can_update,
   has_table_privilege(current_user,c.oid,'DELETE,TRUNCATE,REFERENCES,TRIGGER') AS excessive,
   has_table_privilege(current_user,'public.communityportal_memberships','SELECT') AS can_read_identity,
   has_table_privilege(current_user,'public.communityportal_support_credentials','SELECT') AS can_read_credentials
   FROM pg_roles r JOIN pg_class c ON c.oid='public.communityportal_review_jobs'::regclass WHERE r.rolname=current_user`)
   const row=v.rows[0]
   if(v.rows.length!==1||row.role!==ROLE||row.db!=='communityportal_dev'||row.owner===ROLE||['relrowsecurity','relforcerowsecurity','can_read','can_insert','can_update'].some(k=>row[k]!==true)||['rolsuper','rolbypassrls','rolcreaterole','rolcreatedb','rolinherit','rolreplication','has_membership','schema_create','excessive','can_read_identity','can_read_credentials'].some(k=>row[k]!==false))throw Error('Unsafe review database permissions')
   // Use independent random scratch scopes; never read or update existing HOA queues.
   stage='queue_insert'
   const tenant='review-probe-'+randomUUID(),other='review-probe-'+randomUUID(),job=randomUUID(),claim=randomUUID(),draft=randomUUID()
   const scope=t=>client.query("SELECT set_config('portal.tenant_id',$1,true)",[t])
   await scope(tenant)
   const insert=id=>client.query("INSERT INTO public.communityportal_review_jobs (tenant_id,job_id,actor_id,approved_providers,source_digest,settings_version,state) VALUES ($1,$2,'synthetic-probe','[\"claude\"]'::jsonb,repeat('a',64),1,'queued') ON CONFLICT (tenant_id) WHERE state IN ('queued','running') DO NOTHING RETURNING job_id",[tenant,id])
   if((await insert(job)).rows[0]?.job_id!==job||(await insert(randomUUID())).rows.length!==0)throw Error('Queue deduplication check failed')
   stage='tenant_isolation'
   await scope(other)
   const hidden=await client.query('SELECT job_id FROM public.communityportal_review_jobs WHERE tenant_id=$1 AND job_id=$2',[tenant,job])
   if(hidden.rows.length!==0)throw Error('Tenant isolation failed')
   stage='queue_claim'
   await scope(tenant)
   const claimed=await client.query("UPDATE public.communityportal_review_jobs SET state='running',claim_id=$2,started_at=now() WHERE tenant_id=$1 AND job_id=(SELECT job_id FROM public.communityportal_review_jobs WHERE tenant_id=$1 AND state='queued' ORDER BY created_at,job_id LIMIT 1 FOR UPDATE SKIP LOCKED) AND state='queued' RETURNING job_id",[tenant,claim])
   if(claimed.rows[0]?.job_id!==job)throw Error('Queue claim failed')
   stage='queue_completion'
   const finished=await client.query("UPDATE public.communityportal_review_jobs SET state='completed',draft_id=$4,finished_at=now() WHERE tenant_id=$1 AND job_id=$2 AND claim_id=$3 AND state='running' RETURNING job_id",[tenant,job,claim,draft])
   if(finished.rows[0]?.job_id!==job)throw Error('Queue completion failed')
   stage='rollback_verification'
   await client.query('ROLLBACK')
   await client.query('BEGIN READ ONLY')
   await scope(tenant)
   const check=await client.query('SELECT job_id FROM public.communityportal_review_jobs WHERE tenant_id=$1 AND job_id=$2',[tenant,job])
   await client.query('ROLLBACK')
   if(check.rows.length!==0)throw Error('Rollback verification failed')
   if(identity.expiresAt<=now())return null
   return {state:'verified',database:'connected',queue:'verified',tenantIsolation:'verified',syntheticOnly:true,generationEnabled:false,persistentWrites:false}
  }catch(err){
   // Never emit raw driver errors, SQL, connection options, tokens or identifiers.
   const kind=['28P01','28000'].includes(err?.code)?'authentication':err?.code==='42501'?'permission':err?.code==='42P10'?'conflict_index':err?.code==='23514'?'constraint':'other'
   log('failed_'+stage+'_'+kind)
   return null
  }
  finally{
   if(client){try{await client.query('ROLLBACK')}catch{}client.release(true)}
   if(pool)await pool.end().catch(()=>{})
   busy=false
  }
 }
}
function validReviewCheck(v){return v?.state==='verified'&&v.database==='connected'&&v.queue==='verified'&&v.tenantIsolation==='verified'&&v.syntheticOnly===true&&v.generationEnabled===false&&v.persistentWrites===false}
const verified=Object.freeze({state:'verified',database:'connected',queue:'verified',tenantIsolation:'verified',syntheticOnly:true,generationEnabled:false,persistentWrites:false})
module.exports={createReviewCheck,validReviewCheck,verified}
