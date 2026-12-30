// Deployment injects authenticated identity, trusted source digest and tenant-scoped repository.
// Reuse the existing append-only AI report storage; no new database tables.
const {projectReview}=require('./review-projection.cjs')
const idPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
function createReviewPublication({authorize,repositoryForTenant,getCurrentSourceDigest}) {
  if([authorize,repositoryForTenant,getCurrentSourceDigest].some(f=>typeof f!=='function'))throw Error('Trusted publication services required')
  async function context(actor,tenantId,action){
    if(!await authorize({actor,tenantId,action})||(action==='unity.write'&&!await authorize({actor,tenantId,action:'ai.configure'})))throw Error('Not authorized')
    return repositoryForTenant(tenantId)
  }
  async function draftFor(repo,id){
    if(typeof id!=='string'||!idPattern.test(id))throw Error('Invalid report ID')
    const record=await repo.getReport(id)
    if(record?.kind!=='covenant_review_draft')throw Error('Draft unavailable')
    return record.draft
  }
  return {
    async saveDraft({actor,tenantId,draft}){
      const repo=await context(actor,tenantId,'unity.write')
      projectReview(draft)
      return repo.appendReport({kind:'covenant_review_draft',draft})
    },
    async getDraft({actor,tenantId,id}){
      const repo=await context(actor,tenantId,'unity.write')
      const draft=await draftFor(repo,id)
      return {id,review:projectReview(draft),published:false}
    },
    async publish({actor,tenantId,id,acknowledged}){
      const repo=await context(actor,tenantId,'unity.write')
      if(acknowledged!==true)throw Error('Review approval required')
      const draft=await draftFor(repo,id)
      const view=projectReview(draft)
      if(draft.analysisMode==='batched_evidence'||draft.status!=='ready_for_review'||view.risks.some(r=>['not_assessed','detail_missing'].includes(r.coverage)))throw Error('Incomplete review cannot be published')
      const current=await getCurrentSourceDigest({actor,tenantId})
      if(current!==view.sourceDigest)throw Error('Source documents changed; rerun review')
      // Publication acknowledges review, not legal validity; uncertain and disagreeing topics remain labeled.
      const record={kind:'covenant_review_published',draftId:id,sourceDigest:current,publishedAt:new Date().toISOString(),review:view}
      return {id:await repo.appendReport(record),publishedAt:record.publishedAt}
    },
    async getPublished({actor,tenantId}){
      const repo=await context(actor,tenantId,'unity.read')
      const published=await repo.getLatestPublishedReview()
      if(!published||published.kind!=='covenant_review_published')return {state:'not_published'}
      if(published.sourceDigest!==await getCurrentSourceDigest({actor,tenantId}))return {state:'stale'}
      return {state:'published',publishedAt:published.publishedAt,review:published.review}
    }
  }
}
module.exports={createReviewPublication}
