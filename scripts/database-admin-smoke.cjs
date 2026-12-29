// Run with Playwright installed: node scripts/database-admin-smoke.cjs
// Uses isolated synthetic localStorage fixtures, never production accounts or remote services.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const root = path.resolve(__dirname,'..');
const files = {'/':'index.html','/app.js':'app.js','/mobile-readiness.css':'public/mobile-readiness.css'};
(async()=>{
 const server=http.createServer((req,res)=>{const file=files[new URL(req.url,'http://localhost').pathname];if(!file){res.writeHead(404);return res.end()}res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html');fs.createReadStream(path.join(root,file)).pipe(res)});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port;
 let browser;
 try {
  browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  for(const [role,width] of [['full_admin',1440],['full_admin',390],['read_only_admin',1440],['operations_admin',1440],['resident',1440]]){
   const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
   try {
    await context.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort());
    await context.addInitScript(role=>{const name='Synthetic Test User';const admin=role!=='resident';if(admin){localStorage.setItem('cp_admin_access_entries',JSON.stringify([name]));localStorage.setItem('cp_admin_access_grades',JSON.stringify({'synthetic test user':{grade:role}}))}localStorage.setItem('cp_user',JSON.stringify({name,userId:'synthetic',isAdmin:admin,lot:admin?'ADMIN':'Lot 1',lots:[admin?'ADMIN':'Lot 1']}));localStorage.setItem('cp_db_api_base_url',JSON.stringify(''));},role);
    const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.getByText('Sign out',{exact:true}).waitFor({state:'attached'});
    if(width<600)await page.getByRole('button',{name:'Open navigation menu'}).click();
    const adminNav=page.getByText('Administration',{exact:true});
    if(role==='resident'){assert.equal(await adminNav.count(),0);assert.deepEqual(errors,[]);console.log(role+' denied');continue;}
    await adminNav.click();await page.getByText('Administration Center',{exact:true}).waitFor();
    const nav=page.getByRole('button',{name:'Database & Backup',exact:true});
    if(role!=='full_admin'){assert.equal(await nav.count(),0,role+' must not see database nav');assert.deepEqual(errors,[]);console.log(role+' denied');continue;}
    assert.equal(await page.getByRole('button',{name:'Branding',exact:true}).count(),1);
    await nav.click();await page.getByText('Storage & connection',{exact:true}).waitFor();
    assert.equal(await page.getByText('Lot-level voting roster',{exact:true}).count(),0);
    assert.equal(await page.getByRole('button',{name:'Test connection',exact:true}).isDisabled(),true);
    assert.equal(await page.getByText('Not configured. Continue using JSON until the secure backend is ready.',{exact:true}).count(),1);
    if(width<600){const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert.equal(overflow,false,'mobile overflow');}
    await page.getByRole('button',{name:'3 days',exact:true}).click();await page.getByText('Backup health threshold set to 3 days.',{exact:true}).waitFor();
    const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export full backup JSON'}).click()]);assert.ok(download.suggestedFilename().endsWith('.json'));
    await page.getByRole('button',{name:'Voting roster',exact:true}).click();await page.getByText('Lot-level voting roster',{exact:true}).waitFor();assert.equal(await page.getByText('Backup health policy',{exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'Export full backup JSON'}).count(),0);assert.deepEqual(errors,[]);console.log(role+' '+width+' passed');
   }finally{await context.close()}
  }
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
