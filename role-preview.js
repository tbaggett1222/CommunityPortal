// Public, synthetic capability preview only. No login, write API, or user data.
'use strict';
const $=id=>document.getElementById(id)
const pages=[
 ['Community Dashboard',['home.read']],
 ['Governance & CC&Rs',['governance.published.read','governance.assessment.read']],
 ['Covenant Unification',['unity.read']],
 ['Voting & Community Feedback',['vote.read','vote.cast']],
 ['Records Management',['documents.read','records.published.read']],
 ['Architectural Review (owner submission)',['acc.submit','acc.read_own']],
 ['ACC internal workspace',['acc.read_all','acc.review']],
 ['Residents & Lots',['residents.manage','profile.read_own']],
 ['Communications',['connect.read']],
 ['Finance & Billing',['finance.read','documents.finance.read']],
 ['Maintenance & Operations',['maintenance.read','documents.operations.read']],
 ['Assigned legal records',['legal.assigned.read']],
 ['Administration Center',['permissions.read']]
]
const details=[
 ['Published governing documents','governance.published.read','Published only'],
 ['Run covenant assessment','governance.assess'],
 ['Compare multiple covenants','governance.compare'],
 ['Review assessment findings','governance.assessment.read'],
 ['Submit own ACC application','acc.submit','Approved lot only'],
 ['View own ACC applications','acc.read_own','Own applications / approved lots'],
 ['View ACC committee records','acc.read_all'],
 ['Review ACC applications','acc.review'],
 ['Configure ACC policy','acc.policy.configure'],
 ['Read original finance records','documents.finance.read'],
 ['Upload finance records','documents.finance.write'],
 ['Read maintenance records','documents.operations.read'],
 ['Read explicitly assigned legal records','legal.assigned.read','Assigned documents only'],
 ['Vote on an eligible ballot','vote.cast','Eligibility required'],
 ['Configure roles and permissions','permissions.configure'],
 ['Change enabled modules','modules.configure']
]
function node(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
async function start(){
 const response=await fetch('./config/role-catalog.json')
 if(!response.ok)throw Error('Role catalog unavailable')
 const catalog=await response.json(), selected=new Set(['owner'])
 function show(){
  const actions=new Set([...selected].flatMap(r=>catalog[r].actions))
  $('pages').replaceChildren(...pages.map(([name,requires])=>{
   const available=requires.some(a=>actions.has(a)),card=node('div',null,'tile'+(available?' available':''))
   card.append(node('strong',name),node('small',available?'Eligible if enabled':'Not available'))
   return card
  }))
  $('matrix').replaceChildren(...details.map(([label,action,scope])=>{
   const allowed=actions.has(action),tr=node('tr')
   tr.append(node('td',label),node('td',allowed?(scope||'Eligible'):'Not allowed',allowed?'allowed':'denied'))
   return tr
  }))
 }
 for(const [id,role] of Object.entries(catalog)){
  const box=node('input');box.type='checkbox';box.value=id;box.checked=selected.has(id)
  box.addEventListener('change',()=>{if(box.checked)selected.add(id);else selected.delete(id);show()})
  const label=node('label');label.append(box,node('span',role.label));$('roles').append(label)
 }
 $('reset').addEventListener('click',()=>{selected.clear();selected.add('owner');for(const box of $('roles').querySelectorAll('input'))box.checked=box.value==='owner';show()})
 show()
}
start().catch(()=>{$('status').textContent='Role preview unavailable. No access has been granted.'})
