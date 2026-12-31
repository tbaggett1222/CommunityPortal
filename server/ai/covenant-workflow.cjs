// Server-only automated analysis; no benchmark data is available to this module.
const crypto=require('node:crypto')
const {validateInput}=require('./orchestrator.cjs')
const {TOPICS,RISK_TOPICS,PROFILE_ID}=require('./covenant-profile.cjs')
const TASKS=['comparison','conflicts','missing_provisions','risk_review']
function readCorpus(bundle) {
  if(!bundle||!Array.isArray(bundle.documents)||bundle.documents.length<2||bundle.documents.length>10) throw Error('Provide 2–10 complete documents')
  const names=new Set(),ids=new Set()
  const groups=bundle.documents.map(doc=>{
    if(typeof doc?.id!=='string'||!/^[a-zA-Z0-9_-]{1,60}$/.test(doc.id)||ids.has(doc.id)||
       typeof doc.title!=='string'||!doc.title.trim()||names.has(doc.title)||
       !/^[a-f0-9]{64}$/.test(doc.sha256||'')||doc.extractionStatus!=='complete'||
       !Number.isSafeInteger(doc.pageCount)||doc.pageCount<1||!Array.isArray(doc.pages)||
       doc.pages.length!==doc.pageCount) throw Error('Missing, incomplete or ambiguous document extraction')
    ids.add(doc.id);names.add(doc.title)
    const sources=doc.pages.map((p,i)=>{
      if(p.page!==i+1||typeof p.text!=='string'||p.text.trim().length<20) throw Error('Incomplete source page; verify OCR or provide a complete text copy')
      return {id:doc.id+'-p'+p.page,document:doc.title,section:typeof p.section==='string'?p.section:'',page:p.page,text:p.text}
    })
    return {id:doc.id,title:doc.title,sha256:doc.sha256,pageCount:doc.pageCount,sources}
  })
  const sources=groups.flatMap(g=>g.sources)
  const documents=groups.map(({sources,...doc})=>doc)
  // Include immutable file hashes as well as extracted pages. A replaced PDF with identical text
  // must invalidate prior publication and queued consent.
  return {groups,sources,documents,sourceDigest:crypto.createHash('sha256').update(JSON.stringify({documents,sources})).digest('hex')}
}
function buildPlan(bundle) {
  const {groups,sources,documents,sourceDigest}=readCorpus(bundle)
  // Single-pass plan retains its original fail-closed limit.
  validateInput({task:'comparison',profile:PROFILE_ID,sources})
  const stages=groups.map(g=>({id:'extract:'+g.id,request:{task:'extraction',profile:PROFILE_ID,sources:g.sources}}))
  for(const task of TASKS) stages.push({id:task,request:{task,profile:PROFILE_ID,sources}})
  return {documents,sourceDigest,stages}
}
function assessCoverage(stage, report) {
  const required=stage.request.task==='risk_review'?Object.keys(RISK_TOPICS):Object.keys(TOPICS)
  const requireCoverage=['extraction','comparison','risk_review'].includes(stage.request.task)
  const reviews=(report?.reports||[]).map(r=>{
    const findings=r.findings||[]
    const missing=requireCoverage?required.filter(t=>!findings.some(f=>f.topic===t)):[]
    // A comparison topic without evidence from every document is unresolved; it must not be called aligned.
    const docs=new Set(stage.request.sources.map(s=>s.document))
    const unresolved=stage.request.task==='comparison'?required.filter(t=>{
      const matches=findings.filter(f=>f.topic===t)
      const cited=new Set(matches.flatMap(f=>f.evidence.map(e=>e.document)))
      return matches.some(f=>f.kind==='uncertainty')||[...docs].some(d=>!cited.has(d))
    }):[]
    return {provider:r.provider,status:r.status,missingTopics:missing,unresolvedTopics:unresolved}
  })
  return {reviews,complete:report?.status==='ready_for_review'&&reviews.length>0&&reviews.every(r=>r.status==='ok'&&r.missingTopics.length===0)}
}
async function runCovenantWorkflow(bundle,{runTask}) {
  if(typeof runTask!=='function') throw Error('Trusted task runner required')
  const plan=buildReviewPlan(bundle)
  if(plan.mode==='batched_evidence')return require('./large-corpus-review.cjs').runBatchedReview(plan,{runTask,assessCoverage})
  const stages=[]
  for(const stage of plan.stages) {
    try {
      const report=await runTask(stage.request)
      stages.push({id:stage.id,task:stage.request.task,report,coverage:assessCoverage(stage,report)})
      if(report.status!=='ready_for_review') break
    } catch {
      stages.push({id:stage.id,task:stage.request.task,status:'failed'})
      break
    }
  }
  const completed=stages.length===plan.stages.length&&stages.every(s=>s.coverage?.complete)
  return {version:1,sourceDigest:plan.sourceDigest,documents:plan.documents,generatedAt:new Date().toISOString(),
    status:completed?'ready_for_review':'incomplete',requiresHumanReview:true,stages,
    views:{documents:stages.filter(s=>s.task==='extraction').map(s=>s.id),comparison:['comparison','conflicts','missing_provisions'].filter(id=>stages.some(s=>s.id===id)),risks:stages.filter(s=>s.task==='risk_review').map(s=>s.id)}}
}
// Deployment must supply authenticated server actor/tenant, trusted source loader, and private
// versioned draft repository. No HTTP endpoint, resident publication or client trust is implied.
function createTenantCovenantWorkflow({authorize,loadBundle,tenantAiService,saveDraft}) {
  if([authorize,loadBundle,saveDraft,tenantAiService?.run,tenantAiService?.getSettings].some(f=>typeof f!=='function')) throw Error('Missing trusted workflow service')
  return async ({actor,tenantId,approvedProviders})=>{
    if(!await authorize({actor,tenantId,action:'ai.configure'})||!await authorize({actor,tenantId,action:'ai.run'})||!await authorize({actor,tenantId,action:'unity.write'})) throw Error('Not authorized')
    const bundle=await loadBundle({actor,tenantId})
    const plan=buildReviewPlan(bundle)
    const current=await tenantAiService.getSettings({actor,tenantId})
    if(!Number.isSafeInteger(current?.version)||!Number.isSafeInteger(current?.settings?.monthlyBudgetCents)||current.settings.monthlyBudgetCents<=0)throw Error('AI settings or spending limit unavailable')
    const routes=plan.requiredTasks.map(task=>current.settings.assignments?.[task])
    if(routes.some(r=>!Array.isArray(r)||r.length<1||r.length>2||r.some(v=>!Array.isArray(approvedProviders)||!approvedProviders.includes(v.provider))))throw Error('Every analysis task requires an approved provider route')
    const draft=await runCovenantWorkflow(bundle,{runTask:request=>tenantAiService.run({actor,tenantId,request,approvedProviders,expectedSettingsVersion:current.version})})
    const id=await saveDraft({actor,tenantId,draft})
    return {id,...draft}
  }
}
function buildReviewPlan(bundle){
  const corpus=readCorpus(bundle)
  if(corpus.sources.length<=1000&&corpus.sources.reduce((n,s)=>n+s.text.length,0)<=300000){
    const plan=buildPlan(bundle);return {...plan,mode:'full_corpus',requiredTasks:[...new Set(plan.stages.map(s=>s.request.task))]}
  }
  return require('./large-corpus-review.cjs').buildBatchedPlan(corpus)
}
module.exports={buildPlan,buildReviewPlan,assessCoverage,runCovenantWorkflow,createTenantCovenantWorkflow}
