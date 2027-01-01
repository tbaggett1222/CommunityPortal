// Explicit durable admin consent; never infer consent from upload or comparison activation.
const {validId}=require('./document-catalog.cjs')
const {normalizeProviders}=require('./single-covenant-jobs.cjs')
function createAutomaticPolicyService({poolForTenant,authorize}){
 if(typeof poolForTenant!=='function'||typeof authorize!=='function')throw Error('Trusted policy services required')
 async function tx(tenantId,fn){
  if(!validId(tenantId))throw Error('Invalid tenant')
  const pool=await poolForTenant(tenantId),c=await pool.connect()
  try{await c.query('BEGIN');await c.query("SELECT set_config('portal.tenant_id',$1,true)",[tenantId]);const r=await fn(c);await c.query('COMMIT');return r}
  catch(e){try{await c.query('ROLLBACK')}catch{}throw e}finally{c.release()}
 }
 const fields='tenant_id AS "tenantId",version,enabled,actor_id AS actor,approved_providers AS "approvedProviders"'
 // Worker-only: not a browser endpoint.
 async function loadAutomaticPolicy(tenantId){return tx(tenantId,async c=>(await c.query('SELECT '+fields+' FROM public.communityportal_single_covenant_policy WHERE tenant_id=$1',[tenantId])).rows[0]||null)}
 async function save({actor,tenantId,enabled,approvedProviders,expectedVersion}){
  if(typeof actor!=='string'||!actor||actor.length>200||typeof enabled!=='boolean'||!Number.isSafeInteger(expectedVersion)||expectedVersion<0||expectedVersion>=2147483647)throw Error('Invalid policy')
  for(const action of ['unity.write','ai.configure','ai.run'])if(!await authorize({actor,tenantId,action}))throw Error('Not authorized')
  const p=enabled?normalizeProviders(approvedProviders):[]
  return tx(tenantId,async c=>{
   const args=[tenantId,expectedVersion+1,enabled,actor,JSON.stringify(p)]
   const r=expectedVersion===0?
    await c.query('INSERT INTO public.communityportal_single_covenant_policy (tenant_id,version,enabled,actor_id,approved_providers) VALUES ($1,$2,$3,$4,$5::jsonb) ON CONFLICT (tenant_id) DO NOTHING RETURNING '+fields,args):
    await c.query('UPDATE public.communityportal_single_covenant_policy SET version=$2,enabled=$3,actor_id=$4,approved_providers=$5::jsonb,updated_at=now() WHERE tenant_id=$1 AND version=$6 RETURNING '+fields,[...args,expectedVersion])
   if(r.rows.length!==1)throw Error('Policy version changed')
   return r.rows[0]
  })
 }
 return {loadAutomaticPolicy,save}
}
module.exports={createAutomaticPolicyService}
