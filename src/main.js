import {createElement,ArrowRight,ArrowUpRight,ArrowLeft,ArrowUp,Box,Layers,CloudUpload,FileText,Printer,Check,ChevronDown,ChevronRight,ScanLine,Menu,X,Expand,Sparkles,Eye,EyeOff,Link2,Plus,Minus,RotateCcw,MousePointer2,Orbit,Download,Info,PanelTop,ClipboardCheck,SlidersHorizontal,View,ShieldCheck,BookOpen,Grid2x2,Play,Move3d,Lightbulb,MessagesSquare} from 'lucide'
import './studio.css'
import {importedReview} from './imported.js'
import './imported.css'
import {revision} from './revision.js'
import './revision.css'
import {editor} from './editor.js'
import './editor.css'
let endRevision
const icons={ArrowRight,ArrowUpRight,ArrowLeft,ArrowUp,Box,Layers,CloudUpload,FileText,Printer,Check,ChevronDown,ChevronRight,ScanLine,Menu,X,Expand,Sparkles,Eye,EyeOff,Link2,Plus,Minus,RotateCcw,MousePointer2,Orbit,Download,Info,PanelTop,ClipboardCheck,SlidersHorizontal,View,ShieldCheck,BookOpen,Grid2x2,Play,Move3d,Lightbulb,MessagesSquare}
const ic=(name,size=19)=>createElement(icons[name],{width:size,height:size,'stroke-width':1.8,'aria-hidden':'true'}).outerHTML
const $=q=>document.querySelector(q),app=$('#app'), modal=$('#modal')
const esc=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const btn=(act,html,cls='btn',attrs='')=>`<button class="${cls}" data-act="${act}" ${attrs}>${html}</button>`
const tag=(t,href,cls='')=>`<a class="${cls}" href="${href}">${t}</a>`
const brand=`<a class="brand" href="#home"><img src="./mark.svg" width="34" height="34" alt="">AI Mold Copilot</a>`
let reader=null,note='',clearTimer,liveModel=null
const local=location.origin==='http://127.0.0.1:8787'
const agentUrl=local?'/api/assistant':''
async function liveAnswer(payload){

 const r=await fetch(agentUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(45000)})
 const {answer,model}=await r.json()
 if(!r.ok||!answer||model!=='qwen4-max')throw Error('no answer')
 return answer
}
const image=p=>'./media/'+p.id+'.webp'
function notify(text){$('#toast').textContent=text;$('#toast').classList.add('visible');clearTimeout(clearTimer);clearTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3200)}
function pop(title,html,wide=false){
 modal.className=wide?'wide':''
 modal.innerHTML=`<div class="modalhead"><strong>${title}</strong>${btn('close',ic('X'),'icon','aria-label="关闭"')}</div>${html}`
 if(!modal.open)modal.showModal()
}
function head(t,sub,actions){
 return `<div class="workhead"><div><div class="breadcrumb">${tag('首页','#home')}${ic('ChevronRight',14)}${sub}</div><h1>${t}</h1></div><div class="actions">${actions}</div></div>`
}
function toPrint(){
 const sheet=modal.querySelector('.sheet').cloneNode(true), area=sheet.querySelector('textarea'),n=document.createElement('p')
 n.textContent=note||'—';area.replaceWith(n)
 $('#print').replaceChildren(sheet);window.print()
}

