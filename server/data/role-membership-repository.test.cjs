const test=require('node:test'),assert=require('node:assert/strict')
const {createRoleMembershipRepository}=require('./role-membership-repository.cjs')
const {defaultPolicy}=require('../security/role-policy.cjs')
const tenantId='hoa-test',actorId='00000000-0000-4000-8000-000000000001'
const q={tenantId,issuer:'https://issuer.example.test',subject:'test-subject'}
function fixture(){
 const state={calls:[],released:[],member:[{actorId,tenantId,active:true,tenantActive:true}],grants:[{tenantId,actorId,role:'owner',event:'grant',expiresAt:new Date(2000),platformProvisioned:false},{tenantId,actorId,role:'acc',event:'revoke',expiresAt:null,platformProvisioned:false}],policy:[{tenantId,version:1,policy:defaultPolicy()}]}
 const client={async query(sql,params){state.calls.push([sql,params]);if(sql.startsWith('SELECT m.actor_id'))return {rows:state.member};if(sql.startsWith('SELECT DISTINCT'))return {rows:state.grants};if(sql.startsWith('SELECT tenant_id AS'))return {rows:state.policy};return {rows:[]}},release(v){state.released.push(v)}}
 const read=createRoleMembershipRepository({connect:async()=>client})
 return {read,state}
}
test('coherent snapshot: tenant-local read-only transaction and explicit latest grant/revoke',async()=>{
 const f=fixture(),r=await f.read(q)
 assert.equal(r.member.assignments[0].expiresAt,2000);assert.equal(r.member.assignments[1].active,false)
 assert.equal(f.state.calls[0][0],'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
 assert.deepEqual(f.state.calls[1][1],[tenantId]);assert.deepEqual(f.state.calls[2][1],[tenantId,q.issuer,q.subject])
 assert.match(f.state.calls[3][0],/ORDER BY role_id,event_id DESC/);assert.equal(f.state.calls.at(-1)[0],'COMMIT')
})
test('missing membership returns null before reading grants or policy',async()=>{
 const f=fixture();f.state.member=[];assert.equal(await f.read(q),null);assert.equal(f.state.calls.length,4)
})
test('wrong tenant, wrong actor, malformed grant, or policy reject and roll back',async()=>{
 const f=fixture();f.state.grants[0].tenantId='other';await assert.rejects(f.read(q));assert.equal(f.state.calls.at(-1)[0],'ROLLBACK')
 f.state.grants[0].tenantId=tenantId;f.state.grants[0].actorId='wrong';await assert.rejects(f.read(q))
 f.state.grants[0].actorId=actorId;f.state.grants[0].role='hoa_admin';await assert.rejects(f.read(q))
 f.state.grants[0].role='owner';f.state.policy[0].tenantId='other';await assert.rejects(f.read(q))
})
