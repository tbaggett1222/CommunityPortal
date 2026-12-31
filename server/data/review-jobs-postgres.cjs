// Private tenant-scoped job repository. Only trusted placement pools and actor IDs.
const {randomUUID}=require('node:crypto')
const tenantPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
const providers=new Set(['claude','gemini','openai','grok'])
function validActor(actor){return typeof actor==='string'&&actor.length>0&&actor.length<=200}
function normalizeProviders(value){
 if(!Array.isArray(value)||value.length<1||value.length>4||new Set(value).size!==value.length||value.some(p=>!providers.has(p)))throw Error('Invalid provider approval')
 return [...value].sort()
}
function createReviewJobRepository(pool,tenantId){
 if(!tenantPattern.test(tenantId||'')||typeof pool?.connect!=='function')throw Error('Invalid tenant queue placement')
 async function transaction(work){
  const c=await pool.connect()
  try{await c.query('BEGIN');await c.query("SELECT set_config('portal.tenant_id',$1,true)",[tenantId]);const value=await work(c);await c.query('COMMIT');return value}
  catch(e){try{await c.query('ROLLBACK')}catch{}throw e}finally{c.release()}
 }
 return {
  async enqueue({actor,approvedProviders,sourceDigest,settingsVersion}){
   if(!validActor(actor)||!/^[a-f0-9]{64}$/.test(sourceDigest||'')||!Number.isSafeInteger(settingsVersion)||settingsVersion<1||settingsVersion>2147483647)throw Error('Invalid pinned job')
   const approved=normalizeProviders(approvedProviders)
   return transaction(async c=>{
    const result=await c.query("INSERT INTO public.communityportal_review_jobs (tenant_id,job_id,actor_id,approved_providers,source_digest,settings_version,state) VALUES ($1,$2,$3,$4::jsonb,$5,$6,'queued') ON CONFLICT (tenant_id) WHERE state IN ('queued','running') DO NOTHING RETURNING job_id",[tenantId,randomUUID(),actor,JSON.stringify(approved),sourceDigest,settingsVersion])
    if(result.rows[0])return result.rows[0].job_id
    const same=await c.query("SELECT job_id FROM public.communityportal_review_jobs WHERE tenant_id=$1 AND actor_id=$2 AND approved_providers=$3::jsonb AND source_digest=$4 AND settings_version=$5 AND state IN ('queued','running')",[tenantId,actor,JSON.stringify(approved),sourceDigest,settingsVersion])
    if(same.rows[0])return same.rows[0].job_id
    throw Error('Another review is active; wait for it to finish')
   })
  },
  async get({actor,id}){
   if(!validActor(actor)||!uuid.test(id||''))return null
   return transaction(async c=>{
    const r=await c.query('SELECT state,draft_id FROM public.communityportal_review_jobs WHERE tenant_id=$1 AND job_id=$2 AND actor_id=$3',[tenantId,id,actor])
    return r.rows[0]?{state:r.rows[0].state,draftId:r.rows[0].draft_id}:null
   })
  },
  async claim(){
   return transaction(async c=>{
    const r=await c.query("UPDATE public.communityportal_review_jobs SET state='running',claim_id=$2,started_at=now() WHERE tenant_id=$1 AND job_id=(SELECT job_id FROM public.communityportal_review_jobs WHERE tenant_id=$1 AND state='queued' ORDER BY created_at,job_id LIMIT 1 FOR UPDATE SKIP LOCKED) AND state='queued' RETURNING job_id,claim_id,actor_id,approved_providers,source_digest,settings_version",[tenantId,randomUUID()])
    const x=r.rows[0];return x?{id:x.job_id,claimId:x.claim_id,actor:x.actor_id,approvedProviders:x.approved_providers,sourceDigest:x.source_digest,settingsVersion:x.settings_version}:null
   })
  },
  async finish({id,claimId,state,draftId=null}){
   if(!uuid.test(id||'')||!uuid.test(claimId||'')||!['completed','incomplete','failed'].includes(state)||(state==='failed'?draftId!==null:!uuid.test(draftId||'')))throw Error('Invalid completion')
   return transaction(async c=>{
    const r=await c.query("UPDATE public.communityportal_review_jobs SET state=$4,draft_id=$5,finished_at=now() WHERE tenant_id=$1 AND job_id=$2 AND claim_id=$3 AND state='running' RETURNING job_id",[tenantId,id,claimId,state,draftId])
    if(!r.rows[0])throw Error('Job is not owned by this worker')
   })
  }
 }
}
module.exports={createReviewJobRepository,normalizeProviders,validActor}
