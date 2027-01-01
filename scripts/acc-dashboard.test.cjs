const test=require('node:test'),assert=require('node:assert/strict')
const {readSynthetic,summarize,deadline,nativeGroup}=require('../public/acc-dashboard.js')
const t='2026-12-20T00:00:00.000Z'
const history=(...steps)=>steps.map(stage=>({stage,at:t}))
const active=['submitted','under_review','preliminary_approved','final_submitted','final_review','approved','authorized','construction']
const r=(id,stage,steps,more={})=>({id:'DEMO-BUILD-'+id,type:'new_build',stage,history:history(...steps),...more})
const rows=[
 r(1,'submitted',['submitted']),
 r(2,'inspection',[...active,'inspection']),
 r(3,'non_compliant',[...active,'non_compliant']),
 r(4,'site_requirements_outstanding',[...active,'site_requirements_outstanding'],{siteItems:['Landscaping','Driveway','private note'],occupancyDate:'2026-07-01',policy:{landscapeMonths:12,drivewayMonths:3}}),
 r(5,'completed',[...active,'inspection','completed']),
 r(6,'withdrawn',['submitted','withdrawn'],{type:'improvement'}),
 r(7,'site_verification',[...active,'site_requirements_outstanding','site_verification'])
]
test('synthetic data only, no arbitrary values returned',()=>{
 const a=readSynthetic(JSON.stringify({records:rows}));assert.equal(a.length,7);assert.deepEqual(a[3].siteItems,['Landscaping','Driveway'])
 assert.equal(readSynthetic(JSON.stringify({records:[{...rows[0],id:'real-person'}]})),null)
 assert.equal(readSynthetic(JSON.stringify({records:[rows[0],rows[0]]})),null)
 assert.equal(readSynthetic(JSON.stringify({records:[{...rows[1],history:history('submitted','inspection')}]})),null)
 assert.equal(readSynthetic('invalid'),null);assert.deepEqual(readSynthetic(null),[])
})
test('workflow totals, separate physical completion and final clearance',()=>{
 const s=summarize(readSynthetic(JSON.stringify({records:rows})),'2027-01-01')
 assert.deepEqual(Object.fromEntries(Object.entries(s.groups).map(([k,v])=>[k,v.length])),{applications:1,improvements:1,active:2,attention:3,completed:3,cleared:1})
 assert.equal(s.closed,1);assert.equal(s.upcoming.length,2)
 assert.equal(s.pipeline.reduce((n,x)=>n+x.rows.length,0),6)
 assert.equal(s.watch[0].issue,'Driveway');assert.equal(s.watch[0].status,'Overdue')
 assert.equal(s.watch.find(x=>x.issue==='Landscaping').status,'Outstanding')
 assert.equal(s.watch.find(x=>x.record.id==='DEMO-BUILD-7').status,'Verification pending')
 assert.equal(nativeGroup(s.groups.cleared[0]),'completed')
})
test('months are calculated from occupancy and overdue only past configured date',()=>{
 assert.equal(deadline('2024-01-31',1),'2024-02-29')
 assert.equal(deadline('2025-01-31',1),'2025-02-28')
 assert.equal(deadline('2025-02-30',1),'')
 assert.equal(deadline('2026-07-01',0),'')
 assert.equal(deadline('2026-07-01',37),'')
 const s=summarize(readSynthetic(JSON.stringify({records:rows})),'2026-10-01')
 assert.equal(s.watch.find(x=>x.issue==='Driveway').status,'Outstanding')
})
