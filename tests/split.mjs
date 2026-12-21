import {chromium} from 'playwright'
import {mkdir,readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import {Vector3} from 'three'
const url=process.env.HTML?pathToFileURL(process.env.HTML).href:process.env.SITE_URL||'http://127.0.0.1:8787/'
const out=process.env.QA_DIR||'test-results/split'
const source=process.env.CAD_TEST||'../../outputs/Prusa-MK3S-fan-shroud.stp'
const live=!!process.env.LIVE
await mkdir(out,{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const p=await browser.newPage({viewport:{width:1560,height:936},offline:!!process.env.HTML,deviceScaleFactor:Number(process.env.DPR||1)})
p.setDefaultTimeout(18000)
const el=s=>p.locator(s),A=x=>el('[data-e="'+x+'"]').first(),go=x=>A(x).click()
const errors=[],remote=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
p.on('request',r=>{if(process.env.HTML&&r.url().startsWith('http'))errors.push(r.url().slice(0,160));if(r.url().includes('/api/assistant'))remote.push(r.postData())})
const shot=async name=>{await p.waitForTimeout(290);await p.screenshot({path:out+'/'+name+'.png'})}
const codes=()=>el('.aNode code').allTextContents()
const file=async(act,dest)=>{
 const [d]=await Promise.all([p.waitForEvent('download'),go(act)])
 const path=out+'/'+dest;await d.saveAs(path);return readFile(path)
}
async function volume(dest){
 await go('save')
 const bytes=await file('download',dest+'.stl')
 const obj=new STLLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 const a=new Vector3(),b=new Vector3(),c=new Vector3(),pos=obj.attributes.position
 let vol=0
 for(let i=0;i<pos.count;i+=3){
  a.fromBufferAttribute(pos,i);b.fromBufferAttribute(pos,i+1);c.fromBufferAttribute(pos,i+2)
  vol+=a.dot(b.cross(c))/6
 }
 obj.dispose();return vol
}
try{
 await p.goto(url+'#model',{waitUntil:'domcontentloaded',timeout:60000})
 await el('#aQuality').selectOption('ultra')
 await el('#aFile').setInputFiles(source)
 await p.waitForFunction(()=>document.querySelector('#aModel')?.value==='file')
 console.log('source',await codes())
 assert.deepEqual(await codes(),['P01','P02'])
 await go('part:1');const init=await volume('base')
 await go('auto');await go('count:3');await go('recommend')
 await el('.aPlan').waitFor({timeout:52000})
 console.log('plan',await el('.aPlan').innerText())
 if(live)assert.match(await el('.aPlan h3').innerText(),/Qwen4 Max/)
 await shot('plan')
 await go('slice');await el('.aTag').first().waitFor()
 const after=['P01','P02.1','P02.2','P02.3']
 assert.deepEqual(await codes(),after)
 assert.equal(await el('.aTag:visible').count(),4)
 await p.waitForTimeout(3250);await shot('split')
 await el('.aTag').filter({hasText:'P02.2'}).click()
 assert.match(await el('.aCurrent').innerText(),/P02.2/)
 await go('manual');await go('axis:0')
 await el('#aSection').fill('45')
 await shot('manual')
 await go('slice')
 const last=['P01','P02.1','P02.2.1','P02.2.2','P02.3']
 assert.deepEqual(await codes(),last)
 const end=await volume('after')
 console.log('volume before and after',init,end)
 assert(Math.abs(end-init)<Math.abs(init)*.0001)
 await go('original');await el('.aReadOnly').waitFor()
 const src=await file('sourceSave','source.stp')
 assert((await readFile(source)).equals(src))
 await shot('original');await go('before')
 await go('undo');assert.deepEqual(await codes(),after)
 await p.keyboard.press('Control+z');assert.deepEqual(await codes(),['P01','P02'])
 await p.keyboard.press('Control+y');assert.deepEqual(await codes(),after)
 await p.keyboard.press('Control+Shift+z');assert.deepEqual(await codes(),last)
 await go('before');await go('resetAll');assert.deepEqual(await codes(),['P01','P02'])
 await go('undo');assert.deepEqual(await codes(),last)
 await go('undo');await go('manual');await go('slice')
 assert(await A('redo').isDisabled())
 await go('undo')
 for(const width of [1280,1024,768,390,320]){
  await p.setViewportSize({width,height:860});await p.waitForTimeout(200)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth)<=width+1,'width '+width)
  if(width===390)await shot('phone')
 }
 assert.equal(remote.length,live?1:0)
 assert(remote.every(r=>!r.includes('Prusa')&&!r.includes('P02')&&!r.includes('.stp')))
 assert.deepEqual(errors,[])
 console.log('PASS split, original bytes, undo, redo, branch and mobile')
}catch(e){await shot('fail');console.log('toast',await el('#toast').innerText(),'status',await el('#aResult').innerText());throw e}
finally{await browser.close()}
