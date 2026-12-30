// Operator-only local runner. Defaults to no network; live execution requires explicit flag.
// Never run in GitHub Actions or publish source/draft files.
const fs=require('node:fs/promises')
const {buildReviewPlan,runCovenantWorkflow}=require('./covenant-workflow.cjs')
const {analyze}=require('./orchestrator.cjs')
const providers=require('./providers.cjs')
async function main(){
  const [sourceFile,outputFile,flag]=process.argv.slice(2)
  if(!sourceFile||!outputFile||(flag!==undefined&&flag!=='--send-to-providers'))throw Error('Usage: node server/ai/run-covenant-review.cjs sources.json draft.json [--send-to-providers]')
  if((await fs.stat(sourceFile)).size>8000000)throw Error('Source file too large')
  const bundle=JSON.parse(await fs.readFile(sourceFile,'utf8')),plan=buildReviewPlan(bundle)
  const assignments=process.env.PORTAL_COVENANT_ASSIGNMENTS?JSON.parse(process.env.PORTAL_COVENANT_ASSIGNMENTS):Object.fromEntries(['extraction','comparison','conflicts','missing_provisions','risk_review'].map(t=>[t,['claude','gemini']]))
  for(const task of plan.requiredTasks){
    const p=assignments[task]
    if(!Array.isArray(p)||p.length<1||p.length>2||new Set(p).size!==p.length||p.some(n=>!Object.hasOwn(providers,n)||n==='configured'))throw Error('Invalid provider assignment')
  }
  const finalTasks=plan.mode==='batched_evidence'?['comparison','conflicts','missing_provisions','risk_review']:[]
  const calls=plan.stages.reduce((total,s)=>total+assignments[s.request.task].length,0)+finalTasks.reduce((n,t)=>n+assignments[t].length,0)
  if(flag!=='--send-to-providers'){
    console.log(JSON.stringify({status:'dry_run',mode:plan.mode,documents:plan.documents.length,conditionalSynthesis:finalTasks,stages:plan.stages.map(s=>({id:s.id,providers:assignments[s.request.task]})),maxProviderCalls:calls,network:false},null,2))
    return
  }
  // Operator must separately approve provider disclosure, budget, and local source sharing.
  // Preflight all credentials before any request. No calls occur if output already exists.
  for(const n of new Set(plan.requiredTasks.flatMap(t=>assignments[t])))providers.configured(n)
  const f=await fs.open(outputFile,'wx',0o600)
  try{
    const draft=await runCovenantWorkflow(bundle,{runTask:request=>analyze(request,{assignments})})
    await f.writeFile(JSON.stringify(draft,null,2)+'\n')
    console.log('Draft written: '+draft.status+'. Human and attorney review required.')
    if(draft.status!=='ready_for_review')process.exitCode=2
  }finally{await f.close()}
}
main().catch(()=>{console.error('Review failed. Check source completeness, local output path, approved assignments and server credentials. No covenant text or secrets logged.');process.exitCode=1})
