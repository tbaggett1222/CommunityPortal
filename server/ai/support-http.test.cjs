const test=require('node:test')
const assert=require('node:assert/strict')
const http=require('node:http')
const {createSupportHttpHandler}=require('./support-http.cjs')
test('HTTP adapter requires trusted actor, exact origin, rate limit, mutation marker; no body tenant or error/secret echo',async()=>{
 let rate=true,mutation=true,calls=[]
 const service=Object.fromEntries(['getConfig','saveConfig','getGuide','replaceCredential','removeCredential','testConnection','run'].map(method=>[method,async data=>{
  calls.push({method,data})
  if(method==='replaceCredential')throw Error(data.apiKey)
  return {status:'ok'}
 }]))
 const origin='https://portal.example.test'
 const server=http.createServer(createSupportHttpHandler({allowedOrigin:origin,service,authenticate:async req=>req.headers.authorization==='Bearer synthetic-test'?{actor:{id:'a'},tenantId:'test-hoa'}:null,verifyMutation:async()=>mutation,rateLimit:async()=>rate}))
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const base='http://127.0.0.1:'+server.address().port+'/api/administration-support'
 const headers={Origin:origin,Authorization:'Bearer synthetic-test','Content-Type':'application/json','X-Portal-Support':'1'}
 const post=(path,body,extra={})=>fetch(base+path,{method:'POST',headers:{...headers,...extra},body:JSON.stringify(body)})
 try{
  let r=await fetch(base+'/config',{headers});assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store')
  assert.equal(calls[0].data.tenantId,'test-hoa')
  r=await fetch(base+'/config',{headers:{...headers,Authorization:'Bearer invalid'}});assert.equal(r.status,401)
  r=await fetch(base+'/config',{headers:{...headers,Origin:'https://other.example.test'}});assert.equal(r.status,403)
  rate=false;r=await fetch(base+'/config',{headers});assert.equal(r.status,429);rate=true
  mutation=false;r=await post('/run',{topic:'database',approvedProvider:'grok',expectedVersion:1});assert.equal(r.status,403);mutation=true
  r=await post('/run',{topic:'database',approvedProvider:'grok',expectedVersion:1,tenantId:'other'});assert.equal(r.status,409)
  assert.equal(calls.length,1)
  r=await post('/run',{topic:'database',approvedProvider:'grok',expectedVersion:1});assert.equal(r.status,200)
  assert.equal(calls.at(-1).data.tenantId,'test-hoa')
  r=await post('/credential',{provider:'grok',apiKey:'synthetic-secret-not-echoed'});assert.equal(r.status,409);assert.doesNotMatch(await r.text(),/synthetic-secret/)
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
})
