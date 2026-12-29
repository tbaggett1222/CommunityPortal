const http=require('node:http')
const {makePool,verifyDatabase,verifyRestrictedRole,RUNTIME_ROLE}=require('./connection.cjs')

// Only infrastructure diagnostics are exposed. No resident data, credentials,
// authentication tokens or tenant identifiers may enter or leave this service.
function createReadiness(pool,{now=Date.now,ttl=30000}={}){
  let last=null,inflight=null
  return async function ready(){
    if(inflight)return inflight
    if(last&&now()-last.at<ttl)return last.ok
    inflight=(async()=>{
      let client,ok=false
      try{
        client=await pool.connect()
        if(await verifyDatabase(client)!==RUNTIME_ROLE)throw Error('Wrong runtime role')
        await verifyRestrictedRole(client)
        ok=true
      }catch{}finally{if(client)client.release()}
      last={ok,at:now()}
      return ok
    })()
    try{return await inflight}finally{inflight=null}
  }
}
function createServer(ready){
  const server=http.createServer({maxHeaderSize:8192},async(req,res)=>{
    res.setHeader('Content-Type','application/json; charset=utf-8')
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    function send(code,body){res.writeHead(code);res.end(req.method==='HEAD'?undefined:JSON.stringify(body))}
    // Exact paths; no query parameters or user-supplied database coordinates.
    if(req.url!=='/health'&&req.url!=='/ready')return send(404,{status:'not_found'})
    if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return send(405,{status:'method_not_allowed'})}
    if(req.url==='/health')return send(200,{status:'ok'})
    let ok=false
    try{ok=await ready()}catch{}
    return send(ok?200:503,{status:ok?'ready':'not_ready'})
  })
  server.requestTimeout=10000;server.headersTimeout=10000;server.keepAliveTimeout=5000
  return server
}
function start(env=process.env){
  if(env.PORTAL_MIGRATION_DATABASE_URL||env.PORTAL_RUNTIME_PASSWORD||env.PORTAL_CONFIRM_DEVELOPMENT_MIGRATION)throw Error('Migration credentials must not be deployed')
  const pool=makePool(env,'PORTAL_RUNTIME_DATABASE_URL',{runtime:true})
  pool.on('error',()=>console.error('Development database idle connection ended'))
  const server=createServer(createReadiness(pool))
  const port=Number(env.PORT||10000)
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid port')
  server.listen(port,'0.0.0.0',()=>console.log('Development diagnostics listening'))
  function stop(){server.close(()=>pool.end().finally(()=>process.exit(0)));setTimeout(()=>process.exit(1),15000).unref()}
  process.once('SIGTERM',stop);process.once('SIGINT',stop)
  return server
}
if(require.main===module){try{start()}catch{console.error('Development diagnostics configuration invalid. No credentials printed.');process.exitCode=1}}
module.exports={createReadiness,createServer,start}
