const test=require('node:test'),assert=require('node:assert/strict'),{Readable}=require('node:stream'),{randomUUID}=require('node:crypto')
const {createRecordsService}=require('./records-service.cjs'),{createRecordsHttpHandler,renderRecords}=require('./records-http.cjs')
const {createDocumentIntake,createDocumentScanner}=require('./document-intake.cjs'),{createDocumentCatalog}=require('./document-catalog.cjs')
const pdf=Buffer.from('%PDF-1.4\nSynthetic test only'),identity={actor:'admin',tenantId:'a'}
function fixture(){
 const rows=new Map(),objects=new Map(),events=[];let opens=0
 const authorize=async({actor,tenantId,action})=>tenantId==='a'&&(actor==='admin'||actor==='reader'&&['documents.read','documents.internal.read'].includes(action))
 const catalogForTenant=async tenantId=>({tenantId,async reserve(m){const r={...m,tenantId,versionId:randomUUID(),state:'upload_pending',createdAt:'2026-12-31T00:00:00Z'};rows.set(tenantId+'/'+r.versionId,r);return {...r}},async get(id,v){const r=rows.get(tenantId+'/'+v);if(!r||r.id!==id)throw Error('Missing');return {...r}},async markStored(id,v){const r=rows.get(tenantId+'/'+v);r.state='scan_pending';return {...r}},async recordScan(id,v,verdict){const r=rows.get(tenantId+'/'+v);r.state=verdict;return {...r}},async listRecords(categories,{offset,limit,search}){return [...rows.values()].filter(r=>r.tenantId===tenantId&&categories.includes(r.category)&&r.title.toLowerCase().includes(search.toLowerCase())).slice(offset,offset+limit)}})
 const storage={async putImmutable({key,body}){assert.ok(!objects.has(key));objects.set(key,Buffer.from(body))},async openObject({key}){opens++;if(!objects.has(key))throw Error('Missing');return Readable.from([objects.get(key)])}}
 const intake=createDocumentIntake({authorize,catalogForTenant,storage})
 const scanner=createDocumentScanner({catalogForTenant,storage,scanBytes:async()=> 'clean'})
 const service=createRecordsService({authorize,catalogForTenant,storage,intake,audit:async event=>events.push(event)})
 return {rows,objects,events,service,scanner,opens:()=>opens}
}
test('non-CC&R upload, quarantine, clean PDF review and download; audit before disclosure',async()=>{
 const f=fixture();const row=await f.service.upload(identity,{title:'Board minutes',category:'board_minutes',bytes:pdf})
 assert.equal(row.state,'scan_pending');assert.equal(row.title,'Board minutes')
 await assert.rejects(f.service.open(identity,row));assert.equal(f.opens(),0)
 await f.scanner({tenantId:'a',id:row.id,versionId:row.versionId})
 const opened=await f.service.open(identity,{...row,operation:'download'})
 assert.deepEqual(opened.bytes,pdf);assert.equal(f.events.at(-1).action,'records.download')
 assert.equal((await f.service.list(identity,{search:'minutes'})).records.length,1)
 assert.equal((await f.service.list(identity,{search:'invoice'})).records.length,0)
 assert.equal((await f.service.list(identity,{category:'tax'})).records.length,0)
})
test('cross tenant, CC&R, restricted category, and tampering fail closed',async()=>{
 const f=fixture()
 await assert.rejects(f.service.upload(identity,{title:'CCR',category:'ccr',bytes:pdf}))
 await assert.rejects(f.service.upload({...identity,tenantId:'b'},{title:'Invoice',category:'contractor_invoice',bytes:pdf}))
 await assert.rejects(f.service.upload({...identity,actor:'reader'},{title:'Invoice',category:'contractor_invoice',bytes:pdf}))
 const row=await f.service.upload(identity,{title:'Invoice',category:'contractor_invoice',bytes:pdf})
 await f.scanner({tenantId:'a',id:row.id,versionId:row.versionId})
 const readOnly={actor:'reader',tenantId:'a'}
 assert.equal((await f.service.list(readOnly)).records.length,0)
 const opens=f.opens()
 await assert.rejects(f.service.open(readOnly,row));await assert.rejects(f.service.open({...identity,tenantId:'b'},row));assert.equal(f.opens(),opens)
 const key=[...f.objects.keys()][0];f.objects.set(key,Buffer.from('%PDF-corrupt'))
 await assert.rejects(f.service.open(identity,row),/integrity/)
})
test('catalog list scopes search and allowed categories; never selects CC&R',async()=>{
 const calls=[]
 const c=createDocumentCatalog({tenantId:'a',pool:{async connect(){return {async query(q,p){calls.push([q,p]);return {rows:[]}},release(){}}}}})
 await c.listRecords(['tax'],{search:'synthetic',limit:10,offset:20})
 const [q,p]=calls.find(([q])=>q.includes('category=ANY'))
 assert.match(q,/category<>'ccr'/);assert.deepEqual(p,['a',['tax'],'synthetic',10,20])
 await assert.rejects(c.listRecords(['ccr']))
})
function req(method,url,headers={},body){const r=Readable.from(body?[body]:[]);r.method=method;r.url=url;r.headers=headers;return r}
async function call(handler,request){const headers={};const response={setHeader(k,v){headers[k.toLowerCase()]=v},end(value){this.body=value}};await handler(request,response);return {...response,headers}}
test('HTTP requires verified session, origin and mutation CSRF; records are organized and PDF is no-store',async()=>{
 const f=fixture(),handler=createRecordsHttpHandler({authenticate:async req=>req.headers.auth==='ok'?identity:null,verifyMutation:async req=>req.headers.csrf==='test',records:f.service,allowedOrigin:'https://secure.test'})
 let r=await call(handler,req('GET','/records'));assert.equal(r.statusCode,401)
 const headers={auth:'ok',origin:'https://secure.test','x-portal-records':'1','content-type':'application/pdf','x-record-category':'board_minutes','x-record-title':encodeURIComponent('Board minutes')}
 r=await call(handler,req('POST','/records/upload',headers,pdf));assert.equal(r.statusCode,403)
 r=await call(handler,req('POST','/records/upload',{...headers,csrf:'test'},pdf));assert.equal(r.statusCode,201)
 const row=JSON.parse(r.body),url='/records/file/'+row.id+'/'+row.versionId
 r=await call(handler,req('GET',url,{auth:'ok'}));assert.equal(r.statusCode,409)
 await f.scanner({tenantId:'a',id:row.id,versionId:row.versionId})
 r=await call(handler,req('GET','/records?category=board_minutes&search=minutes',{auth:'ok'}));assert.equal(r.statusCode,200);assert.match(r.body,/Board minutes/);assert.match(r.body,/Review \/ print PDF/);assert.match(r.body,/Download/);assert.match(r.headers['content-security-policy'],/nonce-/)
 r=await call(handler,req('GET',url+'?download=1',{auth:'ok'}));assert.equal(r.statusCode,200);assert.match(r.headers['content-disposition'],/^attachment/);assert.match(r.headers['cache-control'],/no-store/);assert.deepEqual(r.body,pdf)
 r=await call(handler,req('GET',url,{auth:'ok',origin:'https://other.test'}));assert.equal(r.statusCode,403)
})
test('HTML escapes titles and does not enable pending file actions',()=>{
 const html=renderRecords({records:[{title:'<script>alert(1)</script>',category:'tax',id:'x',versionId:randomUUID(),state:'scan_pending'}],readCategories:['tax'],writeCategories:[],filter:'',search:'<img>',page:0,nonce:'synthetic'})
 assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>alert/);assert.doesNotMatch(html,/href="\/records\/file/);assert.doesNotMatch(html,/id="upload"/)
})
