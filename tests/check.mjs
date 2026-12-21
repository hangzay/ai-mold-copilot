import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {cases,decision} from '../src/cases.js'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
const base=process.env.SITE_URL||'http://127.0.0.1:4173/'
const out=process.env.QA_DIR||'test-results'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:960},locale:'zh-CN'})
 const errors=[]
 page.on('pageerror',e=>{errors.push(String(e));console.error(e)})
 page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.type(),m.text().slice(0,200))})
 page.on('response',r=>{if(r.status()>=400){errors.push(r.url()+' '+r.status());console.log(errors.at(-1))}})
 const snap=async(name,locator)=>{await page.evaluate(()=>Promise.all(Array.from(document.images,el=>el.decode().catch(()=>{}))));await (locator?page.locator(locator):page).screenshot({path:path.join(out,name+'.png'),animations:'disabled'})}
 const go=async hash=>{await page.goto(base+hash,{waitUntil:'domcontentloaded',timeout:65000});await page.waitForSelector('main h1');await page.waitForTimeout(150)}
 const act=(key)=>page.locator('[data-act="'+key+'"]').first().click({timeout:5000})
 const checkWidth=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+page.url())
 await go('#home');await snap('home')
 assert.equal(await page.locator('.tile').count(),5)
 await page.locator('.hero .mint').click()
 await page.waitForSelector('.reviewGrid');await snap('review')
 await snap('workui','.reviewGrid')
 await snap('gtcomparison','.comp')
 await act('risk');assert.equal(await page.locator('.streak').count(),0);await act('risk')
 await act('gate');assert.equal(await page.locator('.gate').count(),0);await act('gate')
 await act('spotA');assert(await page.locator('dialog').isVisible());await act('close')
 await page.locator('#ask input').fill('车门和底沿都不能有接痕');await page.locator('#ask input').press('Enter')
 assert.match(await page.locator('.insight h3').innerText(),/均需/)
 await page.locator('#ask input').fill('生成评审单');await page.locator('#ask input').press('Enter')
 assert.match(await page.locator('dialog .sheet h4').first().innerText(),/车门正面、车身底沿/)
 await act('close');await act('ask0')
 assert.match(await page.locator('.insight h3').innerText(),/方案 B/)
 await act('focus-both');assert.match(await page.locator('.insight h3').innerText(),/均需/)
 await act('ask1');assert.match(await page.locator('#log').innerText(),/模温/)
 await page.locator('#ask input').fill('试模时先检查哪里');await page.locator('#ask input').press('Enter')
 assert.match(await page.locator('#log').innerText(),/照片/)
 for(const p of cases){
  await go('#review/'+p.id);await page.waitForSelector('.comp')
  const current=await page.locator('main h1').innerText()
  assert.equal(current,p.name)
  await checkWidth()
  await snap(p.id,'main .comp')
  await act('focus-B')
  assert.equal(await page.locator('.insight h3').innerText(),decision(p,'B').title)
  await act('focus-A')
  await act('report')
  assert((await page.locator('dialog .sheet h2').innerText()).startsWith(p.name))
  if(p.id==='gt')await snap('reportUI','dialog .sheet')
  await page.locator('#note').fill('请核对首轮试模实物。')
  await page.evaluate(()=>{window.print=()=>{}})
  await act('print')
  await page.pdf({path:path.join(out,p.id+'.pdf'),preferCSSPageSize:true,printBackground:true})
  await act('close')
  console.log('case OK',p.id)
 }
 await go('#model/example');await page.waitForSelector('#viewport canvas',{timeout:80000}).catch(async err=>{console.log(await page.locator('#viewport').innerText());throw err})
 await snap('step')
 console.log('dimensions',await page.locator('#dimensions').innerText())
 await act('mesh');await act('reset')
 let shield=fileURLToPath(new URL('../public/shield.step',import.meta.url))
 await page.locator('#input').setInputFiles(shield)
 await page.waitForSelector('#viewport canvas',{timeout:35000})
 assert((await page.locator('#dimensions').innerText()).includes('52'))
 await page.locator('#input').setInputFiles({name:'ok.stl',mimeType:'model/stl',buffer:Buffer.from('solid test\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 10 0 0\nvertex 0 10 0\nendloop\nendfacet\nendsolid test\n')})
 await page.waitForFunction(()=>document.querySelector('#dimensions').textContent.includes('假设单位'),null,{timeout:5000})
 if(process.env.FIXTURE){await page.locator('#input').setInputFiles(process.env.FIXTURE);await page.waitForSelector('#viewport canvas');console.log('STL',await page.locator('#dimensions').innerText())}
 await page.locator('#input').setInputFiles({name:'invalid.stp',mimeType:'application/octet-stream',buffer:Buffer.from('invalid')})
 await page.getByText('预览未完成').waitFor({timeout:20000})
 assert((await page.locator('#missing').innerText()).includes('牌号'))
 const dl=page.waitForEvent('download');await act('save');assert((await dl).suggestedFilename().includes('资料'))
 for(const width of [390,320,768,1024]){
  await page.setViewportSize({width,height:844})
  for(const [h,n] of [['#home','home'],['#review/gt','work'],['#model','upload']]){
    await go(h);await checkWidth()
    if(width===390||width===1024)await snap(n+width)
    if(n==='work'){
     await act('tab-B');assert.equal(await page.locator('.panel:visible').count(),1)
     await act('report');await checkWidth();await act('close')
    }
  }
 }
 assert.deepEqual(errors,[])
 console.log('Browser checks passed',base)
}finally{await browser.close()}
