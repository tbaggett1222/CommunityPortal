const {test}=require('node:test'),assert=require('node:assert/strict')
const {tally,majorityThreshold,committeeSnapshot}=require('./architectural-approvals.cjs')
const {createArchitecturalRepository,createArchitecturalService}=require('./architectural-projects.cjs')
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')
const members=[1,2,3,4,5].map(uid),tenantId='demo-hoa',id=uid(100),digest='a'.repeat(64)
test('strict majority of seated committee, not votes cast',()=>{
 for(const [size,required] of [[1,1],[2,2],[3,2],[4,3],[5,3],[6,4],[7,4],[10,6]])assert.equal(majorityThreshold(size),required)
 assert.throws(()=>majorityThreshold(0))
 const votes=members.slice(0,2).map(voterId=>({voterId,decision:'approve'}))
 assert.equal(tally(members,votes).satisfied,false)
 assert.equal(tally(members,[...votes,{voterId:members[2],decision:'abstain'}]).satisfied,false)
 assert.equal(tally(members,[...votes,{voterId:members[2],decision:'approve'}]).satisfied,true)
 assert.throws(()=>tally(members,[...votes,votes[0]]),/Invalid approval vote/)
 assert.throws(()=>tally(members,[{voterId:uid(6),decision:'approve'}]),/Invalid approval vote/)
 assert.throws(()=>committeeSnapshot([members[0],members[0]]),/Duplicate/)
})
function fixture(initial={}) {
 let row={tenantId,id,lotKey:'TEST',submittedBy:uid(99),projectType:'new_build',stage:'under_review',revision:2,policyVersion:1,...initial},round=null,votes=[]
 const calls=[]
 const pool={connect:async()=>({release(){},query:async(sql,args=[])=>{
  calls.push([sql,args])
  if(sql.includes('FOR UPDATE'))return {rows:[row]}
  if(sql.startsWith('SELECT round_id'))return {rows:round?[round]:[]}
  if(sql.startsWith('SELECT voter_id'))return {rows:votes.map(v=>({...v}))}
  if(sql.startsWith('INSERT INTO public.communityportal_acc_approval_rounds')){round={id:args[1],members:args[6],digest:args[7]};return {rows:[]}}
  if(sql.startsWith('INSERT INTO public.communityportal_acc_approval_votes')){votes.push({voterId:args[2],decision:args[3]});return {rows:[]}}
  if(sql.startsWith('UPDATE public.communityportal_acc_projects')){row={...row,revision:row.revision+1,stage:args[2]};return {rows:[row]}}
  return {rows:[]}
 }})}
 const repo=createArchitecturalRepository({pool,tenantId})
 const approvals=async()=>({members,digest})
 const vote=(n,over={})=>repo.vote({id,actorId:uid(n),expectedRevision:2,target:'preliminary_approved',decision:'approve',reason:'Verified',approvalFor:approvals,...over})
 const advance=(over={})=>repo.transition({id,actorId:members[0],all:true,expectedRevision:2,stage:'preliminary_approved',reason:'Verified',approvalFor:approvals,...over})
 return {repo,calls,vote,advance}
}
test('two of five cannot advance, third distinct member enables transition with audit',async()=>{
 const f=fixture()
 await assert.rejects(f.advance({approvalFor:undefined}),/Majority/)
 assert.equal((await f.vote(1)).required,3)
 assert.equal((await f.vote(2)).approvals,2)
 await assert.rejects(f.vote(2),/already voted/)
 await assert.rejects(f.advance(),/Majority/)
 assert.equal((await f.vote(3)).satisfied,true)
 assert.equal((await f.advance()).stage,'preliminary_approved')
 assert(f.calls.some(([s])=>s.startsWith('INSERT INTO public.communityportal_acc_events')))
 await assert.rejects(f.vote(4),/Stale/)
})
test('gate fails closed for changed roster, changed evidence, stale revision and outsider',async()=>{
 const f=fixture()
 await assert.rejects(f.vote(6),/membership/)
 await f.vote(1)
 await assert.rejects(f.vote(2,{approvalFor:async()=>({members:members.slice(0,4),digest})}),/roster/)
 await assert.rejects(f.vote(2,{approvalFor:async()=>({members,digest:'b'.repeat(64)})}),/evidence/)
 await assert.rejects(f.vote(2,{target:'approved'}),/invalid approval gate/)
 await assert.rejects(f.vote(2,{expectedRevision:1}),/Stale/)
 await f.vote(2);await f.vote(3)
 await assert.rejects(f.advance({approvalFor:async()=>({members,digest:'b'.repeat(64)})}),/evidence/)
 await assert.rejects(f.advance({actorId:uid(6)}),/roster/)
 assert(f.calls.filter(([s])=>s==='ROLLBACK').length>=7)
})
test('authorization and clearance also use independent majority rounds',async()=>{
 for(const [state,target] of [['final_review','approved'],['approved','authorized'],['inspection','completed'],['site_verification','completed']]){
  const f=fixture({stage:state})
  await f.vote(1,{target});await f.vote(2,{target})
  await assert.rejects(f.advance({stage:target}),/Majority/)
  await f.vote(3,{target})
  assert.equal((await f.advance({stage:target})).stage,target)
 }
})
test('service derives committee and evidence from trusted adapters, not request',async()=>{
 const actor={id:members[0]},identity={tenantId,actor},project={tenantId,id,policyVersion:1}
 let allowed=true,configured=true
 const repo={tenantId,vote:async args=>({args,verified:await args.approvalFor(project,args.target)})}
 const opts={authorize:async x=>allowed&&x.action==='acc.review'&&x.tenantId===tenantId,repositoryForTenant:async()=>repo,hasApprovedLot:async()=>false,
 getCommittee:async()=>members,verifyApprovalEvidence:async()=>configured?digest:null}
 const service=createArchitecturalService(opts)
 const input={id,target:'authorized',expectedRevision:2,decision:'approve',reason:'Test',voterId:uid(9),members:[uid(9)],digest:'b'.repeat(64)}
 const answer=await service.vote(identity,input)
 assert.equal(answer.args.actorId,actor.id);assert.deepEqual(answer.verified,{members,digest})
 allowed=false;await assert.rejects(service.vote(identity,input),/Not authorized/)
 allowed=true;configured=false;await assert.rejects(service.vote(identity,input),/evidence/)
 const unconfigured=createArchitecturalService({...opts,getCommittee:undefined})
 await assert.rejects(unconfigured.vote(identity,input),/not configured/)
})
