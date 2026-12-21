import {createElement,ArrowRight,ArrowUpRight,ArrowLeft,ArrowUp,Box,Layers,CloudUpload,FileText,Printer,Check,ChevronDown,ChevronRight,ScanLine,Menu,X,Expand,Sparkles,Eye,EyeOff,Link2,Plus,Minus,RotateCcw,MousePointer2,Orbit,Download,Info,PanelTop,ClipboardCheck,SlidersHorizontal,View,ShieldCheck,BookOpen,Grid2x2,Play,Move3d,Lightbulb,MessagesSquare} from 'lucide'
import {cases,decision,explain,actionFor} from './cases.js'
const icons={ArrowRight,ArrowUpRight,ArrowLeft,ArrowUp,Box,Layers,CloudUpload,FileText,Printer,Check,ChevronDown,ChevronRight,ScanLine,Menu,X,Expand,Sparkles,Eye,EyeOff,Link2,Plus,Minus,RotateCcw,MousePointer2,Orbit,Download,Info,PanelTop,ClipboardCheck,SlidersHorizontal,View,ShieldCheck,BookOpen,Grid2x2,Play,Move3d,Lightbulb,MessagesSquare}
const ic=(name,size=19)=>createElement(icons[name],{width:size,height:size,'stroke-width':1.8,'aria-hidden':'true'}).outerHTML
const $=q=>document.querySelector(q),app=$('#app'), modal=$('#modal')
const esc=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const btn=(act,html,cls='btn',attrs='')=>`<button class="${cls}" data-act="${act}" ${attrs}>${html}</button>`
const tag=(t,href,cls='')=>`<a class="${cls}" href="${href}">${t}</a>`
const brand=`<a class="brand" href="#home"><img src="./mark.svg" width="34" height="34" alt="">AI Mold Copilot</a>`
const route=id=>'#review/'+id
const guideSteps=[
 ['Box','选择零件','打开一个样例，或在本地预览 STEP、STP 和 STL 文件。'],
 ['ScanLine','标出重点外观面','选择不能有明显接痕的区域，比较两种进胶方案。'],
 ['ClipboardCheck','生成评审单','核对风险位置和待查项，打印或另存为一页 PDF。']
]
const guide=()=>guideSteps.map(([i,h,d],n)=>`<div class="step"><div>${ic(i,25)} <span>0${n+1}</span></div><h3>${h}</h3><p>${d}</p></div>`).join('')
let active=cases[0], focus='A', layer=true, gate=true, tab='both', note='', reader=null, token=0, clearTimer, history=[], report=null
const agentUrl=import.meta.env.VITE_ASSISTANT_URL
const image=p=>'./media/'+p.id+'.webp'
function notify(text){$('#toast').textContent=text;$('#toast').classList.add('visible');clearTimeout(clearTimer);clearTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3200)}
function pop(title,html,wide=false){
 modal.className=wide?'wide':''
 modal.innerHTML=`<div class="modalhead"><strong>${title}</strong>${btn('close',ic('X'),'icon','aria-label="关闭"')}</div>${html}`
 if(!modal.open)modal.showModal()
}
function header(kind){
 $('#top').innerHTML=`<div class="wrap bar">${brand}<nav>
 ${tag('产品功能','#features')+tag('使用说明','#guide')+tag('样例展示','#cases')}
 </nav><div class="right">${tag(ic('CloudUpload')+'导入模型','#model','btn outline desktop')}
 ${kind==='review'?tag('返回首页','#home','btn deep'):tag('进入工作台 '+ic('ArrowUpRight',17),route('gt'),'btn deep')}
 ${btn('menu',ic('Menu'),'icon mobile','aria-label="菜单"')}</div></div>`
}
function home(){
 app.innerHTML=`<section class="hero"><div class="wrap">
 <div class="eyebrow"><span></span>玩具注塑模具设计与仿真助手</div>
 <h1>开模之前，<br>先看清<span>接痕风险</span></h1>
 <p>比较两种进胶方案，让 AI 助手标出需要复核的部位，<br class="desktop">把调整设计的机会留在开模前。</p>
 <div class="actions">${tag('体验车壳评审'+ic('ArrowRight'),route('gt'),'btn mint')+tag(ic('Grid2x2',17)+'浏览样例','#cases','btn glass')}</div>
 <div class="caption">GT 跑车外壳 <i></i> 模具与成型件示意</div>
 </div></section>
 <section class="wrap gallery" id="cases"><div class="sectionhead"><div><h2>样例展示</h2><p>选一个零件，查看进胶位置如何影响外观。</p></div>
 ${tag(ic('CloudUpload',18)+'预览自己的模型','#model','textlink')}</div>
 <div class="tiles">${cases.map((p,i)=>`<a class="tile" href="${route(p.id)}"><div class="pic">
 <img src="${image(p)}" alt="${p.name}"><span>0${i+1}</span></div><div class="tiletext"><h3>${p.name}${ic('ArrowUpRight',18)}</h3><p>${p.type}</p></div></a>`).join('')}</div>
 <p class="small muted">样例中的风险标记为预设示意，供体验评审流程使用。</p></section>
 <section id="features"><div class="wrap features"><div class="featurescopy"><div class="kicker">产品功能</div><h2>开模前多比较一次，<br>试模后少一分返工风险</h2>
 <div id="featurelist">${[['ScanLine','把风险标在零件上','在同一视角下对照方案 A 和 B，点击橙色区域查看可能的熔接痕。'],['Sparkles','让助手解释取舍','选择车门、底沿或两者，查看不同外观要求下的复核建议。'],['FileText','生成可打印的评审单','把进胶条件、风险对比图和工程师备注放在一页，带到试模现场。']].map(([i,h,d])=>`<article>${ic(i,22)}<div><h3>${h}</h3><p>${d}</p></div></article>`).join('')}</div></div>
 <figure><img src="./media/inspection.webp" loading="lazy" alt="质检员检查跑车的车门和底沿"><figcaption>首轮试模 · 外观复核示意</figcaption></figure></div></section>
 <section class="wrap instructions" id="guide"><div class="sectionhead"><h2>三步完成样例评审</h2>${tag('开始评审 '+ic('ArrowRight'),route('gt'),'textlink')}</div>
 <div class="steps">${guide()}</div><details><summary>自选模型可以得到什么结果？${ic('ChevronDown')}</summary><p>自选文件只在本机解析。可以旋转和缩放模型、查看包围盒尺寸、检查材料和工艺资料。当前演示未连接物理求解器，不会为自选模型生成预测图。</p></details>
 <details><summary>AI 助手的判断依据是什么？${ic('ChevronDown')}</summary><p>当前演示使用为五个样例编写的本地规则与工艺问答。橙色表示示意风险区，改变外观要求只会改变评审建议。实际开模需要工艺工程师结合真实计算和试模结果复核。</p></details></section>
 <footer><div class="wrap">${brand}<small>交互演示 · 样例数据仅用于流程说明</small>${tag('返回顶部 '+ic('ArrowUp',16),'#home','textlink')}</div></footer>`
}
function head(t,sub,actions){
 return `<div class="workhead"><div><div class="breadcrumb">${tag('首页','#home')}${ic('ChevronRight',14)}${sub}</div><h1>${t}</h1></div><div class="actions">${actions}</div></div>`
}
function view(p,i,{hideRisk=false,hideGate=false,flat=false}={}){
 let [x,y,h,rot]=p.spot[i], [gx,gy]=p.point[i],key='AB'[i]
 return `<div class="art ${p.id}" data-pic="${key}">
 <img src="${image(p)}" draggable="false" alt="${p.name}方案 ${key}">
 ${hideRisk?'':`<span class="streak" style="left:${x}%;top:${y}%;height:${h}%;transform:translate(-50%,-50%) rotate(${rot}deg)"></span>
 ${flat?'':btn('spot'+key,'','hit',`style="left:${x}%;top:${y}%" aria-label="查看${p.face[i]}风险" title="查看${p.face[i]}风险"`)}`}
 ${hideGate?'':`<span class="gate" style="left:${gx}%;top:${gy}%" title="${p.gate[i]}进胶"></span>`}</div>`
}
function compare(p,d,flat=false){
 return [0,1].map(i=>{let key='AB'[i]
 return `<article class="panel ${p.id==='gt'?'carPanel':''} ${d.chosen===key?'choice':''}" data-case="${key}">
 <div class="ptop"><div><b>${key}</b>${p.gate[i]}进胶</div>${flat?'':btn('zoom'+key,ic('Expand',16),'icon','aria-label="放大方案 '+key+'"')}</div>
 <div class="stage">${view(p,i,{hideRisk:!flat&&!layer,hideGate:!flat&&!gate,flat})}</div>
 <div class="riskcap"><span class="dot"></span>${p.face[i]}${!d.chosen||d.chosen!==key?' · 重点复核':' · 备选位置'}</div></article>`}).join('')
}
function focusbar(){
 return `<div class="focus"><strong>重点外观面</strong>${[...active.face,'两处都要'].map((f,i)=>{let v=['A','B','both'][i];return btn('focus-'+v,(focus===v?ic('Check',15):'')+f,focus===v?'chip on':'chip','aria-pressed="'+(focus===v)+'"')}).join('')}</div>`
}
function review(){
 const p=active,d=decision(p,focus)
 app.innerHTML=`<div class="wrap">
 ${head(p.name,'开模评审',btn('help',ic('BookOpen',17)+'使用说明','btn outline')+btn('share',ic('Link2',17)+'复制链接','btn outline')+btn('report',ic('FileText',18)+'查看评审单','btn deep'))}
 <div class="selectcase"><span>切换零件</span><select aria-label="选择样例" id="caseSelect">${cases.map(t=>`<option value="${t.id}" ${t===p?'selected':''}>${t.name}</option>`).join('')}</select>
 ${cases.map(t=>tag(t.name,route(t.id),'casebtn '+(t===p?'on':''))).join('')}
 ${tag(ic('CloudUpload',17)+'自选文件','#model','textlink')}</div>
 <div class="reviewGrid"><section class="board paper">
 <div class="boardtitle"><div><h2>进胶方案对比</h2><span class="badge">预设示意</span></div><span>ABS 示例材料　/　mm</span></div>
 <div class="toolbar"><div class="toggle">${[['both','对比'],['A','方案 A'],['B','方案 B']].map(([key,name])=>btn('tab-'+key,name,tab===key?'active':'')).join('')}</div>
 <div class="showLayers">${btn('risk',ic(layer?'Eye':'EyeOff',16)+'接痕风险',layer?'enabled':'disabled-layer','aria-pressed="'+layer+'"')+btn('gate',ic(gate?'Eye':'EyeOff',16)+'进胶点',gate?'enabled':'disabled-layer','aria-pressed="'+gate+'"')}</div></div>
 <div class="comp" data-tab="${tab}">${compare(p,d)}</div>
 <div class="legend"><span><i class="dot"></i>潜在熔接痕</span><span><i class="dot blue"></i>候选进胶点</span><span>可点击橙色标记</span></div>
 ${focusbar()}
 <div class="context"><span>${ic('Info',16)}</span><p>${p.path}</p></div>
 </section>
 <aside class="assistant paper"><div class="atitle"><div class="aicon">${ic('Sparkles',21)}</div><h2>评审助手</h2><span>${agentUrl?'联网问答':'本地问答'}</span></div>
 <div class="insight"><h3>${d.title}</h3><p>${d.reason}</p></div>
 <div class="follow"><strong>试模时检查</strong><p>${p.check}</p></div>
 <div id="log" aria-live="polite"></div>
 <div class="questions">${[focus==='both'?'只检查'+p.face[0]:'两处都要检查','还缺哪些参数？','怎么验证？'].map((q,n)=>btn('ask'+n,q,'question')).join('')}</div>
 <form id="ask"><input aria-label="向评审助手提问" maxlength="360" placeholder="询问这个零件的进胶方案…" autocomplete="off"><button aria-label="发送问题">${ic('ArrowUp',18)}</button></form></aside></div>
 <div class="reviewFoot">${ic('ShieldCheck',16)}<span>非工程计算结果。正式开模前，请工程师核实材料牌号、工艺条件和真实仿真结果。</span>
 ${p.id==='shield'?tag('打开盾牌 STEP 示例','#model/example','textlink'):''}</div>
 </div>`
 drawHistory()
}
function drawHistory(){
 if(!$('#log'))return
 $('#log').innerHTML=history.map(([q,a])=>`<div class="user">${esc(q)}</div><p>${esc(a)}</p>`).join('')
 $('#log').scrollTop=$('#log').scrollHeight
}
async function ask(q){
 q=q.trim()
 if(!q)return
 const cmd=actionFor(active,q)
 if(cmd?.report){$('#ask input').value='';document.querySelector('[data-act="report"]').click();return}
 if(cmd?.next){location.hash=route(cmd.next);return}
 if(cmd?.area){
  const next=decision(active,cmd.area)
  if(focus!==cmd.area){
   focus=cmd.area;note='';token++;history=[]
   window.history.replaceState(null,'',route(active.id)+'/'+focus)
  }
  history.push([q,'已将重点外观面设为'+next.area+'。'+next.title+'，评审单已同步。'])
  history=history.slice(-6);redraw();return
 }
 const p=active,d=decision(p,focus), f=focus
 let pair=[q,'正在整理评审资料…']
 history.push(pair);history=history.slice(-6);drawHistory();$('#ask input').value=''
 const req=token
 if(agentUrl){
  try{
   const r=await fetch(agentUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:p.id,focus:f,question:q}),signal:AbortSignal.timeout(30000)})
   const {answer}=await r.json();if(!r.ok||!answer)throw Error()
   pair[1]=answer
  }catch{pair[1]='接口暂时不可用，已切换到本地问答。'+explain(p,f,q)}
 }else pair[1]=explain(p,f,q)
 if(req===token)drawHistory()
}
function reportHTML(){
 let p=active,d=decision(p,focus)
 return `<article class="sheet">
 <div class="rhead">${brand}<span>预设样例 · 非工程计算</span></div>
 <h2>${p.name}开模前评审单</h2><p>样例 0${cases.indexOf(p)+1}　/　版本 01　/　ABS 示例材料</p>
 <h4>重点外观面　${d.area}</h4><div class="comp" data-tab="both">${compare(p,d,true)}</div>
 <div class="legend"><span><i class="dot"></i>潜在熔接痕</span><span><i class="dot blue"></i>候选进胶点</span></div>
 <h3>${d.title}</h3><p>${d.reason}</p>
 <h4>试模复核事项</h4><p>${p.check} 请记录实际位置，并保留同版零件的试模照片。</p>
 <h4>待确认资料</h4><p>材料牌号、模温、熔体温度、注射时间、浇口类型与尺寸。</p>
 <h4>工程师备注</h4><textarea id="note" placeholder="填写本轮复核意见（选填）" rows="2" maxlength="110">${esc(note)}</textarea>
 <div class="sign">复核人 ____________________　　　　试模日期 ____________________</div></article>`
}
function toPrint(){
 const sheet=modal.querySelector('.sheet').cloneNode(true), area=sheet.querySelector('textarea'),n=document.createElement('p')
 n.textContent=note||'—';area.replaceWith(n)
 $('#print').replaceChildren(sheet);window.print()
}

