// Browser fixtures only. Run alongside the existing local public runtime; no network access.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const root=path.resolve(__dirname,'..')
const files={'/':'index.html','/app.js':'app.js','/mobile-readiness.css':'public/mobile-readiness.css','/portal-admin-support.js':'public/portal-admin-support.js','/acc-dashboard.js':'public/acc-dashboard.js','/acc-dashboard.css':'public/acc-dashboard.css'}
;(async()=>{
 const server=http.createServer((req,res)=>{const f=files[new URL(req.url,'http://localhost').pathname];if(!f){res.writeHead(404);return res.end()}res.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'text/html');fs.createReadStream(path.join(root,f)).pipe(res)})
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port
 let browser
 try{
 browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']})
  for(const [role,width] of [['full_admin',1440],['full_admin',390],['resident',390]]){
   const context=await browser.newContext({viewport:{width,height:1000}})
   try{
    await context.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort())
    await context.addInitScript(role=>{const name='Synthetic Test User',admin=role==='full_admin';if(admin){localStorage.setItem('cp_admin_access_entries',JSON.stringify([name]));localStorage.setItem('cp_admin_access_grades',JSON.stringify({'synthetic test user':{grade:role}}))}localStorage.setItem('cp_user',JSON.stringify({name,userId:'synthetic',isAdmin:admin,lot:admin?'ADMIN':'Lot 1',lots:[admin?'ADMIN':'Lot 1']}));localStorage.setItem('cp_db_api_base_url',JSON.stringify(''))},role)
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url)
    const hub=page.locator('section[aria-labelledby="management-home-heading"]');await hub.waitFor({timeout:10000})
    await hub.getByRole('button',{name:'Architectural Review',exact:false}).click()
    const acc=page.locator('section[aria-label="Architectural Review"]').first()
    const panel=acc.locator('[data-acc-dashboard]')
    if(role==='resident'){
     await acc.waitFor();assert.equal(await panel.count(),0);assert.equal(await acc.getByRole('button',{name:'Load sample projects'}).count(),0)
    }else{
     await panel.waitFor();assert.equal(await panel.locator('[data-metric]').count(),6)
     assert.match(await panel.locator('[data-metric="active"]').innerText(),/0/)
     await acc.getByRole('button',{name:'Load sample projects'}).click()
     await panel.getByText('Synthetic records in this browser · 22 projects').waitFor()
     assert.equal(await panel.locator('[data-metric="cleared"] .acc-dash-number').innerText(),'2')
     assert.equal(await panel.locator('[data-metric="completed"] .acc-dash-number').innerText(),'5')
     assert.match(await panel.locator('.acc-dash-watch').first().innerText(),/Driveway.*Overdue/s)
     await panel.locator('[data-metric="cleared"]').click()
     await panel.getByRole('heading',{name:'Final ACC clearance · 2'}).waitFor()
     assert.equal(await panel.getByRole('button',{name:'Open project'}).count(),2)
     await panel.getByRole('button',{name:'Open project'}).first().click()
     await acc.getByRole('heading',{name:'Completed builds',exact:true}).waitFor();assert.equal(await panel.count(),0)
     await acc.locator('nav').getByRole('button',{name:'ACC Dashboard'}).click();await panel.waitFor()
     await panel.getByRole('button',{name:'View / print report'}).click()
     await acc.getByRole('heading',{name:'ACC status report'}).waitFor();await acc.getByRole('button',{name:'Print synthetic report'}).waitFor()
     await acc.locator('nav').getByRole('button',{name:'ACC Dashboard'}).click();await panel.waitFor()
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false)
     if(process.env.ACC_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.ACC_SCREENSHOT_DIR,'acc-'+width+'.png'),fullPage:true})
    }
    assert.deepEqual(errors,[]);console.log(role,width,'verified')
   }finally{await context.close()}
  }
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
