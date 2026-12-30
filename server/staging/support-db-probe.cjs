// Development-only connectivity check. No user data is read and no support routes are mounted.
const DB_HOST='ep-broad-glade-blln9o1k.c-17.us-east-1.aws.neon.tech'
const IDENTITY_ROLE='communityportal_dev_identity_reader'
const SUPPORT_ROLE='communityportal_dev_support_runtime'
async function checkDatabaseConnections(env,{load=()=>({Pool:require('pg').Pool,connectionOptions:require('./connection.cjs').connectionOptions,verifyPool:require('./support-api.cjs').verifyPool}),logger=code=>console.info('CommunityPortal database probe: '+code)}={}){
 const log=code=>{try{logger(code)}catch{}}
 const keys=['PORTAL_SUPPORT_IDENTITY_DATABASE_URL','PORTAL_SUPPORT_DATABASE_URL']
 if(!keys.some(key=>env[key]))return
 if(env.PORTAL_SUPPORT_DEV_ONLY!=='yes'||env.PORTAL_SUPPORT_GENERATION_ENABLED!=='no'||env.PORTAL_DB_ENV!=='development'||env.PORTAL_EXPECTED_DB_HOST!==DB_HOST||!keys.every(key=>env[key])){
  log('configuration_rejected');return
 }
 let pools=[]
 try{
  const {Pool,connectionOptions,verifyPool}=load()
  const options=keys.map(key=>connectionOptions(env,key))
  const roles=[IDENTITY_ROLE,SUPPORT_ROLE]
  if(options.some((option,i)=>option.user!==roles[i]||option.host!==DB_HOST||option.database!=='communityportal_dev'||option.ssl?.rejectUnauthorized!==true))throw Error('Invalid database configuration')
  for(let i=0;i<roles.length;i++){
   const pool=new Pool({...options[i],max:1,application_name:'communityportal-db-probe-dev'})
   pools.push(pool)
   pool.on('error',()=>log('idle_connection_ended'))
   await verifyPool(pool,roles[i])
   log(i===0?'identity_role_verified':'support_role_verified')
  }
  log('connections_and_permissions_verified')
 }catch{log('connection_or_permission_check_failed')}
 finally{await Promise.allSettled(pools.map(pool=>pool.end()))}
}
module.exports={checkDatabaseConnections}