let fileKey=0,fileInfo=null
function model(){
 app.innerHTML=`<div class="wrap">
 ${head('本地模型预览','导入模型',tag('打开车壳评审 '+ic('ArrowRight',16),route('gt'),'btn outline'))}
 <div class="reviewGrid"><section class="paper viewer">
 <div class="boardtitle"><div><h2 id="fileTitle">三维视图</h2></div>${btn('select',ic('CloudUpload',17)+'选择文件','textlink')}</div>
 <input id="input" type="file" accept=".stp,.step,.stl" hidden>
 <div id="viewport"><div id="empty">${ic('Box',46)}<h3>将零件拖到这里</h3><p>STEP、STP 或 STL，单个文件不超过 30 MB</p><div class="actions">${btn('select','选择模型','btn deep')+tag('试用盾牌模型','#model/example','btn outline')}</div></div></div>
 <div class="modelstrip"><span id="dimensions">解析成功后可旋转、缩放和查看尺寸</span><div id="vtools" hidden>${btn('mesh',ic('Grid2x2',16)+'网格','textlink')+btn('reset',ic('RotateCcw',16)+'复位','textlink')}</div></div>
 </section>
 <aside class="paper formpanel"><h2>资料检查</h2><p>补充材料与成型条件，整理待确认项。</p>
 <label>材料类别<select id="mat"><option>ABS</option><option>PP</option><option>PC</option><option>其他</option></select></label>
 <label>材料牌号<input id="grade" placeholder="按原厂材料单填写" maxlength="60"></label>
 <div class="duo"><label>模温（°C）<input id="mold" type="number" placeholder="待确认"></label><label>熔体温度（°C）<input id="melt" type="number" placeholder="待确认"></label></div>
 <label>注射时间（秒）<input id="time" type="number" min="0" step="any" placeholder="待确认"></label>
 <div id="missing"></div>
 ${btn('save',ic('Download',16)+'导出资料清单','btn deep')}</aside></div>
 <div class="reviewFoot">${ic('ShieldCheck',17)} <span>模型只在浏览器内解析，不上传。此处只检查资料是否齐全，不对自选零件生成仿真结果。</span>
 <a class="textlink" href="./shield.step" download>下载盾牌 STEP</a></div></div>`
 let vp=$('.viewer')
 for(const e of ['dragover','dragleave','drop'])vp.addEventListener(e,x=>{
  x.preventDefault();vp.classList.toggle('dragging',e==='dragover')
  if(e==='drop'&&x.dataTransfer.files[0])loadFile(x.dataTransfer.files[0])
 })
 $('#input').onchange=e=>{if(e.target.files[0])loadFile(e.target.files[0]);e.target.value=''}
 $('.formpanel').oninput=checkFields;checkFields()
}
function checkFields(){
 let values=[['零件模型',fileInfo?.name],['模型尺寸',fileInfo?.dims],['材料类别',$('#mat').value],['材料牌号',$('#grade').value.trim()],['模温',$('#mold').value?$('#mold').value+' °C':null],['熔体温度',$('#melt').value?$('#melt').value+' °C':null],['注射时间',Number($('#time').value)>0?$('#time').value+' 秒':null]]
 let missing=values.filter(d=>!d[1]&&d[0]!=='模型尺寸').map(d=>d[0])
 $('#missing').textContent=missing.length?'待补充或检查：'+missing.join('、'):'基本资料已填写。请工程师核对参数是否适用于该材料。'
 return ['AI Mold Copilot  /  开模前资料清单','本地预览，未执行物理求解','',...values.map(d=>d[0]+'　'+(d[1]||'待确认')),'','请确认单位、浇口类型、进胶点及重点外观面。'].join('\n')
}
function clearReader(){reader?.dispose();reader=null;fileInfo=null;fileKey++}
async function loadFile(file){
 clearReader()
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
   if(!/\.(step|stp|stl)$/i.test(file.name))throw Error('请选择 STEP、STP 或 STL 文件')
   if(!file.size||file.size>30*1024**2)throw Error('请选择非空且不超过 30 MB 的文件')
   const {preview}=await import('./viewer.js')
   if(key!==fileKey)return
   let inst=await preview(vp,file,()=>fileKey===key)
   if(key!==fileKey){inst?.dispose();return}
   reader=inst;$('#vtools').hidden=false;$('#dimensions').textContent=inst.dims
   fileInfo={name:file.name,dims:inst.dims}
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
 const [key,id,f]=location.hash.slice(1).split('/')
 token++;clearReader();modal.close();$('#print').replaceChildren()
 history=[];note='';layer=gate=true;tab='both'
 const work=['model','review'].includes(key)
 document.body.className=work?'work':'home'
 header(key);window.scrollTo(0,0)
 if(key==='review'){
  active=cases.find(p=>p.id===id)||cases[0];focus=['A','B','both'].includes(f)?f:'A';review()
 }else if(key==='model'){
  model();if(id==='example')loadFile()
 }else{
  home();if(['cases','guide','features'].includes(key))requestAnimationFrame(()=>document.getElementById(key)?.scrollIntoView())
 }
 document.title=(key==='review'?active.name+'评审':key==='model'?'模型预览':'注塑开模评审助手')+' · AI Mold Copilot'
}
function redraw(){let y=scrollY;review();window.scrollTo(0,y)}
document.addEventListener('click',async e=>{
 const link=e.target.closest('a')
 if(link){modal.close();if(link.hash&&link.hash===location.hash){e.preventDefault();start()}return}
 const b=e.target.closest('[data-act]'),a=b?.dataset.act
 if(!a)return
 if(a==='close'){modal.close();return}
 if(a==='menu')return pop('导航',`<div class="mobilenav">${tag('产品功能','#features')+tag('使用说明','#guide')+tag('样例展示','#cases')+tag('导入模型','#model')+tag('评审工作台',route('gt'))}</div>`)
 if(a==='select')return $('#input').click()
 if(a==='reset')return reader?.reset()
 if(a==='mesh'){const on=reader?.mesh();b.classList.toggle('wire',on);return}
 if(a==='save'){
  const url=URL.createObjectURL(new Blob(['\ufeff'+checkFields()],{type:'text/plain;charset=utf-8'}))
  const download=document.createElement('a');download.href=url;download.download='开模前资料清单.txt';download.click();setTimeout(()=>URL.revokeObjectURL(url),2500);return
 }
 if(a==='help')return pop('使用说明',`<div class="modalbody"><div class="steps">${guide()}</div><p>青色圆点是候选进胶点，橙色标记是潜在接痕。使用图层开关查看原始零件。点击橙色位置打开复核说明。</p><p>助手基于样例和重点外观面给出建议。没有执行真实的物理求解。</p></div>`,true)
 if(a==='report'){
  pop('评审单预览',reportHTML()+`<div class="modalfoot">${btn('print',ic('Printer',17)+'打印 / 另存 PDF','btn deep')}</div>`,true)
  $('#note').oninput=e=>note=e.target.value;return
 }
 if(a==='print')return toPrint()
 if(a==='share'){
  try{await navigator.clipboard.writeText(location.href);notify('已复制当前零件和外观要求的链接')}
  catch{pop('复制当前链接','<div class="modalbody"><input readonly value="'+esc(location.href)+'"></div>');modal.querySelector('input').select()}
  return
 }
 if(a.startsWith('ask'))return ask(b.textContent)
 if(a.startsWith('zoom')||a.startsWith('spot')){
  const i=a.endsWith('A')?0:1
  return pop('方案 '+a.slice(-1)+' · '+active.gate[i]+'进胶',`<div class="modalbody"><div class="zoom">${view(active,i,{flat:true,hideRisk:!layer,hideGate:!gate})}</div><h3>复核位置 · ${active.face[i]}</h3><p>${active.path}${active.check}</p><small>样例示意，未执行物理求解</small></div>`,true)
 }
 if(a.startsWith('focus-')){
  focus=a.slice(6);history=[];note='';token++
  window.history.replaceState(null,'',route(active.id)+'/'+focus)
 }else if(a.startsWith('tab-'))tab=a.slice(4)
 else if(a==='risk')layer=!layer
 else if(a==='gate')gate=!gate
 else return
 redraw()
})
document.addEventListener('submit',e=>{if(e.target.id==='ask'){e.preventDefault();ask($('#ask input').value)}})
document.addEventListener('change',e=>{if(e.target.id==='caseSelect')location.hash=route(e.target.value)})
modal.addEventListener('click',e=>{if(e.target===modal&&e.target.getBoundingClientRect().left>e.clientX)modal.close()})
window.addEventListener('hashchange',start)
window.addEventListener('beforeprint',()=>{if(!$('#print').children.length&&modal.querySelector('.sheet'))$('#print').innerHTML=modal.querySelector('.sheet').outerHTML})
window.addEventListener('afterprint',()=>$('#print').replaceChildren())
start()
