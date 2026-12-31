const test=require('node:test')
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const {createReviewRuntime}=require('./review-runtime.cjs')
const {buildReviewPlan}=require('./covenant-workflow.cjs')
const {TOPICS,RISK_TOPICS}=require('./covenant-profile.cjs')
const origin='https://staging.example.test'
const paragraphs=Array.from({length:10},(_,i)=>'The fictional document describes synthetic example procedures and owner responsibilities for topic '+(i+1)+'.').join(' ')
const bundle={documents:['a','b','c','d'].map((id,i)=>({id,title:'Synthetic '+i,sha256:'a'.repeat(64),extractionStatus:'complete',pageCount:1,pages:[{page:1,text:'Synthetic example covenant source page for testing only.'}]}))}
function setup(){
 let sources=structuredClone(bundle),settingsVersion=1,permitted=true,calls=0
 const jobs=new Map(),reports=new Map(),published=new Map()
 const authorize=async({actor,tenantId,action})=>tenantId==='tenant-a'&&(actor==='resident'&&action==='unity.read'||actor==='admin'&&(permitted||action==='unity.read')||actor==='admin2')
 const repositoryForTenant=async tenantId=>({
  async appendReport(report){const id=randomUUID();reports.set(tenantId+id,report);if(report.kind==='covenant_review_published')published.set(tenantId,report);return id},
  async getReport(id){return reports.get(tenantId+id)},
  async getLatestPublishedReview(){return published.get(tenantId)}
 })
 const jobRepositoryForTenant=async tenantId=>({
  async enqueue(input){const existing=[...jobs.values()].find(j=>j.tenantId===tenantId&&['queued','running'].includes(j.state));if(existing){
   if(existing.actor===input.actor&&existing.sourceDigest===input.sourceDigest&&existing.settingsVersion===input.settingsVersion&&JSON.stringify(existing.approvedProviders)===JSON.stringify(input.approvedProviders))return existing.id
   throw Error('Another review active')
  }
   const id=randomUUID();jobs.set(id,{...input,id,tenantId,state:'queued'});return id
  },
  async get({actor,id}){const j=jobs.get(id);return j?.tenantId===tenantId&&j.actor===actor?{state:j.state,draftId:j.draftId}:null},
  async claim(){const j=[...jobs.values()].find(j=>j.tenantId===tenantId&&j.state==='queued');if(!j)return null;j.state='running';j.claimId=randomUUID();return {...j}},
  async finish({id,claimId,state,draftId}){const j=jobs.get(id);assert.equal(j.tenantId,tenantId);assert.equal(j.claimId,claimId);assert.equal(j.state,'running');Object.assign(j,{state,draftId})}
 })
 const runtime=createReviewRuntime({
  authenticate:async req=>req.headers.session?{actor:req.headers.session,tenantId:req.headers.tenant||'tenant-a'}:null,authorize,verifyMutation:async req=>req.headers.csrf==='valid',allowedOrigin:origin,repositoryForTenant,jobRepositoryForTenant,
  getCurrentSourceDigest:async()=>buildReviewPlan(sources).sourceDigest,loadBundle:async()=>structuredClone(sources),
  tenantAiService:{
   async getSettings(){return {version:settingsVersion,settings:{monthlyBudgetCents:100,assignments:Object.fromEntries(['extraction','comparison','conflicts','missing_provisions','risk_review'].map(task=>[task,[{provider:'claude'}]]))}}},
   async run({request,expectedSettingsVersion}){assert.equal(expectedSettingsVersion,settingsVersion);calls++;return {status:'ready_for_review',reports:[{provider:'claude',status:'ok',findings:Object.keys(request.task==='risk_review'?RISK_TOPICS:TOPICS).map(topic=>({topic,kind:'observation',analysis:paragraphs,...(request.task==='risk_review'?{severity:'unknown',impact:'Synthetic consequence',recommendation:'Synthetic review',limitations:'Synthetic data only'}:{}),evidence:request.sources.map(s=>({sourceId:s.id,document:s.document,page:s.page,section:s.section,quote:s.text}))}))}]}}
  }
 })
 async function req(method,path,actor,body={},extra={}){
  const headers={origin,'x-portal-review':'1',csrf:'valid',...(actor?{session:actor}:{}),...extra}
  const res={setHeader(){},end(v){this.body=v&&JSON.parse(v)}}
  await runtime.handler({method,url:'/api/covenant-review'+path,headers,async *[Symbol.asyncIterator](){yield JSON.stringify(body)}},res)
  return {status:res.statusCode,body:res.body}
 }
 return {runtime,req,jobs,getCalls:()=>calls,changeSources:()=>{sources.documents[0].pages[0].text+=' Revised.'},changeSettings:()=>{settingsVersion++},revoke:()=>{permitted=false}}
}
test('synthetic HTTP-to-worker-to-publication flow: four documents, tenant-scoped, explicit approval, stale on change',async()=>{
 const s=setup()
 assert.equal((await s.req('GET','/published')).status,401)
 assert.equal((await s.req('POST','/run','resident',{approvedProviders:['claude']})).status,403)
 assert.equal((await s.req('POST','/run','admin',{approvedProviders:['claude']},{csrf:'invalid'})).status,403)
 const job=await s.req('POST','/run','admin',{approvedProviders:['claude'],tenantId:'untrusted'})
 assert.equal(job.status,202)
 assert.equal((await s.req('POST','/run','admin',{approvedProviders:['claude']})).body.id,job.body.id)
 assert.equal((await s.req('POST','/run','admin2',{approvedProviders:['claude']})).status,409)
 assert.equal((await s.req('GET','/jobs/'+job.body.id,'admin2')).status,404)
 assert.equal(s.getCalls(),0)
 const [result,duplicate]=await Promise.all([s.runtime.processNext('tenant-a'),s.runtime.processNext('tenant-a')])
 assert.equal(result.state,'completed');assert.equal(duplicate,null);assert.equal(s.getCalls(),8)
 assert.equal((await s.req('GET','/published','resident')).body.state,'not_published')
 assert.equal((await s.req('GET','/draft/'+result.draftId,'resident')).status,403)
 const draft=await s.req('GET','/draft/'+result.draftId,'admin')
 assert.equal(draft.body.review.documents.length,4)
 assert.ok(draft.body.review.documents.every(d=>d.executiveSummary.state==='available'))
 assert.equal((await s.req('POST','/publish','admin',{id:result.draftId,acknowledged:false})).status,400)
 assert.equal((await s.req('POST','/publish','admin',{id:result.draftId,acknowledged:true})).status,200)
 const publicReview=await s.req('GET','/published','resident')
 assert.equal(publicReview.body.state,'published')
 assert.equal(publicReview.body.review.documents.length,4)
 assert.equal((await s.req('GET','/published','resident',{}, {tenant:'tenant-b'})).status,409)
 s.changeSources()
 assert.equal((await s.req('GET','/published','resident')).body.state,'stale')
})
for(const change of ['changeSources','changeSettings','revoke'])test('queued job fails closed before AI when '+change,async()=>{
 const s=setup()
 const r=await s.req('POST','/run','admin',{approvedProviders:['claude']});assert.equal(r.status,202)
 s[change]();const result=await s.runtime.processNext('tenant-a')
 assert.equal(result.state,'failed');assert.equal(s.getCalls(),0);assert.equal(s.jobs.get(r.body.id).draftId,undefined)
})
test('runtime cannot be enabled without trusted dependencies',()=>assert.throws(()=>createReviewRuntime({}),/Trusted review runtime/))
test('file replacement with identical text changes pinned review digest',()=>{
 const next=structuredClone(bundle);next.documents[0].sha256='b'.repeat(64)
 assert.notEqual(buildReviewPlan(bundle).sourceDigest,buildReviewPlan(next).sourceDigest)
})
