// Server-owned, public product guidance only; no questions, logs, credentials,
// tenant records, commands, URLs or other user-provided sources are accepted.
const topics=require('../../config/admin-support-topics.json')
function buildAdminSupportRequest(request){
  if(!request||request.task!=='administration_support'||
     Object.keys(request).length!==2||!Object.hasOwn(request,'topic')||
     typeof request.topic!=='string'||!Object.hasOwn(topics,request.topic))throw Error('Select a supported administration topic')
  const topic=topics[request.topic]
  return {task:'administration_support',question:'Explain '+topic.title+' using this product guidance. Give advisory steps only.',
    sources:topic.steps.map((text,index)=>({id:request.topic+'-'+(index+1),document:'CommunityPortal support guide',section:topic.title,page:index+1,text}))}
}
module.exports={buildAdminSupportRequest}
