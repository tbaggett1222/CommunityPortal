const test=require('node:test')
const assert=require('node:assert/strict')
const config={version:1,settings:{mode:'byok',provider:'grok',model:'grok-test',monthlyBudgetCents:300},options:[{provider:'grok',model:'grok-test',billing:['byok']}],maxMonthlyBudgetCents:500,generationEnabled:false}
const json=value=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}})
const base={apiOrigin:'https://support-api.example.test',frontendOrigin:'https://staging.example.test',tenantId:'hoa-a',sessionId:'session-a'}
const initial={sessionId:'session-a',tenantId:'hoa-a',accessToken:'synthetic-token'}
async function fixture(response){
 const {createSupportApi}=await import('../src/lib/support-api.mjs')
 let current=initial,calls=[]
 const api=createSupportApi({...base,getSession:()=>current,fetchImpl:async(url,opts)=>{calls.push({url,opts});return response(url,opts)}})
 return {api,calls,session:v=>current=v}
}
test('configuration uses fixed HTTPS API origin, bearer and tenant headers; no cookies, redirects or cached response',async()=>{
 const f=await fixture(()=>json({...config,secret:'synthetic-ignored'}))
 const v=await f.api.getConfig()
 assert.deepEqual(v,config)
 const c=f.calls[0]
 assert.equal(c.url,base.apiOrigin+'/api/administration-support/config')
 assert.equal(c.opts.headers.Authorization,'Bearer synthetic-token')
 assert.equal(c.opts.headers['X-Portal-Tenant'],'hoa-a')
 assert.equal(c.opts.credentials,'omit');assert.equal(c.opts.redirect,'error');assert.equal(c.opts.cache,'no-store')
 assert.equal(c.opts.referrerPolicy,'no-referrer')
 assert.equal(c.opts.body,undefined)
 f.api.dispose()
})
test('unsafe origin, public legacy origin and absent secure session cannot send any request',async()=>{
 const {createSupportApi}=await import('../src/lib/support-api.mjs')
 for(const origin of ['http://example.test','https://u:p@example.test','https://example.test/path','https://db.neon.tech','https://example.test?x=1'])assert.throws(()=>createSupportApi({...base,apiOrigin:origin,getSession:()=>initial}))
 assert.throws(()=>createSupportApi({...base,frontendOrigin:'https://tbaggett1222.github.io',getSession:()=>initial}))
 const f=await fixture(()=>json(config))
 for(const session of [null,{...initial,tenantId:'hoa-b'},{...initial,sessionId:'other'},{...initial,accessToken:'bad token'}]){
  f.session(session);await assert.rejects(f.api.getConfig(),/unavailable/)
 }
 assert.equal(f.calls.length,0);f.api.dispose()
})
test('write-only credential and exact mutation contract; never echo server messages',async()=>{
 const f=await fixture((url,opts)=>{
  if(url.endsWith('/credential'))return json({status:'saved',apiKey:'synthetic-key-not-returned'})
  if(url.endsWith('/config'))return json({version:2,settings:config.settings})
  if(url.endsWith('/connection'))return json({status:'metadata_visible',secret:'never-return'})
  return new Response('synthetic-private-upstream-error',{status:409})
 })
 const saved=await f.api.saveConfig({settings:config.settings,expectedVersion:1})
 assert.equal(saved.version,2)
 assert.deepEqual(JSON.parse(f.calls[0].opts.body),{settings:config.settings,expectedVersion:1})
 assert.deepEqual(await f.api.replaceCredential({provider:'grok',apiKey:'synthetic-key-for-hoa-a'}),{status:'saved'})
 const c=f.calls[1];assert.equal(c.url,base.apiOrigin+'/api/administration-support/credential')
 assert.equal(c.opts.headers['X-Portal-Support'],'1')
 assert.deepEqual(JSON.parse(c.opts.body),{provider:'grok',apiKey:'synthetic-key-for-hoa-a'})
 assert.doesNotMatch(c.url,/synthetic-key/)
 assert.deepEqual(await f.api.testConnection({expectedVersion:2}),{status:'metadata_visible'})
 await assert.rejects(f.api.removeCredential({provider:'grok'}),e=>!e.message.includes('private'))
 assert.throws(()=>f.api.replaceCredential({provider:'grok',apiKey:'with spaces bad key'}))
 f.api.dispose()
})
test('session/tenant changes after response begins and disposal prevent delivery',async()=>{
 let resolve,start
 const started=new Promise(r=>start=r)
 const f=await fixture(()=>new Promise(r=>{resolve=r;start()}))
 const pending=f.api.getConfig()
 await started;f.session({...initial,tenantId:'hoa-b'});resolve(json(config))
 await assert.rejects(pending,/unavailable/)
 f.api.dispose();await assert.rejects(f.api.getConfig(),/unavailable/)
 const q=await fixture((url,opts)=>new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('aborted')))))
 const pending2=q.api.getConfig();await new Promise(r=>setImmediate(r));q.api.dispose();await assert.rejects(pending2,/unavailable/)
})
test('generation client sends only approved topic/provider/version; returns advisory text and source excerpts, not raw response',async()=>{
 const f=await fixture(()=>json({status:'ready_for_review',advisoryOnly:true,secret:'synthetic-raw',reports:[{status:'ok',usage:{secret:'not-returned'},findings:[{topic:'Database',analysis:'Review the configuration.',evidence:[{quote:'Review',document:'Guide',section:'Database',page:1}]}]}]}))
 assert.throws(()=>f.api.run({topic:'arbitrary private message',approvedProvider:'grok',expectedVersion:1}))
 const result=await f.api.run({topic:'database',approvedProvider:'grok',expectedVersion:1})
 assert.deepEqual(result,{status:'ready_for_review',advisoryOnly:true,findings:[{topic:'Database',analysis:'Review the configuration.',evidence:[{quote:'Review',document:'Guide',section:'Database',page:1}]}]})
 assert.deepEqual(JSON.parse(f.calls[0].opts.body),{topic:'database',approvedProvider:'grok',expectedVersion:1})
 f.api.dispose()
})
test('malformed/oversized responses are rejected; missing generation readiness defaults off',async()=>{
 for(const v of [{...config,options:[{provider:'grok',model:'xai-synthetic-secret',billing:['byok']}]},{...config,version:-1},{...config,options:null},{...config,padding:'x'.repeat(530000)}]){
  const f=await fixture(()=>json(v));await assert.rejects(f.api.getConfig(),/unavailable/);f.api.dispose()
 }
 const f=await fixture(()=>json({...config,generationEnabled:undefined}))
 assert.equal((await f.api.getConfig()).generationEnabled,false);f.api.dispose()
})
test('selectable topics match the reviewed support catalogue',async()=>{
 const {SUPPORT_TOPICS}=await import('../src/lib/support-api.mjs')
 const catalogue=require('../config/admin-support-topics.json')
 assert.deepEqual(SUPPORT_TOPICS,Object.entries(catalogue).map(([id,t])=>[id,t.title]))
})
