const {test}=require('node:test')
const assert=require('node:assert/strict')
const {createOperationalSummary}=require('./operational-summary.cjs')
const tenantId='communityportal-dev-test',identity={issuer:'https://identity.example.test',subject:'synthetic-account',expiresAt:20000}
function fixture({role='full_admin',active=true,tenantActive=true,memberTenant=tenantId,rows=[{total:'12',contacted:'4',approved:'2',pending:'1',revoked:'1',primary_lots:'2',secondary_assignments:'1'}],fail=false}={}){
 const calls=[],released=[]
 const client={query:async(sql,args)=>{
  calls.push([sql,args])
  if(sql.startsWith('SELECT count(*)')){
   if(fail)throw Error('synthetic private failure')
   return {rows}
  }
  return {rows:[]}
 },release:arg=>released.push(arg)}
 const read=createOperationalSummary({
  pool:{connect:async()=>client},
  findMembership:async data=>{calls.push(['membership',data]);return {tenantId:memberTenant,active,tenantActive,role}},
  now:()=>10000
 })
 return {read,calls,released}
}
test('authorized administrator gets only aggregate and transaction-scoped tenant',async()=>{
 const {read,calls,released}=fixture()
 assert.deepEqual(await read({identity,tenantId}),{totalLots:12,contactedLots:4,notContactedLots:8,registry:{approvedRegistrations:2,pendingRegistrations:1,revokedRegistrations:1,primaryAssignedLots:2,secondaryAssignments:1}})
 assert.deepEqual(calls[0],['membership',{issuer:identity.issuer,subject:identity.subject,tenantId}])
 assert.deepEqual(calls[1],['BEGIN READ ONLY',undefined])
 assert.deepEqual(calls[2],["SELECT set_config('portal.tenant_id', $1, true)",[tenantId]])
 assert.deepEqual(calls[3][1],[tenantId]);assert.match(calls[3][0],/WHERE tenant_id=\$1 AND active IS TRUE/)
 assert.deepEqual(calls[4],['COMMIT',undefined]);assert.deepEqual(released,[undefined])
})
test('denied role, inactive tenant, inactive membership or mismatched tenant never opens operational transaction',async()=>{
 for(const x of [{role:'resident'},{active:false},{tenantActive:false},{memberTenant:'communityportal-dev-denied'}]){
  const {read,calls}=fixture(x);assert.equal(await read({identity,tenantId}),null);assert.equal(calls.length,1)
 }
 const {read,calls}=fixture();assert.equal(await read({identity:{...identity,expiresAt:10000},tenantId}),null);assert.equal(await read({identity,tenantId:"bad'"}),null);assert.equal(calls.length,0)
})
test('database error or impossible counts roll back and conceal upstream errors',async()=>{
 for(const x of [{fail:true},{rows:[{total:'1',contacted:'2'}]},{rows:[{total:'9007199254740992',contacted:'0'}]}]){
  const {read,calls,released}=fixture(x);await assert.rejects(read({identity,tenantId}),{message:'Operational summary unavailable'})
  assert.deepEqual(calls.at(-1),['ROLLBACK',undefined]);assert.deepEqual(released,[undefined])
 }
})
