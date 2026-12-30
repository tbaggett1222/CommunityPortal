// Envelope encryption primitive. The master key is supplied by the hosting
// secret manager, never the browser or the database. No storage is mounted here.
const crypto=require('node:crypto')
function createSupportSecretStore({masterKey,repository}){
 if(!Buffer.isBuffer(masterKey)||masterKey.length!==32||[repository?.get,repository?.put,repository?.remove].some(fn=>typeof fn!=='function'))throw Error('Secure support storage required')
 const key=Buffer.from(masterKey)
 function address(scope){
  if(!scope||scope.purpose!=='administration_support'||typeof scope.provider!=='string'||! /^[a-z][a-z0-9_-]{1,39}$/.test(scope.provider)||
     !['byok','platform'].includes(scope.billing)||(scope.billing==='platform'?scope.tenantId!==null:typeof scope.tenantId!=='string'||! /^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/.test(scope.tenantId)))throw Error('Invalid credential scope')
  return JSON.stringify([scope.purpose,scope.billing,scope.tenantId,scope.provider])
 }
 return {
  async put(scope,value){
   const id=address(scope)
   if(typeof value!=='string'||value.length<16||value.length>4096||/[^\x21-\x7e]/.test(value))throw Error('Invalid credential')
   const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv)
   cipher.setAAD(Buffer.from(id))
   const encrypted=Buffer.concat([cipher.update(value,'utf8'),cipher.final()])
   await repository.put(id,{version:1,iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:encrypted.toString('base64')})
  },
  async resolve(scope){
   const id=address(scope)
   const row=await repository.get(id)
   if(!row)return null
   try{
    if(row.version!==1||typeof row.iv!=='string'||typeof row.tag!=='string'||typeof row.ciphertext!=='string'||row.ciphertext.length>5500)throw Error()
    const iv=Buffer.from(row.iv,'base64'),tag=Buffer.from(row.tag,'base64')
    if(iv.length!==12||tag.length!==16)throw Error()
    const decipher=crypto.createDecipheriv('aes-256-gcm',key,iv)
    decipher.setAAD(Buffer.from(id));decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(Buffer.from(row.ciphertext,'base64')),decipher.final()]).toString('utf8')
   }catch{throw Error('Support credential unavailable')}
  },
  async remove(scope){await repository.remove(address(scope))}
 }
}
module.exports={createSupportSecretStore}
