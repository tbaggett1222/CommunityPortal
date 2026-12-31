// Server-only ClamAV INSTREAM adapter. Requires an isolated, maintained clamd
// service on a private Unix socket. No scanner is provisioned by this module.
const net=require('node:net')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {MAX_UPLOAD}=require('./document-catalog.cjs')
function createClamdScan({socketPath,timeoutMs=30000}={}){
 if(typeof socketPath!=='string'||!path.isAbsolute(socketPath)||socketPath.includes('\0')||
    !Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>120000)throw Error('Private scanner configuration required')
 return async function scanBytes({bytes,sha256,signal}){
  if(!Buffer.isBuffer(bytes)||bytes.length<5||bytes.length>MAX_UPLOAD||
     createHash('sha256').update(bytes).digest('hex')!==sha256)throw Error('Scanner input integrity mismatch')
  if(signal?.aborted)throw Error('Scan interrupted')
  const body=Buffer.from(bytes)
  return new Promise((resolve,reject)=>{
   let done=false,reply=Buffer.alloc(0),socket,timer
   const abort=()=>finish(null)
   function finish(verdict){
    if(done)return
    done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);socket?.destroy()
    if(verdict)resolve(verdict);else reject(Error('Malware scan unavailable or inconclusive'))
   }
   try{
    socket=net.createConnection({path:socketPath})
    timer=setTimeout(abort,timeoutMs)
    signal?.addEventListener('abort',abort,{once:true})
    if(signal?.aborted)return abort()
    socket.once('connect',()=>{
     // zINSTREAM uses a NUL-terminated command, big-endian chunk sizes,
     // and a final zero length. Never pass a filename or shell command.
     socket.write('zINSTREAM\0')
     for(let i=0;i<body.length;i+=65536){
      const chunk=body.subarray(i,i+65536),length=Buffer.alloc(4)
      length.writeUInt32BE(chunk.length);socket.write(length);socket.write(chunk)
     }
     socket.write(Buffer.alloc(4))
    })
    socket.on('data',chunk=>{
     if(reply.length+chunk.length>4096)return abort()
     reply=Buffer.concat([reply,chunk])
    })
    socket.once('end',()=>{
     const end=reply.indexOf(0)
     if(end<0)return abort()
     if(end!==reply.length-1)return abort()
     const value=reply.subarray(0,end).toString('utf8')
     if(value==='stream: OK')return finish('clean')
     if(/^stream: [A-Za-z0-9_.:-]+ FOUND$/.test(value))return finish('rejected')
     return abort()
    })
    socket.once('error',abort);socket.once('close',abort)
   }catch{abort()}
  })
 }
}
module.exports={createClamdScan}
