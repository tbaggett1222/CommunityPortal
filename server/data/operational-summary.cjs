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
   const result=await client.query("SELECT count(*)::text AS total, count(*) FILTER (WHERE contacted)::text AS contacted FROM public.communityportal_lots WHERE tenant_id=$1 AND active IS TRUE",[tenantId])
   if(result.rows.length!==1)throw Error('Invalid operational aggregate')
   const total=count(result.rows[0].total),contacted=count(result.rows[0].contacted)
   if(contacted>total)throw Error('Invalid operational aggregate')
   await client.query('COMMIT');transaction=false
   if(identity.expiresAt<=now())return null
   return {totalLots:total,contactedLots:contacted,notContactedLots:total-contacted}
  }catch(error){
   if(transaction)try{await client.query('ROLLBACK')}catch{discard=true}
   else discard=true
   throw Error('Operational summary unavailable')
  }finally{client.release(discard?true:undefined)}
 }
}
module.exports={createOperationalSummary}
