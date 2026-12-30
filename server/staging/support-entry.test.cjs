const {test}=require('node:test')
const assert=require('node:assert/strict')
const {createBootstrapHost}=require('./support-entry.cjs')
test('bootstrap exposes only status; support, database and auth routes remain unavailable',async()=>{
 const server=createBootstrapHost()
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 try{
  const base='http://127.0.0.1:'+server.address().port
  const health=await fetch(base+'/health')
  assert.equal(health.status,200)
  assert.deepEqual(await health.json(),{status:'ok',mode:'bootstrap',supportEnabled:false})
  assert.equal(health.headers.get('cache-control'),'no-store')
  for(const path of ['/api/administration-support/config','/auth/callback?code=synthetic','/api/db/shared/changes','/health?extra=true']){
   assert.equal((await fetch(base+path)).status,404)
  }
  assert.equal((await fetch(base+'/health',{method:'POST'})).status,404)
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
})
