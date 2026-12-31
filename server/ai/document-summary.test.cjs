const {test}=require('node:test')
const assert=require('node:assert/strict')
const {buildExecutiveSummary}=require('./document-summary.cjs')
const {projectReview}=require('./review-projection.cjs')
const doc={id:'a',title:'Synthetic A',pageCount:3}
const paragraph='The synthetic declaration describes common property maintenance and identifies owner responsibilities for upkeep. It describes the association approval process and the documented criteria for requests. The text also identifies the procedure for providing notice to residents and sets out the records that must be available for review. These observations concern the example document alone and do not assert anything about enforceability or any real community. The fictional provisions include procedures for recording decisions and retaining correspondence. The text provides a process for residents to submit questions and explains where notices are sent. The example document also describes a separate process for reviewing proposed changes to the recorded provisions.'
const finding={provider:'claude',kind:'observation',topic:'governance',analysis:paragraph,evidence:[{document:doc.title,page:1,section:'Example',sourceId:'a-p1',quote:'Synthetic passage'}]}
test('complete evidence-backed summary preserves text and page references',()=>{
 const result=buildExecutiveSummary(doc,[finding],true)
 assert.equal(result.state,'available');assert.ok(result.wordCount>=100&&result.wordCount<=200)
 assert.deepEqual(result.segments,[{text:paragraph,citations:[{page:1,section:'Example',sourceId:'a-p1'}]}])
})
test('rejects cross-document, absent, invalid and out-of-range citations, incomplete reviews and short content',()=>{
 for(const f of [{...finding,evidence:[]},{...finding,evidence:[{...finding.evidence[0],sourceId:'b-p1'}]},{...finding,evidence:[{...finding.evidence[0],document:'Other'}]},{...finding,evidence:[{...finding.evidence[0],page:4,sourceId:'a-p4'}]},{...finding,evidence:[{...finding.evidence[0],quote:''}]},{...finding,kind:'uncertainty'},{...finding,analysis:'Too short.'}])assert.equal(buildExecutiveSummary(doc,[f],true).state,'not_assessed')
 assert.equal(buildExecutiveSummary(doc,[finding],false).state,'not_assessed')
})
test('does not mix providers or duplicate observations',()=>{
 const short={...finding,analysis:paragraph.split(' ').slice(0,60).join(' ')}
 assert.equal(buildExecutiveSummary(doc,[short,short,{...short,provider:'gemini'}],true).state,'not_assessed')
 assert.equal(buildExecutiveSummary(doc,[finding,{...finding,provider:'gemini'}],true).segments.length,1)
})
test('projection isolates individual documents and excludes incomplete and batched review summaries',()=>{
 const draft={version:1,sourceDigest:'a'.repeat(64),status:'ready_for_review',documents:[doc,{id:'b',title:'Synthetic B',pageCount:1}],stages:[{id:'extract:a',report:{reports:[{provider:'claude',status:'ok',findings:[finding]}]}}]}
 assert.equal(projectReview(draft).documents[0].executiveSummary.state,'available')
 assert.equal(projectReview(draft).documents[1].executiveSummary.state,'not_assessed')
 assert.equal(projectReview({...draft,status:'incomplete'}).documents[0].executiveSummary.state,'not_assessed')
 assert.equal(projectReview({...draft,analysisMode:'batched_evidence'}).documents[0].executiveSummary.state,'not_assessed')
})
test('report includes summary safely only when published',async()=>{
 const {buildCovenantReport}=await import('../../src/covenant-report.mjs')
 const summary=buildExecutiveSummary(doc,[finding],true)
 summary.segments[0].text='<script>alert(1)</script>'
 const record={state:'published',review:{documents:[{...doc,executiveSummary:summary}]}};
 const html=buildCovenantReport({record});
 assert.match(html,/Executive summary — published AI-derived overview/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/)
 assert.doesNotMatch(buildCovenantReport({record:{...record,state:'stale'}}),/alert\(1\)/)
})
