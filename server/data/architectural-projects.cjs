// Server-only, unmounted ACC foundation. No browser credentials, real data, or automatic grants.
const {randomUUID}=require('node:crypto')
const {validId,version}=require('./document-catalog.cjs')
const STAGES=Object.freeze({
 submitted:Object.freeze(['under_review','incomplete_submission','withdrawn']),
 under_review:Object.freeze(['incomplete_submission','revision_requested','approved','declined','withdrawn']),
 incomplete_submission:Object.freeze(['submitted','withdrawn']),
 revision_requested:Object.freeze(['submitted','withdrawn']),
 approved:Object.freeze(['construction','withdrawn']),
 construction:Object.freeze(['inspection','incomplete_requirements','non_compliant','site_requirements_outstanding']),
 inspection:Object.freeze(['construction','incomplete_requirements','non_compliant','site_requirements_outstanding','completed']),
 incomplete_requirements:Object.freeze(['construction','non_compliant','site_requirements_outstanding']),
 non_compliant:Object.freeze(['construction','incomplete_requirements','site_requirements_outstanding']),
 site_requirements_outstanding:Object.freeze(['inspection']),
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
function transitionAllowed(from,to){return Object.hasOwn(STAGES,from)&&STAGES[from].includes(to)}
function createArchitecturalRepository({pool,tenantId}){
 if(!pool||typeof pool.connect!=='function'||!validId(tenantId))throw Error('Trusted tenant placement required')
 const fields='tenant_id AS "tenantId",project_id AS id,lot_key AS "lotKey",submitted_by AS "submittedBy",project_type AS "projectType",title,stage,revision,created_at AS "createdAt",updated_at AS "updatedAt"'
 async function tx(fn){
  const c=await pool.connect()
  try{await c.query('BEGIN');await c.query("SELECT set_config('portal.tenant_id',$1,true)",[tenantId]);const out=await fn(c);await c.query('COMMIT');return out}
  catch(e){try{await c.query('ROLLBACK')}catch{}throw e}finally{c.release()}
 }
 function one(r){if(r.rows.length!==1||r.rows[0].tenantId!==tenantId)throw Error('Project unavailable');return r.rows[0]}
 async function event(c,row,actorId,from,reason){
  await c.query('INSERT INTO public.communityportal_acc_events (tenant_id,project_id,revision,actor_id,from_stage,to_stage,reason) VALUES ($1,$2,$3,$4,$5,$6,$7)',[tenantId,row.id,row.revision,actorId,from,row.stage,reason])
 }
 return {
  tenantId,
  async create({actorId,lotKey,projectType,title}){
   version(actorId);str(lotKey,100);str(title,200);if(!TYPES.includes(projectType))throw Error('Invalid project type')
   return tx(async c=>{const row=one(await c.query(`INSERT INTO public.communityportal_acc_projects (tenant_id,project_id,lot_key,submitted_by,project_type,title) VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${fields}`,[tenantId,randomUUID(),lotKey,actorId,projectType,title]));await event(c,row,actorId,null,'');return row})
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
  async transition({id,actorId,all=false,expectedRevision,stage,reason,checkLot}){
   version(id);version(actorId);str(reason,2000,1)
   if(!Number.isInteger(expectedRevision)||expectedRevision<1||!Object.hasOwn(STAGES,stage))throw Error('Invalid transition')
   return tx(async c=>{
    const previous=one(await c.query(`SELECT ${fields} FROM public.communityportal_acc_projects WHERE tenant_id=$1 AND project_id=$2 AND ($3::boolean OR submitted_by=$4) FOR UPDATE`,[tenantId,id,all===true,actorId]))
    if(previous.id!==id||(!all&&previous.submittedBy!==actorId))throw Error('Project unavailable')
    if(previous.revision!==expectedRevision||!transitionAllowed(previous.stage,stage))throw Error('Stale or invalid transition')
    if(!all&&(!['submitted','withdrawn'].includes(stage)||typeof checkLot!=='function'||await checkLot(previous.lotKey)!==true))throw Error('Not authorized')
    const row=one(await c.query(`UPDATE public.communityportal_acc_projects SET stage=$3,revision=revision+1,updated_at=now() WHERE tenant_id=$1 AND project_id=$2 AND revision=$4 RETURNING ${fields}`,[tenantId,id,stage,expectedRevision]))
    await event(c,row,actorId,previous.stage,reason);return row
   })
  }
 }
}
function createArchitecturalService({authorize,repositoryForTenant,hasApprovedLot}){
 if([authorize,repositoryForTenant,hasApprovedLot].some(f=>typeof f!=='function'))throw Error('Trusted dependencies required')
 async function can(identity,action){return await authorize({...identity,action})===true}
 async function repo(identity){const r=await repositoryForTenant(identity.tenantId);if(r?.tenantId!==identity.tenantId)throw Error('Tenant placement mismatch');return r}
 return {
  async submit(identity,input){
   projectScope(identity)
   if(!await can(identity,'acc.submit'))throw Error('Not authorized')
   const lotKey=str(input?.lotKey,100),title=str(input?.title,200),projectType=input?.projectType
   if(!TYPES.includes(projectType)||await hasApprovedLot({...identity,lotKey})!==true)throw Error('Approved lot assignment required')
   return (await repo(identity)).create({actorId:identity.actor.id,lotKey,title,projectType})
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
   if(!reviewer&&(!['submitted','withdrawn'].includes(stage)||!await can(identity,'acc.update_own')))throw Error('Not authorized')
   return (await repo(identity)).transition({id:version(input?.id),actorId:identity.actor.id,all:reviewer,expectedRevision:input?.expectedRevision,stage,reason:str(input?.reason,2000),checkLot:lotKey=>hasApprovedLot({...identity,lotKey})})
  }
 }
}
module.exports={STAGES,transitionAllowed,createArchitecturalRepository,createArchitecturalService}
