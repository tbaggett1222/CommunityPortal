// First operational-data slice: read-only aggregate of active lots.
// The tenant ID comes from a verified server-side membership, never a
// browser-supplied tenant selector. This module does not mount an HTTP route.
const tenantPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/
const adminRoles=new Set(['read_only_admin','operations_admin','full_admin'])
function count(value){
 if(typeof value!=='string'||!/^(0|[1-9][0-9]{0,15})$/.test(value))throw Error('Invalid operational count')
 const n=Number(value)
 if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid operational count')
 return n
}
function createOperationalSummary({pool,findMembership,now=Date.now}){
 if(typeof pool?.connect!=='function'||typeof findMembership!=='function')throw Error('Restricted operations pool and membership lookup required')
 return async function readSummary({identity,tenantId}={}){
  if(!identity||typeof identity.issuer!=='string'||!identity.issuer||typeof identity.subject!=='string'||!identity.subject||
    !Number.isSafeInteger(identity.expiresAt)||identity.expiresAt<=now()||typeof tenantId!=='string'||!tenantPattern.test(tenantId))return null
  const membership=await findMembership({issuer:identity.issuer,subject:identity.subject,tenantId})
  if(!membership||membership.tenantId!==tenantId||membership.active!==true||membership.tenantActive!==true||!adminRoles.has(membership.role)||identity.expiresAt<=now())return null
  const client=await pool.connect()
  let discard=false,transaction=false
  try{
   await client.query('BEGIN READ ONLY');transaction=true
   await client.query("SELECT set_config('portal.tenant_id', $1, true)",[tenantId])
   const result=await client.query(`SELECT count(*)::text AS total, count(*) FILTER (WHERE contacted)::text AS contacted,
    (SELECT count(*)::text FROM public.communityportal_resident_profiles WHERE tenant_id=$1 AND registration_status='approved') AS approved,
    (SELECT count(*)::text FROM public.communityportal_resident_profiles WHERE tenant_id=$1 AND registration_status='pending') AS pending,
    (SELECT count(*)::text FROM public.communityportal_resident_profiles WHERE tenant_id=$1 AND registration_status='revoked') AS revoked,
    (SELECT count(DISTINCT a.lot_key)::text FROM public.communityportal_lot_assignments a JOIN public.communityportal_resident_profiles r USING (tenant_id,actor_id) JOIN public.communityportal_lots l USING (tenant_id,lot_key) WHERE a.tenant_id=$1 AND a.active AND l.active AND r.registration_status='approved' AND a.access_role='primary_voter') AS primary_lots,
    (SELECT count(*)::text FROM public.communityportal_lot_assignments a JOIN public.communityportal_resident_profiles r USING (tenant_id,actor_id) JOIN public.communityportal_lots l USING (tenant_id,lot_key) WHERE a.tenant_id=$1 AND a.active AND l.active AND r.registration_status='approved' AND a.access_role='secondary_resident') AS secondary_assignments
    FROM public.communityportal_lots WHERE tenant_id=$1 AND active IS TRUE`,[tenantId])
   if(result.rows.length!==1)throw Error('Invalid operational aggregate')
   const total=count(result.rows[0].total),contacted=count(result.rows[0].contacted)
   const registry={approvedRegistrations:count(result.rows[0].approved),pendingRegistrations:count(result.rows[0].pending),revokedRegistrations:count(result.rows[0].revoked),primaryAssignedLots:count(result.rows[0].primary_lots),secondaryAssignments:count(result.rows[0].secondary_assignments)}
   if(contacted>total||registry.primaryAssignedLots>total)throw Error('Invalid operational aggregate')
   await client.query('COMMIT');transaction=false
   if(identity.expiresAt<=now())return null
   return {totalLots:total,contactedLots:contacted,notContactedLots:total-contacted,registry}
  }catch(error){
   if(transaction)try{await client.query('ROLLBACK')}catch{discard=true}
   else discard=true
   throw Error('Operational summary unavailable')
  }finally{client.release(discard?true:undefined)}
 }
}
module.exports={createOperationalSummary}
