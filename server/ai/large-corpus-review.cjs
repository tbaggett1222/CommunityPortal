// Evidence discovery over every extracted page, followed by selected-evidence synthesis.
// This is a draft-only workflow: retrieval is not proof of exhaustive legal analysis.
const {validateInput}=require('./orchestrator.cjs')
const {PROFILE_ID}=require('./covenant-profile.cjs')
const FINAL_TASKS=['comparison','conflicts','missing_provisions','risk_review']
const MAX_CHARS=100000,MAX_PASSAGES=200,MAX_BATCHES=48,MAX_TOTAL_CHARS=10000000
const PAGE_CHUNK=60000,OVERLAP=1000,CONTEXT=750
function splitPage(source){
  if(source.text.length<=PAGE_CHUNK)return [source]
  const parts=[]
  for(let start=0;start<source.text.length;start+=PAGE_CHUNK-OVERLAP){
    const end=Math.min(start+PAGE_CHUNK,source.text.length)
    parts.push({...source,id:source.id+'-part'+(parts.length+1),text:source.text.slice(start,end)})
    if(end===source.text.length)break
  }
  return parts
}
function buildBatchedPlan(corpus){
  const chars=corpus.sources.reduce((n,s)=>n+s.text.length,0)
  if(chars>MAX_TOTAL_CHARS)throw Error('Corpus exceeds configured review limit')
  const stages=[]
  let batches=0
  for(const group of corpus.groups){
    let current=[],length=0
    const flush=()=>{
      if(!current.length)return
      if(++batches>MAX_BATCHES)throw Error('Corpus exceeds bounded batch count')
      const index=batches
      for(const task of ['extraction','risk_review']){
        const request=validateInput({task,profile:PROFILE_ID,sourceScope:'batch',sources:current})
        stages.push({id:'batch:'+task+':'+group.id+':'+index,documentId:group.id,request})
      }
      current=[];length=0
    }
    for(const source of group.sources.flatMap(splitPage)){
      if(current.length>=MAX_PASSAGES||length+source.text.length>MAX_CHARS)flush()
      current.push(source);length+=source.text.length
    }
    flush()
  }
  return {mode:'batched_evidence',documents:corpus.documents,sourceDigest:corpus.sourceDigest,sourcePages:corpus.sources.length,sourceCharacters:chars,batches,stages,requiredTasks:['extraction',...FINAL_TASKS],maxStages:stages.length+FINAL_TASKS.length}
}
// Use only source text, not model-written summaries, for final synthesis. Include
// surrounding context and every occurrence of a validated quotation. Bound
// candidate collection; never silently drop a citation to fit a model.
function collectEvidence(scans){
  const sources=new Map(),quotes=new Map()
  let quoteCount=0
  for(const {stage,report} of scans){
    const local=new Map(stage.request.sources.map(s=>[s.id,s]))
    for(const provider of report.reports||[])for(const finding of provider.findings||[])for(const e of finding.evidence||[]){
      const source=local.get(e.sourceId)
      if(!source||typeof e.quote!=='string'||!e.quote.trim()||!source.text.includes(e.quote))throw Error('Unverified batch evidence')
      sources.set(source.id,source)
      if(!quotes.has(source.id))quotes.set(source.id,new Set())
      const set=quotes.get(source.id)
      if(!set.has(e.quote)&&++quoteCount>5000)throw Error('Evidence selection exceeds configured bound')
      set.add(e.quote)
    }
  }
  const selected=[]
  let totalChars=0,occurrences=0
  for(const [id,source] of sources){
    const ranges=[]
    for(const quote of quotes.get(id)){
      let from=0,index
      while((index=source.text.indexOf(quote,from))!==-1){
        if(++occurrences>10000)throw Error('Evidence occurrences exceed configured bound')
        ranges.push([Math.max(0,index-CONTEXT),Math.min(source.text.length,index+quote.length+CONTEXT)])
        from=index+1
      }
    }
    ranges.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
    const merged=[]
    for(const range of ranges){
      const last=merged.at(-1)
      if(last&&range[0]<=last[1])last[1]=Math.max(last[1],range[1])
      else merged.push(range)
    }
    for(const [start,end] of merged){
      totalChars+=end-start
      if(totalChars>300000||selected.length>=1000)throw Error('Selected evidence exceeds synthesis limits')
      selected.push({...source,id:id+'-e'+start+'-'+end,text:source.text.slice(start,end)})
    }
  }
  return selected
}
async function runBatchedReview(plan,{runTask,assessCoverage}){
  const stages=[],scans=[]
  let reason='evidence_review_required',selectedPassages=0,completedScans=0,completedFinal=0
  async function execute(stage){
    try{
      const report=await runTask(stage.request)
      const coverage=assessCoverage(stage,report)
      stages.push({id:stage.id,task:stage.request.task,documentId:stage.documentId,sourceScope:stage.request.sourceScope,report,coverage})
      return coverage.complete?report:null
    }catch{stages.push({id:stage.id,task:stage.request.task,documentId:stage.documentId,sourceScope:stage.request.sourceScope,status:'failed'});return null}
  }
  for(const stage of plan.stages){
    const report=await execute(stage)
    if(!report){reason='batch_failed_or_incomplete';break}
    scans.push({stage,report});completedScans++
  }
  if(completedScans===plan.stages.length){
    let selected
    try{selected=collectEvidence(scans)}catch{reason='evidence_invalid_or_capacity_exceeded'}
    if(selected){
      selectedPassages=selected.length
      if(plan.documents.some(doc=>!selected.some(s=>s.document===doc.title)))reason='document_evidence_missing'
      else{
        for(const task of FINAL_TASKS){
          const request=validateInput({task,profile:PROFILE_ID,sourceScope:'selected_evidence',sources:selected})
          if(!await execute({id:task,request})){reason='synthesis_failed_or_incomplete';break}
          completedFinal++
        }
      }
    }
  }
  return {version:1,sourceDigest:plan.sourceDigest,documents:plan.documents,generatedAt:new Date().toISOString(),
    status:'incomplete',requiresHumanReview:true,analysisMode:'batched_evidence',
    batchProgress:{reason,sourcePages:plan.sourcePages,sourceCharacters:plan.sourceCharacters,batches:plan.batches,plannedScans:plan.stages.length,completedScans,selectedPassages,completedFinal,plannedFinal:FINAL_TASKS.length,
      limitation:'All completed scan requests inspect their assigned passages, but selected-evidence synthesis cannot establish exhaustive coverage or absence. Full evidence review required before publication.'},
    stages,views:{documents:stages.filter(s=>s.task==='extraction').map(s=>s.id),comparison:FINAL_TASKS.slice(0,3).filter(id=>stages.some(s=>s.id===id)),risks:stages.filter(s=>s.task==='risk_review').map(s=>s.id)}}
}
module.exports={buildBatchedPlan,runBatchedReview,collectEvidence}
