// Use a dedicated restricted identity-read PostgreSQL pool, not an owner or
// migration credential. No membership creation or role modification endpoint.
const {tenantPattern}=require('../security/tenant-access.cjs')
function createMembershipRepository(pool){
 if(!pool||typeof pool.connect!=='function')throw Error('Identity database pool required')
 return async function findMembership({issuer,subject,tenantId}){
  if(typeof tenantId!=='string'||!tenantPattern.test(tenantId)||
     typeof issuer!=='string'||!issuer||issuer.length>2048||typeof subject!=='string'||!subject||subject.length>255)return null
  const c=await pool.connect()
 let discard=false
  try{
   await c.query('BEGIN READ ONLY')
   await c.query("SELECT set_config('portal.tenant_id', $1, true)",[tenantId])
   const result=await c.query(
    'SELECT m.actor_id AS "actorId", m.tenant_id AS "tenantId", m.role, m.active, t.active AS "tenantActive" FROM public.communityportal_memberships m JOIN public.communityportal_tenants t ON t.tenant_id = m.tenant_id WHERE m.tenant_id = $1 AND m.issuer = $2 AND m.subject = $3',
    [tenantId,issuer,subject])
   if(result.rows.length>1)throw Error('Ambiguous membership')
   await c.query('COMMIT')
   return result.rows[0]||null
  }catch(e){try{await c.query('ROLLBACK')}catch{discard=true}throw e}finally{c.release(discard?true:undefined)}
 }
}
module.exports={createMembershipRepository}
