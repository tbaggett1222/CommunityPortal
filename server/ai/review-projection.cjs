// Shared resident/admin presentation from one source-bound workflow draft.
const domains=require('../../config/covenant-risk-domains.json')
const {TOPICS}=require('./covenant-profile.cjs')
const {buildExecutiveSummary}=require('./document-summary.cjs')
const levels=['critical','high','medium','low','unknown']
const fields=['impact','recommendation','limitations']
function safeFindings(stage,topic){
  return (stage?.report?.reports||[]).filter(r=>r.status==='ok').flatMap(r=>(r.findings||[]).filter(f=>!topic||f.topic===topic).map(f=>({
    provider:r.provider,topic:f.topic,kind:f.kind,analysis:f.analysis,
    ...(fields.every(k=>typeof f[k]==='string'&&f[k].trim())&&levels.includes(f.severity)?{severity:f.kind==='uncertainty'?'unknown':f.severity,impact:f.impact,recommendation:f.recommendation,limitations:f.limitations}:{}),
    evidence:(f.evidence||[]).map(e=>({document:e.document,page:e.page,section:e.section,quote:e.quote,sourceId:e.sourceId}))
  })))
}
function projectReview(draft){
  if(!draft||draft.version!==1||!Array.isArray(draft.documents)||!Array.isArray(draft.stages)||!/^([a-f0-9]{64})$/.test(draft.sourceDigest||''))throw Error('Invalid workflow draft')
  const stages=draft.stages
  const batched=draft.analysisMode==='batched_evidence'
  const risk=stages.find(s=>s.id==='risk_review')
  const risks=Object.entries(domains).map(([id,d])=>{
    const findings=safeFindings(risk,id)
    const detailed=findings.filter(f=>f.severity&&f.impact&&f.recommendation&&f.limitations)
    const severitySet=new Set(detailed.map(f=>f.severity))
    // Never turn missing, conflicting, or uncertain assessments into a definitive label.
    const severity=severitySet.size===1&&detailed.length===findings.length&&detailed.length>0&&detailed.every(f=>f.kind!=='uncertainty'&&f.evidence.length>0)?detailed[0].severity:'unknown'
    return {id,...d,severity:batched?'unknown':severity,coverage:batched&&findings.length?'uncertain':!findings.length?'not_assessed':detailed.length!==findings.length?'detail_missing':severitySet.size>1?'disagreement':severity==='unknown'?'uncertain':'candidate',findings}
  })
  const documents=draft.documents.map(d=>{
    const findings=batched?stages.filter(s=>s.task==='extraction'&&s.documentId===d.id).flatMap(s=>safeFindings(s)):safeFindings(stages.find(s=>s.id==='extract:'+d.id))
    return {id:d.id,title:d.title,pageCount:d.pageCount,findings,executiveSummary:buildExecutiveSummary(d,findings,!batched&&draft.status==='ready_for_review')}
  })
  const comparison=Object.entries(TOPICS).map(([id,title])=>({id,title,findings:['comparison','conflicts','missing_provisions'].flatMap(task=>safeFindings(stages.find(s=>s.id===task),id).map(f=>({...f,task})))}))
  return {version:1,sourceDigest:draft.sourceDigest,generatedAt:draft.generatedAt,status:draft.status,...(batched?{analysisMode:draft.analysisMode,batchProgress:draft.batchProgress}:{}),documents,comparison,risks}
}
module.exports={projectReview}
