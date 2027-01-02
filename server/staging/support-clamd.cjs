// Optional private local ClamD INSTREAM adapter; never sends files to public services.
// A missing scanner, ambiguous verdict, limit, protocol error or timeout is NOT clean.
const net=require('node:net')
const {createHash}=require('node:crypto')
const {MAX_UPLOAD}=require('../data/document-catalog.cjs')
function createClamdScan({socketPath,timeoutMs=20000,connect=net.createConnection}={}){
 if(typeof socketPath!=='string'||!/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.sock$/.test(socketPath)||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000)throw Error('Private local scanner socket required')
 return async ({bytes,sha256,signal})=>{
  if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>MAX_UPLOAD||createHash('sha256').update(bytes).digest('hex')!==sha256)throw Error('Invalid scan input')
  signal?.throwIfAborted()
  return new Promise((resolve,reject)=>{
   const socket=connect({path:socketPath})
   let settled=false,terminal=false,received=Buffer.alloc(0)
   const timer=setTimeout(()=>finish(null),timeoutMs)
   function finish(verdict){
    if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);socket.destroy()
    verdict?resolve(verdict):reject(Error('Scanner unavailable or inconclusive'))
   }
   function abort(){finish(null)}
   signal?.addEventListener('abort',abort,{once:true})
   if(signal?.aborted){abort();return}
   socket.on('error',()=>finish(null));socket.on('end',()=>finish(null));socket.on('close',()=>finish(null))
   socket.on('connect',()=>{
    // The entire input is bounded by MAX_UPLOAD. No file paths or user arguments go to ClamD.
    const header=Buffer.alloc(4);header.writeUInt32BE(bytes.length)
    socket.write(Buffer.from('zINSTREAM\0'));socket.write(header);socket.write(bytes);socket.write(Buffer.alloc(4),()=>{terminal=true})
   })
   socket.on('data',part=>{
    if(received.length+part.length>4096)return finish(null)
    received=Buffer.concat([received,part]);const end=received.indexOf(0)
    if(end<0)return
    if(end!==received.length-1||!terminal)return finish(null)
    const reply=received.subarray(0,end).toString('utf8')
    if(reply==='stream: OK')return finish('clean')
    if(/^stream: [A-Za-z0-9_. -]{1,240} FOUND$/.test(reply))return finish('rejected')
    finish(null)
   })
  })
 }
}
module.exports={createClamdScan}
