const test=require('node:test'),assert=require('node:assert/strict')
const {createServer,createReadiness,start}=require('./api.cjs')
const {runtimeEnvironment}=require('./initialize.cjs')
const env={PORTAL_DB_ENV:'development',PORTAL_EXPECTED_DB_HOST:'dev.example.test',PORTAL_MIGRATION_DATABASE_URL:'postgresql://neondb_owner:fake-owner@dev.example.test/communityportal_dev?sslmode=require',PORTAL_RUNTIME_PASSWORD:'a'.repeat(32)}
test('initializer derives a separate runtime URL without copying owner credentials',()=>{
 const result=runtimeEnvironment(env)
 const url=new URL(result.PORTAL_RUNTIME_DATABASE_URL)
 assert.equal(url.username,'communityportal_dev_runtime');assert.equal(url.password,env.PORTAL_RUNTIME_PASSWORD)
 assert.equal(url.hostname,env.PORTAL_EXPECTED_DB_HOST);assert.equal(url.pathname,'/communityportal_dev')
 assert.equal(result.PORTAL_MIGRATION_DATABASE_URL,undefined)
 for(const changes of [{PORTAL_RUNTIME_PASSWORD:'short'},{PORTAL_DB_ENV:'production'},{PORTAL_EXPECTED_DB_HOST:'other.test'},{PORTAL_MIGRATION_DATABASE_URL:env.PORTAL_MIGRATION_DATABASE_URL.replace('/communityportal_dev?','/communityportal?')}])assert.throws(()=>runtimeEnvironment({...env,...changes}))
})
test('runtime rejects owner secrets before listening',()=>assert.throws(()=>start({...env}),/Migration credentials/))
test('diagnostics expose only liveness and generic readiness; no data, writes or CORS',async()=>{
 let ok=false,calls=0
 const server=createServer(async()=>{calls++;return ok})
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 try{
 const url='http://127.0.0.1:'+server.address().port
 let response=await fetch(url+'/health');assert.equal(response.status,200);assert.deepEqual(await response.json(),{status:'ok'});assert.equal(calls,0)
 response=await fetch(url+'/ready');assert.equal(response.status,503);assert.deepEqual(await response.json(),{status:'not_ready'})
 ok=true;response=await fetch(url+'/ready',{headers:{Origin:'https://example.test'}});assert.equal(response.status,200);assert.deepEqual(await response.json(),{status:'ready'});assert.equal(response.headers.get('access-control-allow-origin'),null)
 assert.equal(response.headers.get('cache-control'),'no-store')
 for(const p of ['/api/db/status','/api/portal/documents','/ready?tenant=other','/'])assert.equal((await fetch(url+p)).status,404)
 assert.equal((await fetch(url+'/ready',{method:'POST'})).status,405)
 assert.equal((await fetch(url+'/health',{method:'HEAD'})).status,200)
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
})
test('readiness fails closed, coalesces simultaneous requests and caches failures',async()=>{
 let attempts=0,now=0
 const ready=createReadiness({connect:async()=>{attempts++;throw Error('secret detail')}},{now:()=>now,ttl:10})
 assert.deepEqual(await Promise.all([ready(),ready(),ready()]),[false,false,false]);assert.equal(attempts,1)
 now=9;assert.equal(await ready(),false);assert.equal(attempts,1)
 now=10;assert.equal(await ready(),false);assert.equal(attempts,2)
})
test('readiness releases connections and refuses the wrong database role',async()=>{
 let releases=0
 const ready=createReadiness({connect:async()=>({query:async()=>({rows:[{db:'communityportal_dev',role:'neondb_owner'}]}),release:()=>releases++})})
 assert.equal(await ready(),false);assert.equal(releases,1)
})
