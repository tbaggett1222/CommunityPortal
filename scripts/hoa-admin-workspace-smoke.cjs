// Synthetic browser records; block all external network traffic.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const root=path.resolve(__dirname,'..')
;(async()=>{
 const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname
  const name=pathname==='/'?'index.html':pathname.slice(1)
  if(!/^[a-zA-Z0-9._-]+$/.test(name)){res.writeHead(404);return res.end()}
  const file=[path.join(root,name),path.join(root,'public',name)].find(x=>fs.existsSync(x)&&fs.statSync(x).isFile())
  if(!file){res.writeHead(404);return res.end()}
  res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html')
  fs.createReadStream(file).pipe(res)
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const url='http://127.0.0.1:'+server.address().port
 let browser
 try{
  browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']})
  for(const [role,width] of [['full_admin',1440],['full_admin',390],['read_only_admin',1440],['resident',390]]){
   const context=await browser.newContext({viewport:{width,height:950}})
   try{
    await context.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort())
    await context.addInitScript(role=>{
      const name='Synthetic Test User',admin=role!=='resident'
      if(admin){localStorage.setItem('cp_admin_access_entries',JSON.stringify([name]));localStorage.setItem('cp_admin_access_grades',JSON.stringify({'synthetic test user':{grade:role}}))}
      localStorage.setItem('cp_user',JSON.stringify({name,userId:'synthetic',isAdmin:admin,lot:admin?'ADMIN':'Lot 1',lots:[admin?'ADMIN':'Lot 1']}))
      localStorage.setItem('cp_db_api_base_url',JSON.stringify(''))
    },role)
    const page=await context.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message));await page.goto(url)
    const hub=page.locator('section[aria-labelledby="management-home-heading"]')
    await hub.waitFor({timeout:15000})
    const panel=page.locator('.hoa-admin-workspace')
    if(role==='resident'){
      assert.equal(await panel.count(),0)
      assert.equal(await hub.getByRole('button',{name:'Administration Center',exact:true}).count(),0)
    } else {
      await hub.getByRole('button',{name:'Administration Center',exact:true}).click()
      await panel.getByRole('heading',{name:'HOA administration',exact:true}).waitFor()
      assert.equal(await panel.locator('article').count(),role==='full_admin'?4:2)
      assert.equal(await page.locator('nav[aria-label="Administration sections"]').isVisible(),false)
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false)
      assert.equal(await page.getByText('Development preview — synthetic data only.',{exact:true}).isVisible(),true)
      if(role==='full_admin'){
        await panel.getByText('Platform setup · advanced',{exact:true}).click()
        await panel.getByRole('button',{name:'Database & Backup',exact:true}).click()
        await page.locator('nav[aria-label="Administration sections"]').getByRole('button',{name:'Database & Backup',exact:true}).waitFor()
        assert.equal(await page.locator('nav[aria-label="Administration sections"] button[aria-current="page"]').innerText(),'Database & Backup')
        await panel.getByRole('button',{name:'Administration overview',exact:true}).click()
      } else assert.equal(await panel.getByText('Platform setup · advanced',{exact:true}).count(),0)
      await panel.getByRole('button',{name:'Setup guide',exact:true}).click()
      const check=panel.getByRole('checkbox',{name:'I have reviewed this step'})
      await check.check()
      assert.match(await panel.innerText(),/1 of [35] steps marked reviewed/)
      await panel.getByRole('button',{name:'Next step',exact:true}).click()
      await panel.getByRole('button',{name:'Previous',exact:true}).click()
      assert.equal(await check.isChecked(),true)
      await panel.getByRole('button',{name:role==='full_admin'?'Open Branding':'Open CC&R upload',exact:true}).click()
      assert.equal(await page.locator('nav[aria-label="Administration sections"]').isVisible(),true)
      assert.equal(await page.locator('nav[aria-label="Administration sections"] button[aria-current="page"]').innerText(),role==='full_admin'?'Branding':'CC&R upload')
      await panel.getByRole('button',{name:'Setup guide',exact:true}).click()
      assert.equal(await check.isChecked(),true)
      await panel.getByRole('button',{name:'Administration overview',exact:true}).click()
      await page.screenshot({path:root+'/admin-'+role+'-'+width+'.png',fullPage:true})
      await page.locator('nav[aria-label="Breadcrumb"]').getByRole('button',{name:'Community Home',exact:true}).click()
      await hub.waitFor()
      assert.equal(await panel.count(),0)
    }
    assert.deepEqual(errors,[])
    console.log(role,width,'verified')
   }finally{await context.close()}
  }
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
