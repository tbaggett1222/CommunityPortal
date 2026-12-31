const {test}=require('node:test'),assert=require('node:assert/strict')
const {defaultGovernance,validateGovernance,createGovernancePolicy}=require('./governance-policy.cjs')
test('comparison and consolidation are explicit and structurally valid',()=>{
 assert.equal(defaultGovernance().comparison,false)
 assert.throws(()=>validateGovernance({...defaultGovernance(),comparison:true}))
 assert.throws(()=>validateGovernance({...defaultGovernance(),consolidation:true}))
 assert.throws(()=>validateGovernance({...defaultGovernance(),legacyCampaign:true}))
 assert.doesNotThrow(()=>validateGovernance({structure:'multiple',assessment:true,comparison:true,consolidation:true}))
})
test('tenant configuration requires admin, trusted placement, version and distinct governing instruments',async()=>{
 const settings={structure:'multiple',assessment:true,comparison:true,consolidation:true}
 let record={settings:defaultGovernance(),version:1},ids=['a','a'],writes=0
 const repo={tenantId:'hoa-a',getGovernance:async()=>record,saveGovernance:async(s,v)=>{assert.equal(v,record.version);writes++;record={settings:s,version:v+1};return record}}
 const policy=createGovernancePolicy({authorize:async({actor,tenantId,action})=>tenantId==='hoa-a'&&(actor==='admin'||actor==='resident'&&action!=='modules.configure'),repositoryForTenant:async()=>repo,loadGoverningDocumentIds:async()=>ids})
 const save=(actor='admin',tenantId='hoa-a',expectedVersion=1)=>policy.save({actor,tenantId,expectedVersion,settings})
 await assert.rejects(save('resident'));await assert.rejects(save('admin','hoa-b'));await assert.rejects(save('admin','hoa-a',null));await assert.rejects(save(),/Two distinct/)
 assert.equal(writes,0)
 ids=['a','b'];await save();assert.equal(writes,1)
 assert.equal(await policy.allowed({actor:'resident',tenantId:'hoa-a',action:'governance.compare'}),true)
 assert.equal(await policy.allowed({actor:'resident',tenantId:'hoa-b',action:'governance.compare'}),false)
 ids=['a'];assert.equal(await policy.allowed({actor:'resident',tenantId:'hoa-a',action:'governance.compare'}),false)
 assert.equal(await policy.allowed({actor:'resident',tenantId:'hoa-a',action:'governance.assess'}),true)
 assert.equal(await policy.allowed({actor:'resident',tenantId:'hoa-a',action:'vote.cast'}),false)
})
