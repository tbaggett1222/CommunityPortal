// Dedicated development host reservation; no database, identity or AI access.
const http = require('node:http')
function createBootstrapHost() {
  return http.createServer({requestTimeout: 10000, headersTimeout: 5000, maxHeaderSize: 8192}, (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200); return res.end(JSON.stringify({status:'ok',mode:'bootstrap',supportEnabled:false}))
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
  const server = createBootstrapHost()
  server.listen(port, '0.0.0.0')
  process.once('SIGTERM', () => server.close(() => process.exit(0)))
}
module.exports = {createBootstrapHost}
