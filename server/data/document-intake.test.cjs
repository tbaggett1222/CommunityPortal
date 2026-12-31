const test=require('node:test')
const assert=require('node:assert/strict')
const {Readable}=require('node:stream')
const {createDocumentIntake,createDocumentScanner,createPrivateS3Store}=require('./document-intake.cjs')
const {createDocumentCatalog,MAX_UPLOAD}=require('./document-catalog.cjs')
const {randomUUID}=require('node:crypto')
const file=Buffer.from('%PDF-1.4\nSynthetic development test only')
function fixture(){
 const objects=new Map(),rows=new Map();let scans=0
 const storage={
  async putImmutable({key,body}){assert.ok(!objects.has(key));objects.set(key,Buffer.from(body))},
  async openObject({key}){if(!objects.has(key))throw Error('Missing object');return Readable.from([objects.get(key)])}
 }
 const catalogForTenant=async tenantId=>({
  tenantId,
  async reserve(m){const row={...m,tenantId,versionId:randomUUID(),state:'upload_pending'};rows.set(tenantId+'/'+row.versionId,row);return {...row}},
  async markStored(id,v){const row=rows.get(tenantId+'/'+v);assert.equal(row.id,id);row.state='scan_pending';return {...row}},
  async get(id,v){const row=rows.get(tenantId+'/'+v);if(!row||row.id!==id)throw Error('Missing');return {...row}},
  async recordScan(id,v,verdict){const row=rows.get(tenantId+'/'+v);assert.equal(row.id,id);assert.equal(row.state,'scan_pending');row.state=verdict;return {...row}}
 })
 const intake=createDocumentIntake({authorize:async({actor,tenantId})=>actor==='test'&&tenantId==='a',catalogForTenant,storage})
 const scanner=createDocumentScanner({catalogForTenant,storage,scanBytes:async({bytes})=>{assert.deepEqual(bytes,file);scans++;return 'clean'}})
 return {intake,scanner,objects,rows,catalogForTenant,storage,scans:()=>scans}
}
test('upload is quarantined, immutable per version and tenant-scoped until verified scanning',async()=>{
 const f=fixture(),input={actor:'test',tenantId:'a',id:'doc',title:'Synthetic',bytes:file}
 await assert.rejects(f.intake({...input,tenantId:'b'}),/Not authorized/)
 await assert.rejects(f.intake({...input,bytes:Buffer.from('not PDF')}),/Expected PDF/)
 const a=await f.intake(input),b=await f.intake(input)
 assert.equal(a.state,'scan_pending');assert.notEqual(a.versionId,b.versionId)
 assert.equal(f.objects.size,2)
 await assert.rejects(f.scanner({tenantId:'b',id:'doc',versionId:a.versionId}),/Missing/)
 assert.equal(f.scans(),0)
 assert.equal((await f.scanner({tenantId:'a',id:'doc',versionId:a.versionId})).state,'clean')
 assert.equal(f.scans(),1)
 await assert.rejects(f.scanner({tenantId:'a',id:'doc',versionId:a.versionId}),/not pending/)
})
test('changed bytes and inconclusive scan cannot promote version',async()=>{
 const f=fixture(),a=await f.intake({actor:'test',tenantId:'a',id:'doc',title:'Synthetic',bytes:file})
 const key=[...f.objects.keys()][0];f.objects.set(key,Buffer.from('%PDF-bad'))
 await assert.rejects(f.scanner({tenantId:'a',id:'doc',versionId:a.versionId}),/integrity/)
 assert.equal(f.scans(),0)
 f.objects.set(key,file)
 const scanner=createDocumentScanner({catalogForTenant:f.catalogForTenant,storage:f.storage,scanBytes:async()=>null})
 await assert.rejects(scanner({tenantId:'a',id:'doc',versionId:a.versionId}),/inconclusive/)
 assert.equal((await (await f.catalogForTenant('a')).get('doc',a.versionId)).state,'scan_pending')
})
test('failed object write leaves reservation not eligible for scanning',async()=>{
 const f=fixture();f.storage.putImmutable=async()=>{throw Error('Storage unavailable')}
 await assert.rejects(f.intake({actor:'test',tenantId:'a',id:'doc',title:'Synthetic',bytes:file}),/Storage unavailable/)
 const row=[...f.rows.values()][0];assert.equal(row.state,'upload_pending')
 await assert.rejects(f.scanner({tenantId:'a',id:'doc',versionId:row.versionId}),/not pending/)
})
test('private storage never overwrites, rejects arbitrary URLs and uses exact key',async()=>{
 const calls=[],key='tenants/a/documents/doc/'+randomUUID()+'.pdf'
 class Put{constructor(input){this.input=input}}class Get{constructor(input){this.input=input}}
 const store=createPrivateS3Store({bucket:'private',client:{async send(cmd){calls.push(cmd);return {Body:Readable.from([file])}}},PutObjectCommand:Put,GetObjectCommand:Get})
 await store.putImmutable({key,body:file,mediaType:'application/pdf'})
 assert.equal(calls[0].input.IfNoneMatch,'*');assert.equal(calls[0].input.Key,key)
 await assert.rejects(store.openObject({key:'https://example.test/file'}),/Invalid storage key/)
 assert.equal(calls.length,1)
 await store.openObject({key});assert.equal(calls[1].input.Key,key)
})
test('catalog scopes every operation in a transaction, selection requires clean and errors roll back',async()=>{
 const calls=[];let fail=false
 const pool={async connect(){return {async query(q,p){calls.push([q,p]);if(q.startsWith('SELECT v.'))return {rows:[]};if(q.startsWith('INSERT')){if(fail)throw Error('db');return {rows:[{tenantId:'a'}]}}return {rows:[]}},release(){calls.push(['release'])}}}}
 const c=createDocumentCatalog({pool,tenantId:'a'})
 await c.reserve({id:'doc',title:'Test',sizeBytes:5,sha256:'a'.repeat(64)})
 assert.deepEqual(calls[1],["SELECT set_config('portal.tenant_id',$1,true)",['a']]);assert.equal(calls.at(-2)[0],'COMMIT')
 await c.select('doc',randomUUID());assert.ok(calls.some(([q])=>q.includes("state='clean'")))
 fail=true;await assert.rejects(c.select('doc',randomUUID()),/db/);assert.equal(calls.at(-2)[0],'ROLLBACK')
 await assert.rejects(c.reserve({id:'doc',title:'Test',sizeBytes:MAX_UPLOAD+1,sha256:'a'.repeat(64)}),/Invalid PDF/)
})
