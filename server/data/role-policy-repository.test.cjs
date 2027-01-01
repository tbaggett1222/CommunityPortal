const test=require('node:test'),assert=require('node:assert/strict')
const {createRolePolicyRepository}=require('./role-policy-repository.cjs')
const {defaultPolicy}=require('../security/role-policy.cjs')
const actorId='00000000-0000-4000-8000-000000000001'
function fixture({version=2,tenant='hoa-a',failRollback=false}={}){
 const calls=[],released=[]
 const row={tenantId:tenant,version,policy:defaultPolicy(),createdBy:actorId}
 const client={async query(sql,params){
  calls.push([sql,params])
  if(sql==='ROLLBACK'&&failRollback)throw Error('connection lost')
  if(sql.startsWith('SELECT COALESCE'))return {rows:[{version}]}
  if(sql.startsWith('SELECT tenant_id'))return {rows:[row]}
  if(sql.startsWith('INSERT'))return {rows:[{...row,version:params[1],policy:JSON.parse(params[2])}]}
  return {rows:[]}
 },release(v){released.push(v)}}
 const repository=createRolePolicyRepository({pool:{connect:async()=>client},tenantId:'hoa-a'})
 return {repository,calls,released}
}
test('read uses read-only transaction and tenant setting, and checks returned tenant',async()=>{
 const f=fixture();assert.equal((await f.repository.get()).version,2)
 assert.equal(f.calls[0][0],'BEGIN READ ONLY');assert.deepEqual(f.calls[1][1],['hoa-a']);assert.equal(f.calls.at(-1)[0],'COMMIT')
 const cross=fixture({tenant:'hoa-b'});await assert.rejects(cross.repository.get());assert.equal(cross.calls.at(-1)[0],'ROLLBACK')
})
test('append locks tenant revision, parameterizes policy and records actor',async()=>{
 const f=fixture();const result=await f.repository.append({actorId,expectedVersion:2,policy:defaultPolicy()})
 assert.equal(result.version,3);assert.deepEqual(f.calls[2][1],['role-policy:hoa-a'])
 const insert=f.calls.find(([q])=>q.startsWith('INSERT'));assert.deepEqual(insert[1].slice(0,2),['hoa-a',3]);assert.equal(insert[1][3],actorId)
 assert.equal(f.calls.at(-1)[0],'COMMIT')
})
test('stale configuration rolls back without insert; failed rollback discards connection',async()=>{
 const f=fixture({failRollback:true});await assert.rejects(f.repository.append({actorId,expectedVersion:1,policy:defaultPolicy()}),/Stale/)
 assert.equal(f.calls.some(([q])=>q.startsWith('INSERT')),false);assert.deepEqual(f.released,[true])
})
