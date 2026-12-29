// Optional local check: install Playwright/browser in a disposable dev environment.
// Run with node scripts/mobile-smoke.cjs; no real credentials or external network used.
const { chromium } = require('playwright')
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const assert = require('node:assert/strict')
const root = path.resolve(__dirname, '..')
const files = { '/':'index.html', '/app.js':'app.js', '/mobile-readiness.css':'public/mobile-readiness.css' }
async function main() {
  const server = http.createServer((req,res)=>{
    const candidate = files[new URL(req.url,'http://localhost').pathname]
    if (!candidate) { res.writeHead(404); return res.end() }
    res.setHeader('Content-Type', candidate.endsWith('.js')?'application/javascript':candidate.endsWith('.css')?'text/css':'text/html')
    fs.createReadStream(path.join(root,candidate)).pipe(res)
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const url='http://127.0.0.1:'+server.address().port
  let browser
  try {
    browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})
    for (const [name,width,height,mobile] of [
      ['small iPhone',320,568,true],['iPhone',390,844,true],['Android',360,800,true],
      ['tablet portrait',768,1024,true],['tablet landscape',1024,768,true],['desktop',1440,900,false],
    ]) {
      const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1})
      try {
        await context.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort())
        const page=await context.newPage()
        await page.goto(url)
        await page.getByRole('button',{name:'Enter the portal'}).waitFor({timeout:10000})
        const stats=await page.evaluate(()=>({
          width:innerWidth, scrollWidth:document.documentElement.scrollWidth,
          fonts:[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio])')].map(e=>parseFloat(getComputedStyle(e).fontSize)),
          buttonHeight:[...document.querySelectorAll('button')].find(e=>e.textContent.includes('Enter the portal')).getBoundingClientRect().height,
        }))
        assert.ok(stats.scrollWidth<=stats.width+1,name+' page overflow')
        if(mobile){assert.ok(stats.fonts.every(x=>x>=16),name+' mobile font');assert.ok(stats.buttonHeight>=44,name+' touch target')}
        console.log(name,stats)
      } finally { await context.close() }
    }
  } finally { if(browser)await browser.close(); server.close() }
}
main().catch(e=>{console.error(e);process.exitCode=1})
