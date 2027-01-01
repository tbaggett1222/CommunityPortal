// Server-only scheduler/worker composition. Never mount in a browser or auto-publish.
// Both review modes use the existing private extraction and tenant AI service;
// only the single-document queue is accessed here.
const {createStoredCovenantLoader}=require('../data/stored-covenants.cjs')
const {validId,version}=require('../data/document-catalog.cjs')
const {normalizeProviders}=require('../data/single-covenant-jobs.cjs')
const {buildSinglePlan,createTenantSingleReview}=require('./single-covenant-review.cjs')
const actions=['unity.write','ai.configure','ai.run']
function createAutomaticCovenantReview({authorize,loadAutomaticPolicy,catalogForTenant,queueForTenant,openObject,extract,loadVerifiedJurisdiction,tenantAiService,clock=()=>new Date().toISOString().slice(0,10)}){
 if([authorize,loadAutomaticPolicy,catalogForTenant,queueForTenant,openObject,loadVerifiedJurisdiction,tenantAiService?.getSettings,tenantAiService?.run,clock].some(f=>typeof f!=='function'))throw Error('Trusted automatic review dependencies required')
 async function policy(tenantId){
  if(!validId(tenantId))throw Error('Invalid tenant')
  const p=await loadAutomaticPolicy(tenantId)
  if(p?.enabled!==true)return null
  if(p.tenantId!==tenantId||typeof p.actor!=='string'||!p.actor||p.actor.length>200||!Number.isSafeInteger(p.version)||p.version<1)throw Error('Invalid automatic review policy')
  for(const action of actions)if(!await authorize({actor:p.actor,tenantId,action}))throw Error('Automatic review not authorized')
  const approvedProviders=normalizeProviders(p.approvedProviders)
  const settings=await tenantAiService.getSettings({actor:p.actor,tenantId})
  if(!Number.isSafeInteger(settings?.version)||settings.version<1||!Number.isSafeInteger(settings.settings?.monthlyBudgetCents)||settings.settings.monthlyBudgetCents<=0)throw Error('Approved budget required')
  for(const task of ['extraction','conflicts','missing_provisions','risk_review']){
   const routes=settings.settings.assignments?.[task]
   if(!Array.isArray(routes)||!routes.length||routes.some(r=>!approvedProviders.includes(r.provider)))throw Error('Approved route required')
  }
  return {actor:p.actor,policyVersion:p.version,settingsVersion:settings.version,approvedProviders,settings}
 }
 async function repo(tenantId){const q=await queueForTenant(tenantId);if(q?.tenantId!==tenantId)throw Error('Queue tenant mismatch');return q}
 async function reconcile(tenantId){
  const p=await policy(tenantId);if(!p)return {state:'disabled',enqueued:0}
  return {state:'enabled',enqueued:await (await repo(tenantId)).enqueueClean(p)}
 }
 async function processNext(tenantId){
  const initial=await policy(tenantId);if(!initial)return null
  const queue=await repo(tenantId),job=await queue.claim();if(!job)return null
  async function recheck(){
   const p=await policy(tenantId)
   if(!p||p.actor!==job.actor||p.policyVersion!==job.policyVersion||p.settingsVersion!==job.settingsVersion||JSON.stringify(p.approvedProviders)!==JSON.stringify(normalizeProviders(job.approvedProviders)))throw Error('Automatic review consent or configuration changed')
   return p
  }
  let draft
  try{
   await recheck()
   const context={actor:job.actor,tenantId,documentId:job.documentId}
   const catalog=await catalogForTenant(tenantId)
   if(catalog?.tenantId!==tenantId)throw Error('Catalog tenant mismatch')
   const loader=createStoredCovenantLoader({authorize,openObject,extract,mode:'single_document',listSelectedDocuments:async()=>{
    const row=await catalog.getCleanCovenant(job.documentId,version(job.versionId))
    if(row.versionId!==job.versionId||row.sha256!==job.sha256||row.category!=='ccr')throw Error('Pinned version changed')
    return [row]
   }})
   const extracted=await loader(context),today=clock()
   // Legal evidence is trusted server data and cannot replace the extracted document.
   const legal=await loadVerifiedJurisdiction({...context,versionId:job.versionId,today})
   const bundle={...legal,documents:extracted.documents}
   const plan=buildSinglePlan(bundle,{today})
   if(plan.document.sha256!==job.sha256)throw Error('Pinned bytes changed')
   const workflow=createTenantSingleReview({
    authorize,loadBundle:async()=>bundle,clock:()=>today,
    tenantAiService:{
     getSettings:async()=> (await recheck()).settings,
     run:async input=>{await recheck();if(input.expectedSettingsVersion!==job.settingsVersion)throw Error('Settings changed');return tenantAiService.run(input)}
    },
    saveDraft:async({draft:value})=>{
     await recheck()
     if(value.sourceDigest!==plan.sourceDigest)throw Error('Source digest changed')
     draft={...value,document:{...value.document,versionId:job.versionId}}
     return job.id
    }
   })
   await workflow({...context,approvedProviders:job.approvedProviders})
   await recheck()
   if(!draft)throw Error('No private draft')
  }catch{
   await queue.finish({job,state:'failed'});return {id:job.id,state:'failed'}
  }
  const state=draft.status==='ready_for_review'?'completed':'incomplete'
  // Never replay ambiguous paid work if database completion fails. Claim remains running.
  await queue.finish({job,state,draft})
  return {id:job.id,state}
 }
 return {reconcile,processNext}
}
module.exports={createAutomaticCovenantReview}
