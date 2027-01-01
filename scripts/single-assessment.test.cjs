const {test}=require('node:test'),assert=require('node:assert/strict')
const {rows,HEADERS}=require('../public/single-assessment.js')
test('unconnected single assessment contains no invented summaries, sources, severity or regulatory conclusions',()=>{
 assert.equal(HEADERS.length,5)
 for(const r of rows())assert.deepEqual(r.slice(1),['—','Not assessed','Not assessed','Review verified source'])
 assert.equal(new Set(rows().map(r=>r[0])).size,rows().length)
})
