// Offline comparator only. Never import benchmark into model instructions.
const fs=require('node:fs')
const benchmark=require('./benchmarks/falling-waters.json')
function compareBenchmark(draft,fixture=benchmark){
  if(!Array.isArray(draft?.stages)||!Array.isArray(draft?.documents))throw Error('Invalid draft')
  const checks=fixture.checks.map(check=>{
    const expectedDocs=check.year?draft.documents.filter(d=>new RegExp('\\b'+check.year+'\\b').test(d.title)):[]
    const stages=draft.stages.filter(s=>s.task===check.stage&&(!check.year||expectedDocs.length===1&&s.id==='extract:'+expectedDocs[0].id))
    const candidates=stages.flatMap(s=>(s.report?.reports||[]).flatMap(r=>(r.findings||[]).filter(f=>f.topic===check.topic).map(f=>({provider:r.provider,kind:f.kind,analysis:f.analysis,evidence:f.evidence||[],severity:f.severity}))))
    const matched=candidates.filter(f=>f.kind!=='uncertainty'&&f.evidence.length>0&&check.patterns.every(p=>new RegExp(p,'i').test(f.analysis+' '+f.evidence.map(e=>e.quote).join(' '))))
    return {id:check.id,topic:check.topic,stage:check.stage,year:check.year||null,status:matched.length?'candidate_match_needs_review':candidates.length?'difference_or_uncertainty':'not_found',candidateCount:candidates.length,matchingProviders:[...new Set(matched.map(f=>f.provider))]}
  })
  return {benchmark:fixture.name,source:fixture.source,note:fixture.note,draftStatus:draft.status,total:checks.length,candidateMatches:checks.filter(c=>c.status==='candidate_match_needs_review').length,checks,requiresHumanReview:true}
}
if(require.main===module){
  try{
    const [input,output]=process.argv.slice(2)
    if(!input||!output)throw Error('Usage: node scripts/compare-covenant-benchmark.cjs draft.json benchmark-result.json')
    const report=compareBenchmark(JSON.parse(fs.readFileSync(input,'utf8')))
    fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600})
    console.log(report.candidateMatches+'/'+report.total+' candidate matches; not a legal accuracy score.')
  }catch{console.error('Benchmark failed. Check draft and output paths.');process.exitCode=1}
}
module.exports={compareBenchmark}
