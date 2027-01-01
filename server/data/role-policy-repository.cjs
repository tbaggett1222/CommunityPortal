// Dedicated tenant-placed restricted pool; no schema or role administration.
const {validatePolicy}=require('../security/role-policy.cjs')
function createRolePolicyRepository({pool,tenantId}){
 if(typeof pool?.connect!=='function'||typeof tenantId!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/.test(tenantId))throw Error('Trusted tenant placement required')
 const fields='tenant_id AS "tenantId",policy_version AS version,policy,created_by AS "createdBy",created_at AS "createdAt"'
 function checked(row){if(row?.tenantId!==tenantId||!Number.isSafeInteger(row.version)||row.version<1)throw Error('Invalid policy row');return {...row,policy:validatePolicy(row.policy)}}
 async function tx(readOnly,fn){
  const c=await pool.connect();let discard=false
  try{await c.query(readOnly?'BEGIN READ ONLY':'BEGIN');await c.query("SELECT set_config('portal.tenant_id',$1,true)",[tenantId]);const value=await fn(c);await c.query('COMMIT');return value}
  catch(e){try{await c.query('ROLLBACK')}catch{discard=true}throw e}finally{c.release(discard?true:undefined)}
 }
 return {tenantId,
  async get(){return tx(true,async c=>{const r=await c.query('SELECT '+fields+' FROM public.communityportal_role_policies WHERE tenant_id=$1 ORDER BY policy_version DESC LIMIT 1',[tenantId]);return r.rows.length?checked(r.rows[0]):null})},
  async append({actorId,expectedVersion,policy}){
   if(typeof actorId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(actorId)||!Number.isSafeInteger(expectedVersion)||expectedVersion<1||expectedVersion>=2147483647)throw Error('Invalid revision')
   const value=validatePolicy(policy)
   return tx(false,async c=>{
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",['role-policy:'+tenantId])
    const r=await c.query('SELECT COALESCE(max(policy_version),0)::integer AS version FROM public.communityportal_role_policies WHERE tenant_id=$1',[tenantId])
    if(r.rows[0]?.version!==expectedVersion)throw Error('Stale role policy')
    const written=await c.query('INSERT INTO public.communityportal_role_policies(tenant_id,policy_version,policy,created_by) VALUES($1,$2,$3::jsonb,$4) RETURNING '+fields,[tenantId,expectedVersion+1,JSON.stringify(value),actorId])
    if(written.rows.length!==1)throw Error('Policy revision unavailable')
    return checked(written.rows[0])
   })
  }
 }
}
module.exports={createRolePolicyRepository}
