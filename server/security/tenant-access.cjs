// Request-scoped tenant authority. All verbs are explicitly allowed per role.
// A browser-provided tenant is merely a selection, not proof of membership.
const {tokenPattern}=require('./token-introspection.cjs')
const tenantPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/
const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
// Only the reviewed administrative-support actions are granted in this phase.
const ROLES=Object.freeze({
 resident:Object.freeze([]),
 read_only_admin:Object.freeze([]),
 operations_admin:Object.freeze([]),
 full_admin:Object.freeze(['support.read','support.configure','support.live','support.run'])
})
function validIdentity(v,now){
 return v&&typeof v.issuer==='string'&&v.issuer.length>0&&typeof v.subject==='string'&&v.subject.length>0&&Number.isSafeInteger(v.expiresAt)&&v.expiresAt>now
}
function createTenantAccess({verifyAccessToken,findMembership,allowedOrigin,now=Date.now}){
 if([verifyAccessToken,findMembership,now].some(f=>typeof f!=='function'))throw Error('Trusted identity services required')
 const origin=new URL(allowedOrigin)
 if(origin.protocol!=='https:'||origin.origin!==allowedOrigin||origin.username||origin.password)throw Error('Explicit HTTPS origin required')
 const authenticated=new WeakMap()
 async function membership(identity,tenantId){
  if(!validIdentity(identity,now())||typeof tenantId!=='string'||!tenantPattern.test(tenantId))return null
  const row=await findMembership({issuer:identity.issuer,subject:identity.subject,tenantId})
  if(!validIdentity(identity,now())||!row||row.tenantId!==tenantId||row.active!==true||row.tenantActive!==true||
     typeof row.actorId!=='string'||!uuidPattern.test(row.actorId)||!Object.hasOwn(ROLES,row.role))return null
  return row
 }
 async function authenticate(req){
  if(req?.headers?.origin!==allowedOrigin)return null
  const header=req?.headers?.authorization,tenantId=req?.headers?.['x-portal-tenant']
  if(typeof header!=='string'||!header.startsWith('Bearer ')||!tokenPattern.test(header.slice(7))||typeof tenantId!=='string'||!tenantPattern.test(tenantId))return null
  try{
   const identity=await verifyAccessToken(header.slice(7))
   const row=await membership(identity,tenantId)
   if(!row)return null
   // No token, issuer, subject or user-controlled role is exposed on the actor.
   const actor=Object.freeze({id:row.actorId})
   authenticated.set(actor,{identity:Object.freeze({...identity}),tenantId,req})
   return Object.freeze({actor,tenantId})
  }catch{return null}
 }
 async function current(actor,tenantId){
  const binding=actor&&typeof actor==='object'?authenticated.get(actor):null
  if(!binding||binding.tenantId!==tenantId)return null
  try{
   const row=await membership(binding.identity,tenantId)
   return row?.actorId===actor.id?row:null
  }catch{return null}
 }
 async function authorize({actor,tenantId,action}){
  if(typeof action!=='string')return false
  const row=await current(actor,tenantId)
  return !!row&&ROLES[row.role].includes(action)
 }
 async function describe({actor,tenantId}){
  const row=await current(actor,tenantId)
  return row?{actorId:actor.id,tenantId,role:row.role,roleCapabilities:[...ROLES[row.role]]}:null
 }
 async function verifyMutation(req,identity){
  const binding=identity?.actor&&authenticated.get(identity.actor)
  if(!binding||binding.req!==req||binding.tenantId!==identity.tenantId||
     req?.headers?.origin!==allowedOrigin||req.method!=='POST')return false
  return await authorize({...identity,action:'support.configure'})
 }
 return {authenticate,authorize,describe,verifyMutation}
}
module.exports={createTenantAccess,tenantPattern,ROLES}
