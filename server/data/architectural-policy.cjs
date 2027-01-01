// Server-only versioned ACC configuration. No default rules or automatic activation.
const {validId,version}=require('./document-catalog.cjs')
const sections=['preliminary','final','improvement','authorization','inspection','site']
function string(value,max){if(typeof value!=='string'||!value.trim()||value.length>max||/[\x00-\x1f\x7f]/.test(value))throw Error('Invalid policy text');return value.trim()}
function validatePolicy(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid policy')
 if(input.approvalMode!=null&&input.approvalMode!=='majority')throw Error('Unsupported ACC approval mode')
 const guideline={documentId:version(input.guideline?.documentId),versionId:version(input.guideline?.versionId)}
 const checklist={}
 for(const section of sections){
  const items=input.checklist?.[section]
  if(!Array.isArray(items)||items.length>100||(['authorization','inspection'].includes(section)&&items.length===0))throw Error('Invalid checklist')
  checklist[section]=items.map(item=>{
   const id=string(item?.id,60);if(!validId(id))throw Error('Invalid checklist id')
   const requirement={id,label:string(item?.label,200),reference:string(item?.reference,300)}
   if(item.deadline!=null){
    if(section!=='site'||!['actual_occupancy','construction_start','authorization'].includes(item.deadline.anchor)||!Number.isInteger(item.deadline.months)||item.deadline.months<1||item.deadline.months>120)throw Error('Invalid deadline')
    requirement.deadline={anchor:item.deadline.anchor,months:item.deadline.months}
   }
   return requirement
  })
 }
 const ids=Object.values(checklist).flat().map(x=>x.id)
 if(new Set(ids).size!==ids.length)throw Error('Duplicate checklist id')
 return {guideline,checklist,approvalMode:'majority'}
}
function createAccPolicyRepository({pool,tenantId}){
 if(!pool||typeof pool.connect!=='function'||!validId(tenantId))throw Error('Trusted tenant placement required')
 async function tx(fn){const c=await pool.connect();try{await c.query('BEGIN');await c.query("SELECT set_config('portal.tenant_id',$1,true)",[tenantId]);const out=await fn(c);await c.query('COMMIT');return out}catch(e){try{await c.query('ROLLBACK')}catch{}throw e}finally{c.release()}}
 function row(result){if(result.rows.length!==1||result.rows[0].tenantId!==tenantId)throw Error('ACC policy unavailable');return result.rows[0]}
 const fields='tenant_id AS "tenantId",policy_version AS version,policy,created_by AS "createdBy",created_at AS "createdAt"'
 return {tenantId,
  async get(policyVersion){
   if(policyVersion!=null&&(!Number.isSafeInteger(policyVersion)||policyVersion<1))throw Error('Invalid version')
   return tx(async c=>{const found=await c.query(`SELECT ${fields} FROM public.communityportal_acc_policies WHERE tenant_id=$1 AND ($2::integer IS NULL OR policy_version=$2) ORDER BY policy_version DESC LIMIT 1`,[tenantId,policyVersion??null]);return found.rows.length?row(found):null})
  },
  async append({actorId,expectedVersion,policy}){
   version(actorId);if(!Number.isSafeInteger(expectedVersion)||expectedVersion<0)throw Error('Invalid version')
   const validated=validatePolicy(policy)
   return tx(async c=>{
    // Serialize competing initial and subsequent configuration revisions per tenant.
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",['acc-policy:'+tenantId])
    const found=await c.query('SELECT COALESCE(max(policy_version),0)::integer AS version FROM public.communityportal_acc_policies WHERE tenant_id=$1',[tenantId])
    if(found.rows[0]?.version!==expectedVersion)throw Error('Stale ACC configuration')
    return row(await c.query(`INSERT INTO public.communityportal_acc_policies(tenant_id,policy_version,policy,created_by) VALUES($1,$2,$3::jsonb,$4) RETURNING ${fields}`,[tenantId,expectedVersion+1,JSON.stringify(validated),actorId]))
   })
  }
 }
}
function createAccPolicyService({authorize,repositoryForTenant,verifyGuideline}){
 if([authorize,repositoryForTenant,verifyGuideline].some(f=>typeof f!=='function'))throw Error('Trusted dependencies required')
 async function repo(identity,action){if(!validId(identity?.tenantId))throw Error('Not authorized');version(identity?.actor?.id);if(await authorize({...identity,action})!==true)throw Error('Not authorized');const r=await repositoryForTenant(identity.tenantId);if(r?.tenantId!==identity.tenantId)throw Error('Tenant placement mismatch');return r}
 return {
  async get(identity,policyVersion){return (await repo(identity,'acc.policy.read')).get(policyVersion)},
  async publish(identity,{expectedVersion,policy}){const r=await repo(identity,'acc.policy.configure');const validated=validatePolicy(policy);if(await verifyGuideline({...identity,...validated.guideline})!==true)throw Error('Approved guideline version required');return r.append({actorId:identity.actor.id,expectedVersion,policy:validated})}
 }
}
module.exports={validatePolicy,createAccPolicyRepository,createAccPolicyService}
