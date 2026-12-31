// Compose existing trusted review components. No automatic mount, external calls or fallback identity.
// Host must provide verified session auth, private source catalog, tenant placement and budget-controlled AI.
const {createReviewHttpHandler}=require('./review-http.cjs')
const {createReviewPublication}=require('./review-publication.cjs')
const {createTenantCovenantWorkflow,buildReviewPlan}=require('./covenant-workflow.cjs')
const {normalizeProviders,validActor}=require('../data/review-jobs-postgres.cjs')
const digestPattern=/^[a-f0-9]{64}$/
const permissions=['unity.write','ai.configure','ai.run']
function createReviewRuntime({authenticate,authorize,verifyMutation,allowedOrigin,repositoryForTenant,jobRepositoryForTenant,getCurrentSourceDigest,loadBundle,tenantAiService}){
 if([authenticate,authorize,verifyMutation,repositoryForTenant,jobRepositoryForTenant,getCurrentSourceDigest,loadBundle,tenantAiService?.run,tenantAiService?.getSettings].some(x=>typeof x!=='function'))throw Error('Trusted review runtime dependencies required')
 async function approve({actor,tenantId}){
  if(!validActor(actor))throw Error('Stable authenticated actor ID required')
  for(const action of permissions)if(!await authorize({actor,tenantId,action}))throw Error('Review not authorized')
 }
 async function current(context){
  const [sourceDigest,settings]=await Promise.all([getCurrentSourceDigest(context),tenantAiService.getSettings(context)])
  if(!digestPattern.test(sourceDigest||'')||!Number.isSafeInteger(settings?.version)||settings.version<1||!Number.isSafeInteger(settings.settings?.monthlyBudgetCents)||settings.settings.monthlyBudgetCents<=0)throw Error('Review source or AI settings not ready')
  return {sourceDigest,settingsVersion:settings.version}
 }
 const publication=createReviewPublication({authorize,repositoryForTenant,getCurrentSourceDigest})
 const queue={
  async enqueue({actor,tenantId,approvedProviders}){
   const context={actor,tenantId};await approve(context)
   const approved=normalizeProviders(approvedProviders)
   const pinned=await current(context)
   return (await jobRepositoryForTenant(tenantId)).enqueue({actor,approvedProviders:approved,...pinned})
  },
  async get({actor,tenantId,id}){
   // Only the authenticated initiating administrator can read this job.
   for(const action of ['unity.write','ai.configure'])if(!await authorize({actor,tenantId,action}))throw Error('Review not authorized')
   return (await jobRepositoryForTenant(tenantId)).get({actor,id})
  }
 }
 const handler=createReviewHttpHandler({authenticate,authorize,verifyMutation,allowedOrigin,queue,publication})
 async function processNext(tenantId){
  // Called by a trusted worker for a tenant obtained from the platform placement registry.
  const repo=await jobRepositoryForTenant(tenantId),job=await repo.claim()
  if(!job)return null
  const context={actor:job.actor,tenantId}
  let result
  try{
   await approve(context)
   const pinned=await current(context)
   if(pinned.sourceDigest!==job.sourceDigest||pinned.settingsVersion!==job.settingsVersion)throw Error('Review inputs changed')
   const workflow=createTenantCovenantWorkflow({
    authorize,
    loadBundle:async ctx=>{
     const bundle=await loadBundle(ctx)
     if(buildReviewPlan(bundle).sourceDigest!==job.sourceDigest)throw Error('Review source changed')
     return bundle
    },
    tenantAiService:{
     async getSettings(ctx){const value=await tenantAiService.getSettings(ctx);if(value?.version!==job.settingsVersion)throw Error('Review settings changed');return value},
     async run(input){if(input.expectedSettingsVersion!==job.settingsVersion)throw Error('Review settings changed');return tenantAiService.run(input)}
    },
    saveDraft:ctx=>publication.saveDraft(ctx)
   })
   result=await workflow({...context,approvedProviders:normalizeProviders(job.approvedProviders)})
   if(result.sourceDigest!==job.sourceDigest)throw Error('Review source changed')
  }catch{
   await repo.finish({id:job.id,claimId:job.claimId,state:'failed'})
   return {id:job.id,state:'failed'}
  }
  const state=result.status==='ready_for_review'?'completed':'incomplete'
  // On a database fault, leave the claim running. Never replay an ambiguous paid job.
  await repo.finish({id:job.id,claimId:job.claimId,state,draftId:result.id})
  return {id:job.id,state,draftId:result.id}
 }
 return {handler,processNext}
}
module.exports={createReviewRuntime}
