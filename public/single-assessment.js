/* Present the review checklist without claiming any results when the secure service is unavailable.
 * No browser storage, user data, AI requests or other external access.
 */
;(function(global){
 'use strict'
 const TOPICS=Object.freeze([
 'Adoption and applicability','Amendment voting','Meetings, notice and quorum','Short-term rentals','Long-term leasing','Statutory authority','Assessments and owner protections','Architecture and building requirements','Dispute resolution','Duration and renewal','Enforcement and remedies','Environmental and safety provisions','Owner rights and property use','Board and association governance','Other material provisions'
 ])
 const HEADERS=['Provision','Section / page','CC&R summary','Risk','Recommended action']
 const rows=()=>TOPICS.map(label=>[label,'—','Not assessed','Not assessed','Review verified source'])
 if(typeof module==='object'&&module.exports){module.exports={rows,HEADERS};return}
 const doc=global.document
 if(!doc)return
 const el=(tag,text,cls)=>{const node=doc.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node}
 let queued=false,lastWorkspace=null
 function reconcile(){
  queued=false
  const root=doc.getElementById('root')
  const workspace=Array.from(root?.querySelectorAll('section')||[]).find(s=>s.querySelector(':scope > h2')?.textContent.trim()==='Covenant assessment & risks'&&s.querySelector(':scope > [role="status"]')?.textContent.includes('No verified single-document risk assessment is connected.'))
  if(lastWorkspace&&lastWorkspace!==workspace){lastWorkspace.querySelector(':scope > [data-single-assessment]')?.remove();lastWorkspace=null}
  if(!workspace||workspace.querySelector(':scope > [data-single-assessment]'))return
  const panel=el('div',undefined,'single-section-review');panel.setAttribute('data-single-assessment','')
  panel.append(el('h3','Provision-by-provision assessment'))
  panel.append(el('p','Review checklist only. These are starting topics, not sections identified in your CC&R. Once the secure single-document review is connected, the selected document’s actual sections and source-linked findings will populate its assessment.'))
  const scroll=el('div',undefined,'single-section-scroll')
  scroll.setAttribute('tabindex','0');scroll.setAttribute('role','region');scroll.setAttribute('aria-label','Unassessed provision checklist')
  const table=el('table'),head=el('thead'),hr=el('tr'),body=el('tbody')
  for(const label of HEADERS){const th=el('th',label);th.scope='col';hr.append(th)}
  head.append(hr);table.append(head)
  for(const values of rows()){const tr=el('tr');for(const [i,value] of values.entries()){const c=el(i===0?'th':'td',value,i===3?'single-section-unknown':undefined);if(i===0)c.scope='row';tr.append(c)}body.append(tr)}
  table.append(body);scroll.append(table);panel.append(scroll)
  panel.append(el('p','Report generation and regulatory findings remain unavailable until a verified single-document assessment is approved.'))
  workspace.append(panel);lastWorkspace=workspace
 }
 function schedule(){if(!queued){queued=true;global.requestAnimationFrame(reconcile)}}
 function start(){const root=doc.getElementById('root');if(!root)return;new MutationObserver(schedule).observe(root,{childList:true,subtree:true,characterData:true});schedule()}
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',start,{once:true});else start()
})(typeof window!=='undefined'?window:globalThis)
