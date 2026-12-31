// Isolated synthetic browser fixtures only. No remote requests or real credentials.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const root=path.resolve(__dirname,'..'),files={'/':'index.html','/app.js':'app.js','/mobile-readiness.css':'public/mobile-readiness.css'}
;(async()=>{
 const server=http.createServer((req,res)=>{const f=files[new URL(req.url,'http://localhost').pathname];if(!f){res.writeHead(404);return res.end()}res.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'text/html');fs.createReadStream(path.join(root,f)).pipe(res)})
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const url='http://127.0.0.1:'+server.address().port
 let browser
 try{
  browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']})
  for(const [role,width,disabled] of [['full_admin',1440,false],['full_admin',390,false],['resident',320,false],['read_only_admin',1440,false],['resident',768,true]]){
   const context=await browser.newContext({viewport:{width,height:950}})
   try{
    await context.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort())
    await context.addInitScript(({role,disabled})=>{const name='Synthetic Test User',admin=role!=='resident';if(admin){localStorage.setItem('cp_admin_access_entries',JSON.stringify([name]));localStorage.setItem('cp_admin_access_grades',JSON.stringify({'synthetic test user':{grade:role}}))}localStorage.setItem('cp_user',JSON.stringify({name,userId:'synthetic',isAdmin:admin,lot:admin?'ADMIN':'Lot 1',lots:[admin?'ADMIN':'Lot 1']}));localStorage.setItem('cp_db_api_base_url',JSON.stringify(''));if(disabled)localStorage.setItem('cp_module_ai_preview_v1',JSON.stringify({modules:{unity:false,vote:false,connect:false,insights:false}}))},{role,disabled})
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url)
    const hub=page.locator('section[aria-labelledby="management-home-heading"]')
    await hub.waitFor({timeout:10000})
    assert.equal(await hub.getByRole('button',{name:'Governance & CC&Rs',exact:true}).count(),disabled?0:1)
    assert.equal(await hub.getByText('Finance & Billing',{exact:true}).count(),role==='resident'?0:1)
    assert.equal(await hub.getByRole('button',{name:'Administration Center',exact:true}).count(),role==='resident'?0:1)
    assert.equal(await hub.getByRole('button',{name:'Database & Backup',exact:true}).count(),0)
    assert.equal(await hub.getByRole('button',{name:'Voting & Community Feedback',exact:true}).count(),disabled?0:1)
    assert.equal(await page.locator('nav[aria-label="Community navigation"]').getByRole('button',{name:'Legacy STR preference survey',exact:true}).count(),0)
    assert.equal(await hub.locator('article').count()>0,true)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false)
    assert.equal(await hub.getByRole('button').evaluateAll(b=>b.every(x=>x.getBoundingClientRect().height>=44)),true)
    if(role==='full_admin'&&width===1440)await page.screenshot({path:root+'/hub-desktop.png',fullPage:true})
    if(role==='full_admin'&&width===390)await page.screenshot({path:root+'/hub-mobile.png',fullPage:true})
    if(!disabled){
     const card=hub.locator('article[aria-labelledby="module-governance"]')
     const doc=card.getByRole('button');await doc.click()
     await hub.waitFor({state:'detached'})
     if(width<600)await page.getByRole('button',{name:'Open navigation menu'}).click()
     await page.getByText('Community Home',{exact:true}).first().click()
     await hub.waitFor()
    }
    if(role==='full_admin'){
     await hub.getByRole('button',{name:'Administration Center',exact:true}).click()
     await page.getByText('Administration Center',{exact:true}).first().waitFor()
     assert.equal(await hub.count(),0)
    }
    assert.deepEqual(errors,[]);console.log(role,width,'verified')
   }finally{await context.close()}
  }
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
