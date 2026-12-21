import {chromium} from 'playwright'
import {mkdir,readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import {compare,parseCsv,invalid,original} from '../src/changes.js'
const base=process.env.HTML?pathToFileURL(path.resolve(process.env.HTML)).href:process.env.SITE_URL||'http://127.0.0.1:4173/'
const out=process.env.QA_DIR||'test-results/revision'
const file=process.env.CAD_TEST
await mkdir(out,{recursive:true})
assert(invalid({...original,x:12,y:14}))
const hdr='料号,名称,规格,版次,数量\n'
const a=hdr+'01,镶件,"12,5",A,1\n11,螺钉,M6,A,5\n13,销,M6,A,3'
const b=hdr+'01,镶件,"12,5",B,1\n11,螺钉,M6,A,6\n12,=2+2,M5,B,2'
assert.deepEqual(compare(parseCsv(a),parseCsv(b)).map(r=>r.reason),['版次','数量','删除','新增'])
assert.throws(()=>parseCsv(a+'\n01,重号,M2,A,1'))
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const p=await browser.newPage({viewport:{width:1580,height:1000},locale:'zh-CN',offline:!!process.env.HTML,deviceScaleFactor:+process.env.DPR||1})
p.setDefaultTimeout(12000)
const errors=[],requests=[]
p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
p.on('request',r=>{if(r.url().includes('/api/assistant'))requests.push(r.postData());if(process.env.HTML&&r.url().startsWith('http'))errors.push(r.url().slice(0,100))})
const el=s=>p.locator(s),click=key=>el('[data-r="'+key+'"]').first().click()
const shot=async(name,s)=>{await p.waitForTimeout(250);await (s?el(s):p).screenshot({path:path.join(out,name+'.png')})}
async function ask(q,s='#rText'){await el(s).fill(q);await el(s).press('Enter')}
async function download(key){
 const [d]=await Promise.all([p.waitForEvent('download'),click(key)])
 const dest=path.join(out,d.suggestedFilename());await d.saveAs(dest);return readFile(dest)
}
try{
 await p.goto(base+'#revision',{waitUntil:'domcontentloaded',timeout:60000})
 await el('#rStage svg').waitFor()
 await shot('page');await shot('insert','.rCanvas')
 await ask('槽宽改为 16，孔径改为 6.5')
 await el('[data-r=apply]').waitFor()
 await shot('agent','.rLayout')
 const rect=await el('.rControl').boundingBox(),right=await el('.rAgent').boundingBox()
 await p.screenshot({path:out+'/confirm.png',clip:{x:rect.x,y:rect.y,width:right.x+right.width-rect.x,height:Math.max(right.height,rect.height)}})
 await click('apply')
 assert.equal(await el('[data-v=d]').inputValue(),'6.5')
 await click('undo')
 assert.equal(await el('[data-v=d]').inputValue(),'6')
 await ask('定位槽右移 90 mm')
 assert.match(await el('.rAnswer').innerText(),/之间/)
 await ask('请签字放行')
 assert.match(await el('.rAnswer').innerText(),/工程师/)
 const r=await el('[data-handle]').boundingBox()
 await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();await p.mouse.move(r.x+r.width/2+35,r.y+r.height/2);await p.mouse.up()
 assert(+await el('[data-v=x]').inputValue()>44)
 await click('undo')
 const svg=await download('svg')
 assert.match(svg.toString(),/X 44/)
 await click('mode-solid');await el('#rStage canvas').waitFor()
 await shot('solid','.rCanvas')
 const bytes=await download('stl')
 const obj=new STLLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 obj.computeBoundingBox()
 assert.deepEqual(obj.boundingBox.max.toArray(),[96,60,16])
 const pos=obj.attributes.position
 const edges=new Map()
 for(let i=0;i<pos.count;i+=3){
  const pts=[0,1,2].map(j=>[pos.getX(i+j),pos.getY(i+j),pos.getZ(i+j)].map(n=>n.toFixed(4)).join(','))
  for(let j=0;j<3;j++){
   const k=[pts[j],pts[(j+1)%3]].sort().join('|');edges.set(k,(edges.get(k)||0)+1)
  }
 }
 assert([...edges.values()].every(n=>n===2),'STL contains open edges')
 console.log('Verified part/drawing/agent/STL',pos.count/3)
 await click('tab-bom');await shot('bom','.rMainCol .paper:first-child')
 const csv=(await download('export')).toString()
 assert(csv.includes('槽中心 X 32 → 44 mm')&&csv.includes('暂缓下单'))
 for(const [id,t] of [['A',a],['B',b]])await el('#file'+id).setInputFiles({name:id+'.csv',mimeType:'text/csv',buffer:Buffer.from(t)})
 await click('csvCompare')
 await el('#csvOut h3').waitFor()
 assert.match(await el('#csvOut h3').innerText(),/4 项有变更/)
 assert((await download('downloadExternal')).toString().includes("'=2+2"))
 await ask('螺钉改为 6 件，水嘴改为 2 件')
 await click('apply');await shot('purchase','.rMainCol .paper:first-child')
 await ask('哪些零件要暂停下单？')
 assert.match(await el('.rAnswer').innerText(),/水嘴/)
 await click('tab-review')
 await click('sign');assert.equal(await el('.signed').count(),0)
 for(const item of await el('[data-check]').all())await item.check()
 await el('[data-note="0"]').fill('评审员（示例）')
 await el('[data-note="1"]').fill('卡扣位置调整，定位槽随之右移 12 mm')
 await el('[data-note="2"]').fill('首轮试模复查抽芯空间与外观')
 await click('sign');await el('.rTitle .signed').waitFor()
 await shot('approval','.rLayout.review .paper:first-child')
 assert((await download('record')).toString().includes('已复核'))
 await click('tab-part');await click('plus-x')
 assert.equal(await el('.signed').count(),0)
 if(process.env.TEST_REV_LIVE){
  await click('qwen')
  await p.waitForFunction(()=>document.querySelector('.rAnswer').innerText.includes('Qwen4 Max · 复核建议'),null,{timeout:50000})
  assert.equal(requests.length,1);assert(!requests[0].includes('评审员'))
  console.log('Verified live revision response')
 }
 console.log('Verified revision, BOM and review')
 for(const width of [1440,1250,1100,1024,768,390,320]){
  await p.setViewportSize({width,height:900})
  for(const tab of ['part','bom','review']){
   await click('tab-'+tab)
   const scroll=await p.evaluate(()=>document.documentElement.scrollWidth)
   assert(scroll<=width+1,'overflow '+tab+' '+width+' '+scroll)
   if(width===390&&tab==='part')await shot('mobile')
  }
 }
 await p.setViewportSize({width:1500,height:1050})
 await p.goto(base+'#review/gt')
 await ask('车身全长改为 183.25 mm，壁厚改为 2.35 mm','#ask input')
 await el('#approveIntent').click()
 assert.match(p.url(),/size=183.25.+wall=2.35/)
 await el('[data-act=tune]').click();await el('#geometry canvas').waitFor()
 await shot('param','#studio .studioGrid')
 await el('[data-exact=size]').fill('185.24')
 await el('#studio [type=submit]').click()
 assert.match(p.url(),/185.24/)
 await p.goto(base+'#model')
 await el('#quality').selectOption('fine')
 await el('#input').setInputFiles('node_modules/occt-import-js/test/testfiles/cube-10x10mm/Cube 10x10.igs')
 await el('#viewport canvas').waitFor()
 await el('#draftAxis').selectOption('+Z')
 assert.match(await el('#draftSummary').textContent(),/66.7%/)
 await ask('X 改为 14.2 mm','#importAsk input')
 await el('#approveIntent').click()
 assert.equal(await el('[data-axis="2"]').inputValue(),'14.2')
 await el('#materialLibrary summary').click()
 await el('#grade').fill('QA-01')
 await el('#shrinkage').fill('1')
 await el('[data-review=saveGrade]').click()
 await el('#grade').fill('QA-02')
 assert.equal(await el('#shrinkage').inputValue(),'')
 await el('[data-review=loadGrade]').click()
 assert.equal(await el('#shrinkage').inputValue(),'1')
 await el('[data-review=compensate]').click()
 await el('#approveIntent').click()
 assert.equal(await el('[data-axis="0"]').inputValue(),'10.101')
 await el('[data-review=deleteGrade]').click()
 if(file){
  await el('#input').setInputFiles(file)
  await p.waitForFunction(()=>document.querySelector('#dimensions').textContent.includes('43.'))
  await el('#draftAxis').selectOption('+Z')
  await el('#draftAngle').fill('3');await el('#draftAngle').blur()
  await el('#toast.visible').waitFor({state:'hidden'});await p.evaluate(()=>scrollTo(0,0))
  await shot('draft-full');await shot('draft','#custom .reviewGrid');await shot('screen','#custom .viewer')
  await el('[data-review=report]').click();await el('.sheet').waitFor()
  assert.match(await el('.sheet').innerText(),/拔模初筛/)
  console.log('STEP',await el('#dimensions').innerText(),await el('#draftSummary').innerText())
 }
 assert.deepEqual(errors,[])
 if(!process.env.TEST_REV_LIVE)assert.equal(requests.length,0)
 console.log('PASS',process.env.HTML?'offline':base)
}finally{await browser.close()}
