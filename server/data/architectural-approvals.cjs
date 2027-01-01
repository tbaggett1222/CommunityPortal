// Server-only approval helpers. The full active committee, not ballots cast, is the denominator.
const {version}=require('./document-catalog.cjs')
const GATES=Object.freeze(['preliminary_approved','approved','authorized','completed'])
const DECISIONS=Object.freeze(['approve','reject','abstain'])
const isGate=stage=>GATES.includes(stage)
function committeeSnapshot(ids){
 if(!Array.isArray(ids)||ids.length<1||ids.length>100)throw Error('Active ACC committee required')
 const members=ids.map(id=>version(id).toLowerCase()).sort()
 if(new Set(members).size!==members.length)throw Error('Duplicate committee members')
 return members
}
function majorityThreshold(count){
 if(!Number.isInteger(count)||count<1||count>100)throw Error('Active ACC committee required')
 return Math.floor(count/2)+1
}
function approvalEvidence(value){
 if(typeof value!=='string'||!(/^[a-f0-9]{64}$/).test(value))throw Error('Verified approval evidence required')
 return value
}
function sameCommittee(a,b){return JSON.stringify(committeeSnapshot(a))===JSON.stringify(committeeSnapshot(b))}
function tally(members,votes){
 const roster=committeeSnapshot(members),seen=new Set()
 let approvals=0,rejections=0,abstentions=0
 for(const v of votes){
  const id=version(v?.voterId).toLowerCase()
  if(!roster.includes(id)||seen.has(id)||!DECISIONS.includes(v?.decision))throw Error('Invalid approval vote')
  seen.add(id)
  if(v.decision==='approve')approvals++
  else if(v.decision==='reject')rejections++
  else abstentions++
 }
 const required=majorityThreshold(roster.length),remaining=roster.length-seen.size
 return {members:roster.length,required,approvals,rejections,abstentions,remaining,satisfied:approvals>=required,possible:approvals+remaining>=required}
}
module.exports={GATES,DECISIONS,isGate,committeeSnapshot,majorityThreshold,approvalEvidence,sameCommittee,tally}
