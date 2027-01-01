// Server-only, unmounted ACC foundation. No browser credentials, real data, or automatic grants.
const {randomUUID}=require('node:crypto')
const {validId,version}=require('./document-catalog.cjs')
const {isGate,DECISIONS,committeeSnapshot,approvalEvidence,sameCommittee,tally}=require('./architectural-approvals.cjs')
const STAGES=Object.freeze({
 submitted:Object.freeze(['under_review','withdrawn']),
 under_review:Object.freeze(['revision_requested','preliminary_approved','approved','declined','withdrawn']),
 revision_requested:Object.freeze(['submitted','withdrawn']),
 preliminary_approved:Object.freeze(['final_submitted','withdrawn']),
 final_submitted:Object.freeze(['final_review','withdrawn']),
 final_review:Object.freeze(['final_revision','approved','declined','withdrawn']),
 final_revision:Object.freeze(['final_submitted','withdrawn']),
 approved:Object.freeze(['authorized','revision_requested','final_revision','withdrawn']),
 authorized:Object.freeze(['construction','withdrawn']),
 construction:Object.freeze(['inspection','non_compliant','site_requirements_outstanding']),
 inspection:Object.freeze(['construction','non_compliant','site_requirements_outstanding','completed']),
 non_compliant:Object.freeze(['construction','site_requirements_outstanding']),
 site_requirements_outstanding:Object.freeze(['site_verification']),
 site_verification:Object.freeze(['site_requirements_outstanding','completed']),
 completed:Object.freeze(['site_requirements_outstanding']),declined:Object.freeze([]),withdrawn:Object.freeze([])
})
const TYPES=['new_build','addition','exterior_change']
function str(value,max,min=1){
 if(typeof value!=='string'||value.trim().length<min||value.length>max||/[\x00-\x1f\x7f]/.test(value))throw Error('Invalid input')
 return value.trim()
}
function projectScope(identity){
 if(!identity?.actor||!validId(identity.tenantId))throw Error('Verified membership required')
 version(identity.actor.id)
}
function transitionAllowed(from,to,projectType){
 if(!TYPES.includes(projectType)||!Object.hasOwn(STAGES,from)||!STAGES[from].includes(to))return false
 if(from==='under_review'&&to==='approved')return projectType!=='new_build'
 if(from==='approved'&&to==='revision_requested')return projectType!=='new_build'
 if(to==='preliminary_approved'||['final_submitted','final_review','final_revision'].includes(to))return projectType==='new_build'
 return true
}
function createArchitecturalRepository({pool,tenantId}){
 if(!pool||typeof pool.connect!=='function'||!validId(tenantId))throw Error('Trusted tenant placement required')
 const fields='tenant_id AS "tenantId",project_id AS id,lot_key AS "lotKey",submitted_by AS "submittedBy",project_type AS "projectType",title,stage,revision,policy_version AS "policyVersion",created_at AS "createdAt",updated_at AS "updatedAt"'
 async function tx(fn){
  const c=await pool.connect()
  try{await c.query('BEGIN');await c.query("SELECT set_config('portal.tenant_id',$1,true)",[tenantId]);const out=await fn(c);await c.query('COMMIT');return out}
  catch(e){try{await c.query('ROLLBACK')}catch{}throw e}finally{c.release()}
 }
 function one(r){if(r.rows.length!==1||r.rows[0].tenantId!==tenantId)throw Error('Project unavailable');return r.rows[0]}
 async function event(c,row,actorId,from,reason){
  await c.query('INSERT INTO public.communityportal_acc_events (tenant_id,project_id,revision,actor_id,from_stage,to_stage,reason) VALUES ($1,$2,$3,$4,$5,$6,$7)',[tenantId,row.id,row.revision,actorId,from,row.stage,reason])
 }
 async function round(c,row,target){
  const result=await c.query('SELECT round_id AS id, committee AS members, evidence_digest AS digest FROM public.communityportal_acc_approval_rounds WHERE tenant_id=$1 AND project_id=$2 AND project_revision=$3 AND target_stage=$4',[tenantId,row.id,row.revision,target])
  if(result.rows.length>1)throw Error('Invalid approval round')
  return result.rows[0]||null
 }
 async function votes(c,roundId){
  return (await c.query('SELECT voter_id AS "voterId",decision FROM public.communityportal_acc_approval_votes WHERE tenant_id=$1 AND round_id=$2',[tenantId,roundId])).rows
 }
 function verifyRound(existing,approval,actorId){
  if(!approval||!existing||!sameCommittee(existing.members,approval.members)||existing.digest!==approvalEvidence(approval.digest)||!committeeSnapshot(approval.members).includes(version(actorId).toLowerCase()))throw Error('Approval roster or evidence changed; restart review')
 }
 return {
  tenantId,
  async create({actorId,lotKey,projectType,title,policyVersion}){
   version(actorId);str(lotKey,100);str(title,200);if(!TYPES.includes(projectType))throw Error('Invalid project type');if(!Number.isSafeInteger(policyVersion)||policyVersion<1)throw Error('Approved policy version required')
   return tx(async c=>{const row=one(await c.query(`INSERT INTO public.communityportal_acc_projects (tenant_id,project_id,lot_key,submitted_by,project_type,title,policy_version) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING ${fields}`,[tenantId,randomUUID(),lotKey,actorId,projectType,title,policyVersion]));await event(c,row,actorId,null,'');return row})
  },
  async list({actorId,all=false,limit=50,offset=0}){
   version(actorId)
   if(!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>100000)throw Error('Invalid pagination')
   return tx(async c=>{
    const result=await c.query(`SELECT ${fields} FROM public.communityportal_acc_projects WHERE tenant_id=$1 AND ($2::boolean OR submitted_by=$3) ORDER BY updated_at DESC,project_id LIMIT $4 OFFSET $5`,[tenantId,all===true,actorId,limit,offset])
    if(result.rows.some(r=>r.tenantId!==tenantId||(!all&&r.submittedBy!==actorId)))throw Error('Project scope mismatch')
    return result.rows
   })
  },
  async transition({id,actorId,all=false,expectedRevision,stage,reason,checkLot,approvalFor}){
   version(id);version(actorId);str(reason,2000,1)
   if(!Number.isInteger(expectedRevision)||expectedRevision<1||!Object.hasOwn(STAGES,stage))throw Error('Invalid transition')
   return tx(async c=>{
    const previous=one(await c.query(`SELECT ${fields} FROM public.communityportal_acc_projects WHERE tenant_id=$1 AND project_id=$2 AND ($3::boolean OR submitted_by=$4) FOR UPDATE`,[tenantId,id,all===true,actorId]))
    if(previous.id!==id||(!all&&previous.submittedBy!==actorId))throw Error('Project unavailable')
    if(previous.revision!==expectedRevision||!transitionAllowed(previous.stage,stage,previous.projectType))throw Error('Stale or invalid transition')
    if(!all&&(!['submitted','final_submitted','withdrawn'].includes(stage)||typeof checkLot!=='function'||await checkLot(previous.lotKey)!==true))throw Error('Not authorized')
    if(isGate(stage)){
     if(!all||typeof approvalFor!=='function')throw Error('Majority approval required')
     const current=await approvalFor(previous,stage)
     const existing=await round(c,previous,stage)
     verifyRound(existing,current,actorId)
     if(!tally(existing.members,await votes(c,existing.id)).satisfied)throw Error('Majority approval required')
    }
    const row=one(await c.query(`UPDATE public.communityportal_acc_projects SET stage=$3,revision=revision+1,updated_at=now() WHERE tenant_id=$1 AND project_id=$2 AND revision=$4 RETURNING ${fields}`,[tenantId,id,stage,expectedRevision]))
    await event(c,row,actorId,previous.stage,reason);return row
   })
  },
  async vote({id,actorId,expectedRevision,target,decision,reason,approvalFor}){
   version(id);version(actorId);str(reason,2000,1)
   if(!Number.isInteger(expectedRevision)||expectedRevision<1||!isGate(target)||!DECISIONS.includes(decision)||typeof approvalFor!=='function')throw Error('Invalid approval vote')
   return tx(async c=>{
    const row=one(await c.query(`SELECT ${fields} FROM public.communityportal_acc_projects WHERE tenant_id=$1 AND project_id=$2 FOR UPDATE`,[tenantId,id]))
    if(row.id!==id||row.revision!==expectedRevision||!transitionAllowed(row.stage,target,row.projectType))throw Error('Stale or invalid approval gate')
    const current=await approvalFor(row,target)
    const members=committeeSnapshot(current?.members),digest=approvalEvidence(current?.digest)
    if(!members.includes(version(actorId).toLowerCase()))throw Error('Active ACC committee membership required')
    let existing=await round(c,row,target)
    if(!existing){
     const roundId=randomUUID()
     await c.query('INSERT INTO public.communityportal_acc_approval_rounds (tenant_id,round_id,project_id,project_revision,policy_version,target_stage,committee,evidence_digest,opened_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',[tenantId,roundId,id,row.revision,row.policyVersion,target,members,digest,actorId])
     existing={id:roundId,members,digest}
    }
    verifyRound(existing,current,actorId)
    const existingVotes=await votes(c,existing.id)
    if(existingVotes.some(v=>v.voterId.toLowerCase()===actorId.toLowerCase()))throw Error('Member already voted')
    if(tally(members,existingVotes).satisfied)throw Error('Majority already reached')
    await c.query('INSERT INTO public.communityportal_acc_approval_votes (tenant_id,round_id,voter_id,decision,reason) VALUES ($1,$2,$3,$4,$5)',[tenantId,existing.id,actorId,decision,reason])
    return tally(members,[...existingVotes,{voterId:actorId,decision}])
   })
  }
 }
}
function createArchitecturalService({authorize,repositoryForTenant,hasApprovedLot,getPolicyVersion,getCommittee,verifyApprovalEvidence}){
 if([authorize,repositoryForTenant,hasApprovedLot].some(f=>typeof f!=='function'))throw Error('Trusted dependencies required')
 async function can(identity,action){return await authorize({...identity,action})===true}
 async function repo(identity){const r=await repositoryForTenant(identity.tenantId);if(r?.tenantId!==identity.tenantId)throw Error('Tenant placement mismatch');return r}
 async function verifiedApproval(identity,project,target){
  if(typeof getCommittee!=='function'||typeof verifyApprovalEvidence!=='function'||project.tenantId!==identity.tenantId||!await can(identity,'acc.review'))throw Error('Secure approval verification not configured')
  const members=committeeSnapshot(await getCommittee({tenantId:identity.tenantId,actor:identity.actor}))
  const digest=approvalEvidence(await verifyApprovalEvidence({tenantId:identity.tenantId,actor:identity.actor,project,target}))
  return {members,digest}
 }
 return {
  async submit(identity,input){
   projectScope(identity)
   if(!await can(identity,'acc.submit'))throw Error('Not authorized')
   const lotKey=str(input?.lotKey,100),title=str(input?.title,200),projectType=input?.projectType
   if(!TYPES.includes(projectType)||await hasApprovedLot({...identity,lotKey})!==true)throw Error('Approved lot assignment required')
   if(typeof getPolicyVersion!=='function')throw Error('Approved policy version required')
   const policyVersion=await getPolicyVersion(identity)
   if(!Number.isSafeInteger(policyVersion)||policyVersion<1)throw Error('Approved policy version required')
   return (await repo(identity)).create({actorId:identity.actor.id,lotKey,title,projectType,policyVersion})
  },
  async list(identity,{limit=50,offset=0}={}){
   projectScope(identity)
   const all=await can(identity,'acc.read_all')
   if(!all&&!await can(identity,'acc.read_own'))throw Error('Not authorized')
   const rows=await (await repo(identity)).list({actorId:identity.actor.id,all,limit,offset})
   if(all)return rows
   const visible=[]
   for(const row of rows)if(row.tenantId===identity.tenantId&&row.submittedBy===identity.actor.id&&await hasApprovedLot({...identity,lotKey:row.lotKey})===true)visible.push(row)
   return visible
  },
  async transition(identity,input){
   projectScope(identity)
   const stage=input?.stage
   const reviewer=await can(identity,'acc.review')
   if(!reviewer&&(!['submitted','final_submitted','withdrawn'].includes(stage)||!await can(identity,'acc.update_own')))throw Error('Not authorized')
   return (await repo(identity)).transition({id:version(input?.id),actorId:identity.actor.id,all:reviewer,expectedRevision:input?.expectedRevision,stage,reason:str(input?.reason,2000),checkLot:lotKey=>hasApprovedLot({...identity,lotKey}),approvalFor:(project,target)=>verifiedApproval(identity,project,target)})
  },
  async vote(identity,input){
   projectScope(identity)
   if(!await can(identity,'acc.review'))throw Error('Not authorized')
   return (await repo(identity)).vote({id:version(input?.id),actorId:identity.actor.id,expectedRevision:input?.expectedRevision,target:input?.target,decision:input?.decision,reason:str(input?.reason,2000),approvalFor:(project,target)=>verifiedApproval(identity,project,target)})
  }
 }
}
module.exports={STAGES,transitionAllowed,createArchitecturalRepository,createArchitecturalService}
