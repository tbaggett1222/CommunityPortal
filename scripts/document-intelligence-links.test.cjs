const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8')
test('development link card sends no credentials or data and uses external secure test routes',()=>{
 const code=app.slice(app.indexOf('function DevelopmentDocumentIntelligence('),app.indexOf('function CovenantAssessmentWorkspace('))
 const scope={import_react:{default:{createElement:(tag,props,...children)=>({tag,props,children})}},S:{card:{},cardTitle:{},btn:()=>({})},C:{muted:'#666'}}
 const card=vm.runInNewContext(code+';DevelopmentDocumentIntelligence',scope)
 const flatten=node=>node&&typeof node==='object'?[node,...(node.children||[]).flatMap(flatten)]:[]
 const routes=records=>flatten(card({records})).filter(n=>n.tag==='a').map(n=>n.props)
 assert.equal(routes(false).length,1)
 assert.equal(routes(true).length,2)
 for(const a of routes(true)){assert.equal(a.target,'_blank');assert.equal(a.rel,'noopener noreferrer');assert.ok(['https://communityportal-support-dev.onrender.com/admin/documents','https://communityportal-support-dev.onrender.com/admin/document-intelligence'].includes(a.href))}
 assert.doesNotMatch(code,/fetch\(|localStorage|sessionStorage|postMessage|document\.cookie/)
 assert.match(code,/separate test administrator sign-in/i)
 assert.match(code,/Tests run only when an administrator selects a review/)
})
test('links in covenant and records screens use the existing full-administrator preview gate',()=>{
 assert.match(app,/page === "records" && canEditBranding\(user,adminAccessGrades,adminAccessEntries\) && import_react\.default\.createElement\(RecordsManagementPage,null\)/)
 assert.match(app,/ConsolidationWorkspace,\{[^}]+showDevIntelligence:canEditBranding\(user,adminAccessGrades,adminAccessEntries\)\}/)
 assert.match(app,/CovenantAssessmentWorkspace,\{[^}]+showDevIntelligence:canEditBranding\(user,adminAccessGrades,adminAccessEntries\)\}/)
 assert.match(app,/showDevIntelligence&&h\(DevelopmentDocumentIntelligence\)/)
})
