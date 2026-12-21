import {chromium} from 'playwright'
import {mkdir,readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import {Vector3} from 'three'
const url=process.env.HTML?pathToFileURL(process.env.HTML).href:process.env.SITE_URL||'http://127.0.0.1:4173/'
const out=process.env.QA_DIR||'test-results/cad'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const p=await browser.newPage({viewport:{width:1440,height:900},offline:!!process.env.HTML,deviceScaleFactor:Number(process.env.DPR||1)})
p.setDefaultTimeout(15000)
const el=s=>p.locator(s),A=x=>el('[data-e="'+x+'"]').first(),go=x=>A(x).click(),N=x=>el('[data-n="'+x+'"]')
const errors=[],remote=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack.slice(0,300))})
p.on('request',r=>{if(process.env.HTML&&r.url().startsWith('http'))errors.push(r.url().slice(0,160));if(r.url().includes('/api/assistant'))remote.push(r.postData())})
const shot=async(name,sel)=>{await p.waitForTimeout(270);await (sel?el(sel):p).screenshot({path:out+'/'+name+'.png'})}
const input=async(key,value)=>{await N(key).fill(String(value));await N(key).press('Enter');await p.waitForTimeout(120)}
async function hit(u,v){
 const rect=await el('#aStage canvas').boundingBox()
 await p.mouse.click(rect.x+rect.width*u,rect.y+rect.height*v)
 await p.waitForTimeout(120)
}
async function exportFile(name,gates=false,scope='one'){
 await go('save')
 await el('#aScope').selectOption(scope)
 await el('#aInclude').selectOption(gates?'res':'clean')
 const [d]=await Promise.all([p.waitForEvent('download'),go('download')])
 const dest=out+'/'+name+'.stl';await d.saveAs(dest)
 const bytes=await readFile(dest)
 const obj=new STLLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 obj.computeBoundingBox()
 const a=new Vector3(),b=new Vector3(),c=new Vector3(),pos=obj.attributes.position
 let vol=0
 for(let i=0;i<pos.count;i+=3){
  a.fromBufferAttribute(pos,i);b.fromBufferAttribute(pos,i+1);c.fromBufferAttribute(pos,i+2)
  vol+=a.dot(b.cross(c))/6
 }
 const size=obj.boundingBox.getSize(new Vector3()).toArray()
 obj.dispose();return {vol,size,faces:pos.count/3}
}
try{
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:60000});await el('.aNode.selected').waitFor({timeout:60000})
 assert.equal(await el('.aNode').count(),29)
 await shot('work')
 await go('part:2');await input('move1',7.25)
 assert.equal(await N('move1').inputValue(),'7.25')
 await go('part:0');assert.equal(await N('move1').inputValue(),'0')
 await go('part:2')
 await shot('roof')
 await el('#aAsk input').fill('车顶盖板上移 2 mm');await el('#aAsk input').press('Enter')
 await go('applyIntent');assert.equal(await N('move1').inputValue(),'9.25')
 await go('undo');assert.equal(await N('move1').inputValue(),'7.25')
 await el('#aExplode').fill('53');await shot('exploded')
 await el('#aExplode').fill('0')
 await go('undo')
 await go('part:0');await go('solo');await go('top')
 await go('addGate');await hit(.42,.50);await hit(.59,.5)
 console.log('GT gates',await el('.aCount').innerText())
 assert.equal(await el('#aStage .aDot').count(),2)
 await go('heat');await shot('gate')
 await go('measureGates');await el('#aResult').waitFor()
 console.log('GT residue',await el('#aResult').innerText())
 await go('solo')
 for(const id of ['shoulder','hood','frame','shield']){
  await el('#aModel').selectOption(id)
  await p.waitForFunction(id=>location.hash==='#edit/'+id,id)
  const count=await el('.aNode').count()
  assert(count>=4);console.log('loaded',id,count)
  await go('part:1');const dim=Number(await N('size0').inputValue())
  await input('size0',(dim+1.23).toFixed(2))
  const stl=await exportFile(id)
  assert(Math.abs(stl.size[0]-dim-1.23)<.01)
  await go('undo')
 }
 await go('part:0');await go('solo');await go('face');await go('addGate')
 await hit(.46,.53);await hit(.55,.63)
 await input('diam',4)
 await input('height',2)
 await go('heat');await shot('faceheat')
 assert.equal(await el('#aStage .aDot').count(),2)
 const clean=await exportFile('clean'),withG=await exportFile('gates',true)
 console.log({clean,withG});assert(withG.vol>clean.vol&&withG.faces>clean.faces)
 await go('repick');await hit(.48,.68);await go('remove');assert.equal(await el('#aStage .aDot').count(),1)
 await go('heat');await go('remove')
 await go('tab:feature');await go('ft:hole');await input('fh',5);await hit(.49,.58);await shot('drill')
 await go('perform');await el('#aResult').waitFor()
 assert.match(await el('#aResult').innerText(),/变化 -/)
 const cut=await exportFile('cut');assert(cut.vol<clean.vol)
 await go('ft:boss');await hit(.53,.66);await go('perform');await el('#aResult').waitFor()
 assert.match(await el('#aResult').innerText(),/变化 \+/)
 await shot('feature')
 await go('split');await go('slice');await p.waitForFunction(()=>document.querySelectorAll('.aNode').length===6)
 await go('undo')
 assert.equal(await el('.aNode').count(),5)
 if(process.env.CAD_TEST){
  await go('open');await el('#aQuality').selectOption('fine');await el('#aFile').setInputFiles(process.env.CAD_TEST)
  await p.waitForFunction(()=>document.querySelector('#aModel')?.value==='file')
  console.log('imported parts',await el('.aNode').count())
  assert.equal(await el('.aNode').count(),2)
  await go('part:1');await go('face');await go('solo')
  await input('size0',45.15)
  await shot('import')
  await go('addGate')
  for(const [u,v] of [[.49,.47],[.4,.45],[.55,.55],[.48,.65],[.4,.6],[.34,.42],[.61,.35],[.35,.52],[.57,.6],[.45,.4],[.64,.6],[.62,.5],[.42,.57]]){
   await hit(u,v)
   if(await el('#aStage .aDot').count()>=2)break
  }
  console.log('Imported gates',await el('#aStage .aDot').count())
  await go('heat');await shot('importedheat')
  const before=await exportFile('userclean'),after=await exportFile('usergates',true)
  console.log('user model',before,after)
  assert(Math.abs(before.size[0]-45.15)<.002&&after.vol>before.vol)
  if(process.env.LIVE){
   await go('consult')
   await p.waitForFunction(()=>{const s=document.querySelector('#aResult').innerText;return s.length>20&&!s.includes('正在复核')},null,{timeout:50000})
   assert(!remote[0].includes('Prusa')&&!remote[0].includes('.stp'));assert(!/未取得实时/.test(await el('#aResult').innerText()))
   console.log('live response received')
  }
  await go('inspect')
  await el('#viewport canvas').waitFor()
  assert.match(await el('#recover').innerText(),/浇口/)
  await el('#draftAxis').selectOption('+Z');await el('[data-review=report]').click()
  await el('.sheet').waitFor();await shot('report','.sheet');await el('[data-act=close]').click()
  await el('#top .aHeader .btn').click()
  await el('.aNode.selected').waitFor()
  assert.equal(await el('.aNode').count(),2)
  await go('part:1');await go('split');await go('slice')
  await p.waitForFunction(()=>document.querySelectorAll('.aNode').length>2)
  await shot('extsplit')
  await go('open');await el('#aFile').setInputFiles(out+'/clean.stl')
  await p.waitForFunction(()=>document.querySelectorAll('.aNode').length===1)
  await go('split');await go('slice');await p.waitForFunction(()=>document.querySelectorAll('.aNode').length===2)
  await go('open');await el('#aFile').setInputFiles('node_modules/occt-import-js/test/testfiles/cube-10x10mm/Cube 10x10.igs')
  await p.waitForFunction(()=>document.querySelector('#aPosition strong')?.textContent.includes('Cube'))
  await go('face');await go('tab:feature');await hit(.5,.5);await go('perform')
  await p.waitForFunction(()=>document.querySelector('#aResult').innerText.includes('变化'))
  console.log('IGES feature',await el('#aResult').innerText())
 }
 for(const width of [1280,1024,768,390,320]){
  await p.setViewportSize({width,height:860});await p.waitForTimeout(230)
  const scroll=await p.evaluate(()=>document.documentElement.scrollWidth)
  assert(scroll<=width+1,'width '+width+' scroll '+scroll)
  if(width===390)await shot('phone')
 }
 await p.goto(url+'#video')
 await p.waitForFunction(()=>document.querySelector('#movie')?.readyState>=1)
 assert(Math.abs(await el('#movie').evaluate(v=>v.duration)-48)<.2)
 await el('#movie').evaluate(async v=>{v.muted=true;v.currentTime=25;await v.play()})
 await p.waitForFunction(()=>document.querySelector('#movie').currentTime>25.15)
 if(!process.env.LIVE)assert.equal(remote.length,0)
 assert.deepEqual(errors,[])
 console.log('PASS',url.slice(0,90))
}catch(e){await shot('fail');console.log('toast',await el('#toast').innerText());throw e}
finally{await browser.close()}
