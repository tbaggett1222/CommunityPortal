// Server-only legal-source assessment. No live fetch, publication or legal conclusion.
// The host MUST supply a tenant-scoped registry of independently verified official
// excerpts and confirmed jurisdiction/lot applicability, not browser claims.
const crypto=require('node:crypto')
const {validateInput}=require('./orchestrator.cjs')
const {TOPICS}=require('./covenant-profile.cjs')
const sha=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex')
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,60}$/.test(v)
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
const levels=['state','county','municipal','special']
function urlAllowed(raw,hosts){
 try{
  const u=new URL(raw)
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&hosts.includes(u.hostname)&&u.href.length<=2000
 }catch{return false}
}
function buildJurisdictionPlan(bundle,{today=new Date().toISOString().slice(0,10),maxAgeDays=90,mode="cross_document"}={}){
 if(!date(today)||!Number.isSafeInteger(maxAgeDays)||maxAgeDays<1||maxAgeDays>365)throw Error('Invalid assessment date or freshness policy')
 if(!['cross_document','single_document'].includes(mode))throw Error('Invalid review mode')
 if(!bundle||!Array.isArray(bundle.documents)||(mode==='single_document'?bundle.documents.length!==1:bundle.documents.length<2||bundle.documents.length>10)||
    !Array.isArray(bundle.jurisdictions)||!bundle.jurisdictions.length||bundle.jurisdictions.length>30||
    !Array.isArray(bundle.authorities)||!bundle.authorities.length||bundle.authorities.length>500||
    bundle.country!=='US'||bundle.jurisdictionsVerified!==true||!date(bundle.jurisdictionVerifiedOn)||bundle.jurisdictionVerifiedOn>today)
  throw Error('Verified US HOA jurisdiction and complete covenant sources required')
 if((Date.parse(today)-Date.parse(bundle.jurisdictionVerifiedOn))/86400000>maxAgeDays)throw Error('Jurisdiction verification is stale')
 const docs=new Map()
 for(const d of bundle.documents){
  if(!id(d?.id)||docs.has(d.id)||!text(d.title,200)||!Array.isArray(d.pages)||!d.pages.length||d.pageCount!==d.pages.length||
     d.extractionStatus!=='complete'||!(/^[a-f0-9]{64}$/).test(d.sha256||''))throw Error('Incomplete or ambiguous covenant source')
  if(d.pages.some((p,i)=>p.page!==i+1||!text(p.text,300000)||p.text.trim().length<20))throw Error('Incomplete covenant page')
  docs.set(d.id,d)
 }
 const groups=new Map()
 for(const j of bundle.jurisdictions){
  if(!id(j?.id)||groups.has(j.id)||!levels.includes(j.level)||!text(j.name,120)||
    !text(j.applicability,500)||!Array.isArray(j.documentIds)||!j.documentIds.length||new Set(j.documentIds).size!==j.documentIds.length||
    j.documentIds.some(d=>!docs.has(d))||!Array.isArray(j.officialHosts)||!j.officialHosts.length||
    j.officialHosts.some(h=>typeof h!=='string'||!/^[a-z0-9.-]+$/.test(h)||!h.includes('.'))||
    (j.level==='state'?j.parentId!=null:!id(j.parentId)))throw Error('Unverified or ambiguous jurisdiction mapping')
  groups.set(j.id,j)
 }
 if(![...groups.values()].some(j=>j.level==='state')||![...groups.values()].some(j=>j.level==='county'))throw Error('State and county coverage required')
 for(const j of groups.values()){
  const parent=groups.get(j.parentId)
  if(j.level==='county'&&(!parent||parent.level!=='state'))throw Error('County state mapping required')
  if(['municipal','special'].includes(j.level)&&(!parent||parent.level!=='county'))throw Error('Local county mapping required')
  if(j.level==='county'&&!['incorporated','unincorporated','mixed'].includes(j.municipalStatus))throw Error('Municipal applicability must be verified')
  if(j.level==='county'&&j.municipalStatus!=='unincorporated'&&![...groups.values()].some(k=>k.level==='municipal'&&k.parentId===j.id))throw Error('Applicable municipal authority required')
  if(parent&&j.documentIds.some(d=>!parent.documentIds.includes(d)))throw Error('Inconsistent document applicability')
 }
 const covered=new Set([...groups.values()].filter(j=>j.level==='county').flatMap(j=>j.documentIds))
 if([...docs.keys()].some(d=>!covered.has(d)))throw Error('Every covenant needs confirmed county applicability')
 const verified=new Map()
 for(const a of bundle.authorities){
  const j=groups.get(a?.jurisdictionId)
  if(!id(a?.id)||verified.has(a.id)||!j||a.verificationStatus!=='verified_official_excerpt'||
     !text(a.authority,150)||!text(a.citation,150)||!text(a.title,180)||!text(a.text,50000)||
     !date(a.retrievedOn)||!date(a.verifiedOn)||!date(a.effectiveOn)||a.effectiveOn>today||
     a.retrievedOn>a.verifiedOn||a.verifiedOn>today||
     (Date.parse(today)-Date.parse(a.retrievedOn))/86400000>maxAgeDays||
     (a.expiresOn!==null&&(!date(a.expiresOn)||a.expiresOn<=today))||
     !urlAllowed(a.url,j.officialHosts)||a.excerptDigest!==sha(a.text))throw Error('Missing, stale or unverified official source')
  verified.set(a.id,a)
 }
 const stages=[]
 for(const j of groups.values()){
  const legal=[...verified.values()].filter(a=>a.jurisdictionId===j.id)
  if(!legal.length)throw Error('No verified official source for '+j.id)
  const covenant=j.documentIds.flatMap(d=>docs.get(d).pages.map(p=>({id:'ccr-'+d+'-'+p.page,document:docs.get(d).title,section:typeof p.section==='string'?p.section.slice(0,300):'',page:p.page,text:p.text})))
  const authority=legal.map(a=>({id:'law-'+a.id,document:a.authority+' · '+a.title.slice(0,120),section:a.citation,page:1,text:a.text}))
  const question='Jurisdiction scope: '+j.level+' '+j.name+'; confirmed applicability: '+j.applicability+'. Compare private covenant passages (ccr- IDs) against supplied verified official excerpts (law- IDs). Use only these excerpts, not memory or external research. A local authority excerpt is not a complete legal code. Explain the precise potential conflict, conditional consequence of inaction, suggested action and limitations in analysis; no legal conclusion. For material findings cite exact passages from BOTH types. For gaps return uncertainty; no potential-omission claims. Cover each stable topic identifier, or return uncertainty: '+Object.entries(TOPICS).map(([k,v])=>k+'='+v).join('; ')
  const request={task:'legal_research',question,sources:[...covenant,...authority]}
  validateInput(request) // no silent truncation; large corpus must use a separately validated batching approach
  stages.push({jurisdiction:{id:j.id,level:j.level,name:j.name,applicability:j.applicability,documentIds:j.documentIds},request})
 }
 const manifest=[...verified.values()].map(a=>({sourceId:'law-'+a.id,jurisdictionId:a.jurisdictionId,authority:a.authority,citation:a.citation,title:a.title,url:a.url,retrievedOn:a.retrievedOn,verifiedOn:a.verifiedOn,effectiveOn:a.effectiveOn,expiresOn:a.expiresOn,excerptDigest:a.excerptDigest}))
 return {stages,manifest,sourceDigest:sha({today,country:bundle.country,jurisdictionVerifiedOn:bundle.jurisdictionVerifiedOn,jurisdictions:bundle.jurisdictions,documents:bundle.documents.map(d=>({id:d.id,sha256:d.sha256,pages:d.pages})),authorities:manifest}),assessmentDate:today}
}
function projectLegalFindings(stage,report,expectedProviders){
 if(report?.status!=='ready_for_review'||!Array.isArray(report.reports)||report.reports.length!==expectedProviders.length||
    new Set(report.reports.map(r=>r.provider)).size!==expectedProviders.length||report.reports.some(r=>!expectedProviders.includes(r.provider)||r.status!=='ok'||!Array.isArray(r.findings)||r.findings.length>150))throw Error('Provider review incomplete')
 const byId=new Map(stage.request.sources.map(s=>[s.id,s]))
 return report.reports.map(r=>{
  const findings=r.findings.map(f=>{
   if(!Object.hasOwn(TOPICS,f.topic)||!['observation','conflict','proposal','uncertainty'].includes(f.kind)||!text(f.analysis,6000)||!Array.isArray(f.evidence)||f.evidence.length>30)throw Error('Invalid legal finding')
   const evidence=f.evidence.map(e=>{
    const s=byId.get(e?.sourceId)
    if(!s||!text(e.quote,3000)||!s.text.includes(e.quote))throw Error('Unverified legal quotation')
    return {sourceId:s.id,document:s.document,section:s.section,page:s.id.startsWith('law-')?null:s.page,quote:e.quote}
   })
   if(f.kind!=='uncertainty'&&(!evidence.some(e=>e.sourceId.startsWith('ccr-'))||!evidence.some(e=>e.sourceId.startsWith('law-'))))throw Error('Both covenant and legal evidence required')
   return {topic:f.topic,kind:f.kind,analysis:f.analysis,evidence}
  })
  return {provider:r.provider,findings,missingTopics:Object.keys(TOPICS).filter(t=>!findings.some(f=>f.topic===t)),uncertainTopics:[...new Set(findings.filter(f=>f.kind==='uncertainty').map(f=>f.topic))]}
 })
}
function createTenantJurisdictionReview({authorize,loadVerifiedBundle,tenantAiService,saveDraft,clock=()=>new Date().toISOString().slice(0,10)}){
 if([authorize,loadVerifiedBundle,tenantAiService?.getSettings,tenantAiService?.run,saveDraft,clock].some(f=>typeof f!=='function'))throw Error('Trusted review services required')
 return async({actor,tenantId,approvedProviders})=>{
  for(const action of ['unity.write','ai.configure','ai.run'])if(!await authorize({actor,tenantId,action}))throw Error('Not authorized')
  const plan=buildJurisdictionPlan(await loadVerifiedBundle({actor,tenantId}),{today:clock()})
  const settings=await tenantAiService.getSettings({actor,tenantId})
  const routes=settings?.settings?.assignments?.legal_research
  if(!Number.isSafeInteger(settings?.version)||!Number.isSafeInteger(settings.settings.monthlyBudgetCents)||settings.settings.monthlyBudgetCents<=0||
     !Array.isArray(routes)||routes.length<1||routes.length>2||new Set(routes.map(r=>r.provider)).size!==routes.length||
     routes.some(r=>!Array.isArray(approvedProviders)||!approvedProviders.includes(r.provider)))throw Error('Approved legal research provider and budget required')
  const results=[]
  for(const stage of plan.stages){
   try{
    if(!await authorize({actor,tenantId,action:'unity.write'}))throw Error('Not authorized')
    const report=await tenantAiService.run({actor,tenantId,request:stage.request,approvedProviders,expectedSettingsVersion:settings.version})
    const providers=projectLegalFindings(stage,report,routes.map(r=>r.provider))
    results.push({jurisdiction:stage.jurisdiction,providers,status:providers.every(p=>p.missingTopics.length===0)?'review_required':'incomplete'})
    if(results.at(-1).status==='incomplete')break
   }catch{results.push({jurisdiction:stage.jurisdiction,status:'incomplete'});break}
  }
  const status=results.length===plan.stages.length&&results.every(r=>r.status==='review_required')?'ready_for_review':'incomplete'
  const draft={kind:'jurisdiction_assessment_draft',version:1,assessmentDate:plan.assessmentDate,sourceDigest:plan.sourceDigest,legalSources:plan.manifest,results,status,requiresAttorneyReview:true,published:false}
  if(!await authorize({actor,tenantId,action:'unity.write'}))throw Error('Not authorized')
  // Freshness of the exact verified source inventory must be checked again before any future publication.
  return {id:await saveDraft({actor,tenantId,draft}),...draft}
 }
}
module.exports={buildJurisdictionPlan,projectLegalFindings,createTenantJurisdictionReview}
