// Phase 1: capability checks for authenticated, tenant-scoped server contexts.
// Not mounted; never use browser state or a token's role claim as authority.
const catalog=require('../../config/role-catalog.json')
const own=(o,k)=>Object.hasOwn(o,k)
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/.test(v)
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype
const BASE=Object.freeze(Object.fromEntries(Object.entries(catalog).map(([id,r])=>[id,Object.freeze([...r.actions])])))
const ASSIGNABLE=Object.freeze(Object.keys(BASE).filter(r=>r!=='hoa_admin'))
const ACTIONS=new Set(Object.values(BASE).flat())
const SCOPED=new Set(['governance.published.read','records.published.read','legal.assigned.read','profile.read_own'])
function listWithin(actions,ceiling){
 if(!Array.isArray(actions)||new Set(actions).size!==actions.length||actions.some(a=>!ceiling.includes(a)))throw Error('Invalid role capabilities')
 return [...actions].sort()
}
function defaultPolicy(){return {roles:Object.fromEntries(ASSIGNABLE.map(r=>[r,[...BASE[r]].sort()])),customRoles:[]}}
function validatePolicy(value){
 if(!object(value)||Object.keys(value).sort().join(',')!=='customRoles,roles'||!object(value.roles)||
    Object.keys(value.roles).length!==ASSIGNABLE.length||!ASSIGNABLE.every(r=>own(value.roles,r))||
    !Array.isArray(value.customRoles)||value.customRoles.length>25)throw Error('Invalid permission policy')
 const roles=Object.fromEntries(ASSIGNABLE.map(r=>[r,listWithin(value.roles[r],BASE[r])]))
 const ids=new Set()
 const customRoles=value.customRoles.map(r=>{
  if(!object(r)||Object.keys(r).sort().join(',')!=='actions,id,label,template'||!validId(r.id)||!r.id.startsWith('custom_')||
     ids.has(r.id)||!ASSIGNABLE.includes(r.template)||typeof r.label!=='string'||!r.label.trim()||r.label.length>60||/[\x00-\x1f\x7f]/.test(r.label))throw Error('Invalid custom role')
  ids.add(r.id)
  // A custom role can narrow, but never expand or bypass its current template.
  return {id:r.id,label:r.label.trim(),template:r.template,actions:listWithin(r.actions,roles[r.template])}
 })
 return {roles,customRoles}
}
function capabilities(policy,roleIds){
 const {roles,customRoles}=validatePolicy(policy)
 if(!Array.isArray(roleIds)||roleIds.some(r=>typeof r!=='string'))throw Error('Invalid assignments')
 const result=new Set()
 for(const role of roleIds){
  const actions=role==='hoa_admin'?BASE.hoa_admin:own(roles,role)?roles[role]:customRoles.find(r=>r.id===role)?.actions
  // Unknown or removed role assignments confer no access.
  for(const a of actions??[])result.add(a)
 }
 return [...result].sort()
}
function createRoleAccess({currentMembership,readPolicy,checkFeature,checkScope,now=Date.now}){
 if([currentMembership,readPolicy,checkFeature,checkScope,now].some(f=>typeof f!=='function'))throw Error('Trusted role services required')
 async function context(identity){
  if(!uuid(identity?.actor?.id)||!validId(identity.tenantId))return null
  // currentMembership must establish server-bound actor provenance, check expiry
  // and re-query canonical membership; mere possession of an actor ID is not enough.
  const m=await currentMembership(identity)
  if(m?.tenantId!==identity.tenantId||m.actorId!==identity.actor.id||m.active!==true||m.tenantActive!==true||
     !Number.isSafeInteger(m.sessionExpiresAt)||m.sessionExpiresAt<=now()||!Array.isArray(m.assignments))return null
  const p=await readPolicy(identity.tenantId)
  if(p?.tenantId!==identity.tenantId||!Number.isSafeInteger(p.version)||p.version<1)return null
  const roleIds=m.assignments.filter(a=>a&&a.active===true&&typeof a.role==='string'&&
   (a.expiresAt===null||Number.isSafeInteger(a.expiresAt)&&a.expiresAt>now())&&
   // Only the separately verified provisioning authority may grant HOA administration.
   (a.role!=='hoa_admin'||a.platformProvisioned===true)).map(a=>a.role)
  return {membership:m,version:p.version,capabilities:capabilities(p.policy,roleIds)}
 }
 async function authorize({actor,tenantId,action,resourceId}={}){
  if(!ACTIONS.has(action))return false
  try{
   const identity={actor,tenantId},ctx=await context(identity)
   if(!ctx?.capabilities.includes(action)||await checkFeature({...identity,action})!==true)return false
   if(SCOPED.has(action))return validId(resourceId)&&await checkScope({...identity,action,resourceId})===true
   // acc.*_own, acc.submit and vote.cast are coarse capability gates only.
   // The respective services must enforce approved lot assignments, ownership,
   // ballot eligibility and phase; the role check never substitutes for them.
   return true
  }catch{return false}
 }
 async function describe(identity){
  try{const ctx=await context(identity);if(!ctx)return null;return {tenantId:identity.tenantId,version:ctx.version,capabilities:ctx.capabilities}}catch{return null}
 }
 return {authorize,describe}
}
function createPermissionService({authorize,repositoryForTenant}){
 if([authorize,repositoryForTenant].some(f=>typeof f!=='function'))throw Error('Trusted configuration services required')
 async function repo(identity,action){
  if(!uuid(identity?.actor?.id)||!validId(identity.tenantId)||await authorize({...identity,action})!==true)throw Error('Not authorized')
  const r=await repositoryForTenant(identity.tenantId)
  if(r?.tenantId!==identity.tenantId)throw Error('Tenant placement mismatch')
  return r
 }
 return {
  async get(identity){return (await repo(identity,'permissions.read')).get()},
  async save(identity,{policy,expectedVersion}){
   const r=await repo(identity,'permissions.configure')
   if(!Number.isSafeInteger(expectedVersion)||expectedVersion<1)throw Error('Expected policy version required')
   // Repository must atomically compare version and append actor-attributed audit revision.
   return r.append({actorId:identity.actor.id,expectedVersion,policy:validatePolicy(policy)})
  }
 }
}
module.exports={BASE,ASSIGNABLE,defaultPolicy,validatePolicy,capabilities,createRoleAccess,createPermissionService}