let fileKey=0,fileInfo=null,custom=null
function model(){
 app.innerHTML=`<div class="wrap" id="custom">
 ${head('工艺评审','评审快照','<div id="fileActions" class="actions" hidden></div>'+tag('返回编辑 '+ic('ArrowRight',16),'#edit/resume','btn outline switchSample'))}
 <div id="recover" class="restoreBanner" hidden></div>
 <div class="reviewGrid"><section class="paper viewer">
 <div class="boardtitle"><div><h2 id="fileTitle">三维视图</h2></div>${btn('select',ic('CloudUpload',17)+'选择文件','textlink')}</div>
 <input id="input" type="file" accept=".stp,.step,.stl,.igs,.iges" hidden>
 <label id="qualityLine">曲面细分<select aria-label="曲面细分" id="quality"><option value="auto">标准</option><option value="fine">精细</option><option value="coarse">快速</option></select>选择后导入 STEP / IGES，STL 保留原网格</label>
 <div id="fileBar" hidden></div>
 <div id="viewport"><div id="empty">${ic('Box',46)}<h3>将零件拖到这里</h3><p>STEP、STP、IGES 或 STL，单个文件不超过 30 MB</p><p>调整尺寸，在三维表面标注进胶点，生成 A/B 评审单</p><div class="actions">${btn('select','选择模型','btn deep')+tag('试用盾牌模型','#model/example','btn outline')}</div></div></div>
 <div class="modelstrip"><span id="dimensions">解析成功后可旋转、缩放和查看尺寸</span><div id="vtools" hidden>${btn('mesh',ic('Grid2x2',16)+'网格','textlink')+btn('reset',ic('RotateCcw',16)+'复位','textlink')}</div></div>
 <div id="pinTray" hidden></div>
 </section>
 <aside class="paper formpanel" id="process"><div id="sizeFields" hidden></div><h2>材料与工艺</h2><p class="beforeLoad">补充材料与成型条件，整理待确认项。</p>
 <label>材料类别<select id="mat"><option>ABS</option><option>PP</option><option>PC</option><option>PC+ABS</option><option>POM</option><option>PA6</option><option>其他</option></select></label>
 <label>材料牌号<input id="grade" placeholder="按原厂材料单填写" maxlength="60"></label>
 <div class="duo"><label>模温（°C）<input id="mold" type="number" placeholder="待确认"></label><label>熔体温度（°C）<input id="melt" type="number" placeholder="待确认"></label></div>
 <div class="duo"><label>注射时间（秒）<input id="time" type="number" min="0.01" step="any" placeholder="待确认"></label><label>名义壁厚（mm）<input id="wall" type="number" min="0.01" step="any" placeholder="仅记录"></label></div>
 <div id="missing"></div>
 ${btn('save',ic('Download',16)+'导出资料清单','btn deep')}</aside></div>
 <div id="assessment" hidden></div>
 <div class="reviewFoot">${ic('ShieldCheck',17)} <span>原始模型只在浏览器内解析。表面标注仅用于方案讨论，未执行模流仿真。</span>
 <a class="textlink" href="./shield.step" download>下载盾牌 STEP</a></div></div>`
 if(location.hash.includes('?setup=')){$('#recover').hidden=false;$('#recover').textContent='此链接包含评审设置。请选择同一份原始模型，核对文件后即可恢复。'}
 let vp=$('.viewer')
 for(const e of ['dragover','dragleave','drop'])vp.addEventListener(e,x=>{
  x.preventDefault();vp.classList.toggle('dragging',e==='dragover')
  if(e==='drop'&&x.dataTransfer.files[0])loadFile(x.dataTransfer.files[0])
 })
 $('#input').onchange=e=>{if(e.target.files[0])loadFile(e.target.files[0]);e.target.value=''}
 $('#process').oninput=checkFields;checkFields()
}
function checkFields(){
 let values=[['零件模型',fileInfo?.name],['模型尺寸',fileInfo?.dims],['材料类别',$('#mat').value],['材料牌号',$('#grade').value.trim()],['模温',$('#mold').value?$('#mold').value+' °C':null],['熔体温度',$('#melt').value?$('#melt').value+' °C':null],['注射时间',Number($('#time').value)>0?$('#time').value+' 秒':null]]
 values.push(['名义壁厚',Number($('#wall').value)>0?$('#wall').value+' mm':null])
 let missing=values.filter(d=>!d[1]&&d[0]!=='模型尺寸').map(d=>d[0])
 $('#missing').textContent=missing.length?'待补充或检查：'+missing.join('、'):'基本资料已填写。请工程师核对参数是否适用于该材料。'
 return ['AI Mold Copilot  /  开模前资料清单','本地预览，未执行物理求解','',...values.map(d=>d[0]+'　'+(d[1]||'待确认')),'','请确认单位、浇口类型、进胶点及重点外观面。'].join('\n')
}
function clearReader(){custom?.destroy();custom=null;reader?.dispose();reader=null;fileInfo=null;fileKey++}
async function loadFile(file){
 const changing=!!custom
 clearReader()
 if(changing){
  for(const key of ['grade','mold','melt','time','wall'])$('#'+key).value=''
  $('#mat').value='ABS'
  $('#recover').hidden=true
 }
 note='';$('#print').replaceChildren()
 $('[data-act=mesh]').classList.remove('wire')
 const key=fileKey,vp=$('#viewport')
 $('#fileTitle').textContent=file?.name||'盾牌示例.step';$('#dimensions').textContent='等待读取';$('#vtools').hidden=true
 vp.innerHTML=`<div class="loading"><div class="spinner"></div>正在本机解析三维几何…</div>`
 checkFields()
 try{
   if(!file){
     const res=await fetch('./shield.step')
    if(!res.ok)throw Error('无法获取示例模型')
    file=new File([await res.blob()],'机甲盾牌示意.step')
   }
   if(!/\.(step|stp|stl|igs|iges)$/i.test(file.name))throw Error('请选择 STEP、STP、IGES、IGS 或 STL 文件')
   if(!file.size||file.size>30*1024**2)throw Error('请选择非空且不超过 30 MB 的文件')
   const {preview}=await import('./viewer.js')
   if(key!==fileKey)return
   const quality=new URLSearchParams(location.hash.split('?')[1]).get('mesh')
   if(['auto','fine','coarse'].includes(quality))$('#quality').value=quality
   let inst=await preview(vp,file,()=>fileKey===key,$('#quality').value)
   if(key!==fileKey){inst?.dispose();return}
   reader=inst;$('#vtools').hidden=false;$('#dimensions').textContent=inst.dims
   if(liveModel?.file===file){
    const n=liveModel.sites.length
    reader.inherited=liveModel.sites.slice(0,2).map(reader.closest)
    $('#recover').hidden=false
    $('#recover').textContent='编辑器净件快照 · '+(n>1?'前两个浇口位置已映射到 A、B 对照。':n?'首个浇口映射到 A，B 为待选位置。':'A、B 为待选位置。')+'此处的点位用于方案比较。要修改实体请返回编辑。'
   }
   fileInfo={name:file.name,dims:inst.dims}
   custom=importedReview({reader,info:fileInfo,local,liveAnswer,checkFields,notify,pop,esc,btn,ic,brand,setNote:v=>note=v,example:!$('#input').files?.length&&location.hash.split('?')[0]==='#model/example'&&file.name==='机甲盾牌示意.step'})
 }catch(e){
   if(key!==fileKey)return
   const msg=/^请|^模型|^浏览器|^无法|^解析/.test(e.message)?e.message:'无法解析文件，请检查格式和几何数据'
   vp.innerHTML=`<div id="empty">${ic('Info',36)}<h3>预览未完成</h3><p>${esc(msg)}</p>
   <div class="actions">${btn('select','重选文件','btn deep')+tag('返回样例','#cases','btn outline')}</div></div>`
   $('#dimensions').textContent='可继续填写资料清单'
   if(file)fileInfo={name:file.name+'（未解析）'}
 }
 checkFields()
}
function start(){
 const [hash,query]=location.hash.slice(1).split('?'),[key,id]=hash.split('/')
 endRevision?.();endRevision=null;clearReader();modal.close();$('#print').replaceChildren()
 note='';window.scrollTo(0,0)
 const inspect=key==='inspect'||(key==='model'&&query?.includes('setup='))
 const isEditor=!inspect&&!['video','revision'].includes(key)
 document.body.className=isEditor?'cadMode':'work'
 $('#top').hidden=isEditor
 $('#top').innerHTML=isEditor?'':`<div class="aHeader">${brand}<div class="aNav"><a href="#edit/resume">模型编辑</a><a href="#revision">改模核对</a><a href="#video">操作视频</a></div>${tag(ic('ArrowLeft',16)+'返回工作台','#edit/resume','btn outline')}</div>`
 if(key==='revision'){
  document.title='改模核对 · AI Mold Copilot'
  endRevision=revision({app,ic,esc,local,liveAnswer,notify})
 }else if(inspect){
  document.title='工艺评审 · AI Mold Copilot';model()
  if(key==='inspect'&&liveModel)loadFile(liveModel.file)
  else if(id==='example')loadFile()
 }else if(key==='video'){
  document.title='操作视频 · AI Mold Copilot'
  app.innerHTML=`<div class="wrap aMovie"><h1>操作视频</h1><video id="movie" controls playsinline preload="metadata" src="./media/tour.mp4"></video></div>`
 }else{
  const route=key==='model'?(id==='example'?'example':'open'):key==='review'||key==='edit'?id:'resume'
  endRevision=editor({app,ic,esc,brand,pop,modal,local,liveAnswer,image,notify,route,query,
   exampleFile:async()=>new File([await (await fetch('./shield.step')).blob()],'机甲盾牌示意.step'),
   inspect:(file,sites)=>{liveModel={file,sites};location.hash='#inspect'}})
 }
}
document.addEventListener('click',e=>{
 const link=e.target.closest('a')
 if(link){modal.close();return}
 const a=e.target.closest('[data-act]')?.dataset.act
 if(a==='close')modal.close()
 if(a==='select')$('#input').click()
 if(a==='reset')reader?.reset()
 if(a==='mesh')e.target.closest('[data-act]').classList.toggle('wire',reader?.mesh())
 if(a==='save'){
  const url=URL.createObjectURL(new Blob(['\ufeff'+checkFields()+(custom?.details()||'')],{type:'text/plain;charset=utf-8'}))
  const download=document.createElement('a');download.href=url;download.download='开模前资料清单.txt';download.click();setTimeout(()=>URL.revokeObjectURL(url),2500)
 }
 if(a==='print')toPrint()
})
modal.addEventListener('click',e=>{if(e.target===modal&&e.target.getBoundingClientRect().left>e.clientX)modal.close()})
window.addEventListener('hashchange',start)
window.addEventListener('beforeprint',()=>{if(!$('#print').children.length&&modal.querySelector('.sheet'))$('#print').innerHTML=modal.querySelector('.sheet').outerHTML})
window.addEventListener('afterprint',()=>$('#print').replaceChildren())
start()
