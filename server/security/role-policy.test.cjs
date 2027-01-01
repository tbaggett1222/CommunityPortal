const test=require('node:test'),assert=require('node:assert/strict')
const {defaultPolicy,validatePolicy,capabilities,createRoleAccess,createPermissionService}=require('./role-policy.cjs')
const actor=Object.freeze({id:'00000000-0000-4000-8000-000000000001'}),identity={actor,tenantId:'test-hoa'}
function fixture(roles,options={}){
 const assignment=role=>({role,active:true,expiresAt:null,platformProvisioned:role==='hoa_admin'})
 const state={member:{actorId:actor.id,tenantId:identity.tenantId,active:true,tenantActive:true,sessionExpiresAt:2000,assignments:roles.map(assignment)},policy:{tenantId:identity.tenantId,version:1,policy:defaultPolicy()},enabled:true,scope:false}
 const access=createRoleAccess({now:()=>1000,currentMembership:async i=>i.actor===actor&&i.tenantId===identity.tenantId?state.member:null,readPolicy:async()=>state.policy,checkFeature:async()=>state.enabled,checkScope:async()=>state.scope,...options})
 return {state,access,can:(action,extra)=>access.authorize({...identity,action,...extra})}
}
test('owner can submit own application; no committee, admin, originals or cross-HOA access',async()=>{
 const f=fixture(['owner'])
 assert.equal(await f.can('acc.submit'),true);assert.equal(await f.can('acc.read_own'),true)
 for(const a of ['acc.read_all','acc.review','permissions.configure','documents.read','unknown.action'])assert.equal(await f.can(a),false)
 assert.equal(await f.can('acc.submit',{tenantId:'another-hoa'}),false)
 assert.equal(await f.can('acc.submit',{actor:{...actor}}),false)
})
test('ACC and board differ; multiple separately assigned roles combine',async()=>{
 const b=fixture(['board']);assert.equal(await b.can('acc.read_all'),true);assert.equal(await b.can('acc.review'),false)
 const a=fixture(['acc']);assert.equal(await a.can('acc.review'),true);assert.equal(await a.can('documents.finance.read'),false)
 const c=fixture(['acc','finance','owner']);assert.equal(await c.can('acc.review'),true);assert.equal(await c.can('documents.finance.write'),true);assert.equal(await c.can('vote.cast'),true);assert.equal(await c.can('permissions.configure'),false)
})
test('attorney needs specific server-approved scope, with no original library or mutation access',async()=>{
 const f=fixture(['attorney']);assert.equal(await f.can('legal.assigned.read',{resourceId:'doc-1'}),false)
 f.state.scope=true;assert.equal(await f.can('legal.assigned.read'),false);assert.equal(await f.can('legal.assigned.read',{resourceId:'doc-1'}),true)
 for(const a of ['documents.read','documents.restricted.read','documents.write','acc.read_all','vote.cast'])assert.equal(await f.can(a),false)
})
test('unknown and disabled features, missing or cross-tenant policy, stale session fail closed',async()=>{
 const f=fixture(['acc']);assert.equal(await f.can('acc.review'),true)
 f.state.enabled=false;assert.equal(await f.can('acc.review'),false)
 f.state.enabled=true;f.state.policy=null;assert.equal(await f.can('acc.review'),false)
 f.state.policy={tenantId:'other',version:1,policy:defaultPolicy()};assert.equal(await f.can('acc.review'),false)
 f.state.policy.tenantId=identity.tenantId;f.state.member.sessionExpiresAt=1000;assert.equal(await f.can('acc.review'),false)
})
test('role revocation, expiration, and inactive membership are immediately checked',async()=>{
 const f=fixture(['acc']);f.state.member.assignments[0].expiresAt=1000;assert.equal(await f.can('acc.review'),false)
 f.state.member.assignments[0].expiresAt=null;f.state.member.assignments[0].active=false;assert.equal(await f.can('acc.review'),false)
 f.state.member.assignments[0].active=true;f.state.member.active=false;assert.equal(await f.can('acc.review'),false)
})
test('only provisioned administrator can configure and administrator cannot be edited in HOA policy',async()=>{
 const f=fixture(['hoa_admin']);assert.equal(await f.can('permissions.configure'),true)
 f.state.member.assignments[0].platformProvisioned=false;assert.equal(await f.can('permissions.configure'),false)
 const p=defaultPolicy();p.roles.hoa_admin=[];assert.throws(()=>validatePolicy(p))
})
test('custom templates cannot expand, bypass disabled capabilities, or assign administration',()=>{
 const p=defaultPolicy();p.customRoles=[{id:'custom_acc_read',label:'ACC observer',template:'acc',actions:['acc.read_all']}]
 assert.deepEqual(capabilities(p,['custom_acc_read']),['acc.read_all'])
 p.customRoles[0].actions.push('permissions.configure');assert.throws(()=>validatePolicy(p))
 p.customRoles[0].actions=['acc.review'];p.roles.acc=p.roles.acc.filter(a=>a!=='acc.review');assert.throws(()=>validatePolicy(p))
 p.customRoles[0].template='hoa_admin';assert.throws(()=>validatePolicy(p))
})
test('removed role is inert and unknown actions never granted',()=>assert.deepEqual(capabilities(defaultPolicy(),['custom_deleted','platform_admin','constructor']),[]))
test('permission configuration authorizes, validates version, rejects different tenant',async()=>{
 const f=fixture(['hoa_admin']);let written
 const repo={tenantId:identity.tenantId,get:async()=>f.state.policy,append:async v=>(written=v)}
 const service=createPermissionService({authorize:f.access.authorize,repositoryForTenant:async()=>repo})
 await service.save(identity,{policy:defaultPolicy(),expectedVersion:1});assert.equal(written.actorId,actor.id);assert.equal(written.expectedVersion,1)
 await assert.rejects(service.save(identity,{policy:defaultPolicy(),expectedVersion:0}))
 repo.tenantId='other';await assert.rejects(service.get(identity))
 repo.tenantId=identity.tenantId;f.state.member.assignments=[];await assert.rejects(service.get(identity))
})
test('failing trusted dependencies deny instead of granting',async()=>{
 const f=fixture(['board'],{readPolicy:async()=>{throw Error('offline')}});assert.equal(await f.can('acc.read_all'),false);assert.equal(await f.access.describe(identity),null)
})
