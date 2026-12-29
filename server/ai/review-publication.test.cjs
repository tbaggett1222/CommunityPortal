const test=require('node:test')
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const {projectReview}=require('./review-projection.cjs')
const {createReviewPublication}=require('./review-publication.cjs')
const {createReviewHttpHandler}=require('./review-http.cjs')
const domains=require('../../config/covenant-risk-domains.json')
const evidence=[{document:'Synthetic A',section:'',page:1,sourceId:'a-p1',quote:'Example terms.'}]
function fakeDraft(){
 const findings=Object.keys(domains).map(topic=>({topic,kind:'observation',severity:'medium',analysis:'Example difference',impact:'Potential consequence',recommendation:'Review the source',limitations:'Not legal advice',evidence}))
 return {version:1,status:'ready_for_review',sourceDigest:'a'.repeat(64),generatedAt:'2026-01-01',documents:[{id:'a',title:'Synthetic A',pageCount:1}],stages:[{id:'risk_review',report:{reports:[{provider:'claude',status:'ok',findings}]}}]}
}
test('all eleven domains always display; absent or disagreement never gets an invented severity',()=>{
 const d=fakeDraft();const report=d.stages[0].report.reports[0]
 report.findings=report.findings.filter(f=>f.topic!=='financing')
 d.stages[0].report.reports.push({provider:'gemini',status:'ok',findings:[{...report.findings[0],severity:'high'}]})
 const view=projectReview(d)
 assert.equal(view.risks.length,11);assert.equal(view.risks.find(r=>r.id==='financing').coverage,'not_assessed')
 assert.equal(view.risks.find(r=>r.id==='title_sales').coverage,'disagreement')
 assert.equal(view.risks.find(r=>r.id==='title_sales').severity,'unknown')
 assert.equal(view.risks.find(r=>r.id==='assessment_exposure').findings[0].recommendation,'Review the source')
})
test('publication is authenticated, tenant-scoped, source-bound and requires explicit approval',async()=>{
 const map=new Map(),published=new Map();let current='a'.repeat(64)
 const svc=createReviewPublication({authorize:async({actor,tenantId,action})=>tenantId==='a'&&(actor==='admin'||actor==='resident'&&action==='unity.read'),getCurrentSourceDigest:async()=>current,repositoryForTenant:async tenantId=>({
  appendReport:async record=>{const id=randomUUID();map.set(tenantId+id,record);if(record.kind==='covenant_review_published')published.set(tenantId,record);return id},
  getReport:async id=>map.get(tenantId+id), getLatestPublishedReview:async()=>published.get(tenantId)
 })})
 const admin={actor:'admin',tenantId:'a'},resident={actor:'resident',tenantId:'a'}
 const id=await svc.saveDraft({...admin,draft:fakeDraft()})
 assert.equal((await svc.getPublished(resident)).state,'not_published')
 await assert.rejects(svc.getDraft({...resident,id}),/authorized/)
 await assert.rejects(svc.publish({...admin,id,acknowledged:false}),/approval/)
 const incomplete=await svc.saveDraft({...admin,draft:{...fakeDraft(),status:'incomplete'}})
 await assert.rejects(svc.publish({...admin,id:incomplete,acknowledged:true}),/Incomplete/)
 current='b'.repeat(64)
 await assert.rejects(svc.publish({...admin,id,acknowledged:true}),/changed/)
 current='a'.repeat(64)
 await svc.publish({...admin,id,acknowledged:true})
 assert.equal((await svc.getPublished(resident)).review.risks.length,11)
 await assert.rejects(svc.getPublished({...resident,tenantId:'b'}),/authorized/)
 current='b'.repeat(64)
 assert.deepEqual(await svc.getPublished(resident),{state:'stale'})
})
test('HTTP boundary uses trusted identity, denies unapproved origins and requires CSRF and admin',async()=>{
 const origin='https://example.test',calls=[]
 const handler=createReviewHttpHandler({allowedOrigin:origin,authenticate:async req=>req.headers.session?{actor:req.headers.session,tenantId:'trusted'}:null,
 authorize:async ({actor,action})=>actor==='admin'||action==='unity.read',
 verifyMutation:async()=>true,queue:{enqueue:async x=>{calls.push(x);return randomUUID()},get:async()=>null},publication:{getPublished:async()=>({state:'not_published'}),getDraft:async()=>null,publish:async()=>null}})
 async function req(method,url,headers={},body=[]){const res={headers:{},setHeader(k,v){this.headers[k]=v},end(v){this.body=v}};await handler({method,url,headers,async *[Symbol.asyncIterator](){yield*body}},res);return res}
 assert.equal((await req('GET','/api/covenant-review/published')).statusCode,401)
 assert.equal((await req('POST','/api/covenant-review/run',{origin:'https://bad.test',session:'admin'})).statusCode,403)
 assert.equal((await req('POST','/api/covenant-review/run',{origin,session:'resident','x-portal-review':'1'},['{"approvedProviders":["claude"]}'])).statusCode,403)
 assert.equal((await req('POST','/api/covenant-review/run',{origin,session:'admin'},['{"approvedProviders":["claude"]}'])).statusCode,403)
 assert.equal((await req('POST','/api/covenant-review/run',{origin,session:'admin','x-portal-review':'1'},['{"tenantId":"evil","actor":"evil","approvedProviders":["claude"]}'])).statusCode,202)
 assert.equal(calls[0].tenantId,'trusted');assert.equal(calls[0].actor,'admin')
})
