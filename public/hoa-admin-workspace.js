/* Presentation-only enhancement to existing administrator routes.
 * No API, storage, authorization, or configuration mutations. Native React forms
 * remain the sole source of changes; the checklist is an in-memory review aid.
 */
;(function () {
  'use strict'
  const root = document.getElementById('root')
  if (!root) return
  const selector = 'nav[aria-label="Administration sections"]'
  const labels = {
    roster: 'Voting roster', documents: 'CC&R upload',
    branding: 'Branding', modules: 'Modules & AI', database: 'Database & Backup'
  }
  const tasks = [
    ['roster','Residents & voting roster','Review owner eligibility, lot records and outreach.'],
    ['documents','Governing documents','Review covenant records and manage document uploads.'],
    ['branding','Community profile','Manage community name, branding and portal appearance.'],
    ['modules','Governance & modules','Choose single or multiple governing CC&Rs, enable relevant features and review module settings.']
  ]
  const steps = [
    ['branding','Community identity','Confirm community name, branding and portal appearance. Save changes in the existing profile form.'],
    ['modules','Governance and features','Confirm whether there is one governing CC&R or several distinct governing instruments. Enable comparison and unification only when applicable. Save local configuration in the existing form.'],
    ['documents','Governing documents','Check that the correct versions are listed. Retain existing records; do not delete or re-upload just to complete setup. Secure real-document review is separate.'],
    ['roster','Residents and voting','Review lot count, eligibility, roster and outreach using synthetic records only.'],
    [null,'Review and readiness','Check the existing community dashboard and confirm security and data readiness with the platform operator before using real owner records.']
  ]
  const seenNav = new WeakSet()
  let nav = null, host = null, panel = null, mode = 'overview', checked = new Set(), step = 0, advanced = false, signature = ''
  const element = (tag, className, value) => {
    const el = document.createElement(tag)
    if (className) el.className = className
    if (value !== undefined) el.textContent = value
    return el
  }
  const button = (label, action, primary = false) => {
    const el = element('button', 'hoa-admin-button' + (primary ? ' hoa-admin-primary' : ''), label)
    el.type = 'button'; el.addEventListener('click', action); return el
  }
  const native = key => Array.from(nav?.querySelectorAll('button') || []).find(b => b.textContent.trim() === labels[key] && !b.disabled)
  const available = key => !!native(key)
  const active = () => nav?.querySelector('[aria-current="page"]')?.textContent.trim() || ''
  function go(key, technical = false) {
    const target = native(key)
    if (!target) return
    mode = 'detail'
    advanced = technical || key === 'database'
    render()
    target.click()
  }
  function openMode(next) {
    mode = next; advanced = false; render()
    panel.querySelector('h3')?.focus({preventScroll:true})
  }
  function heading(text) {
    const h = element('h3','hoa-admin-heading',text)
    h.tabIndex = -1
    panel.appendChild(h)
  }
  function text(value, cls = 'hoa-admin-copy') { panel.appendChild(element('p',cls,value)) }
  function card(container, title, copy, action, actionLabel) {
    const item = element('article','hoa-admin-tile')
    item.append(element('h4','',title),element('p','hoa-admin-copy',copy),button(actionLabel,action))
    container.appendChild(item)
  }
  function render() {
    if (!host?.isConnected || !panel?.isConnected) return
    host.dataset.hoaAdminMode = mode
    host.dataset.hoaAdminAdvanced = String(advanced)
    panel.replaceChildren()
    const menu = element('div','hoa-admin-menu')
    const overview = button('Administration overview',()=>openMode('overview'),mode==='overview')
    const guide = button('Setup guide',()=>openMode('guide'),mode==='guide')
    overview.setAttribute('aria-pressed',String(mode==='overview'))
    guide.setAttribute('aria-pressed',String(mode==='guide'))
    menu.append(overview,guide)
    panel.appendChild(menu)
    if (mode === 'detail') {
      heading('Administration tools')
      text('Make and save changes in the existing forms below. Changes remain subject to the current development restrictions.')
      if (available('database')) {
        const toggle = button(advanced?'Hide advanced settings':'Show platform setup',()=>{advanced=!advanced;render()})
        toggle.setAttribute('aria-expanded',String(advanced))
        panel.appendChild(toggle)
      }
      if (active() === labels.modules) text('Community module and governance settings are below. Use Show platform setup for planned AI settings. The form still saves the existing combined configuration.')
      return
    }
    if (mode === 'guide') {
      heading('Guided HOA setup')
      text('Review the available steps in order. Checkmarks are a personal review checklist for this visit, not saved configuration or verified production readiness.')
      const visible = steps.filter(([key])=>!key || available(key))
      step = Math.min(step,visible.length-1)
      const progress = element('progress','hoa-admin-progress')
      progress.max = visible.length
      progress.value = visible.filter(([key])=>checked.has(key || 'review')).length
      progress.setAttribute('aria-label','Setup steps marked reviewed')
      panel.appendChild(progress)
      text(progress.value+' of '+progress.max+' steps marked reviewed')
      const [key,title,copy] = visible[step]
      const box = element('div','hoa-admin-step')
      box.append(element('h4','', 'Step '+(step+1)+' of '+visible.length+' · '+title),element('p','hoa-admin-copy',copy))
      if (key) box.appendChild(button('Open '+labels[key],()=>go(key),true))
      const label = element('label','hoa-admin-check')
      const check = element('input'); check.type='checkbox'; check.checked=checked.has(key||'review')
      check.addEventListener('change',()=>{if(check.checked)checked.add(key||'review');else checked.delete(key||'review');progress.value=visible.filter(([k])=>checked.has(k||'review')).length;count.textContent=progress.value+' of '+progress.max+' steps marked reviewed'})
      // Replace the progress text through a stable reference; don't steal focus.
      const count = progress.nextElementSibling
      label.append(check,document.createTextNode(' I have reviewed this step'))
      box.appendChild(label); panel.appendChild(box)
      const controls = element('div','hoa-admin-menu')
      const prev = button('Previous',()=>{step--;render();panel.querySelector('h3')?.focus({preventScroll:true})});prev.disabled=step===0
      controls.append(prev,button(step===visible.length-1?'Return to overview':'Next step',()=>{if(step===visible.length-1)openMode('overview');else{step++;render();panel.querySelector('h3')?.focus({preventScroll:true})}},true))
      panel.appendChild(controls)
      return
    }
    heading('HOA administration')
    text('Manage community operations without navigating through technical infrastructure settings.')
    const grid = element('div','hoa-admin-grid')
    for(const [key,title,copy] of tasks) if(available(key))card(grid,title,copy,()=>go(key),'Open workspace')
    panel.appendChild(grid)
    const community = element('div','hoa-admin-step')
    community.append(element('h4','','Community activity'),element('p','hoa-admin-copy','Review engagement statistics, ACC workflow status and covenant unification progress in the existing community workspaces.'))
    const home = root.querySelector('nav[aria-label="Breadcrumb"] button')
    if(home && home.textContent.trim()==='Community Home')
      community.appendChild(button('Open Community Home',()=>home.click()))
    panel.appendChild(community)
    if (available('database')) {
      const details = element('details','hoa-admin-platform')
      details.append(element('summary','','Platform setup · advanced'),element('p','hoa-admin-copy','Intended for the platform operator: database connections, backup and recovery, and planned AI configuration. This is a navigation grouping, not a new access-control boundary.'))
      details.appendChild(button('Database & Backup',()=>go('database')))
      if(available('modules')) details.appendChild(button('AI configuration (existing form)',()=>go('modules',true)))
      panel.appendChild(details)
    }
  }
  function sync() {
    const found = root.querySelector(selector)
    if (!found) {
      if(host){host.removeAttribute('data-hoa-admin-mode');host.removeAttribute('data-hoa-admin-advanced')}
      nav=host=panel=null;mode='overview';checked.clear();step=0;advanced=false;signature=''
      return
    }
    if(found!==nav || !panel?.isConnected) {
      nav=found;host=nav.parentElement
      panel=element('section','hoa-admin-workspace')
      panel.setAttribute('aria-label','HOA administration workspace')
      nav.before(panel)
      if(!seenNav.has(nav)) {seenNav.add(nav);nav.addEventListener('click',e=>{
        const target=e.target.closest('button')
        if(!target || !nav.contains(target))return
        mode='detail';advanced=target.textContent.trim()===labels.database||advanced
        render()
      },true)}
      mode=active()===labels.roster?'overview':'detail'
      advanced=active()===labels.database
      signature=''
    }
    for (const b of nav.querySelectorAll('button')) b.classList.toggle('hoa-admin-technical-tab', b.textContent.trim()===labels.database)
    // The native Modules & AI form remains intact; hide only its two
    // explicitly identified advanced panels until requested. No field writes.
    if(active()===labels.modules) for(let sibling=host.nextElementSibling;sibling;sibling=sibling.nextElementSibling) {
      for(const el of sibling.querySelectorAll('div,h2,h3,h4')) {
        if(el.childElementCount===0 && ['Hybrid AI — planned configuration','Saved AI configuration draft'].includes(el.textContent.trim()))
          el.parentElement?.classList.add('hoa-admin-technical-fields')
      }
    }
    const next = Array.from(nav.querySelectorAll('button')).map(b=>b.textContent.trim()+':'+(b.getAttribute('aria-current')||'')+':'+b.disabled).join('|')
    if(next!==signature){signature=next;render()}
  }
  const observer = new MutationObserver(sync)
  observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current','disabled']})
  sync()
})()
