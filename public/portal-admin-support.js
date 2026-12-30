/* Public, standalone presentation-only extension for the existing static portal.
 * Does not include resident data, send requests, read membership data, or grant authority.
 * Live support and credential entry require the authenticated backend.
 */
(function () {
  'use strict'
  const DB_KEY = 'cp_db_api_base_url'
  const unsafeMessage = 'Enter only the HTTPS backend API host. Database connection strings and credentials belong in the secure backend.'
  const safeError = 'Database connection unavailable. Check the API host and secure backend configuration. Sensitive connection details are not displayed.'
  const loopback = /^(localhost|127\.0\.0\.1|\[::1\])$/i
  function validateApiHost(value, pageProtocol = 'https:') {
    if (typeof value !== 'string') return {ok:false,message:unsafeMessage}
    const raw = value.trim()
    if (!raw) return {ok:true,value:''}
    if (raw.length > 2048 || /[\s\\]/.test(raw) || !/^https?:\/\//i.test(raw) || /[?#@]/.test(raw)) return {ok:false,message:unsafeMessage}
    try {
      const u = new URL(raw)
      if (u.username || u.password || u.search || u.hash || !['/','/api','/api/'].includes(u.pathname) ||
          /(?:^|\.)neon\.(?:tech|com)$/i.test(u.hostname) ||
          (u.protocol !== 'https:' && !(pageProtocol === 'http:' && loopback.test(u.hostname)))) return {ok:false,message:unsafeMessage}
      return {ok:true,value:u.origin}
    } catch { return {ok:false,message:unsafeMessage} }
  }
  // Clear this invalid setting alone before the legacy React application reads it.
  function clearInvalidStoredApi(storage, pageProtocol) {
    try {
      const raw = storage.getItem(DB_KEY)
      if (raw === null) return false
      let value
      try { value = JSON.parse(raw) } catch { storage.removeItem(DB_KEY); return true }
      const result = validateApiHost(value,pageProtocol)
      if (!result.ok) { storage.removeItem(DB_KEY); return true }
      return false
    } catch { return false }
  }
  function redactDbError(value) {
    if (typeof value !== 'string') return value
    const candidate = /(?:shared data sync issue|could not reach database api|database api request failed|request url:|tried urls:|database api url saved)/i.test(value)
    if (!candidate) return value
    // Never include upstream errors or request URLs from the legacy diagnostic banner.
    if (/(?:https?|postgres(?:ql)?):\/\/[^\s]*@|postgres(?:ql)?:\/\/|[?&](?:password|token|api[_-]?key|sslmode|channel_binding)=|request url:|tried urls:|includes credentials|database api url saved\s*:\s*[^\s]+@/i.test(value)) return safeError
    return value
  }
  const topics = {"database":{"title":"Database & backup","description":"Connection setup, failed initialization and backups","steps":["Open Administration → Database & Backup to review the local configuration and available backup options.","A PostgreSQL connection string belongs only in the secure backend secret store. The browser uses an HTTPS backend API URL, not the database connection string.","If a development initialization fails, open the GitHub Actions job and use the sanitized preflight error. Verify that the intended development branch and database are selected before retrying.","Export a protected backup before a migration. Verify restore in an isolated environment; a backup export alone does not prove recoverability."]},"documents":{"title":"Documents & OCR","description":"Upload guidance and incomplete text extraction","steps":["Open Administration → Document tools. Confirm the correct governing document version and label.","Private document storage and the OCR worker must be securely connected before automated processing of uploaded HOA files can be used.","The worker extracts PDF text and uses OCR for pages with little text. Missing text, failed integrity checks and incomplete extraction block automated review.","Check the original page against extracted text, especially tables, signatures, handwritten notes and ambiguous wording. Never upload confidential HOA documents to public GitHub."]},"analysis":{"title":"CC&R analysis","description":"Comparison, risk review and publication","steps":["Open Modules & AI to configure approved providers for document extraction, comparison, conflicts and risk review.","The large-corpus worker discovers evidence in batches and uses source-cited excerpts for synthesis. A successful scan does not prove exhaustive legal coverage.","Review the document, page and quote for each material finding. Batched drafts cannot be published until an additional evidence-review gate is implemented.","Administrator approval and appropriate attorney review are required before relying on proposed covenant language."]},"ai":{"title":"AI provider configuration","description":"Model selection, hybrid billing and support","steps":["In Modules & AI, configure the relevant task with an approved provider, model and payer. Grok is the recommended starting provider for administration support; other approved providers can be selected.","Catalog choices are candidates, not proof that an API model is available. API access and billing differ from consumer chat subscriptions.","Keep API keys in the trusted server secret store. Set a positive spending limit only after approving provider access and the workload.","Local configuration does not activate live AI. The backend must validate the provider route, permissions, credentials and budget before every request."]},"community":{"title":"Community administration","description":"Branding, modules, voting and resident tools","steps":["Use Branding to customize the community name, logo, labels and colors without modifying the database schema.","Use Modules & AI to control local feature visibility. Browser settings do not enforce server permissions or change settings for other residents.","Use Voting roster for authorized roster administration and Document tools for governing documents. Do not share resident lists, ballots or credentials with AI support.","Escalate configuration and data-access issues to the platform operator; do not change database tables or field names."]},"security":{"title":"Security & escalation","description":"Safe troubleshooting and access boundaries","steps":["Use only sanitized error categories when requesting help. Never paste passwords, API keys, connection strings, personal records or raw logs.","If credentials were exposed, rotate the affected credential and update the trusted secret store before using it.","HOA administrators manage only their authorized community. Platform-wide hosting, GitHub changes, database migrations and cross-HOA operations require separately authorized platform operator access.","This support assistant is advisory only. It cannot deploy, edit files, access logs, run migrations or change permissions."]},"architecture":{"title":"Platform architecture","description":"How the frontend, database, document worker and AI services fit together","steps":["CommunityPortal currently has a React-based browser portal and a checked-in browser bundle. Local JSON and browser state are not secure tenant identity or data storage.","The isolated staging backend exposes only health and readiness diagnostics. A real authenticated tenant API, document upload service and worker queue must be connected before production usage.","PostgreSQL is the provider-neutral structured data store; private object storage holds PDF versions. The document worker validates source integrity and scan status before page extraction and OCR.","The hybrid AI service uses approved provider/model routes, platform or HOA billing, per-call budget reservation and source-cited drafts. Large corpora are batched and selected-evidence results remain draft-only until additional review gates are implemented.","The support service receives only approved, server-owned documentation topics. Platform operations require distinct operator authorization. Do not infer live health or permissions from this knowledge base."]}}
  const supportPlans = [
    ['Standard support','Included knowledge-base guides; no AI requests or API charges.'],
    ['HOA-managed AI','Your HOA will select an approved provider and pay that provider directly.'],
    ['Platform-managed premium','Optional platform-paid AI support, subject to plan and budget approval.']
  ]
  const providers = ['Grok','ChatGPT (OpenAI)','Claude','Gemini']
  const textOf = el => (el?.textContent || '').trim()
  function start(win) {
    const doc = win.document
    let removed = false
    try { removed=clearInvalidStoredApi(win.localStorage,win.location.protocol) } catch {}
    let dialog, trigger
    const root = doc.getElementById('root')
    if (!root) return
    const make=(tag,content,attrs={})=>{
      const el=doc.createElement(tag)
      if(content)el.textContent=content
      for(const [name,value] of Object.entries(attrs))el.setAttribute(name,value)
      return el
    }
    function add(parent,tag,content,attrs){const node=make(tag,content,attrs);parent.appendChild(node);return node}
    function adminNav() {
      const nav=root.querySelector('nav[aria-label="Administration sections"]')
      if(!nav)return null
      const buttons=[...nav.querySelectorAll('button')].map(textOf)
      // Existing application exposes these controls only to its full admin UI.
      // This is presentation gating only; guides contain public product help.
      return ['Branding','Modules & AI','Database & Backup'].every(label=>buttons.includes(label))?nav:null
    }
    function dismiss(){
      if(dialog?.open)dialog.close()
      dialog?.remove();dialog=null
      if(trigger?.isConnected)trigger.focus()
    }
    function openGuide(){
      if(!adminNav()||dialog)return
      dialog=make('dialog','',{'aria-labelledby':'cp-support-title','id':'cp-support-dialog'})
      Object.assign(dialog.style,{width:'min(680px, calc(100% - 24px))',maxWidth:'100%',maxHeight:'85vh',overflow:'auto',border:'1px solid #d1d5db',borderRadius:'12px',padding:'20px',boxSizing:'border-box',color:'#1b2f25',background:'#fff',fontFamily:'inherit'})
      add(dialog,'h2','AI Administration Support',{id:'cp-support-title'})
      add(dialog,'p','Standard guidance is available now. Live AI support, paid plans and API credentials require the secure backend.',{role:'status'})
      const guideLabel=add(dialog,'label','Support topic',{for:'cp-support-topic'})
      guideLabel.style.display='block'
      const select=add(dialog,'select','',{id:'cp-support-topic'})
      Object.assign(select.style,{width:'100%',fontSize:'16px',minHeight:'44px',margin:'8px 0 12px'})
      for(const [key,topic] of Object.entries(topics))add(select,'option',topic.title,{value:key})
      const guide=add(dialog,'section','',{'aria-live':'polite'})
      function renderGuide(){
        const topic=topics[select.value]
        if(!Object.hasOwn(topics,select.value)||!topic)return
        guide.replaceChildren()
        add(guide,'h3',topic.title)
        const list=add(guide,'ol')
        topic.steps.forEach(step=>{const li=add(list,'li',step);li.style.marginBottom='8px'})
      }
      select.value='database';select.addEventListener('change',renderGuide);renderGuide()
      add(dialog,'h3','Support plans and providers')
      const plans=add(dialog,'ul')
      for(const [name,description] of supportPlans){
        const item=add(plans,'li');add(item,'strong',name);add(item,'p',description)
      }
      add(dialog,'p','Planned approved providers: '+providers.join(', ')+'.')
      const setup=add(dialog,'section','',{'aria-label':'Live AI support setup'})
      Object.assign(setup.style,{border:'1px solid #c7d5cd',borderRadius:'10px',padding:'14px',margin:'12px 0',background:'#f3f7f4'})
      add(setup,'h3','Live AI support setup')
      add(setup,'p','Live connection: not configured. No AI key or subscription is needed for the standard guides.',{role:'status'})
      const steps=add(setup,'ol')
      for(const step of ['Connect the secure backend and sign in as an authorized HOA administrator.','Select the HOA-managed support plan, an approved Grok model and monthly budget.','Add your API key only in the secure settings screen; test model access first.','After generation is enabled and approved, request advisory AI guidance.'])add(steps,'li',step)
      add(setup,'p','This public portal does not accept API keys. Platform-managed billing and other live providers require separate approval.')
      const close=add(dialog,'button','Close support',{type:'button'})
      Object.assign(close.style,{minHeight:'44px',padding:'8px 16px',borderRadius:'6px',background:'#193f30',color:'#fff',border:'1px solid #193f30',fontSize:'16px'})
      close.addEventListener('click',dismiss)
      dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss()})
      doc.body.appendChild(dialog)
      if(typeof dialog.showModal==='function')dialog.showModal()
      else dialog.setAttribute('open','')
    }
    function findDbInput() {
      const label=[...root.querySelectorAll('label')].find(el=>textOf(el)==='Database API base URL')
      return label?.parentElement?.querySelector('input')||null
    }
    function tell(input) {
      let notice=doc.getElementById('cp-db-host-warning')
      if(!notice){
        notice=make('p','',{id:'cp-db-host-warning',role:'alert'})
        Object.assign(notice.style,{color:'#9b3525',fontSize:'14px',lineHeight:'1.4'})
        input.parentElement.appendChild(notice)
      }
      notice.textContent=unsafeMessage
      input.setAttribute('aria-invalid','true')
    }
    function clearNotice(input){
      doc.getElementById('cp-db-host-warning')?.remove()
      input.removeAttribute('aria-invalid')
    }
    function checkSave(event) {
      const input=findDbInput()
      if(!input)return
      const button=event.target?.closest?.('button')
      if(!button||textOf(button)!=='Save URL')return
      if(!validateApiHost(input.value,win.location.protocol).ok){
        event.preventDefault();event.stopImmediatePropagation();tell(input);input.focus()
      }else clearNotice(input)
    }
    doc.addEventListener('click',checkSave,true)
    doc.addEventListener('paste',event=>{
      const input=findDbInput()
      if(!input||event.target!==input)return
      const paste=event.clipboardData?.getData('text')||''
      if(paste&&!validateApiHost(paste,win.location.protocol).ok){
        event.preventDefault();event.stopImmediatePropagation();tell(input)
      }
    },true)
    doc.addEventListener('input',event=>{
      const input=findDbInput()
      if(input&&event.target===input&&validateApiHost(input.value,win.location.protocol).ok)clearNotice(input)
    },true)
    // Scoped visible error cleanup. Primary protection is validation before save
    // and startup removal. This is not a guarantee against arbitrary log leaks.
    function sanitizeText(node){
      if(!node)return
      if(node.nodeType===3){const next=redactDbError(node.nodeValue);if(next!==node.nodeValue)node.nodeValue=next;return}
      if(node.nodeType===1&&['SCRIPT','STYLE','INPUT','TEXTAREA'].includes(node.tagName))return
      // Only inspect diagnostic text; never read resident tables or hidden state.
      if(node.nodeType===1&&!/(?:shared data sync issue|could not reach database api|database api request failed|request url:|tried urls:|database api url saved)/i.test(textOf(node)))return
      for(const child of [...(node.childNodes||[])])sanitizeText(child)
    }
    function reconcile(){
      const nav=adminNav()
      if(!nav){dismiss();trigger?.remove();trigger=null;return}
      if(!trigger||!nav.contains(trigger)){
        trigger=make('button','AI Support',{type:'button',id:'cp-ai-support-button','aria-haspopup':'dialog'})
        const sample=[...nav.querySelectorAll('button')].find(el=>el.getAttribute('aria-current')!=='page'&&el!==trigger)
        if(sample)trigger.style.cssText=sample.style.cssText
        trigger.style.minHeight='44px';trigger.addEventListener('click',openGuide)
        nav.appendChild(trigger)
      }
      if(removed){
        removed=false
        const warning=make('p','An unsafe saved database connection was cleared. Use JSON storage until the secure API is configured.',{role:'status'})
        Object.assign(warning.style,{fontSize:'13px',color:'#8a321e'})
        nav.parentElement.appendChild(warning)
      }
    }
    const observer=new win.MutationObserver(records=>{
      for(const record of records){
        if(record.type==='characterData')sanitizeText(record.target)
        else for(const added of record.addedNodes||[])sanitizeText(added)
      }
      reconcile()
    })
    // Observe only the portal root, not the support dialog or any other site.
    observer.observe(root,{childList:true,subtree:true,characterData:true})
    reconcile()
  }
  if(typeof module==='object'&&module.exports)module.exports={validateApiHost,clearInvalidStoredApi,redactDbError,topics,supportPlans,providers,start}
  else if(typeof window!=='undefined')start(window)
})()
