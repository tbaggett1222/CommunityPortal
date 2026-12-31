import {test} from "node:test";
import assert from "node:assert/strict";
import {buildCovenantReport,htmlEscape} from "./covenant-report.mjs";
const fixture={analysis:{columns:[1,2,3,4,5,6].map(n=>({label:"Document "+n})),rows:[{topic:"Lease provision",values:[1,2,3,4,5,6].map(n=>"Signal "+n),risk:"medium",riskReason:"Review required",recommendation:"Check sources"}]},domains:{x:{title:"Title risk",question:"Review recorded documents"}},generatedAt:"2026-12-30T00:00:00Z"};
test("full report includes every document, not just the visible comparison columns",()=>{
 const html=buildCovenantReport(fixture);
 for(let n=1;n<=6;n++){assert.match(html,new RegExp("Document "+n));assert.match(html,new RegExp("Signal "+n))}
 assert.match(html,/Not assessed/);assert.match(html,/Approved assessment not available/);assert.match(html,/keyword signals only/);
});
test("only published findings are included and evidence is escaped",()=>{
 const finding={analysis:"<script>alert(1)</script>",evidence:[{document:"Document 6",page:4,quote:"<img src=x onerror=alert(1)>"}]};
 const review={documents:[],comparison:[{title:"Leasing",findings:[finding]}],risks:[{id:"x",coverage:"candidate",severity:"high",findings:[finding]}]};
 const published=buildCovenantReport({...fixture,record:{state:"published",review}});
 assert.match(published,/Published source-backed review/);assert.match(published,/AI severity:<\/strong> high/);assert.match(published,/Page 4/);
 assert.doesNotMatch(published,/<script|<img/);assert.match(published,/&lt;script&gt;/);
 const draft=buildCovenantReport({...fixture,record:{state:"draft",review}});
 assert.doesNotMatch(draft,/alert\(1\)/);assert.match(draft,/Not assessed/);
 assert.equal(htmlEscape('&<>"\''),"&amp;&lt;&gt;&quot;&#39;");
});
test("report handles no uploads and no publication",()=>{
 const html=buildCovenantReport({analysis:{columns:[],rows:[]},record:null,domains:fixture.domains});
 assert.match(html,/No uploaded-document preview available/);assert.match(html,/Not assessed/);
});
