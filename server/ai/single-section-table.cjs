// Source-linked draft projection. No publication, network, new model calls or legal conclusions.
const {parseResults}=require('./orchestrator.cjs')
const {PROFILE_ID}=require('./covenant-profile.cjs')
const TASKS=['extraction','conflicts','missing_provisions','risk_review']
function buildSingleSectionTable(plan,stages){
 const d=plan?.document
 const sources=plan?.stages?.find(s=>s.request?.task==='extraction')?.request?.sources
 if(!d||!Array.isArray(sources)||sources.length!==d.pageCount||sources.some((s,i)=>s.page!==i+1||s.id!==d.id+'-p'+s.page||s.document!==d.title))throw Error('Single-document source manifest required')
 const rows=[],bySource=new Map()
 for(const source of sources){
  const section=source.section?.trim()||''
  // Only merge successive pages that have the same source-provided section label.
  let row=rows.at(-1)
  if(!section||row?.section!==section){
   row={id:'section-p'+source.page,section, label:section||'Page '+source.page,pages:[],provisions:[],concerns:[],risks:[]}
   rows.push(row)
  }
  row.pages.push(source.page);bySource.set(source.id,row)
 }
 const unassigned=[]
 for(const task of TASKS){
  const stage=stages.find(s=>s.task===task)
  if(stage?.status!=='review_required'||stage.report?.status!=='ready_for_review')continue
  for(const report of stage.report.reports||[]){
   if(report.status!=='ok')continue
   // Revalidate exact quote/source references against the trusted extracted document.
   const findings=parseResults(JSON.stringify({findings:report.findings}),sources,PROFILE_ID,task)
   for(const f of findings){
    const projected={provider:report.provider,task,...f}
    const targets=new Set(f.evidence.map(e=>bySource.get(e.sourceId)))
    if(!targets.size){unassigned.push(projected);continue}
    for(const row of targets)row[task==='extraction'?'provisions':task==='risk_review'?'risks':'concerns'].push(projected)
   }
  }
 }
 return {kind:'single_document_section_table_draft',document:{id:d.id,title:d.title,sha256:d.sha256,pageCount:d.pageCount},requiresHumanReview:true,published:false,
  rows:rows.map(r=>{
   const summaries=r.provisions.filter(f=>f.kind==='observation')
   const severities=new Set(r.risks.map(f=>f.severity))
   // No severity inferred from missing or conflicting results. A finding is not a legal determination.
   const severity=r.risks.length&&severities.size===1&&r.risks.every(f=>f.kind!=='uncertainty'&&f.evidence.length>0)?r.risks[0].severity:'unknown'
   return {...r,coverage:summaries.length?'source_observations':'not_assessed',severity}
  }),unassigned}
}
module.exports={buildSingleSectionTable}
