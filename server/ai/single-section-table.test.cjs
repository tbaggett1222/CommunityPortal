const test=require('node:test'),assert=require('node:assert/strict')
const {buildSingleSectionTable}=require('./single-section-table.cjs')
const d={id:'synthetic',title:'Synthetic declaration',sha256:'a'.repeat(64),pageCount:4}
const sources=['Article I','Article I','','Article II'].map((section,i)=>({id:d.id+'-p'+(i+1),document:d.title,section,page:i+1,text:'Synthetic passage '+(i+1)+' for testing.'}))
const plan={document:d,stages:[{request:{task:'extraction',sources}}]}
const obs=(page,analysis='Test observation')=>({topic:'amendment',kind:'observation',analysis,evidence:[{sourceId:sources[page-1].id,quote:sources[page-1].text}]})
const stage=(task,findings)=>({task,status:'review_required',report:{status:'ready_for_review',reports:[{provider:'openai',status:'ok',findings}]}})
test('source-labeled consecutive pages grouped; unknown headings remain page references and unassessed rows remain visible',()=>{
 const output=buildSingleSectionTable(plan,[stage('extraction',[obs(2),obs(4)])])
 assert.deepEqual(output.rows.map(r=>[r.label,r.pages,r.coverage,r.severity]),[['Article I',[1,2],'source_observations','unknown'],['Page 3',[3],'not_assessed','unknown'],['Article II',[4],'source_observations','unknown']])
 assert.equal(output.published,false)
 assert.equal(output.rows[0].provisions[0].evidence[0].page,2)
})
test('cross document or fabricated evidence is rejected and incomplete results never populate rows',()=>{
 const bad=obs(1);bad.evidence[0].sourceId='other-p1'
 assert.throws(()=>buildSingleSectionTable(plan,[stage('extraction',[bad])]),/quotation/)
 const incomplete=stage('extraction',[obs(1)]);incomplete.status='incomplete'
 assert.equal(buildSingleSectionTable(plan,[incomplete]).rows[0].coverage,'not_assessed')
 assert.throws(()=>buildSingleSectionTable({...plan,document:{...d,id:'other'}},[]),/manifest/)
})
test('uncited uncertainty remains separate, never inferred as a defect',()=>{
 const uncertainty={topic:'amendment',kind:'uncertainty',analysis:'No supported determination',evidence:[]}
 const output=buildSingleSectionTable(plan,[stage('missing_provisions',[uncertainty])])
 assert.equal(output.unassigned.length,1)
 assert(output.rows.every(r=>r.concerns.length===0&&r.severity==='unknown'))
})
