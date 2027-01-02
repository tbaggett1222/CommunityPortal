// Development fixture upload transport. Reject arbitrary files before storage.
const {syntheticPdf}=require('./support-document-storage.cjs')
const MAX_FORM=64*1024
const fixture=syntheticPdf()
async function readFixtureUpload(req){
 const type=req.headers['content-type']||''
 if(!/^multipart\/form-data;\s*boundary=(?:"[A-Za-z0-9'()+_,.\/:=?-]{1,70}"|[A-Za-z0-9'()+_,.\/:=?-]{1,70})$/i.test(type))throw Error('Invalid upload encoding')
 if(req.headers['content-length']!==undefined&&(!/^\d+$/.test(req.headers['content-length'])||Number(req.headers['content-length'])>MAX_FORM))throw Error('Upload too large')
 let size=0;const parts=[]
 for await(const part of req){const b=Buffer.from(part);size+=b.length;if(size>MAX_FORM)throw Error('Upload too large');parts.push(b)}
 const form=await new Response(Buffer.concat(parts),{headers:{'Content-Type':type}}).formData()
 const keys=[...form.keys()]
 if(keys.length!==3||new Set(keys).size!==3||keys.some(k=>!['csrf','category','pdf'].includes(k)))throw Error('Invalid upload fields')
 const csrf=form.get('csrf'),category=form.get('category'),file=form.get('pdf')
 if(typeof csrf!=='string'||typeof category!=='string'||!(file instanceof File)||file.type!=='application/pdf'||file.size!==fixture.length)throw Error('Only the downloaded synthetic PDF is accepted')
 const bytes=Buffer.from(await file.arrayBuffer())
 if(!bytes.equals(fixture))throw Error('Only the downloaded synthetic PDF is accepted')
 return {csrf,category,bytes}
}
module.exports={readFixtureUpload,MAX_FORM}
