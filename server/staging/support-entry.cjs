// Dedicated development host reservation; no database, identity or AI access.
const http = require('node:http')
const {config,createProbe,checkIntrospectionCredentials}=require('./support-auth-probe.cjs')
function createBootstrapHost(probe=null) {
  return http.createServer({requestTimeout: 10000, headersTimeout: 5000, maxHeaderSize: 8192}, (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200); return res.end(JSON.stringify({status:'ok',mode:probe?'auth-probe':'bootstrap',supportEnabled:false}))
    }
    if (probe) {
      Promise.resolve(probe(req,res)).catch(()=>{if(!res.headersSent)res.writeHead(500);res.end()});return
    }
    if (req.method === 'GET' && req.url === '/') {
      res.writeHead(200); return res.end(JSON.stringify({service:'CommunityPortal Support Development',status:'Setup in progress',supportEnabled:false}))
    }
    res.writeHead(404); res.end(JSON.stringify({error:'Not available'}))
  })
}
if (require.main === module) {
  const port = Number(process.env.PORT || 10000)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid port')
  let probe=null
  try{const cfg=config(process.env);if(cfg){let operationsCheck=null;try{operationsCheck=require('./support-operations-probe.cjs').createOperationsCheck(process.env)}catch{console.error('Development operations check configuration rejected; operations disabled.')}let registryCheck=null;try{registryCheck=require('./support-registry.cjs').createRegistryCheck(process.env)}catch{console.error('Development registry configuration rejected; registry disabled.')}let databaseInfo=null;try{if(operationsCheck)databaseInfo=require('./support-database-info.cjs').createDatabaseInfo(process.env)}catch{console.error('Development database information rejected; information disabled.')}let reviewCheck=null;try{reviewCheck=require('./support-review-check.cjs').createReviewCheck(process.env)}catch{console.error('Development review check configuration rejected; review disabled.')}let storageCheck=null;try{storageCheck=require('./support-document-storage.cjs').createDocumentStorageCheck(process.env)}catch{console.error('Development storage check configuration rejected; storage disabled.')}let roleCheck=null;try{roleCheck=require('./support-role-check.cjs').createRoleCheck(process.env)}catch{console.error('Development role configuration rejected; role diagnostic disabled.')}let documentWorkspace=null;try{documentWorkspace=require('./support-document-workspace.cjs').createDocumentWorkspace(process.env)}catch{console.error('Development document workspace configuration rejected; documents disabled.')}let claudeCheck=null;try{claudeCheck=require('./support-claude-check.cjs').createClaudeCheck(process.env)}catch{console.error('Development Claude test configuration rejected; diagnostic disabled.')}probe=createProbe(cfg,{claudeCheck,documentWorkspace,operationsCheck,registryCheck,databaseInfo,reviewCheck,storageCheck,roleCheck,membershipCheck:require('./support-membership-probe.cjs').createMembershipCheck(process.env)});void checkIntrospectionCredentials(cfg).catch(()=>console.info('CommunityPortal auth probe: startup_check_failed'))}}catch{console.error('Development login probe configuration rejected; locked mode retained.')}
  if(probe)void require('./support-db-probe.cjs').checkDatabaseConnections(process.env).catch(()=>console.error('CommunityPortal database probe: unexpected_failure'))
  const server = createBootstrapHost(probe)
  server.listen(port, '0.0.0.0')
  process.once('SIGTERM', () => server.close(() => process.exit(0)))
}
module.exports = {createBootstrapHost}
