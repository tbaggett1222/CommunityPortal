const test=require('node:test'),assert=require('node:assert/strict')
const {Readable}=require('node:stream'),{createHash}=require('node:crypto')
const {EventEmitter}=require('node:events')
const {readFixtureUpload,MAX_FORM}=require('./support-document-upload.cjs')
const {createClamdScan}=require('./support-clamd.cjs')
const {syntheticPdf}=require('./support-document-storage.cjs')
async function multipart(form){
 const request=new Request('https://dev.example.test/',{method:'POST',body:form})
 const bytes=Buffer.from(await request.arrayBuffer())
 const req=Readable.from([bytes]);req.headers={'content-type':request.headers.get('content-type'),'content-length':String(bytes.length)};return req
}
function sample(bytes=syntheticPdf()){
 const form=new FormData();form.set('csrf','test');form.set('category','ccr');form.set('pdf',new Blob([bytes],{type:'application/pdf'}),'synthetic.pdf');return form
}
test('multipart upload accepts the exact fixture, discards the client filename',async()=>{
 const r=await readFixtureUpload(await multipart(sample()))
 assert.deepEqual(r,{csrf:'test',category:'ccr',bytes:syntheticPdf()})
})
test('nonfixture, duplicate field, oversized declared and actual request are denied',async()=>{
 const changed=Buffer.from(syntheticPdf());changed[changed.length-1]^=1
 await assert.rejects(readFixtureUpload(await multipart(sample(changed))))
 const duplicate=sample();duplicate.append('category','tax')
 await assert.rejects(readFixtureUpload(await multipart(duplicate)))
 const req=await multipart(sample());req.headers['content-length']=String(MAX_FORM+1)
 await assert.rejects(readFixtureUpload(req),/large/)
 const excess=Readable.from([Buffer.alloc(MAX_FORM+1)]);excess.headers={'content-type':'multipart/form-data; boundary=abc'}
 await assert.rejects(readFixtureUpload(excess),/large/)
})
function mockClamd(reply){
 return options=>{
  assert.equal(options.path,'/run/clamav/clamd.sock')
  const socket=new EventEmitter(),parts=[]
  socket.destroy=()=>{}
  socket.write=(b,cb)=>{
   parts.push(Buffer.from(b))
   if(cb){
    const received=Buffer.concat(parts),length=received.readUInt32BE(10)
    assert.equal(received.subarray(0,10).toString(),'zINSTREAM\0')
    assert.deepEqual(received.subarray(14,14+length),syntheticPdf())
    assert.equal(received.readUInt32BE(14+length),0)
    cb()
    if(reply!==null)queueMicrotask(()=>{socket.emit('data',Buffer.from(reply));socket.emit('end')})
   }
   return true
  }
  queueMicrotask(()=>socket.emit('connect'));return socket
 }
}
function scanInput(){const bytes=syntheticPdf();return {bytes,sha256:createHash('sha256').update(bytes).digest('hex')}}
test('ClamD integration frames the exact bytes and accepts only explicit clean/rejected verdicts',async()=>{
 for(const [reply,expected] of [['stream: OK\0','clean'],['stream: Example-Test-Signature FOUND\0','rejected']])assert.equal(await createClamdScan({socketPath:'/run/clamav/clamd.sock',connect:mockClamd(reply)})(scanInput()),expected)
 for(const reply of ['stream: Limit exceeded ERROR\0','unrecognized OK\0','stream: OK\0extra','stream: OK'])await assert.rejects(createClamdScan({socketPath:'/run/clamav/clamd.sock',connect:mockClamd(reply)})(scanInput()),/inconclusive/)
})
test('ClamD missing service, timeout and hash mismatch fail closed',async()=>{
 await assert.rejects(createClamdScan({socketPath:'/nonexistent/clamd.sock',timeoutMs:100})(scanInput()),/inconclusive/)
 await assert.rejects(createClamdScan({socketPath:'/run/clamav/clamd.sock',timeoutMs:50,connect:mockClamd(null)})(scanInput()),/inconclusive/)
 await assert.rejects(createClamdScan({socketPath:'/nonexistent/clamd.sock'})({...scanInput(),sha256:'wrong'}),/input/)
})
