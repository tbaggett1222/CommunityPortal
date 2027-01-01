// Trusted tenant-only queue. Private drafts atomically finish their own job.
const {randomUUID}=require('node:crypto')
const {validId,version}=require('./document-catalog.cjs')
const positive=n=>Number.isSafeInteger(n)&&n>0&&n<=2147483647
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)
const providers=['claude','gemini','openai','grok']
function normalizeProviders(p){
 if(!Array.isArray(p)||!p.length||new Set(p).size!==p.length||p.some(x=>!providers.includes(x)))throw Error('Invalid provider approval')
 return [...p].sort()
}
function createSingleCovenantJobs({pool,tenantId}){
 if(!validId(tenantId)||typeof pool?.connect!=='function')throw Error('Invalid tenant placement')
 async function tx(fn){
  const c=await pool.connect()
  try{await c.query('BEGIN');await c.query("SELECT set_config('portal.tenant_id',$1,true)",[tenantId]);const r=await fn(c);await c.query('COMMIT');return r}
  catch(e){try{await c.query('ROLLBACK')}catch{}throw e}finally{c.release()}
 }
 return {tenantId,
  // Reconciliation discovers already uploaded and newly scanned CC&Rs without touching comparison selection.
  async enqueueClean({actor,policyVersion,settingsVersion,approvedProviders}){
   if(typeof actor!=='string'||!actor||actor.length>200||!positive(policyVersion)||!positive(settingsVersion))throw Error('Invalid approved policy')
   const p=normalizeProviders(approvedProviders)
   return tx(async c=>{
    const candidates=await c.query(`SELECT v.document_id,v.version_id,v.sha256 FROM public.communityportal_document_versions v
     WHERE v.tenant_id=$1 AND v.state='clean' AND v.category='ccr' AND NOT EXISTS
     (SELECT 1 FROM public.communityportal_single_covenant_jobs j WHERE j.tenant_id=v.tenant_id AND j.document_id=v.document_id AND j.version_id=v.version_id)
     ORDER BY v.created_at,v.document_id,v.version_id LIMIT 25`,[tenantId])
    let count=0
    for(const d of candidates.rows){
     if(!validId(d.document_id)||!sha(d.sha256))throw Error('Invalid version metadata')
     const r=await c.query(`INSERT INTO public.communityportal_single_covenant_jobs
      (tenant_id,document_id,version_id,job_id,actor_id,sha256,policy_version,settings_version,approved_providers)
      SELECT tenant_id,document_id,version_id,$4,$5,sha256,$7,$8,$9::jsonb
      FROM public.communityportal_document_versions WHERE tenant_id=$1 AND document_id=$2 AND version_id=$3 AND sha256=$6 AND state='clean' AND category='ccr'
      ON CONFLICT (tenant_id,document_id,version_id) DO NOTHING RETURNING job_id`,
      [tenantId,d.document_id,version(d.version_id),randomUUID(),actor,d.sha256,policyVersion,settingsVersion,JSON.stringify(p)])
     count+=r.rows.length
    }
    return count
   })
  },
  async claim(){
   return tx(async c=>{
    // Serialize claims for this tenant's single-document queue; no lock on comparison jobs.
    await c.query("SELECT pg_advisory_xact_lock(hashtext('single-covenant:' || $1))",[tenantId])
    const r=await c.query(`UPDATE public.communityportal_single_covenant_jobs SET state='running',claim_id=$2
      WHERE tenant_id=$1 AND job_id=(SELECT job_id FROM public.communityportal_single_covenant_jobs WHERE tenant_id=$1 AND state='queued' ORDER BY created_at,job_id LIMIT 1 FOR UPDATE SKIP LOCKED)
      AND state='queued' AND NOT EXISTS (SELECT 1 FROM public.communityportal_single_covenant_jobs WHERE tenant_id=$1 AND state='running')
      RETURNING job_id AS id,claim_id AS "claimId",actor_id AS actor,document_id AS "documentId",version_id AS "versionId",sha256,policy_version AS "policyVersion",settings_version AS "settingsVersion",approved_providers AS "approvedProviders"`,[tenantId,randomUUID()])
    return r.rows[0]||null
   })
  },
  async finish({job,state,draft=null}){
   if(!['completed','incomplete','failed'].includes(state)|| (state==='failed'?draft!==null:!draft||draft.kind!=='single_covenant_assessment_draft'||draft.mode!=='single_document'||draft.published!==false||draft.requiresHumanReview!==true||draft.document?.id!==job.documentId||draft.document?.sha256!==job.sha256||draft.document?.versionId!==job.versionId||draft.status!==(state==='completed'?'ready_for_review':'incomplete')))throw Error('Invalid private draft')
   return tx(async c=>{
    const r=await c.query(`UPDATE public.communityportal_single_covenant_jobs SET state=$4,draft=$5::jsonb,finished_at=now()
      WHERE tenant_id=$1 AND job_id=$2 AND claim_id=$3 AND state='running' AND document_id=$6 AND version_id=$7 AND sha256=$8 RETURNING job_id`,[tenantId,version(job.id),version(job.claimId),state,draft===null?null:JSON.stringify(draft),job.documentId,version(job.versionId),job.sha256])
    if(!r.rows.length)throw Error('Job claim lost')
   })
  }
 }
}
module.exports={createSingleCovenantJobs,normalizeProviders}
