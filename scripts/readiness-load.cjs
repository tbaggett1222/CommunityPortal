// Local-only synthetic load benchmark; never targets production or a real database.
const assert=require('node:assert/strict')
const http=require('node:http')
const fs=require('node:fs/promises')
const path=require('node:path')
const {performance}=require('node:perf_hooks')
const {createServer}=require('../server/staging/api.cjs')
const {buildReviewPlan,runCovenantWorkflow}=require('../server/ai/covenant-workflow.cjs')
const {TOPICS,RISK_TOPICS}=require('../server/ai/covenant-profile.cjs')
const root=path.resolve(__dirname,'..')
async function listen(server){await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return 'http://127.0.0.1:'+server.address().port}
async function shutdown(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
function percentile(times,q){return Math.round(times.sort((a,b)=>a-b)[Math.ceil(times.length*q)-1]*100)/100}
async function load(name,count,concurrency,work){
 const times=[];let index=0,errors=0
 const start=performance.now()
 await Promise.all(Array.from({length:concurrency},async()=>{
  while(index<count){const i=index++;const t=performance.now();try{await work(i)}catch{errors++}finally{times.push(performance.now()-t)}}
 }))
 const elapsed=performance.now()-start
 const result={name,count,concurrency,errors,p50Ms:percentile(times,.5),p95Ms:percentile(times,.95),elapsedMs:Math.round(elapsed),requestsPerSecond:Math.round(count*1000/elapsed)}
 console.log(JSON.stringify(result));assert.equal(errors,0)
}
async function main(){
 const bundle=await fs.readFile(path.join(root,'app.js')),index=await fs.readFile(path.join(root,'index.html'))
 const staticServer=http.createServer((req,res)=>{const data=req.url==='/app.js'?bundle:req.url==='/'?index:null;res.writeHead(data?200:404);res.end(data)})
 let databaseReady=true
 const diagnostics=createServer(async()=>databaseReady)
 const a=await listen(staticServer),b=await listen(diagnostics)
 try{
  await load('static bundle and index',100,20,async i=>{const full=i%2===0;const r=await fetch(a+(full?'/app.js':'/'));assert.equal(r.status,200);assert.equal((await r.arrayBuffer()).byteLength,full?bundle.length:index.length)})
  await load('mocked diagnostics healthy',1000,50,async i=>{const r=await fetch(b+(i%2?'/health':'/ready'));assert.equal(r.status,200);await r.json()})
  databaseReady=false
  await load('mocked diagnostics unavailable',200,25,async()=>{const r=await fetch(b+'/ready');assert.equal(r.status,503);assert.deepEqual(await r.json(),{status:'not_ready'})})
  await load('mocked protected/unknown routes',100,20,async i=>{const r=await fetch(b+(i%2?'/api/db/status':'/api/portal/documents'));assert.equal(r.status,404);await r.json()})
  const corpus={documents:['a','b','c'].map(id=>({id,title:'Synthetic '+id,sha256:'a'.repeat(64),extractionStatus:'complete',pageCount:110,pages:Array.from({length:110},(_,i)=>({page:i+1,text:('Source '+id+' page '+(i+1)+' covenant. ').padEnd(1000,'x')}))}))}
  await load('synthetic 330-page hybrid workflow (no AI network)',10,3,async()=>{
   const plan=buildReviewPlan(corpus);assert.equal(plan.mode,'batched_evidence')
   const draft=await runCovenantWorkflow(corpus,{runTask:async req=>({status:'ready_for_review',reports:['claude','gemini'].map(provider=>({provider,status:'ok',findings:Object.keys(req.task==='risk_review'?RISK_TOPICS:TOPICS).map(topic=>({topic,kind:'observation',evidence:[...new Map(req.sources.map(s=>[s.document,s])).values()].map(s=>({sourceId:s.id,quote:s.text.slice(0,40),document:s.document,page:s.page,section:s.section}))}))}))})})
   assert.equal(draft.batchProgress.completedFinal,4);assert.equal(draft.status,'incomplete')
  })
 }finally{await shutdown(staticServer);await shutdown(diagnostics)}
}
main().catch(()=>{console.error('Local load test failed');process.exitCode=1})
