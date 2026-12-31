const {test}=require('node:test')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const net=require('node:net')
const {createHash}=require('node:crypto')
const {createClamdScan}=require('./clamd-scan.cjs')
const bytes=Buffer.concat([Buffer.from('%PDF-1.4\n'),Buffer.alloc(70000,65)])
const sha256=createHash('sha256').update(bytes).digest('hex')
// Mock transport only: these tests do not claim a real malware scan.
function fixture(t,reply){
 t.mock.method(net,'createConnection',({path})=>{
  assert.equal(path,'/private/clamd.sock')
  const socket=new EventEmitter(),writes=[]
  socket.destroy=()=>{}
  socket.write=chunk=>{
   writes.push(Buffer.from(chunk))
   if(Buffer.isBuffer(chunk)&&chunk.length===4&&chunk.readUInt32BE()===0){
    const wire=Buffer.concat(writes)
    assert.equal(wire.subarray(0,10).toString(),'zINSTREAM\0')
    let pos=10;const parts=[]
    while(pos<wire.length){const n=wire.readUInt32BE(pos);pos+=4;if(!n)break;parts.push(wire.subarray(pos,pos+n));pos+=n}
    assert.equal(pos,wire.length);assert.deepEqual(Buffer.concat(parts),bytes)
    if(reply!==null)queueMicrotask(()=>{socket.emit('data',Buffer.from(reply));socket.emit('end')})
   }
   return true
  }
  queueMicrotask(()=>socket.emit('connect'))
  return socket
 })
 return createClamdScan({socketPath:'/private/clamd.sock',timeoutMs:100})
}
test('exact bytes are scanned and exact OK accepted',async t=>assert.equal(await fixture(t,'stream: OK\0')({bytes,sha256}),'clean'))
test('FOUND is rejected',async t=>assert.equal(await fixture(t,'stream: Test-Signature FOUND\0')({bytes,sha256}),'rejected'))
for(const response of ['stream: ERROR\0','stream: OK','stream: OK\0extra','stream: '+ 'x'.repeat(5000)+'\0',null]){
 test('inconclusive scanner response fails closed '+String(response).slice(0,25),async t=>assert.rejects(fixture(t,response)({bytes,sha256}),/inconclusive/))
}
test('incorrect hash refused',async t=>assert.rejects(fixture(t,'stream: OK\0')({bytes,sha256:'a'.repeat(64)}),/integrity/))
test('aborted request refused',async t=>{const c=new AbortController();c.abort();await assert.rejects(fixture(t,'stream: OK\0')({bytes,sha256,signal:c.signal}),/interrupted/)})
test('missing daemon refuses and never returns clean',async()=>assert.rejects(createClamdScan({socketPath:'/nonexistent/clamd.sock'})({bytes,sha256}),/inconclusive/))
