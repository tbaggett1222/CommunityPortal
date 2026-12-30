// One-shot read-only membership check for the two provisioned synthetic HOAs.
// No arbitrary tenant selection or session issuance.
const DB_HOST='ep-broad-glade-blln9o1k.c-17.us-east-1.aws.neon.tech'
const ALLOWED='communityportal-dev-test'
const DENIED='communityportal-dev-denied'
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
function createMembershipCheck(env,{load=()=>({Pool:require('pg').Pool,connectionOptions:require('./connection.cjs').connectionOptions,createMembershipRepository:require('../data/membership-repository.cjs').createMembershipRepository}),now=Date.now}={}){
 if(env.PORTAL_SUPPORT_MEMBERSHIP_PROBE!=='yes')return null
 if(env.PORTAL_SUPPORT_DEV_ONLY!=='yes'||env.PORTAL_SUPPORT_GENERATION_ENABLED!=='no'||env.PORTAL_DB_ENV!=='development'||env.PORTAL_EXPECTED_DB_HOST!==DB_HOST)throw Error('Invalid membership probe configuration')
 const {Pool,connectionOptions,createMembershipRepository}=load()
 const options=connectionOptions(env,'PORTAL_SUPPORT_IDENTITY_DATABASE_URL')
 if(options.user!=='communityportal_dev_identity_reader'||options.host!==DB_HOST||options.database!=='communityportal_dev'||options.ssl?.rejectUnauthorized!==true)throw Error('Restricted identity pool required')
 return async identity=>{
  if(!identity||identity.issuer!==env.PORTAL_SUPPORT_TOKEN_ISSUER||identity.subject!==env.PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT||!Number.isSafeInteger(identity.expiresAt)||identity.expiresAt<=now())return false
  const pool=new Pool({...options,max:1,application_name:'communityportal-membership-probe-dev'})
  pool.on('error',()=>{})
  try{
   const find=createMembershipRepository(pool)
   const {issuer,subject}=identity
   const own=await find({issuer,subject,tenantId:ALLOWED})
   if(!own||own.tenantId!==ALLOWED||own.active!==true||own.tenantActive!==true||own.role!=='full_admin'||!uuid.test(own.actorId))return false
   const other=await find({issuer,subject,tenantId:DENIED})
   const wrong=await find({issuer,subject:'synthetic-unassigned-subject',tenantId:ALLOWED})
   return other===null&&wrong===null&&identity.expiresAt>now()
  }finally{await pool.end()}
 }
}
module.exports={createMembershipCheck}
