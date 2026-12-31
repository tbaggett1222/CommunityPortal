// Same-origin secure host adapter. Mount only after catalog migrations, verified entitlements,
// private storage, CSRF verification, scanner worker and audit sink are configured.
const {randomBytes}=require('node:crypto')
const {MAX_UPLOAD}=require('./document-catalog.cjs')
const {RECORD_CATEGORIES}=require('./records-service.cjs')
const LABELS=Object.freeze({bylaws:'Bylaws',rules:'Community rules',acc_guidelines:'ACC guidelines',building_requirements:'Building requirements',board_minutes:'Board minutes',meeting_notices:'Meeting notices',policies:'Policies',correspondence:'Correspondence',acc_application:'ACC applications',owner_record:'Owner records',legal_correspondence:'Legal correspondence',contractor_invoice:'Contractor invoices',tax:'Tax records',financial_statement:'Financial statements',budget:'Budgets',assessment_record:'Assessment records',maintenance:'Maintenance',contract:'Contracts',insurance:'Insurance',inspection:'Inspections',reserve_study:'Reserve studies',other:'Other restricted records'})
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const status=Object.freeze({upload_pending:'Upload pending',scan_pending:'Awaiting security scan',clean:'Available',rejected:'Rejected'})
function renderRecords({records,readCategories,writeCategories,filter,search,page,nonce}){
 const option=(kind,selected)=>'<option value="'+e(kind)+'"'+(selected?' selected':'')+'>'+e(LABELS[kind])+'</option>'
 const params=(p)=>'?category='+encodeURIComponent(filter)+'&search='+encodeURIComponent(search)+'&page='+p
 const rows=records.map(row=>{
  const url='/records/file/'+encodeURIComponent(row.id)+'/'+encodeURIComponent(row.versionId)
  const actions=row.state==='clean'?'<a href="'+url+'" target="_blank" rel="noopener">Review / print PDF</a> <a href="'+url+'?download=1">Download</a>':'<span class="muted">Unavailable until clean</span>'
  return '<tr><td><strong>'+e(row.title)+'</strong></td><td>'+e(LABELS[row.category])+'</td><td>'+e(row.createdAt?row.createdAt.slice(0,10):'—')+'</td><td>'+e(status[row.state])+'</td><td>'+actions+'</td></tr>'
 }).join('')
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Records Management</title><style nonce="'+nonce+'">*{box-sizing:border-box}body{margin:0;background:#f7f4ef;color:#193c30;font:16px system-ui,sans-serif}main{max-width:1080px;margin:auto;padding:24px}h1,h2{font-family:Georgia,serif}section{background:#fff;border:1px solid #d4cfc6;border-radius:12px;padding:20px;margin:18px 0}form{display:grid;gap:12px}label{display:grid;gap:6px;font-weight:600}input,select,button{font:inherit;padding:10px;border-radius:6px;border:1px solid #8b9d94;min-height:44px;width:100%}button{background:#193c30;color:white;cursor:pointer}button:disabled{opacity:.6}a{color:#193c30;font-weight:600;display:inline-block;padding:8px 4px}p,.muted{color:#5b6862}table{border-collapse:collapse;width:100%;min-width:560px}td,th{text-align:left;padding:12px;border-bottom:1px solid #ddd}th{background:#edf3ee} .scroll{overflow-x:auto}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px}#message{white-space:pre-wrap} @media(max-width:600px){main{padding:12px}section{padding:14px}}</style></head><body><main><h1>Records Management</h1><p>Private non-CC&R documents. Choose an accurate title and category. Originals are available only after security scanning and authorization.</p>'
 +(writeCategories.length?'<section><h2>Upload record</h2><form id="upload"><label>Document title<input id="title" required maxlength="300" placeholder="e.g. December board meeting minutes"></label><label>Category<select id="kind" required><option value="">Select a category</option>'+writeCategories.map(c=>option(c,false)).join('')+'</select></label><label>PDF file (up to 12 MiB)<input id="file" type="file" accept="application/pdf,.pdf" required></label><button type="submit">Upload for security scan</button><p id="message" role="status"></p></form></section>':'')
 +'<section><h2>Document library</h2><form method="get" action="/records"><div class="grid"><label>Category<select name="category"><option value="">All authorized categories</option>'+readCategories.map(c=>option(c,c===filter)).join('')+'</select></label><label>Search by title<input name="search" maxlength="200" value="'+e(search)+'"></label></div><button type="submit">Search records</button></form><div class="scroll"><table><thead><tr><th>Title</th><th>Category</th><th>Uploaded (UTC)</th><th>Status</th><th>Actions</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+(!records.length?'<p>No matching accessible records.</p>':'')+(page>0?'<a href="/records'+e(params(page-1))+'">Previous page</a>':'')+(records.length===50?'<a href="/records'+e(params(page+1))+'">Next page</a>':'')+'<p>Open a clean PDF to review it and use the browser PDF viewer’s print function. Downloads are access-controlled.</p></section></main>'
 +(writeCategories.length?'<script nonce="'+nonce+'">document.getElementById("upload").addEventListener("submit",async function(ev){ev.preventDefault();const title=document.getElementById("title").value.trim(),category=document.getElementById("kind").value,file=document.getElementById("file").files[0],message=document.getElementById("message"),button=this.querySelector("button");if(!title||!category||!file||file.size>12582912){message.textContent="Enter a title and category and choose a PDF up to 12 MiB.";return;}button.disabled=true;message.textContent="Uploading for security scan…";try{const response=await fetch("/records/upload",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/pdf","X-Portal-Records":"1","X-Record-Title":encodeURIComponent(title),"X-Record-Category":category},body:file});if(!response.ok)throw Error("Upload unavailable. Check permissions and file type.");location.assign("/records");}catch(err){message.textContent="Upload not completed. Check permissions, file type and connection.";button.disabled=false;}});</script>':'')+'</body></html>'
}
function createRecordsHttpHandler({authenticate,verifyMutation,records,allowedOrigin}){
 if([authenticate,verifyMutation,records?.list,records?.upload,records?.open,records?.capabilities].some(f=>typeof f!=='function')||typeof allowedOrigin!=='string'||!/^https:\/\/[^/]+$/.test(allowedOrigin))throw Error('Trusted records HTTP configuration required')
 function reply(res,code,message){res.statusCode=code;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({error:message}))}
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store, private');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY')
  if((req.headers.origin&&req.headers.origin!==allowedOrigin)||req.headers['sec-fetch-site']==='cross-site')return reply(res,403,'Origin not allowed')
  try{
   const session=await authenticate(req)
   if(!session?.actor||!session?.tenantId)return reply(res,401,'Secure sign-in required')
   const identity={actor:session.actor,tenantId:session.tenantId}
   const url=new URL(req.url,'http://localhost')
   if(req.method==='GET'&&url.pathname==='/records'){
    const filter=url.searchParams.get('category')||'',search=url.searchParams.get('search')||'',page=Number(url.searchParams.get('page')||0)
    if((filter&&!RECORD_CATEGORIES.includes(filter))||search.length>200||!Number.isSafeInteger(page)||page<0||page>2000)return reply(res,400,'Invalid filters')
    const view=await records.list(identity,{category:filter,search,offset:page*50,limit:50}),nonce=randomBytes(18).toString('base64')
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
    res.setHeader('Content-Type','text/html; charset=utf-8');res.statusCode=200;return res.end(renderRecords({...view,filter,search,page,nonce}))
   }
   if(req.method==='POST'&&url.pathname==='/records/upload'){
    if(req.headers.origin!==allowedOrigin||req.headers['x-portal-records']!=='1'||!await verifyMutation(req,session))return reply(res,403,'Upload not authorized')
    const category=req.headers['x-record-category'],encodedTitle=req.headers['x-record-title']
    if(req.headers['content-type']!=='application/pdf'||!RECORD_CATEGORIES.includes(category)||typeof encodedTitle!=='string'||encodedTitle.length>3600)return reply(res,400,'Title, category and PDF required')
    let title;try{title=decodeURIComponent(encodedTitle)}catch{return reply(res,400,'Invalid title')}
    if(!title.trim()||title.length>300||/[\x00-\x1f\x7f]/.test(title))return reply(res,400,'Invalid title')
    const access=await records.capabilities(identity);if(!access.write.includes(category))return reply(res,403,'Upload not authorized')
    if(Number(req.headers['content-length'])>MAX_UPLOAD)return reply(res,413,'File too large')
    let size=0;const parts=[]
    for await(const part of req){const buf=Buffer.from(part);size+=buf.length;if(size>MAX_UPLOAD)return reply(res,413,'File too large');parts.push(buf)}
    const record=await records.upload(identity,{title,category,bytes:Buffer.concat(parts)})
    res.statusCode=201;res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(record))
   }
   const match=url.pathname.match(/^\/records\/file\/([A-Za-z0-9_-]{1,60})\/([a-f0-9-]{36})$/)
   if(req.method==='GET'&&match){
    const download=url.searchParams.get('download')==='1'
    const {record,bytes}=await records.open(identity,{id:match[1],versionId:match[2],operation:download?'download':'review'})
    res.statusCode=200;res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Security-Policy',"sandbox; default-src 'none'; frame-ancestors 'none'");res.setHeader('Content-Disposition',(download?'attachment':'inline')+'; filename="record-'+record.id+'.pdf"');res.setHeader('Content-Length',bytes.length);return res.end(bytes)
   }
   reply(res,404,'Records endpoint unavailable')
  }catch{return reply(res,409,'Records unavailable or not authorized. Check secure connection and document status.')}
 }
}
module.exports={createRecordsHttpHandler,renderRecords}
