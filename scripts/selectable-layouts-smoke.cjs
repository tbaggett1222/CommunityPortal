// Synthetic isolated browser fixtures; never calls the live service or uses real data.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const root=path.resolve(__dirname,'..'),files={'/':'index.html','/app.js':'app.js','/mobile-readiness.css':'public/mobile-readiness.css'}
;(async()=>{
 const server=http.createServer((req,res)=>{const f=files[new URL(req.url,'http://localhost').pathname];if(!f){res.writeHead(404);return res.end()}res.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'text/html');fs.createReadStream(path.join(root,f)).pipe(res)})
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const url='http://127.0.0.1:'+server.address().port
 let browser
 try{
  browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']})
  for(const [role,width] of [['full_admin',1440],['full_admin',390],['resident',1440],['resident',320],['read_only_admin',768]]){
   const context=await browser.newContext({viewport:{width,height:950}})
   try{
    await context.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort())
    await context.addInitScript(({role})=>{const name='Synthetic Test User',admin=role!=='resident';if(admin){localStorage.setItem('cp_admin_access_entries',JSON.stringify([name]));localStorage.setItem('cp_admin_access_grades',JSON.stringify({'synthetic test user':{grade:role}}))}localStorage.setItem('cp_user',JSON.stringify({name,userId:'synthetic',isAdmin:admin,lot:admin?'ADMIN':'Lot 1',lots:[admin?'ADMIN':'Lot 1']}));localStorage.setItem('cp_db_api_base_url',JSON.stringify(''));},{role})
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url)
    const hub=page.locator('section[aria-labelledby="management-home-heading"]'),nav=page.locator('[data-portal-layout]')
    await hub.waitFor({timeout:10000})
    assert.equal(await hub.locator('header #personal-layout').count(),1)
    assert.equal(await hub.locator('header #personal-layout').evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight}),true)
    assert.equal(await nav.getAttribute('data-portal-layout'),role==='resident'?'horizontal':'workspace')
    for(const layout of ['executive','horizontal','workspace','compact']){
     await page.locator('#personal-layout').selectOption(layout)
     assert.equal(await nav.getAttribute('data-portal-layout'),layout)
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false)
     if(layout==='compact'){
      await hub.getByRole('button',{name:'Open Governance & CC&Rs module'}).click()
      await hub.getByRole('region',{name:'Governance & CC&Rs workspace'}).waitFor()
      await hub.getByRole('button',{name:'All modules'}).click()
      assert.equal(await hub.getByRole('button',{name:'Open Administration Center module'}).count(),role==='resident'?0:1)
      if(role!=='resident'){
       await hub.getByRole('button',{name:'Open Administration Center module'}).click()
       assert.equal(await hub.getByRole('button',{name:'Database & Backup',exact:false}).count(),role==='full_admin'?1:0)
       await hub.getByRole('button',{name:'All modules'}).click()
      }
     }else{
      assert.equal(await hub.getByRole('heading',{name:'Finance & Billing',exact:true}).count(),role==='resident'?0:1)
      assert.equal(await hub.getByRole('button',{name:'Database & Backup',exact:true}).count(),role==='full_admin'?1:0)
     }
     await page.reload();await hub.waitFor()
     assert.equal(await nav.getAttribute('data-portal-layout'),layout)
    }
    await page.locator('#personal-layout').selectOption('')
    if(role==='full_admin'){
     await hub.getByRole('button',{name:'Branding',exact:true}).click()
     await page.locator('#layout-default-admin').selectOption('executive')
     await page.getByLabel('Allow individual users to choose their view').uncheck()
     await page.getByRole('button',{name:'Save layout settings'}).click()
     assert.equal(await nav.getAttribute('data-portal-layout'),'executive')
     assert.equal(await page.locator('#personal-layout').count(),0)
    }
    assert.deepEqual(errors,[]);console.log(role,width,'verified')
   }finally{await context.close()}
  }
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
