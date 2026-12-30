const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const path=require('node:path')
const source=fs.readFileSync(path.join(__dirname,'../public/portal-admin-support.js'),'utf8')
const sandbox={module:{exports:{}},URL}
vm.runInNewContext(source,sandbox)
const {validateApiHost,clearInvalidStoredApi,redactDbError,topics,supportPlans,providers,start}=sandbox.module.exports
test('only clean HTTPS API origins are accepted; localhost HTTP only in HTTP development',()=>{
 for(const v of ['', 'https://portal-api.example.test','https://portal-api.example.test/','https://portal-api.example.test/api/'])assert.equal(validateApiHost(v).ok,true)
 assert.equal(validateApiHost('https://portal-api.example.test/api/').value,'https://portal-api.example.test')
 for(const v of ['postgresql://owner:synthetic-secret@db.example.test/portal','http://owner:synthetic-secret@db.example.test/portal','https://owner:synthetic-secret@db.example.test','https://db.example.neon.tech','https://api.example.test?a=secret','https://api.example.test/#secret','https://api.example.test/private','https://api.example.test\\@other.test','export API=https://api.example.test','http://api.example.test','http://localhost:8787','javascript:alert(1)']){
  const result=validateApiHost(v);assert.equal(result.ok,false);assert.doesNotMatch(result.message,/synthetic-secret/)
 }
 assert.equal(validateApiHost('http://localhost:8787','http:').ok,true)
})
test('startup removes only invalid stored URL, leaves backup and other browser data unchanged',()=>{
 const entries=new Map([['cp_db_api_base_url',JSON.stringify('https://owner:synthetic-secret@db.example.test')],['cp_example_backup','keep']])
 const storage={getItem:key=>entries.get(key)??null,removeItem:key=>entries.delete(key)}
 assert.equal(clearInvalidStoredApi(storage,'https:'),true)
 assert.equal(entries.has('cp_db_api_base_url'),false);assert.equal(entries.get('cp_example_backup'),'keep')
 entries.set('cp_db_api_base_url',JSON.stringify('https://portal-api.example.test'))
 assert.equal(clearInvalidStoredApi(storage,'https:'),false)
 assert.equal(entries.has('cp_db_api_base_url'),true)
 entries.set('cp_db_api_base_url','invalid-json')
 assert.equal(clearInvalidStoredApi(storage,'https:'),true)
})
test('legacy diagnostic text is replaced without exposing credentials or request URLs',()=>{
 const raw='Could not reach Database API (Failed to execute fetch). Request URL: https://owner:synthetic-secret@db.example.test/portal'
 assert.doesNotMatch(redactDbError(raw),/synthetic-secret|db.example.test/)
 assert.doesNotMatch(redactDbError('Database API request failed. Tried URLs: https://api.example.test?token=secret'),/token=secret/)
 assert.equal(redactDbError('Routine status: started'),'Routine status: started')
 assert.equal(redactDbError('Resident note about database topic'),'Resident note about database topic')
})
test('public guides match reviewed catalogue and list all hybrid choices; entry point before legacy loader',()=>{
 const catalogue=JSON.parse(fs.readFileSync(path.join(__dirname,'../config/admin-support-topics.json'),'utf8'))
 assert.deepEqual(JSON.parse(JSON.stringify(topics)),catalogue)
 assert.equal(supportPlans.length,3);assert.equal(providers.length,4)
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')
 assert.ok(html.indexOf('src="./portal-admin-support.js"')>0)
 assert.ok(html.indexOf('src="./portal-admin-support.js"')<html.indexOf('const loadBundle'))
})
// Small DOM fixture: exercises the public extension without a browser or app data.
function fixture(fullAdmin=true){
 class Element{
  constructor(tag,content=''){this.tagName=tag.toUpperCase();this.nodeType=1;this.children=[];this.attrs={};this.style={};this.handlers={};this._text=content;this.value='';this.open=false}
  get textContent(){return this._text+this.children.map(x=>x.textContent).join('')}
  set textContent(v){this._text=v;this.children=[]}
  get childNodes(){return this.children}
  get isConnected(){return this===body||!!this.parentElement?.isConnected}
  setAttribute(k,v){this.attrs[k]=v}
  removeAttribute(k){delete this.attrs[k]}
  getAttribute(k){return this.attrs[k]??null}
  appendChild(el){el.parentElement=this;this.children.push(el);return el}
  replaceChildren(){this.children.forEach(el=>el.parentElement=null);this.children=[];this._text=''}
  remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(el=>el!==this);this.parentElement=null}}
  contains(el){return this===el||this.children.some(child=>child.contains(el))}
  matches(s){if(s.startsWith('#'))return this.attrs.id===s.slice(1);if(s==='nav[aria-label="Administration sections"]')return this.tagName==='NAV'&&this.attrs['aria-label']==='Administration sections';return this.tagName===s.toUpperCase()}
  querySelectorAll(s){return this.children.flatMap(el=>[...(el.matches(s)?[el]:[]),...el.querySelectorAll(s)])}
  querySelector(s){return this.querySelectorAll(s)[0]||null}
  closest(s){return this.matches(s)?this:this.parentElement?.closest(s)}
  addEventListener(k,fn){this.handlers[k]=fn}
  focus(){this.focused=true}
  showModal(){this.open=true}
  close(){this.open=false}
 }
 const body=new Element('body'),root=body.appendChild(new Element('div'));root.setAttribute('id','root')
 const card=root.appendChild(new Element('div')),nav=card.appendChild(new Element('nav'));nav.setAttribute('aria-label','Administration sections')
 for(const label of fullAdmin?['Voting roster','Branding','Modules & AI','Database & Backup']:['Voting roster'])nav.appendChild(new Element('button',label))
 const field=root.appendChild(new Element('div'));field.appendChild(new Element('label','Database API base URL'));const input=field.appendChild(new Element('input')),save=root.appendChild(new Element('button','Save URL'))
 const handlers={}
 const document={body,createElement:tag=>new Element(tag),getElementById:id=>body.querySelector('#'+id),addEventListener:(name,fn)=>handlers[name]=fn}
 let mutation
 const win={document,location:{protocol:'https:'},localStorage:{getItem:()=>null},MutationObserver:class{constructor(fn){mutation=fn}observe(){}}}
 return {body,root,nav,input,save,handlers,win,mutate:()=>mutation([]),document}
}
test('support button appears in full-admin nav once; opens standard guides and closes on navigation',()=>{
 const f=fixture();start(f.win);const button=f.document.getElementById('cp-ai-support-button')
 assert.equal(button.textContent,'AI Support')
 f.mutate();assert.equal(f.nav.querySelectorAll('button').filter(x=>x.textContent==='AI Support').length,1)
 button.handlers.click();let dialog=f.document.getElementById('cp-support-dialog')
 assert.equal(dialog.open,true);assert.match(dialog.textContent,/Standard guidance is available now/);assert.match(dialog.textContent,/Live connection: not configured/);assert.match(dialog.textContent,/Live AI support setup/);assert.match(dialog.textContent,/does not accept API keys/);assert.equal(dialog.querySelectorAll('input').length,0);assert.equal(dialog.querySelectorAll('form').length,0)
 f.nav.remove();f.mutate();assert.equal(f.document.getElementById('cp-support-dialog'),null)
 const restricted=fixture(false);start(restricted.win);assert.equal(restricted.document.getElementById('cp-ai-support-button'),null)
})
test('invalid database URL paste and save are blocked before app handler; valid host allowed',()=>{
 const f=fixture();start(f.win)
 const event=(target,extra={})=>({target,preventDefault(){this.blocked=true},stopImmediatePropagation(){this.stopped=true},...extra})
 const bad=event(f.input,{clipboardData:{getData:()=> 'postgresql://owner:synthetic-secret@db.example.test/portal'}})
 f.handlers.paste(bad);assert.equal(bad.blocked,true);assert.equal(bad.stopped,true)
 assert.doesNotMatch(f.document.getElementById('cp-db-host-warning').textContent,/synthetic-secret/)
 f.input.value='https://owner:synthetic-secret@db.example.test'
 const click=event(f.save);f.handlers.click(click);assert.equal(click.blocked,true)
 f.input.value='https://portal-api.example.test';const valid=event(f.save);f.handlers.click(valid);assert.equal(valid.blocked,undefined)
 assert.equal(f.document.getElementById('cp-db-host-warning'),null)
})
