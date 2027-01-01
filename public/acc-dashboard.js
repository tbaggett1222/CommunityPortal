/* Integrated ACC dashboard for the existing browser-only synthetic workflow.
 * Read-only enhancement: no login, real data, API requests, or storage writes.
 * Keep the native ACC tabs and record actions as the source of navigation.
 */
;(function (global) {
  'use strict'
  const KEY = 'cp_acc_synthetic_workflow_v2'
  const APP = ['submitted','under_review','revision_requested','preliminary_approved','final_submitted','final_review','final_revision','approved','declined','withdrawn']
  const ACTIVE = ['authorized','construction','inspection','non_compliant']
  const ATTENTION = ['non_compliant','site_requirements_outstanding','site_verification']
  const LABEL = Object.freeze({
    submitted:'Application submitted',under_review:'Application under review',revision_requested:'Revisions requested',
    preliminary_approved:'Preliminary design approved',final_submitted:'Final design submitted',final_review:'Final design under review',
    final_revision:'Final revisions requested',approved:'Design approved · authorization pending',declined:'Declined',withdrawn:'Withdrawn',
    authorized:'Construction authorized',construction:'Under construction',inspection:'Final ACC inspection requested',
    non_compliant:'Corrective action required',site_requirements_outstanding:'Physical completion · requirements outstanding',
    site_verification:'Physical completion · site verification pending',completed:'Final ACC clearance'
  })
  const NEXT = {submitted:['under_review','withdrawn'],under_review:['revision_requested','preliminary_approved','approved','declined','withdrawn'],revision_requested:['submitted','withdrawn'],preliminary_approved:['final_submitted','withdrawn'],final_submitted:['final_review','withdrawn'],final_review:['final_revision','approved','declined','withdrawn'],final_revision:['final_submitted','withdrawn'],approved:['authorized','withdrawn'],authorized:['construction','withdrawn'],construction:['inspection','non_compliant','site_requirements_outstanding'],inspection:['construction','non_compliant','site_requirements_outstanding','completed'],non_compliant:['construction','site_requirements_outstanding'],site_requirements_outstanding:['site_verification'],site_verification:['site_requirements_outstanding','completed'],completed:['site_requirements_outstanding'],declined:[],withdrawn:[]}
  const SITE = ['Landscaping','Driveway','Other ACC site requirements']
  const NAV = {applications:'New build applications',improvements:'Home improvements',active:'Active builds',attention:'Requirements & compliance',completed:'Completed builds',reports:'ACC reports'}
  function dateOnly(d) {
    if(typeof d!=='string'||!/^\d{4}-\d\d-\d\d$/.test(d))return ''
    const date=new Date(d+'T00:00:00Z')
    return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===d?d:''
  }
  function deadline(occupancy,months) {
    if(!dateOnly(occupancy)||!Number.isInteger(months)||months<1||months>36)return ''
    const d=new Date(occupancy+'T00:00:00Z'),day=d.getUTCDate()
    d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months)
    d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()))
    return d.toISOString().slice(0,10)
  }
  function timestamp(v) {
    if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v))return false
    return Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v
  }
  function readSynthetic(raw) {
    if(raw===null)return []
    try {
      if(typeof raw!=='string'||raw.length>2000000)return null
      const data=JSON.parse(raw)
      if(!Array.isArray(data?.records)||data.records.length>500)return null
      const out=[],ids=new Set()
      for(const r of data.records){
        if(!r||typeof r.id!=='string'||!/^DEMO-BUILD-[1-9]\d{0,8}$/.test(r.id)||ids.has(r.id)||
           !['new_build','improvement'].includes(r.type)||!Object.hasOwn(LABEL,r.stage)||!Array.isArray(r.history)||!r.history.length||r.history.length>500||
           r.history[0]?.stage!=='submitted'||r.history.at(-1)?.stage!==r.stage||
           !r.history.every((e,i)=>e&&Object.hasOwn(LABEL,e.stage)&&timestamp(e.at)&&(!i||NEXT[r.history[i-1].stage].includes(e.stage))))return null
        ids.add(r.id)
        // Only enumerated synthetic fields are projected; never display or copy arbitrary names or notes.
        const homeComplete=r.homeComplete===true||r.history.some(e=>['site_requirements_outstanding','completed'].includes(e.stage))
        const siteItems=SITE.filter(item=>Array.isArray(r.siteItems)&&r.siteItems.includes(item))
        out.push({id:r.id,type:r.type,stage:r.stage,homeComplete,siteItems,occupancyDate:dateOnly(r.occupancyDate),
          landscapeMonths:r.policy?.landscapeMonths,drivewayMonths:r.policy?.drivewayMonths,
          history:r.history.map(e=>({stage:e.stage,at:e.at}))})
      }
      return out
    }catch{return null}
  }
  function summarize(rows,today) {
    const groups={
      applications:rows.filter(r=>r.type==='new_build'&&APP.includes(r.stage)),
      improvements:rows.filter(r=>r.type==='improvement'&&APP.includes(r.stage)),
      active:rows.filter(r=>!r.homeComplete&&ACTIVE.includes(r.stage)),
      attention:rows.filter(r=>ATTENTION.includes(r.stage)),
      completed:rows.filter(r=>r.homeComplete),
      cleared:rows.filter(r=>r.homeComplete&&r.stage==='completed'&&r.siteItems.length===0)
    }
    const pipeline=[
      ['Submitted',['submitted']],
      ['Review / revisions',['under_review','revision_requested','final_review','final_revision']],
      ['Preliminary approved / final submitted',['preliminary_approved','final_submitted']],
      ['Design approved / authorization pending',['approved']],
      ['Construction authorized',['authorized']],
      ['Under construction',['construction','non_compliant']],
      ['Final inspection requested',['inspection']],
      ['Physical completion / site verification',['site_requirements_outstanding','site_verification']],
      ['Final ACC clearance',['completed']]
    ].map(([name,stages])=>({name,rows:rows.filter(r=>stages.includes(r.stage))}))
    const watch=[]
    for(const r of groups.attention){
      if(r.stage==='non_compliant')watch.push({record:r,issue:'Construction corrective action',due:'',status:'Corrective action'})
      if(r.homeComplete){
        for(const item of r.siteItems){
          const due=deadline(r.occupancyDate,item==='Landscaping'?r.landscapeMonths:item==='Driveway'?r.drivewayMonths:0)
          watch.push({record:r,issue:item,due,status:due&&due<today?'Overdue':'Outstanding'})
        }
        if(!r.siteItems.length)watch.push({record:r,issue:'Final site verification',due:'',status:'Verification pending'})
      }
    }
    watch.sort((a,b)=>(a.status==='Overdue'?0:1)-(b.status==='Overdue'?0:1)||a.due.localeCompare(b.due)||a.record.id.localeCompare(b.record.id))
    const upcoming=rows.filter(r=>['inspection','site_verification'].includes(r.stage))
    const reviews=rows.filter(r=>['submitted','under_review','final_submitted','final_review'].includes(r.stage))
    const recent=rows.flatMap(r=>r.history.map(e=>({record:r,stage:e.stage,at:e.at}))).sort((a,b)=>b.at.localeCompare(a.at)).slice(0,5)
    return {groups,pipeline,watch,upcoming,reviews,recent,closed:rows.filter(r=>['declined','withdrawn'].includes(r.stage)).length}
  }
  function nativeGroup(r){return r.homeComplete?'completed':ACTIVE.includes(r.stage)?'active':r.type==='improvement'?'improvements':'applications'}
  const api={readSynthetic,deadline,summarize,nativeGroup,KEY}
  if(typeof module==='object'&&module.exports){module.exports=api;return}
  if(!global.document)return
  const doc=global.document
  const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
  function button(text,handler,cls='acc-dash-action'){const b=el('button',text,cls);b.type='button';b.addEventListener('click',handler);return b}
  function nativeNav(page,group){
    const nav=page.querySelector('nav[aria-label="Architectural Review sections"]')
    return nav&&Array.from(nav.querySelectorAll('button')).find(b=>b.textContent.trim()===NAV[group])
  }
  function openNative(page,group,record){
    const b=nativeNav(page,group);if(!b)return
    b.click()
    if(!record)return
    let frames=0
    function locate(){
      if(!page.isConnected)return
      const target=Array.from(page.querySelectorAll('article')).find(a=>Array.from(a.querySelectorAll('strong')).some(n=>n.textContent.startsWith(record.id+' · ')))
      if(target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true});target.scrollIntoView({block:'start'});return}
      if(++frames<30)global.requestAnimationFrame(locate)
    }
    global.requestAnimationFrame(locate)
  }
  function card(title){const s=el('section',undefined,'acc-dash-panel');s.append(el('h3',title));return s}
  function appendRow(parent,a,b,cls){const row=el('div',undefined,'acc-dash-row');row.append(a,b);if(cls)row.classList.add(cls);parent.append(row);return row}
  function rowText(line,sub){const wrap=el('div');wrap.append(el('strong',line),el('small',sub));return wrap}
  let selected=null
  function render(panel,page,summary,rows){
    const g=summary.groups, kpis=[
      ['applications','New build applications','Includes closed applications',g.applications],
      ['improvements','Home improvements','Includes closed applications',g.improvements],
      ['active','Active builds','Authorized, construction or inspection',g.active],
      ['completed','Completed builds',g.completed.filter(r=>r.type==='new_build').length+' homes · '+g.completed.filter(r=>r.type==='improvement').length+' improvements',g.completed],
      ['attention','Requirements & compliance',g.completed.filter(r=>r.siteItems.length>0).length+' completed with open requirements',g.attention],
      ['cleared','Final ACC clearance','All tracked site requirements resolved',g.cleared]
    ]
    const heading=el('div',undefined,'acc-dash-heading')
    const intro=el('div');intro.append(el('h3','Operations overview'),el('p','Synthetic records in this browser · '+rows.length+' projects'))
    heading.append(intro,button('View / print report',()=>openNative(page,'reports')))
    const grid=el('div',undefined,'acc-dash-metrics')
    const detail=card('Filtered projects');detail.classList.add('acc-dash-filter');detail.hidden=true
    const showFilter=(key,heading,records,trigger)=>{
      const list=el('div',undefined,'acc-dash-filter-list')
      detail.replaceChildren()
      const bar=el('div',undefined,'acc-dash-heading')
      bar.append(el('h3',heading+' · '+records.length),button('Close',()=>{selected=null;detail.hidden=true;grid.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed','false'));trigger?.focus()}))
      detail.append(bar)
      if(!records.length)detail.append(el('p','No matching synthetic projects.'))
      else {
        for(const r of records){
          appendRow(list,rowText(r.id+' · '+(r.type==='new_build'?'New build':'Home improvement'),LABEL[r.stage]),button('Open project',()=>openNative(page,nativeGroup(r),r)))
        }
        detail.append(list)
      }
      selected=key;detail.hidden=false
      grid.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.metric===key)))
      if(trigger&&!grid.contains(trigger))detail.scrollIntoView({block:'start'})
    }
    for(const [key,label,sub,records] of kpis){
      const b=button(undefined,()=>showFilter(key,label,records,b),'acc-dash-kpi'+(key==='attention'&&records.length?' acc-dash-caution':''))
      b.dataset.metric=key;b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',label+', '+records.length+' test records')
      b.append(el('span',label,'acc-dash-label'),el('span',String(records.length),'acc-dash-number'),el('span',sub,'acc-dash-note'))
      grid.append(b)
    }
    const lower=el('div',undefined,'acc-dash-columns')
    const pipeline=card('Project lifecycle')
    pipeline.append(el('p','Current stage across new builds and home improvements.'))
    const largest=Math.max(1,...summary.pipeline.map(s=>s.rows.length))
    for(const [i,s] of summary.pipeline.entries()){
      const b=button(undefined,()=>showFilter('stage-'+i,s.name,s.rows,b),'acc-dash-stage')
      b.setAttribute('aria-label',s.name+', '+s.rows.length+' test projects')
      const track=el('span',undefined,'acc-dash-track'),fill=el('span',undefined,'acc-dash-fill')
      fill.style.width=(100*s.rows.length/largest)+'%';track.setAttribute('aria-hidden','true');track.append(fill)
      b.append(el('span',s.name),track,el('span',String(s.rows.length),'acc-dash-stage-count'));pipeline.append(b)
    }
    pipeline.append(el('small',summary.closed+' declined / withdrawn · excluded from active lifecycle'))
    const watch=card('ACC compliance watch')
    watch.append(el('p','Physical completion and final ACC clearance are separate.'))
    if(!summary.watch.length)watch.append(el('p','No open compliance items in the test records.','acc-dash-empty'))
    for(const w of summary.watch.slice(0,6)){
      const label=w.issue+' · '+w.record.id
      const sub=w.due?'Due '+w.due:w.record.homeComplete?'Completed project · no configured due date':'Construction review'
      const badge=el('span',w.status,'acc-dash-status '+(w.status==='Overdue'?'is-overdue':'is-open'))
      const b=button(undefined,()=>openNative(page,'attention',w.record),'acc-dash-watch')
      b.append(rowText(label,sub),badge);watch.append(b)
    }
    if(summary.watch.length>6)watch.append(el('small','Showing 6 of '+summary.watch.length+' open items.'))
    watch.append(button('Open requirements & compliance',()=>openNative(page,'attention')))
    lower.append(pipeline,watch)
    const bottom=el('div',undefined,'acc-dash-columns')
    const inspections=card('Inspections & review')
    inspections.append(el('p',summary.reviews.length+' applications awaiting review · '+summary.upcoming.length+' inspection or verification requests. Appointment and review deadline dates are not tracked in this preview.'))
    for(const r of summary.reviews.slice(0,2))appendRow(inspections,rowText(r.id,LABEL[r.stage]),button('Review',()=>openNative(page,nativeGroup(r),r)))
    if(summary.reviews.length>2){const b=button('View all '+summary.reviews.length+' review requests',()=>showFilter('reviews','Applications awaiting review',summary.reviews,b));inspections.append(b)}
    if(!summary.upcoming.length)inspections.append(el('p','No pending inspections or verification.','acc-dash-empty'))
    for(const r of summary.upcoming.slice(0,3)){
      appendRow(inspections,rowText(r.id,LABEL[r.stage]),button('Review',()=>openNative(page,nativeGroup(r),r)))
    }
    if(summary.upcoming.length>3){const b=button('View all '+summary.upcoming.length+' inspection requests',()=>showFilter('inspections','Inspection and verification requests',summary.upcoming,b));inspections.append(b)}
    const activity=card('Recent activity')
    if(!summary.recent.length)activity.append(el('p','No test activity yet.','acc-dash-empty'))
    for(const a of summary.recent)appendRow(activity,rowText(a.record.id,LABEL[a.stage]),el('small',a.at.slice(0,10)))
    bottom.append(inspections,activity)
    panel.replaceChildren(heading,grid,detail,lower,bottom)
    if(selected){
      const k=kpis.find(k=>k[0]===selected)
      if(k)showFilter(k[0],k[1],k[3],grid.querySelector('[data-metric="'+k[0]+'"]'))
      else selected=null
    }
  }
  let lastRaw, lastWorkspace, lastDay, queued=false
  function detach(workspace){
    if(!workspace)return
    workspace.querySelector(':scope > [data-acc-dashboard]')?.remove()
    workspace.removeAttribute('data-acc-dashboard-ready')
    workspace.querySelectorAll('[data-acc-native-metric],[data-acc-utilities]').forEach(n=>{n.removeAttribute('data-acc-native-metric');n.removeAttribute('data-acc-utilities')})
    lastWorkspace=null;lastRaw=undefined;selected=null
  }
  function reconcile(){
    queued=false
    const root=doc.getElementById('root')
    const page=root?.querySelector('section[aria-label="Architectural Review"]')
    // Only the existing admin synthetic sample panel proves the demo dashboard is in scope.
    // These display guards are not an authorization boundary; secure access remains disconnected.
    const sample=page?.querySelector(':scope > section[aria-label="Sample ACC projects"]')
    const workspace=sample&&Array.from(page.children).find(n=>n.tagName==='SECTION'&&n.querySelector(':scope > h2')?.textContent.trim()==='ACC workspaces')
    if(lastWorkspace&&lastWorkspace!==workspace)detach(lastWorkspace)
    if(!workspace)return
    const grid=Array.from(workspace.children).find(n=>n.tagName==='DIV'&&Array.from(n.children).some(b=>b.tagName==='BUTTON'&&b.querySelector(':scope > strong')?.textContent.trim()===NAV.applications))
    if(!grid)return
    const nativeButtons=Object.fromEntries(Object.entries(NAV).filter(([k])=>k!=='reports').map(([k,label])=>[k,Array.from(grid.children).find(b=>b.tagName==='BUTTON'&&b.querySelector(':scope > strong')?.textContent.trim()===label)]))
    if(Object.values(nativeButtons).some(b=>!b))return
    let raw
    try{raw=global.localStorage.getItem(KEY)}catch{detach(workspace);return}
    const rows=readSynthetic(raw),today=new Date().toISOString().slice(0,10)
    if(rows===null){detach(workspace);return}
    const summary=summarize(rows,today)
    // If storage and the React view diverge (e.g. another browser tab), preserve native UI.
    if(Object.entries(nativeButtons).some(([k,b])=>b.querySelector(':scope > span')?.textContent.trim()!==summary.groups[k].length+' test records')){detach(workspace);return}
    let panel=workspace.querySelector(':scope > [data-acc-dashboard]')
    if(panel&&lastRaw===raw&&lastWorkspace===workspace&&lastDay===today)return
    if(!panel){panel=el('div',undefined,'acc-dashboard');panel.setAttribute('data-acc-dashboard','');workspace.insertBefore(panel,grid)}
    render(panel,page,summary,rows)
    grid.setAttribute('data-acc-utilities','')
    Object.values(nativeButtons).forEach(b=>b.setAttribute('data-acc-native-metric',''))
    workspace.setAttribute('data-acc-dashboard-ready','')
    lastRaw=raw;lastWorkspace=workspace;lastDay=today
  }
  function schedule(){if(!queued){queued=true;global.requestAnimationFrame(reconcile)}}
  function start(){const root=doc.getElementById('root');if(!root)return;new MutationObserver(schedule).observe(root,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-current']});global.addEventListener('storage',e=>{if(e.key===KEY)schedule()});schedule()}
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',start,{once:true});else start()
})(typeof window!=='undefined'?window:globalThis)
