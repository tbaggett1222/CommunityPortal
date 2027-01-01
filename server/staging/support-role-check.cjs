// Read-only verification of new permissions after the existing synthetic ZITADEL session.
// This does not authorize any other development routes or real HOA records.
const {createRoleAccess}=require('../security/role-policy.cjs')
const ALLOWED='communityportal-dev-test',DENIED='communityportal-dev-denied'
const fixedChecks=['permissions.read','permissions.configure','acc.read_all','acc.review','documents.finance.read','vote.cast','legal.assigned.read']
function createRoleCheck(env,{load=()=>({Pool:require('pg').Pool,connectionOptions:require('./connection.cjs').connectionOptions,createMembershipCheck:require('./support-membership-probe.cjs').createMembershipCheck,createRoleMembershipRepository:require('../data/role-membership-repository.cjs').createRoleMembershipRepository}),now=Date.now}={}){
 if(env.PORTAL_SUPPORT_ROLE_CHECK!=='yes')return null
 if(env.PORTAL_SUPPORT_DEV_ONLY!=='yes'||env.PORTAL_SUPPORT_GENERATION_ENABLED!=='no'||env.PORTAL_SUPPORT_SESSION_TEST!=='yes'||env.PORTAL_SUPPORT_MEMBERSHIP_PROBE!=='yes'||env.PORTAL_DB_ENV!=='development')throw Error('Invalid role check configuration')
 const {Pool,connectionOptions,createMembershipCheck,createRoleMembershipRepository}=load()
 // Reuse the existing exact development host, database and restricted-user validator.
 // Construction performs no membership query and rejects unsafe connection configuration.
 if(typeof createMembershipCheck(env)!=='function')throw Error('Restricted membership configuration required')
 const opts=connectionOptions(env,'PORTAL_SUPPORT_IDENTITY_DATABASE_URL')
 if(!opts.user||!opts.database||!env.PORTAL_EXPECTED_DB_HOST||opts.host!==env.PORTAL_EXPECTED_DB_HOST||opts.ssl?.rejectUnauthorized!==true)throw Error('Restricted identity connection required')
 return async verifiedIdentity=>{
  // Caller is the existing session handler, after access-token introspection and membership verification.
  if(!verifiedIdentity||verifiedIdentity.issuer!==env.PORTAL_SUPPORT_TOKEN_ISSUER||verifiedIdentity.subject!==env.PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT||!Number.isSafeInteger(verifiedIdentity.expiresAt)||verifiedIdentity.expiresAt<=now())return null
  const pool=new Pool({...opts,max:1,application_name:'communityportal-role-check-dev'})
  pool.on('error',()=>{})
  try{
   const read=createRoleMembershipRepository(pool)
   const q={issuer:verifiedIdentity.issuer,subject:verifiedIdentity.subject}
   const snapshot=await read({...q,tenantId:ALLOWED})
   if(!snapshot?.member||!snapshot.policy||await read({...q,tenantId:DENIED})!==null)return null
   // Pin this authorization context to a request-local server-created actor and coherent DB snapshot.
   const actor=Object.freeze({id:snapshot.member.actorId}),identity={actor,tenantId:ALLOWED}
   const access=createRoleAccess({
    now,currentMembership:async i=>i.actor===actor&&i.tenantId===ALLOWED?{...snapshot.member,sessionExpiresAt:verifiedIdentity.expiresAt}:null,
    readPolicy:async tenantId=>tenantId===ALLOWED?snapshot.policy:null,
    // ONLY permission to view this diagnostic is enabled. No module or record operations are mounted.
    checkFeature:async i=>i.tenantId===ALLOWED&&i.action==='permissions.read',
    checkScope:async()=>false
   })
   if(!await access.authorize({...identity,action:'permissions.read'})||await access.authorize({...identity,tenantId:DENIED,action:'permissions.read'}))return null
   const configured=await access.describe(identity)
   if(!configured||verifiedIdentity.expiresAt<=now())return null
   return {state:'verified',policyVersion:configured.version,tenantIsolation:'verified',syntheticOnly:true,readOnly:true,capabilities:fixedChecks.map(action=>({action,configured:configured.capabilities.includes(action)}))}
  }finally{await pool.end()}
 }
}
function validRoleCheck(r){
 return r?.state==='verified'&&Number.isSafeInteger(r.policyVersion)&&r.policyVersion>0&&r.tenantIsolation==='verified'&&r.syntheticOnly===true&&r.readOnly===true&&
  Array.isArray(r.capabilities)&&r.capabilities.length===fixedChecks.length&&fixedChecks.every((a,i)=>r.capabilities[i]?.action===a&&typeof r.capabilities[i].configured==='boolean')&&r.capabilities[0].configured
}
const labels={'permissions.read':'View roles and permissions','permissions.configure':'Configure role policy','acc.read_all':'ACC internal oversight','acc.review':'ACC review decisions','documents.finance.read':'Finance originals','vote.cast':'Cast eligible ballot','legal.assigned.read':'Assigned legal documents'}
function renderRoleCheck(r){
 if(!validRoleCheck(r))return '<p>Permissions unavailable. Confirm the development schema and explicit test assignment. No authorization has been granted.</p><a href="/session">Return</a>'
 return '<p><strong>Verified session and database-backed role policy.</strong></p><p>Policy version: '+r.policyVersion+' · Other test HOA access denied.</p><h2>Configured role capabilities</h2><ul>'+r.capabilities.map(x=>'<li>'+labels[x.action]+': <strong>'+(x.configured?'Eligible':'Not granted')+'</strong></li>').join('')+'</ul><p>Read-only development diagnostic. Role editing, real data access, voting, and all other module operations remain unconnected here.</p><a href="/admin/roles">Recheck permissions</a> <a href="/session">Return</a>'
}
module.exports={createRoleCheck,validRoleCheck,renderRoleCheck}
