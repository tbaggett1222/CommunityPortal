// Read-only coherent identity, latest role assignment events, and policy snapshot.
// No legacy-role conversion, role writes, or trusting caller-supplied grants.
const {validatePolicy}=require('../security/role-policy.cjs')
const tenantPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/
const rolePattern=/^(owner|board|acc|finance|maintenance|attorney|hoa_admin|custom_[A-Za-z0-9_-]{1,53})$/
const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
function createRoleMembershipRepository(pool){
 if(typeof pool?.connect!=='function')throw Error('Restricted identity reader required')
 return async function read({issuer,subject,tenantId}){
  if(typeof issuer!=='string'||!issuer||issuer.length>2048||typeof subject!=='string'||!subject||subject.length>255||typeof tenantId!=='string'||!tenantPattern.test(tenantId))return null
  const c=await pool.connect();let discard=false
  try{
   await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
   await c.query("SELECT set_config('portal.tenant_id',$1,true)",[tenantId])
   const m=await c.query('SELECT m.actor_id AS "actorId",m.tenant_id AS "tenantId",m.active,t.active AS "tenantActive" FROM public.communityportal_memberships m JOIN public.communityportal_tenants t ON t.tenant_id=m.tenant_id WHERE m.tenant_id=$1 AND m.issuer=$2 AND m.subject=$3',[tenantId,issuer,subject])
   if(m.rows.length===0){await c.query('COMMIT');return null}
   const member=m.rows[0]
   if(m.rows.length!==1||member.tenantId!==tenantId||!uuidPattern.test(member.actorId)||typeof member.active!=='boolean'||typeof member.tenantActive!=='boolean')throw Error('Invalid membership row')
   const grants=await c.query(`SELECT DISTINCT ON (role_id) tenant_id AS "tenantId",actor_id AS "actorId",role_id AS role,
    event_type AS event,expires_at AS "expiresAt",platform_provisioned AS "platformProvisioned"
    FROM public.communityportal_role_assignment_events WHERE tenant_id=$1 AND actor_id=$2
    ORDER BY role_id,event_id DESC LIMIT 34`,[tenantId,member.actorId])
   if(grants.rows.length>32)throw Error('Too many role assignments')
   const assignments=grants.rows.map(r=>{
    if(r.tenantId!==tenantId||r.actorId!==member.actorId||!rolePattern.test(r.role)||!['grant','revoke'].includes(r.event)||typeof r.platformProvisioned!=='boolean'||
       (r.role==='hoa_admin')!==r.platformProvisioned)throw Error('Invalid role event')
    const expiresAt=r.expiresAt===null?null:r.expiresAt instanceof Date?r.expiresAt.getTime():NaN
    if(expiresAt!==null&&!Number.isSafeInteger(expiresAt)||r.event==='revoke'&&expiresAt!==null)throw Error('Invalid expiry')
    return {role:r.role,active:r.event==='grant',expiresAt,platformProvisioned:r.platformProvisioned}
   })
   const p=await c.query('SELECT tenant_id AS "tenantId",policy_version AS version,policy FROM public.communityportal_role_policies WHERE tenant_id=$1 ORDER BY policy_version DESC LIMIT 1',[tenantId])
   if(p.rows.length>1)throw Error('Ambiguous role policy')
   const row=p.rows[0]
   if(row&&(row.tenantId!==tenantId||!Number.isSafeInteger(row.version)||row.version<1))throw Error('Invalid policy row')
   const policy=row?{tenantId,version:row.version,policy:validatePolicy(row.policy)}:null
   await c.query('COMMIT');return {member:{...member,assignments},policy}
  }catch(e){try{await c.query('ROLLBACK')}catch{discard=true}throw e}finally{c.release(discard?true:undefined)}
 }
}
module.exports={createRoleMembershipRepository}
