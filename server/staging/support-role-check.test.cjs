const test=require('node:test'),assert=require('node:assert/strict')
const {createRoleCheck,renderRoleCheck,validRoleCheck}=require('./support-role-check.cjs')
const {defaultPolicy}=require('../security/role-policy.cjs')
const host='database.example.test'
const env={PORTAL_SUPPORT_ROLE_CHECK:'yes',PORTAL_SUPPORT_DEV_ONLY:'yes',PORTAL_SUPPORT_GENERATION_ENABLED:'no',PORTAL_SUPPORT_SESSION_TEST:'yes',PORTAL_SUPPORT_MEMBERSHIP_PROBE:'yes',PORTAL_DB_ENV:'development',PORTAL_EXPECTED_DB_HOST:host,PORTAL_SUPPORT_TOKEN_ISSUER:'https://issuer.example.test',PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT:'synthetic-test-subject'}
const identity={issuer:env.PORTAL_SUPPORT_TOKEN_ISSUER,subject:env.PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT,expiresAt:2000}
const actorId='00000000-0000-4000-8000-000000000001',tenantId='communityportal-dev-test'
function fixture(){
 const state={own:{member:{actorId,tenantId,active:true,tenantActive:true,assignments:[{role:'hoa_admin',active:true,expiresAt:null,platformProvisioned:true}]},policy:{tenantId,version:1,policy:defaultPolicy()}},other:null,closed:0,queries:[],time:1000}
 const deps={now:()=>state.time,load:()=>({Pool:class{on(){}async end(){state.closed++}},createMembershipCheck:()=>()=>true,connectionOptions:()=>({user:'synthetic_reader',host,database:'synthetic_database',ssl:{rejectUnauthorized:true}}),createRoleMembershipRepository:()=>async q=>{state.queries.push(q);return q.tenantId===tenantId?state.own:state.other}})}
 return {state,deps,check:createRoleCheck(env,deps)}
}
test('disabled by default, development only, no privileged connection',()=>{
 const f=fixture()
 assert.equal(createRoleCheck({...env,PORTAL_SUPPORT_ROLE_CHECK:'no'},f.deps),null)
 for(const key of ['PORTAL_SUPPORT_DEV_ONLY','PORTAL_SUPPORT_SESSION_TEST','PORTAL_SUPPORT_MEMBERSHIP_PROBE'])assert.throws(()=>createRoleCheck({...env,[key]:'no'},f.deps))
 assert.throws(()=>createRoleCheck({...env,PORTAL_SUPPORT_GENERATION_ENABLED:'yes'},f.deps))
 assert.throws(()=>createRoleCheck(env,{...f.deps,load:()=>({...f.deps.load(),createMembershipCheck:()=>{throw Error('rejected configuration')}})}))
})
test('verified test administrator sees only allowlisted configured capabilities',async()=>{
 const f=fixture(),r=await f.check(identity)
 assert.equal(validRoleCheck(r),true);assert.equal(r.policyVersion,1)
 assert.equal(r.capabilities.find(x=>x.action==='acc.review').configured,false)
 assert.equal(r.capabilities.find(x=>x.action==='vote.cast').configured,false)
 assert.equal(f.state.queries.length,2);assert.equal(f.state.closed,1)
 assert.doesNotMatch(renderRoleCheck(r),/synthetic-test-subject|00000000-/)
 assert.match(renderRoleCheck(r),/Other test HOA access denied/)
})
test('deny missing assignment, scope, policy, expired identity, and cross-tenant membership',async()=>{
 const f=fixture()
 assert.equal(await f.check({...identity,subject:'wrong'}),null);assert.equal(f.state.queries.length,0)
 f.state.own.member.assignments[0].platformProvisioned=false;assert.equal(await f.check(identity),null)
 f.state.own.member.assignments[0].platformProvisioned=true;f.state.own.member.assignments[0].active=false;assert.equal(await f.check(identity),null)
 f.state.own.member.assignments[0].active=true;f.state.other={member:{}};assert.equal(await f.check(identity),null)
 f.state.other=null;f.state.own.policy=null;assert.equal(await f.check(identity),null)
 f.state.time=2000;assert.equal(await f.check(identity),null)
})
test('invalid diagnostic output is not rendered as success',()=>{
 assert.equal(validRoleCheck({state:'verified',capabilities:[]}),false)
 assert.match(renderRoleCheck({state:'verified'}),/Permissions unavailable/)
})
