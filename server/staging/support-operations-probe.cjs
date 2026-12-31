// Synthetic read-only operational data check. Never accepts a browser tenant.
const HOST='ep-broad-glade-blln9o1k.c-17.us-east-1.aws.neon.tech'
const TENANT='communityportal-dev-test',ROLE='communityportal_dev_operations_reader'
function createOperationsCheck(env,{load=()=>({Pool:require('pg').Pool,connectionOptions:require('./connection.cjs').connectionOptions,createMembershipRepository:require('../data/membership-repository.cjs').createMembershipRepository,createOperationalSummary:require('../data/operational-summary.cjs').createOperationalSummary}),now=Date.now}={}){
 if(env.PORTAL_SUPPORT_OPERATIONS_PROBE!=='yes')return null
 if(env.PORTAL_SUPPORT_DEV_ONLY!=='yes'||env.PORTAL_SUPPORT_GENERATION_ENABLED!=='no'||env.PORTAL_SUPPORT_MEMBERSHIP_PROBE!=='yes'||env.PORTAL_SUPPORT_SESSION_TEST!=='yes'||env.PORTAL_DB_ENV!=='development'||env.PORTAL_EXPECTED_DB_HOST!==HOST)throw Error('Development operations only')
 const {Pool,connectionOptions,createMembershipRepository,createOperationalSummary}=load()
 const identity=connectionOptions(env,'PORTAL_SUPPORT_IDENTITY_DATABASE_URL'),operations=connectionOptions(env,'PORTAL_SUPPORT_OPERATIONS_DATABASE_URL')
 for(const [opts,role] of [[identity,'communityportal_dev_identity_reader'],[operations,ROLE]]){
  if(opts.user!==role||opts.host!==HOST||opts.database!=='communityportal_dev'||opts.ssl?.rejectUnauthorized!==true)throw Error('Restricted development database roles required')
 }
 return async verified=>{
  if(verified?.issuer!==env.PORTAL_SUPPORT_TOKEN_ISSUER||verified?.subject!==env.PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT||!Number.isSafeInteger(verified.expiresAt)||verified.expiresAt<=now())return null
  const members=new Pool({...identity,max:1,application_name:'communityportal-operations-identity-dev'})
  const data=new Pool({...operations,max:1,application_name:'communityportal-operations-read-dev'})
  members.on('error',()=>{});data.on('error',()=>{})
  try{
   // Before any data query, ensure the runtime role is the expected restricted
   // non-owner role, has no role memberships, and can read but not mutate lots.
   const result=await data.query(`SELECT current_user AS role,current_database() AS db,r.rolsuper,r.rolbypassrls,r.rolcreaterole,r.rolcreatedb,r.rolinherit,r.rolreplication,
    EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) AS has_membership,
    c.relrowsecurity,c.relforcerowsecurity,pg_get_userbyid(c.relowner) AS owner,
    has_schema_privilege(current_user,'public','CREATE') AS schema_create,
    has_table_privilege(current_user,c.oid,'SELECT') AS can_read,
    has_table_privilege(current_user,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') AS can_write,
    has_table_privilege(current_user,'public.communityportal_memberships','SELECT') AS can_read_identity,
    has_table_privilege(current_user,'public.communityportal_support_credentials','SELECT') AS can_read_credentials,
    (SELECT count(*)=2 AND bool_and(t.relrowsecurity AND t.relforcerowsecurity AND pg_get_userbyid(t.relowner)<>current_user AND has_table_privilege(current_user,t.oid,'SELECT') AND NOT has_table_privilege(current_user,t.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))
      FROM pg_class t WHERE t.oid IN ('public.communityportal_resident_profiles'::regclass,'public.communityportal_lot_assignments'::regclass)) AS registry_safe
    FROM pg_roles r JOIN pg_class c ON c.oid='public.communityportal_lots'::regclass WHERE r.rolname=current_user`)
   const row=result.rows[0]
   if(result.rows.length!==1||row.role!==ROLE||row.db!=='communityportal_dev'||row.owner===ROLE||row.relrowsecurity!==true||row.relforcerowsecurity!==true||row.can_read!==true||row.registry_safe!==true||
     ['rolsuper','rolbypassrls','rolcreaterole','rolcreatedb','rolinherit','rolreplication','has_membership','schema_create','can_write','can_read_identity','can_read_credentials'].some(k=>row[k]!==false))throw Error('Operations role verification failed')
   const read=createOperationalSummary({pool:data,findMembership:createMembershipRepository(members),now})
   return await read({identity:verified,tenantId:TENANT})
  }finally{await Promise.allSettled([members.end(),data.end()])}
 }
}
module.exports={createOperationsCheck}
