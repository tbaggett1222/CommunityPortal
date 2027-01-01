// Independent case review: never replaces a multi-document published review.
// All dependencies must be trusted server services. No automatic provider or publication.
const {createHash}=require('node:crypto')
const {validateInput,parseResults}=require('./orchestrator.cjs')
const {TOPICS,RISK_TOPICS,PROFILE_ID}=require('./covenant-profile.cjs')
const {buildSingleSectionTable}=require('./single-section-table.cjs')
const {buildExecutiveSummary}=require('./document-summary.cjs')
const {buildJurisdictionPlan,projectLegalFindings}=require('./jurisdiction-review.cjs')
const {assessCoverage}=require('./covenant-workflow.cjs')
const permissions=['unity.write','ai.configure','ai.run']
const idPattern=/^[A-Za-z0-9_-]{1,60}$/
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
function buildSinglePlan(bundle,{today}={}){
 if(!Array.isArray(bundle?.documents)||bundle.documents.length!==1)throw Error('Select exactly one CC&R')
 const d=bundle.documents[0]
 if(d?.category!=='ccr'||typeof d?.id!=='string'||!idPattern.test(d.id)||typeof d.title!=='string'||!d.title.trim()||d.title.length>200||
  d.extractionStatus!=='complete'||!(/^[a-f0-9]{64}$/).test(d.sha256||'')||
  !Number.isSafeInteger(d.pageCount)||d.pageCount<1||!Array.isArray(d.pages)||d.pages.length!==d.pageCount||
  d.pages.some((p,i)=>p.page!==i+1||typeof p.text!=='string'||p.text.trim().length<20))throw Error('Complete verified document extraction required')
 const sources=d.pages.map(p=>({id:d.id+'-p'+p.page,document:d.title,section:typeof p.section==='string'?p.section:'',page:p.page,text:p.text}))
 const questions={
  extraction:'Assess this one document, summarize its purpose and material provisions, obligations, rights, thresholds and procedures. Do not infer facts about other documents.',
  conflicts:'Identify internal contradictions, ambiguous rules, exceptions, conflicting thresholds and concerns within this one document only. Do not compare against unavailable documents.',
  missing_provisions:'Flag potential gaps in this one complete document only. Other bylaws, amendments or rules may supply missing provisions; distinguish uncertainty from an established gap.',
  risk_review:'Assess potential risks from the provisions or unresolved ambiguities in this one document. Do not require another CC&R or assume missing amendments. Distinguish conditional impact, priority, next action and limitations.'
 }
 const stages=Object.entries(questions).map(([task,question])=>({id:task==='extraction'?'extract:'+d.id:task,request:validateInput({task,question,profile:PROFILE_ID,sources})}))
 let legal=null
 try{legal=buildJurisdictionPlan(bundle,{today,mode:'single_document'})}catch{/* Never substitute unverified legal text. */}
 return {document:{id:d.id,title:d.title,pageCount:d.pageCount,sha256:d.sha256},stages,legal,sourceDigest:sha({mode:'single_document',document:d,sources,legalDigest:legal?.sourceDigest||null})}
}
function validateReport(stage,report,expected){
 if(report?.status!=='ready_for_review'||!Array.isArray(report.reports)||report.reports.length!==expected.length||
    new Set(report.reports.map(r=>r.provider)).size!==expected.length||report.reports.some(r=>!expected.includes(r.provider)||r.status!=='ok'))throw Error('Incomplete provider result')
 return {...report,reports:report.reports.map(r=>({provider:r.provider,status:'ok',findings:parseResults(JSON.stringify({findings:r.findings}),stage.request.sources,PROFILE_ID,stage.request.task)}))}
}
function createTenantSingleReview({authorize,loadBundle,tenantAiService,saveDraft,clock=()=>new Date().toISOString().slice(0,10)}){
 if([authorize,loadBundle,tenantAiService?.getSettings,tenantAiService?.run,saveDraft,clock].some(f=>typeof f!=='function'))throw Error('Trusted single-document services required')
 async function allowed(actor,tenantId){for(const action of permissions)if(!await authorize({actor,tenantId,action}))throw Error('Not authorized')}
 return async ({actor,tenantId,documentId,approvedProviders})=>{
  if(typeof documentId!=='string'||!idPattern.test(documentId))throw Error('Invalid document selection')
  await allowed(actor,tenantId)
  const ctx={actor,tenantId,documentId},today=clock(),bundle=await loadBundle(ctx)
  const plan=buildSinglePlan(bundle,{today})
  if(plan.document.id!==documentId)throw Error('Wrong selected document')
  const settings=await tenantAiService.getSettings({actor,tenantId})
  if(!Number.isSafeInteger(settings?.version)||!Number.isSafeInteger(settings?.settings?.monthlyBudgetCents)||settings.settings.monthlyBudgetCents<=0)throw Error('Approved spending limit required')
  const tasks=[...plan.stages.map(s=>s.request.task),...(plan.legal?['legal_research']:[])]
  const routes=new Map(tasks.map(t=>[t,settings.settings.assignments?.[t]]))
  for(const r of routes.values())if(!Array.isArray(r)||r.length<1||r.length>2||new Set(r.map(x=>x.provider)).size!==r.length||r.some(x=>!Array.isArray(approvedProviders)||!approvedProviders.includes(x.provider)))throw Error('Approved provider route required')
  async function run(request){await allowed(actor,tenantId);return tenantAiService.run({actor,tenantId,request,approvedProviders,expectedSettingsVersion:settings.version})}
  const stages=[]
  for(const stage of plan.stages){
   try{
    const report=validateReport(stage,await run(stage.request),routes.get(stage.request.task).map(x=>x.provider))
    const coverage=assessCoverage(stage,report)
    // Concerns/gaps must explicitly address each topic, even if uncertainty.
    const complete=coverage.complete&&report.reports.every(r=>Object.keys(stage.request.task==='risk_review'?RISK_TOPICS:TOPICS).every(topic=>r.findings.some(f=>f.topic===topic)))
    stages.push({id:stage.id,task:stage.request.task,report,status:complete?'review_required':'incomplete'})
    if(!complete)break
   }catch{stages.push({id:stage.id,task:stage.request.task,status:'incomplete'});break}
  }
  const documentComplete=stages.length===plan.stages.length&&stages.every(s=>s.status==='review_required')
  const legalResults=[]
  if(documentComplete&&plan.legal)for(const stage of plan.legal.stages){
   try{const providers=projectLegalFindings(stage,await run(stage.request),routes.get('legal_research').map(x=>x.provider));const status=providers.every(p=>p.missingTopics.length===0)?'review_required':'incomplete';legalResults.push({jurisdiction:stage.jurisdiction,providers,status});if(status==='incomplete')break}
   catch{legalResults.push({jurisdiction:stage.jurisdiction,status:'incomplete'});break}
  }
  const legalStatus=!plan.legal?'not_assessed':legalResults.length===plan.legal.stages.length&&legalResults.every(r=>r.status==='review_required')?'review_required':'incomplete'
  const extraction=stages.find(s=>s.task==='extraction')
  const findings=(extraction?.report?.reports||[]).flatMap(r=>r.findings.map(f=>({...f,provider:r.provider})))
  const summary=buildExecutiveSummary(plan.document,findings,extraction?.status==='review_required')
  const draft={kind:'single_covenant_assessment_draft',version:1,mode:'single_document',document:plan.document,
   sourceDigest:plan.sourceDigest,assessmentDate:today,summary,stages,sectionTable:buildSingleSectionTable(plan,stages),
   compliance:{status:legalStatus,legalSources:plan.legal?.manifest||[],results:legalResults,requiresAttorneyReview:true,determination:'not_determined'},
   status:documentComplete&&legalStatus==='review_required'?'ready_for_review':'incomplete',requiresHumanReview:true,published:false}
  await allowed(actor,tenantId)
  return {id:await saveDraft({actor,tenantId,draft}),...draft}
 }
}
module.exports={buildSinglePlan,createTenantSingleReview}
