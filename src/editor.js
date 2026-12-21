import {cases} from './cases.js'
import guides from './guides.json'
import {normalize,fields,decodeParams} from './params.js'
import {sample} from './models.js'
import {viewport} from './assembly-view.js'
import {importParts,resizePart,dims,center,bounds,modify,split,withGates,V,exportStl,round,matrix} from './solid.js'
import {proposal,mm} from './changes.js'
import {Vector3} from 'three'
import {onSurface} from './solid.js'
import {recommend} from './section-plan.js'
const models=new Map()
let last='gt',lastQuality='fine'
const identify=parts=>parts.map((p,i)=>({...p,code:'P'+String(i+1).padStart(2,'0')}))
const fmt=values=>values.map(round).join(' × ')
const title=p=>p.id==='gt'?'GT 跑车':p.name
const ABC='XYZ'
const distance=(a,b)=>V(a).distanceTo(V(b))
const types={boss:'圆形加胶',hole:'圆孔',rib:'矩形加胶',pocket:'矩形凹槽'}
function save(blob,name){
 const a=document.createElement('a'),url=URL.createObjectURL(blob)
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),8000)
}
export function editor({app,ic,esc,brand,pop,modal,local,liveAnswer,image,notify,route,query,inspect,exampleFile}){
 const $=s=>app.querySelector(s),$$=s=>Array.from(app.querySelectorAll(s))
 const B=(act,text,cls='',extra='')=>`<button type="button" data-e="${act}" class="${cls}" ${extra}>${text}</button>`
 const I=(act,icon,label)=>B(act,ic(icon,17),'aIcon',`title="${label}" aria-label="${label}"`)
 const item=(act,text,active)=>B(act,text,active?'chosen':'')
 const viewMark='<div class="aMarks"></div><div class="aLegend" hidden>表面路径估算 <em></em><span>近</span> <b></b></div>'
 let key=['resume','open'].includes(route)?last:route||'gt',s,history=[],future=[],dead=false,busy=false,engine,detail,version=0,task=null,selectedFace=null
 let tab='part',solo=false,wire=false,heat=false,residue=true,explode=0,before=false,pick='',gate=0,scaleAll=false,axis=0,k=50,ft='boss',feature={d:4,h:1.5,w:5},increment=.1,filter='',hint='',gateDefault={d:3,h:1.2}
 const part=()=>s.parts[s.sel]
 let method='manual',count=2,advice=null,labels=false
 const totalGates=()=>s.parts.reduce((n,p)=>n+p.gates.length,0)
 const current=()=>part().gates[gate]
 const ctl=new AbortController(),listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:ctl.signal})
 const on=(type,fn)=>listen(app,type,fn)
 const reference=()=>s.source||'内置模型'
 app.innerHTML=`<div id="assembly">
  <div class="aHeader">${brand}<div class="aNav"><strong>模型编辑</strong><a href="#revision">改模核对</a><a href="#video">操作视频</a></div>
  <div class="aButtons">${B('open',ic('CloudUpload',17)+'导入','btn outline')+B('inspect',ic('ClipboardCheck',16)+'工艺评审','btn outline')+B('save',ic('Download',17)+'导出 STL','btn deep')}</div></div>
  <div class="aMain">
   <aside class="aTree"><div class="aBlock"><h2>模型</h2><select aria-label="切换模型" id="aModel"></select>
    <div class="aCount"></div><div id="aMaster"></div></div>
    <div class="aBranch"><div class="aRow"><h2>零件树</h2><span id="aTotal"></span></div><input aria-label="搜索零件" id="aFilter" placeholder="搜索零件"></div>
    <div class="aNodes"></div>
    <div class="aTreeFoot">${B('unhide',ic('Eye',15)+'全部显示')+B('split',ic('Layers',15)+'分割零件')}</div>
   </aside>
   <section class="aMid">
   <div class="aTopbar"><div>${B('undo',ic('RotateCcw',16)+'撤销','','title="撤销 Ctrl+Z"')+B('redo',ic('RotateCcw',16)+'重做','aMirror','title="重做 Ctrl+Y"')}<i></i>${B('solo',ic('Box',16)+'隔离')+B('before',ic('Layers',16)+'原件')+B('labels','编号')+B('wire',ic('Grid2x2',16)+'网格')}</div><label>分解<input type="range" id="aExplode" min="0" max="100" value="0" aria-label="分解视图"></label></div>
   <div id="aStage">${viewMark}<div id="aPosition"><strong></strong><small></small></div>
    <div class="aView">${B('iso','等轴')+B('face','正视')+B('top','俯视')+B('side','侧视')}</div>
    <div class="aZoom">${I('in','Plus','放大')+I('out','Minus','缩小')+I('fit','Expand','适应窗口')}</div>
    <div id="aTip"></div><div class="aLoading">正在载入模型…</div></div>
   <div class="aMeasure"></div>
   <div id="aAssistant"><div class="aRow"><h2>${ic('Sparkles',17)} 编辑助手</h2><small>${local?'本地指令 · Qwen4 Max':'本地指令'}</small></div>
    <div id="aResult" role="status"></div><div class="aPrompts"></div>
    <form id="aAsk"><input aria-label="编辑指令" maxlength="260" placeholder="输入零件名与操作，例如「车顶盖板上移 2 mm」" required>
     <button aria-label="预览指令">${ic('ArrowUp',18)}</button></form></div>
   </section>
   <aside class="aProps"><div class="aCurrent"></div>
    <div id="aMini">${viewMark}<span>零件视图</span></div>
    <div class="aTabs"></div><div id="aForm"></div>
   </aside>
  </div><input type="file" id="aFile" accept=".step,.stp,.stl,.igs,.iges" hidden>
 </div>`
 const panel=()=>modal.querySelector('.aDialog')
 function dialog(name,content,action){
  pop(name,'<div class="aDialog">'+content+'</div>')
  panel().onclick=e=>{const key=e.target.closest('[data-e]')?.dataset.e;if(key)action(key)}
 }
 function open(){
  dialog('导入模型',`<div class="aDrop">${ic('CloudUpload',30)}<strong>选择文件或将模型拖到工作台</strong><small>STEP / STP / IGES / IGS / STL　·　最大 30 MB</small>
   <label>曲面细分 <select id="aQuality">${[['ultra','展示级'],['fine','精细'],['auto','标准'],['coarse','快速']].map(([v,t])=>`<option value="${v}" ${v===lastQuality?'selected':''}>${t}</option>`).join('')}</select></label>
   <div class="aOp">${B('browse','选择本机文件','btn deep')+B('example','试用 STEP 样件','btn outline')}</div></div>
   <p>模型在浏览器内处理。STL 按毫米读取。重新导入会替换当前外部模型，请先导出需保留的修改。</p>
   <div class="aSample">${cases.map(c=>B('choose:'+c.id,`<img alt="" src="${image(c)}">${title(c)}`)).join('')}</div>`,act=>{
   if(act==='browse'){lastQuality=modal.querySelector('#aQuality').value;$('#aFile').click()}
   else if(act==='example'){modal.close();exampleFile().then(file=>load(file,true))}
   else if(act.startsWith('choose:')){modal.close();selectModel(act.split(':')[1])}
  })
  panel().querySelector('select').onchange=e=>lastQuality=e.target.value
  listen(panel(),'dragover',e=>e.preventDefault())
  listen(panel(),'drop',e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)load(f)})
 }
 function promptExport(){
  const p=part()
  dialog('导出 STL',`<label>范围<select id="aScope"><option value="all">整个模型（${s.parts.length} 件）</option><option value="one">选中零件 · ${esc(p.name)}</option></select></label>
   <label>浇口处理<select id="aInclude"><option value="clean">净件 · 不含浇口残留</option><option value="res" ${totalGates()?'selected':'disabled'}>实体合并浇口残留</option></select></label>
   <p>导出应用过的特征与装配位置，单位 mm。分解和隐藏仅影响视图，整机导出保留所有零件。未确认的预览不导出。</p>
   ${B('download','下载 STL','btn deep')}`,async()=>{
    if(busy)return
    const whole=modal.querySelector('#aScope').value==='all',gates=modal.querySelector('#aInclude').value==='res'
    const list=whole?s.parts:[p]
    if(gates&&!list.some(a=>a.gates.length))return notify('所选范围内没有浇口。')
    await run('生成 STL…',async()=>{
     const blob=await exportStl(list,gates)
     save(blob,(whole?s.name:p.name).replace(/[^\w\u4e00-\u9fa5.-]+/g,'-')+(gates?'-gates':'-clean')+'.stl')
     modal.close();notify('已生成 '+(gates?'含浇口残留的实体':'净件')+' STL。')
    })
   })
 }
 async function run(label,fn){
  if(busy||dead)return
  busy=true;$('.aLoading').textContent=label;$('.aLoading').hidden=false
  try{await fn()}catch(e){if(!dead){const t=e.message||'操作失败';notify(t);if(s){answer(t);paint()}}}
  finally{busy=false;if(!dead){$('.aLoading').hidden=true;if(!s)$('#aTip').textContent='加载未完成，可重新导入模型。'}}
 }
 function resetUI(){
  tab='part';pick='';gate=0;selectedFace=null;before=heat=solo=wire=false;explode=s?.spread||0;$('#aExplode').value=explode;filter='';$('#aFilter').value='';scaleAll=false;task=null;answer('')
  method='manual';advice=null;labels=!!s?.splitCount
 }
 function remember(){models.set(key,{s,history,future});last=key}
 function install(id,state,undo=[],redo=[]){
  if(!state.original){
   const parts=identify(state.parts)
   state={...state,parts,original:parts}
  }
  key=id;s=state;history=undo;future=redo;version++;resetUI();remember()
  $('#aModel').innerHTML=cases.map(c=>`<option value="${c.id}">${title(c)}</option>`).join('')+(models.has('file')?`<option value="file">${esc(models.get('file').s.name)}</option>`:'')
  $('#aModel').value=id
  document.title=s.name+' · AI Mold Copilot'
  refresh(true)
 }
 async function selectModel(id,params){
  if(busy)return
  if(!cases.some(c=>c.id===id)&&!models.has(id))id='gt'
  await run('载入零件…',async()=>{
   const saved=models.get(id)
   if(saved&&!params)install(id,saved.s,saved.history,saved.future)
   else{
    const c=cases.find(c=>c.id===id),spec=params||normalize(c),parts=await sample(id,spec)
    if(!dead)install(id,{parts,sel:0,name:title(c),spec})
   }
   if(!dead)window.history.replaceState(null,'',id==='file'?'#edit/resume':'#edit/'+id)
  })
 }
 async function load(file,demo=false){
  if(busy||!file)return
  modal.close()
  await run('解析实体与零件…',async()=>{
   const parts=await importParts(file,lastQuality,()=>!dead)
   if(!dead){
    const sel=parts.reduce((best,p,i)=>Math.hypot(...dims(p.g))>Math.hypot(...dims(parts[best].g))?i:best,0)
    install('file',{parts,sel,name:file.name,file,demo,source:file.name.split('.').pop().toUpperCase(),quality:lastQuality})
    window.history.replaceState(null,'','#edit/resume');notify('已识别 '+parts.length+' 件，选中零件可自动拆分或手动分割。')
   }
  })
 }
 function answer(text,confirmation=false){
  const dst=$('#aResult')
  dst.textContent=text;dst.hidden=!text
  if(confirmation)dst.insertAdjacentHTML('beforeend','<div>'+B('applyIntent','确认应用','btn deep')+B('cancelIntent','取消','btn outline')+'</div>')
 }
 function commit(next,refit=false){
  if(next===s)return
  history.push(s);future=[];s=next;version++;task=null;advice=null;answer('');selectedFace=null;remember();refresh(refit)
 }
 const replaced=(p,i=s.sel)=>({...s,sel:i,parts:s.parts.map((v,j)=>j===i?p:v)})
 function undo(back){
  const from=back?history:future,to=back?future:history
  if(!from.length)return
  to.push(s);s=from.pop();resetUI();version++;remember();refresh('keep')
  $('.aNode.selected')?.scrollIntoView({block:'nearest'})
 }
 function select(i){
  if(!s.parts[i])return
  before=false;advice=null;s=replaced({...s.parts[i],hidden:false},i);version++;gate=0;selectedFace=null;pick='';task=null;answer('');remember();refresh(solo)
 }
 function tree(){
  const dst=$('.aNodes'),y=dst.scrollTop
  $('#aTotal').textContent=s.parts.length+' 件'
  $('.aCount').textContent=reference()+'　/　'+totalGates()+' 个浇口'
  dst.innerHTML=s.parts.map((p,i)=>!(p.code+' '+p.name).toLowerCase().includes(filter.toLowerCase())?'':`<div class="aNode ${!before&&i===s.sel?'selected':''} ${p.hidden?'isHidden':''}">${B('part:'+i,`<i style="background:${p.color}"></i>${s.source||s.splitCount?'<code>'+p.code+'</code>':''}<span>${esc(p.rootName||p.name)}</span>${p.gates.length?'<b>G'+p.gates.length+'</b>':''}${p.edits.length||p.g!==p.base||[...p.angles,...p.move].some(Boolean)?'<em></em>':''}`,'','title="'+esc(p.name)+'"')+I('eye:'+i,p.hidden?'EyeOff':'Eye',p.hidden?'显示':'隐藏')}</div>`).join('')||'<small>无匹配零件</small>'
  dst.scrollTop=y
  $('#aMaster').innerHTML=s.spec?B('master',ic('SlidersHorizontal',14)+'模型参数','textlink'):`<div class="aSource">${B('original',ic('Box',15)+'原始模型','textlink',before?'aria-pressed="true"':'')}${I('sourceSave','Download','下载原文件')}</div><div class="aOp aStart">${B('auto',ic('Sparkles',14)+'自动拆分','btn deep')+B('manual','手动分割','btn outline')}</div>`
 }
 function number(name,value,key,lo=.01,hi=100000,step=increment){
  return `<label>${name}<input type="number" data-n="${key}" min="${lo}" max="${hi}" step="${step}" value="${round(value)}" aria-label="${name}"></label>`
 }
 const xyz=(kind,values,min,max,unit)=>`<div class="aTriplet">${values.map((v,i)=>number(ABC[i]+' '+unit,v,kind+i,min,max)).join('')}</div>`
 function partForm(p){
  return `<div class="aRow"><h3>尺寸</h3><label><input type="checkbox" id="uniform" ${scaleAll?'checked':''}> 等比</label></div>
   ${xyz('size',dims(p.g),.01,100000,'mm')}<h3>位置偏移</h3>${xyz('move',p.move,-100000,100000,'mm')}
   <h3>旋转</h3>${xyz('angle',p.angles,-360,360,'°')}
   <div class="aRow"><label>微调步长 <select id="aIncrement">${[.01,.1,1,5].map(v=>`<option ${increment===v?'selected':''}>${v}</option>`).join('')}</select></label>${B('restore','重置零件','textlink')}</div>
   <div class="aOp">${B('split',ic('Layers',15)+'分割零件','btn outline')+B('addGate',ic('Plus',15)+'添加浇口','btn deep')}</div>`
 }
 function gateForm(p){
  const a=current()||gateDefault
  return `<div class="aRow"><h3>当前零件 · ${p.gates.length} 个浇口</h3>${B('addGate',ic('Plus',14)+'取点','textlink')}</div>
  <div class="aChips">${p.gates.map((v,i)=>item('dot:'+i,'G'+(i+1),gate===i)).join('')}</div>
  <div class="aPair">${number('直径 mm',a.d,'diam',.01,500)+number('残留高度 mm',a.h,'height',.01,500)}</div>
  ${current()?`<h3>局部坐标 · 吸附最近表面</h3>${xyz('point',a.at,-100000,100000,'mm')}
  <div class="aOp">${B('repick','重新定位','btn outline')+B('remove','删除浇口','btn outline')}</div>`:'<p>点选零件表面，生成圆柱形浇口残留。</p>'}
  <div class="aChoice">${item('residue','浇口残留',residue)+item('heat','路径色图',heat)}</div>
  <p>残留高度用于对比修剪前后的外观。色图按最近浇口沿三角网格边估算距离，灰色区域不连通。未计算注塑流动。</p>
  ${current()?B('measureGates','核算残留体积','btn outline aWide'):''}`
 }
 function splitForm(){
  const tabs=`<div class="aChoice aMethods">${item('auto','自动拆分',method==='auto')+item('manual','手动分割',method==='manual')}</div>`
  if(method==='auto'){
   const a=advice
   return tabs+`<div class="aRow"><h3>目标件数</h3><div class="aChoice">${[2,3,4].map(n=>item('count:'+n,n+' 件',n===count)).join('')}</div></div>
    ${a?`<div class="aPlan"><h3>${esc(a.source)} 推荐</h3><strong>${ABC[a.plan.axis]} 轴　${a.plan.cuts.map(v=>v+'%').join(' / ')}</strong><p>${esc(a.reason)}</p>
    <small>预览切面　${part().code} → ${a.plan.cuts.length+1} 件</small></div>
    ${B('slice','确认拆分为 '+count+' 件','btn deep aWide')}${B('manual','转为手动微调首个切面','textlink')}`:
    B('recommend',ic('Sparkles',16)+(local?'Qwen4 Max 推荐切面':'自动推荐切面'),'btn deep aWide')+
    '<p>'+(local?'仅发送尺寸、截面和体积占比摘要。原文件留在浏览器。':s.demo&&!history.length?'样件可使用 Qwen4 Max 预选的切面。其他文件在浏览器内分析。':'当前在浏览器内按截面几何推荐。本机服务可调用 Qwen4 Max。')+'</p>'}
    <p>仅拆分当前封闭实体，其他零件保持不变。</p>`
  }
  return tabs+`<h3>切面法向</h3><div class="aChoice">${[0,1,2].map(i=>item('axis:'+i,ABC[i],axis===i)).join('')}</div>
  <label>沿局部轴的位置 (%)<input type="range" id="aSection" min="1" max="99" step=".1" value="${k}"></label>
  <div class="aPair">${number('切面位置 %',k,'percent',1,99,.01)+number('距起点 mm',dims(part().g)[axis]*k/100,'station',0,dims(part().g)[axis],.01)}</div>
  ${B('slice','确认分割','btn deep aWide')}`
 }
 function featureForm(){
  if(tab==='split')return splitForm()
  return `<h3>局部特征</h3><div class="aChips">${Object.entries(types).map(([v,t])=>item('ft:'+v,t,v===ft)).join('')}</div>
  <div class="aPair">${number(['pocket','rib'].includes(ft)?'长度 mm':'直径 mm',feature.d,'fd')+number(['hole','pocket'].includes(ft)?'深度 mm':'高度 mm',feature.h,'fh')+(['rib','pocket'].includes(ft)?number('宽度 mm',feature.w,'fw'):'')}</div>
  ${selectedFace?'<h3>局部坐标 · 吸附最近表面</h3>'+xyz('point',selectedFace.at,-100000,100000,'mm'):'<p>在已选零件表面取点，按该处面法向生成特征。</p>'}
  <div class="aOp">${B('anchor',selectedFace?'重选位置':'选取表面','btn outline')+B('perform','应用特征','btn deep',selectedFace?'':'disabled')}</div>
  <p>绿色为加胶预览，橙红色为切除范围。应用后写入零件网格，可撤销。失去支撑面的浇口会被移除。</p>`
 }

 function props(){
  const p=part()
  $('.aProps').classList.toggle('aReadOnly',before)
  $('#aAssistant').hidden=before
  if(before){
   $('.aCurrent').innerHTML='<h2>原始模型</h2><small>只读</small>'
   $('.aTabs').innerHTML=''
   $('#aForm').innerHTML=`<h3>原始装配　${s.original.length} 件</h3><p>当前版本有 ${s.parts.length} 件，已分割 ${s.splitCount||0} 次。原始模型保留导入时的形状与位置。</p>${B('before','返回当前版本','btn deep aWide')+(s.file?B('sourceSave','下载原文件','btn outline aWide'):'')+B('resetAll','恢复到原始模型','textlink',history.length?'':'disabled')}`
   return
  }
  if(!current())gate=0
  $('.aCurrent').innerHTML=`<h2 title="${esc(p.name)}">${esc(p.rootName||p.name)}</h2><small>${p.code}　${s.sel+1} / ${s.parts.length}</small>`
  $('.aTabs').innerHTML=[['part','变换'],['feature','特征'],['gate','浇口'],['split','分割']].map(([v,t])=>item('tab:'+v,t,v===tab)).join('')
  $('#aForm').innerHTML=(tab==='part'?partForm(p):tab==='gate'?gateForm(p):featureForm())+(p.edits.length?`<div class="aHistory"><h3>已应用</h3>${p.edits.map(x=>'<small>'+esc(x)+'</small>').join('')}</div>`:'')
  $('.aPrompts').innerHTML=[tab==='gate'&&current()?'直径改为 2.5 mm':'X 增加 1 mm',tab==='split'?'沿 Y 轴分割':'上移 2 mm','查看浇口'].map(t=>B('intent',t)).join('')+(local?B('consult','Qwen4 Max 复核','', 'title="发送当前零件尺寸、操作次数和浇口尺寸"'):guides[key]?B('checks','试模检查项'):'')
  $('#aAsk input').placeholder='例如「'+p.name+'上移 2 mm」'
 }
 function paint(fit=false,preview=s){
  if(before)preview={...s,sel:0,parts:s.original}
  const p=preview.parts[preview.sel]
  const plane=tab!=='split'||before?null:method==='manual'?{axis,cuts:[k]}:advice?.plan
  const o={solo:solo&&!before,wire,labels:labels&&!before&&!pick&&!heat,before,heat:heat&&!before,residue,explode:before?0:explode,pick:before?'':pick,gate,plane,probe:!before&&tab==='feature'&&selectedFace?{...feature,...selectedFace,type:ft}:null}
  try{engine.render(preview,o)}catch(e){heat=false;notify(e.message);engine.render(preview,{...o,heat:false})}
  if(fit)engine.fit(fit===true?'iso':fit)
  detail?.render({parts:before?s.original:[p],sel:0},{...o,labels:false,explode:0,heat:false,pick:false})
  detail?.fit('iso')
  const span=bounds(preview.parts).getSize(new Vector3()).toArray()
  $('.aMeasure').innerHTML=`<span>${before?'原件':'整机'}　<b>${fmt(span)}</b> mm</span><span>${before?'原始装配 '+s.original.length+' 件':'选中　<b>'+fmt(dims(p.g))+'</b> mm'}</span>`
  $('#aPosition strong').textContent=preview.name
  $('#aPosition small').textContent=before?'原始模型　/　只读':(solo?'隔离视图':explode?'分解视图':'装配视图')+'　/　'+p.code+' · '+(p.rootName||p.name)
  $('#aTip').textContent=pick?({new:'在模型表面点击添加浇口 · Esc 结束',move:'在当前零件表面重新取点',feature:'点击当前零件表面放置特征'})[pick]:'单击选件　·　拖动旋转　·　滚轮缩放'
  if(before)$('#aTip').textContent='原件只读　·　点击「原件」返回编辑'
  else if(plane)$('#aTip').textContent='切面预览　/　'+ABC[plane.axis]+' 轴　'+plane.cuts.map(x=>x+'%').join('　')
  else if(s.splitCount&&!pick)$('#aTip').textContent='已分割 '+s.splitCount+' 次　·　'+(o.labels?'点击编号选件':'点击模型选件')
  $('#aTip').classList.toggle('live',!!pick)
  for(const [action,chosen] of Object.entries({solo,before,wire,labels}))$('[data-e='+action+']').classList.toggle('chosen',chosen)
  for(const a of ['solo','labels','save','inspect'])$('[data-e='+a+']').disabled=before
  $('#aExplode').disabled=solo||before
  $('[data-e=undo]').disabled=!history.length;$('[data-e=redo]').disabled=!future.length
 }
 function refresh(fit=false){
  if(!s||dead)return
  tree();props();paint(fit)
 }
 function mode(x){
  if(before){before=false;tree()}
  tab=x;pick=x==='gate'&&!current()?'new':x==='feature'?'feature':'';selectedFace=null
  if(x==='split')heat=false
  if(tab==='gate')residue=true
  props();paint(x==='split'?'keep':false)
 }
 function hit({i,at,normal}){
  if(busy||before)return
  if(!pick){select(i);$('.aNode.selected')?.scrollIntoView({block:'nearest'});return}
  if(i!==s.sel&&pick!=='new')return notify('请点选当前零件，或先隔离它。')
  if(pick==='feature'){selectedFace={at,normal};pick='';props();paint();return}
  const p=s.parts[i],a={type:'gate',at,normal,...gateDefault}
  const gates=p.gates.slice()
  if(pick==='move'){gates[gate]={...current(),at,normal};pick=''}
  else{
   if(gates.length>=12)return notify('当前零件最多支持 12 个浇口。')
   if(gates.some(g=>distance(g.at,at)<.01))return notify('该位置已有浇口。')
   gate=gates.length;gates.push(a)
  }
  residue=true;tab='gate';commit(replaced({...p,gates},i))
 }
 function change(p,key,v){
  const m=key.match(/^(size|move|angle)(\d)$/)
  if(m){
   const i=+m[2],type=m[1]
   if(type==='size')return resizePart(p,i,v,scaleAll)
   if((type==='angle'&&Math.abs(v)>360)||Math.abs(v)>100000)throw Error('数值超出编辑范围。')
   const field=type==='angle'?'angles':'move'
   const vec=p[field].slice();vec[i]=v;return {...p,[field]:vec}
  }
  if(key==='diam'||key==='height'){
   if(v<.01||v>500)throw Error('浇口尺寸应为 0.01 到 500 mm。')
   const prop=key==='diam'?'d':'h'
   return {...p,gates:p.gates.map((f,i)=>i===gate?{...f,[prop]:v}:f)}
  }
  return p
 }
 function numeric(x,final){
  const v=x.valueAsNumber,key=x.dataset.n
  if(!x.value||!Number.isFinite(v)||v<+x.min||v>+x.max){
   if(final){notify('输入范围为 '+x.min+' 至 '+x.max);props();paint()}
   return
  }
  if(key==='percent'||key==='station'){
   const length=dims(part().g)[axis]
   const pct=key==='percent'?v:v/length*100
   if(pct<1||pct>99){if(final){notify('切面应位于长度的 1% 至 99% 之间。');props();paint()}return}
   k=round(pct);$('#aSection').value=k
   if(key==='station')$('[data-n=percent]').value=k
   else $('[data-n=station]').value=round(k*length/100)
   paint();return
  }
  if(key.startsWith('point')){
   if(!final)return
   const pt=(tab==='gate'?current():selectedFace).at.slice()
   pt[Number(key.at(-1))]=v
   const q=onSurface(part().g,pt)
   if(tab==='gate'){pick='move';hit({...q,i:s.sel})}
   else{selectedFace=q;props();paint()}
   return
  }
  if(/^f[dwh]$/.test(key)){feature[key[1]]=v;paint();return}
  if(key==='diam'||key==='height'){
   if(final)gateDefault[key==='diam'?'d':'h']=v
   if(!current())return
  }
  try{
   const next=replaced(change(part(),key,v))
   if(final)commit(next)
   else paint(false,next)
  }catch(e){if(final){notify(e.message);props();paint()}}
 }
 function master(){
  const model=cases.find(c=>c.id===key),spec=fields(key)
  if(!model)return
  dialog('模型参数 · '+s.name,['size','detail','feature','wall'].map(k=>{
   const [name,min,max,,step]=spec[k]
   return `<label>${name} (${key==='hood'&&k==='feature'?'排':'mm'})<input type="number" data-source="${k}" min="${min}" max="${max}" step="${step}" value="${s.spec[k]}" required></label>`
  }).join('')+'<p>重建会替换此样例的零件和浇口，保留上一步供撤销。</p>'+B('rebuild','重建模型','btn deep'),()=>{
   const params={...s.spec}
   for(const field of modal.querySelectorAll('[data-source]')){
    if(!field.reportValidity())return
    params[field.dataset.source]=field.valueAsNumber
   }
   modal.close();run('正在重建…',async()=>{
    const parts=await sample(key,params)
    if(!dead){resetUI();explode=0;labels=false;$('#aExplode').value=0;commit({...s,parts:identify(parts),sel:0,spec:params,splitCount:0,spread:0},true)}
   })
  })
 }
 function intent(q){
  task=null
  let text=q.normalize('NFKC').replace(/\s+/g,'').replace(/[。！!]$/,'').replace(/^(请)?(帮我)?(将|把)?/,'')
  if(/^(查看|打开|检查)(浇口|进胶点)$/.test(text)){mode('gate');return answer('当前零件有 '+part().gates.length+' 个浇口。可在表面取点。')}
  const name=s.parts.flatMap((p,i)=>[[p.name.normalize('NFKC'),i],[p.code,i]]).sort((a,b)=>b[0].length-a[0].length).find(([name])=>text.toUpperCase().startsWith(name.replace(/\s+/g,'').toUpperCase()))
  const index=name?name[1]:s.sel,p=s.parts[index]
  if(name)text=text.slice(name[0].replace(/\s+/g,'').length)
  if(!text&&name){select(index);return}
  if(/^沿[xyz]轴分割$/i.test(text)){axis=ABC.indexOf(text[1].toUpperCase());select(index);method='manual';mode('split');return answer('已展示切面。请核对切面位置后确认分割。')}
  const splitIntent=text.match(/^自动(?:拆分|分割)(?:成|为)?([234])?(?:份|件|块)?$/)
  if(splitIntent){select(index);count=Number(splitIntent[1]||2);method='auto';mode('split');return answer('已设置自动拆分为 '+count+' 件。请点击推荐切面，预览后确认。')}
  const dir=text.match(/^(向)?(上|下|左|右|前|后)移(?:动)?(\d+(\.\d+)?)(mm|毫米)?$/i)
  const spin=text.match(/^(沿|绕)?([XYZ])轴?旋转(-?\d+(?:\.\d+)?)(°|度)?$/i)
  let edited={...p,hidden:false},lines=[]
  try{
   if(dir||spin){
    const i=spin?ABC.indexOf(spin[2].toUpperCase()):Math.floor('左右下上后前'.indexOf(dir[2])/2)
    const v=spin?p.angles[i]+Number(spin[3]):p.move[i]+(/下|左|后/.test(dir[2])?-1:1)*Number(dir[3])
    if(!Number.isFinite(v))throw Error('数值无效。')
    edited=change(edited,(spin?'angle':'move')+i,v)
    lines.push(ABC[i]+(spin?' 旋转至 ':' 偏移至 ')+round(v)+(spin?'°':' mm'))
   }else{
    const defs={x:{aliases:['x','x轴','长度'],units:mm},y:{aliases:['y','y轴','高度'],units:mm},z:{aliases:['z','z轴','宽度'],units:mm}}
    const prev=Object.fromEntries(dims(p.g).map((n,i)=>['xyz'[i],round(n)]))
    if(index===s.sel&&current()){
     defs.diam={aliases:['直径','浇口直径'],units:mm};prev.diam=current().d
     defs.height={aliases:['残留高度'],units:mm};prev.height=current().h
    }
    const plan=proposal(text,defs,prev)
    if(!plan)throw Error('支持选择零件、调整尺寸、移动、旋转和修改浇口。请用明确数值，例如“X 增加 1 mm”。')
    if(scaleAll&&Object.keys(plan).filter(k=>k.length===1&&prev[k]!==plan[k]).length>1)throw Error('多轴分别调节前，请取消等比。')
    for(const k of Object.keys(plan)){
     if(prev[k]===plan[k])continue
     const i='xyz'.indexOf(k)
     edited=change(edited,i>=0?'size'+i:k,plan[k])
     lines.push((i>=0?k.toUpperCase():k==='diam'?'直径':'残留高度')+' '+prev[k]+' → '+plan[k]+' mm')
    }
   }
   if(!lines.length)return answer('当前已是指定参数。')
   task=replaced(edited,index)
   answer(p.name+'　'+lines.join('，')+(scaleAll&&!dir&&!spin?' · 等比':''),true)
  }catch(e){answer(e.message)}
 }
 async function consult(){
  const rev=version,p=part()
  task=null;answer('Qwen4 Max 正在复核零件尺寸和浇口摘要…')
  try{
   const val=await liveAnswer({id:'assembly',info:{size:dims(p.g).map(round),gates:p.gates.map(a=>[a.d,a.h]),ops:p.edits.length},question:'请仅依据当前零件的长宽高、局部编辑数量和浇口直径与残留高度，列出两项人工复查重点。不得预测真实流动和缺陷。'})
   if(!dead&&version===rev)answer(val)
  }catch{if(!dead&&version===rev)answer('未取得实时建议。零件编辑和导出仍可使用。')}
 }

 async function execute(act,b){
  const [cmd,arg]=act.split(':')
  if(cmd==='open'){open();return}
  if(!s||busy)return
  const p=part()
  switch(cmd){
   case 'save':return promptExport()
   case 'master':return master()
   case 'inspect':return run('同步已编辑模型…',async()=>{
    const list=s.parts.filter(p=>!p.hidden)
    const blob=await exportStl(list)
    const sites=list.flatMap(p=>p.gates.map(a=>V(a.at).applyMatrix4(matrix(p)).toArray()))
    if(!dead)inspect(new File([blob],s.name+'-review.stl'),sites)
   })
   case 'part':select(+arg);break
   case 'eye':{
    const i=+arg,parts=s.parts.slice()
    if(!parts[i].hidden&&parts.filter(p=>!p.hidden).length===1)return notify('至少保留一个可见零件。')
    parts[i]={...parts[i],hidden:!parts[i].hidden}
    s={...s,parts};select(parts[s.sel].hidden?parts.findIndex(a=>!a.hidden):s.sel);break
   }
   case 'unhide':solo=false;s={...s,parts:s.parts.map(p=>({...p,hidden:false}))};remember();refresh('keep');break
   case 'undo':case 'redo':undo(cmd==='undo');break
   case 'solo':solo=!solo;paint('keep');break
   case 'wire':wire=!wire;paint();break
   case 'original':case 'before':before=!before;pick='';wire=false;refresh('keep');break
   case 'sourceSave':if(s.file)save(s.file,s.file.name);break
   case 'resetAll':{
    resetUI();explode=0;labels=false;$('#aExplode').value=0
    const initial=history[0]||s
    commit({...initial,parts:s.original,splitCount:0,spread:0},'keep');break
   }
   case 'labels':labels=!labels;paint();break
   case 'fit':engine.fit('keep');break
   case 'in':case 'out':engine.zoom(cmd==='in'?.8:1.25);break
   case 'iso':case 'face':case 'top':case 'side':engine.fit(cmd);break
   case 'manual':case 'auto':case 'split':
    if(cmd==='manual'&&advice){axis=advice.plan.axis;k=advice.plan.cuts[0]}
    method=cmd==='auto'?'auto':'manual';advice=null
    mode('split');$('.aProps').scrollTop=0
    if(innerWidth<=945)$('#aForm').scrollIntoView({block:'nearest'})
    break
   case 'count':count=+arg;advice=null;props();paint();break
   case 'recommend':return run(local?'分析截面，等待 Qwen4 Max 选取切面…':'正在分析截面…',async()=>{
    const rev=version
    const a=await recommend(p,count,liveAnswer,local,s.demo&&!history.length)
    if(dead||version!==rev)return
    advice=a;props();paint('keep')
   })
   case 'tab':mode(arg);break
   case 'restore':commit(replaced({...p,g:p.base,move:[0,0,0],angles:[0,0,0],gates:[],edits:[]}),true);break
   case 'axis':axis=+arg;props();paint();break
   case 'slice':return run('沿切面分割…',async()=>{
    const plan=method==='auto'?advice?.plan:{axis,cuts:[k]}
    if(!plan)return
    const halves=await split(p,plan.axis,plan.cuts)
    if(dead)return
    const parts=s.parts.slice()
    const available=['#067f83','#3e74bb','#7e5db4','#bf4864','#63a33b','#326179','#bc9958','#6f81ad','#0385bb'].filter(c=>!s.parts.some(a=>a!==p&&a.color===c))
    for(const [i,a] of halves.entries())a.color=available[i]||a.color
    parts.splice(s.sel,1,...halves)
    const source=method==='auto'?advice.source:'手动分割'
    tab='part';explode=58;solo=false;labels=true;heat=false;method='manual';pick='';gate=0
    $('#aExplode').value=explode;filter='';$('#aFilter').value=''
    commit({...s,parts,splitCount:(s.splitCount||0)+1,spread:explode},'keep')
    $('.aNode.selected')?.scrollIntoView({block:'nearest'})
    notify(source+'　'+p.code+' → '+halves.map(p=>p.code).join('、'))
   })
   case 'ft':ft=arg;pick='feature';props();paint();break
   case 'anchor':pick='feature';paint();break
   case 'perform':if(selectedFace)return run('更新零件实体…',async()=>{
    const f={...feature,...selectedFace,type:ft}
    const r=await modify(p,[f])
    if(dead)return
    const edit=types[ft]+'　'+f.d+' × '+(['rib','pocket'].includes(ft)?f.w+' × ':'')+f.h+' mm'
    const gates=p.gates.flatMap(a=>{const q=onSurface(r.g,a.at);return distance(q.at,a.at)<.001?[{...a,...q}]:[]})
    pick='feature';commit(replaced({...p,g:r.g,edits:[...p.edits,edit],gates}))
    answer('实体体积变化 '+(r.volume>0?'+':'')+round(r.volume)+' mm³。'+(p.gates.length>gates.length?'已移除失去支撑面的浇口，请重新选点。':''))
   });break
   case 'dot':gate=+arg;pick='';props();paint();break
   case 'addGate':tab='gate';selectedFace=null;residue=true;pick='new';props();paint();break
   case 'repick':residue=true;pick='move';paint();break
   case 'remove':pick='';commit(replaced({...p,gates:p.gates.filter((_,i)=>i!==gate)}));break
   case 'residue':residue=!residue;props();paint();break
   case 'heat':if(!p.gates.length)return notify('先在零件表面添加浇口。');heat=!heat;paint();props();break
   case 'measureGates':return run('计算浇口并集…',async()=>{
    const x=await withGates(p)
    if(!dead)answer(p.name+' · '+p.gates.length+' 个浇口合并后的新增体积 '+round(x.volume)+' mm³。')
   })
   case 'intent':return intent(b.textContent)
   case 'applyIntent':if(task){const next=task;pick='';commit(next,'keep');answer('已更新 '+part().name+'，可撤销。')}break
   case 'cancelIntent':task=null;answer('已取消修改。');break
   case 'consult':return consult()
   case 'checks':task=null;return answer('Qwen4 Max · 样例试模检查项　'+guides[key].review)
  }
 }
 let drag=null
 on('pointerdown',e=>{
  const mark=e.target.closest('#aStage [data-dot]')
  if(!mark||busy||e.button!==0)return
  const [index,j]=mark.dataset.dot.split(':').map(Number)
  drag={index,j,start:[e.clientX,e.clientY]};$('#aStage').setPointerCapture(e.pointerId)
 })
 on('pointermove',e=>{
  if(!drag)return
  const target=engine.hit(e)
  if(target?.i!==drag.index)return
  const p=s.parts[drag.index],gates=p.gates.slice()
  gates[drag.j]={...gates[drag.j],at:target.at,normal:target.normal}
  drag.next=replaced({...p,gates},drag.index);paint(false,drag.next)
 })
 on('pointercancel',()=>{if(drag){drag=null;paint()}})
 on('pointerup',e=>{
  if(!drag)return
  const {index,j,next,start}=drag;drag=null
  gate=j;tab='gate';pick=''
  if(next&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>3&&engine.hit(e)?.i===index)commit(next)
  else{select(index);gate=j;pick='move';props();paint()}
 })
 on('click',e=>{
  const dot=e.target.closest('[data-dot]')
  if(dot){
   const [i,j]=dot.dataset.dot.split(':').map(Number)
   if(s.sel!==i)select(i)
   gate=j;tab='gate';pick='move';props();paint();return
  }
  const b=e.target.closest('[data-e]');if(b)execute(b.dataset.e,b)
 })
 on('submit',e=>{e.preventDefault();if(s&&!busy&&e.target.id==='aAsk'){intent($('#aAsk input').value);$('#aAsk input').value=''}})
 on('input',e=>{
  const x=e.target
  if(!s||busy)return
  if(x.id==='aFilter'){filter=x.value;tree()}
  if(x.dataset.n)numeric(x,false)
  if(x.id==='aExplode'){explode=+x.value;paint('keep')}
  if(x.id==='aSection'){k=+x.value;$('[data-n=percent]').value=k;$('[data-n=station]').value=round(k*dims(part().g)[axis]/100);paint()}
 })
 on('change',e=>{
  const x=e.target
  if(x.id==='aFile'){load(x.files[0]);x.value='';return}
  if(busy)return
  if(x.id==='aModel')selectModel(x.value)
  if(x.id==='aIncrement'){increment=+x.value;props()}
  if(x.id==='uniform')scaleAll=x.checked
  if(x.dataset.n)numeric(x,true)
 })
 for(const name of ['dragover','drop'])on(name,e=>{e.preventDefault();if(name==='drop')load(e.dataTransfer.files[0])})
 listen(window,'keydown',e=>{
  if(dead||modal.open||busy||!s)return
  if(e.target.matches('input:not([type=range]):not([type=checkbox]),textarea')){
   if(e.target.dataset.n&&e.key==='Enter')e.target.blur()
   return
  }
  if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();undo(e.key.toLowerCase()==='z'&&!e.shiftKey)}
  if(e.key==='Escape'){pick='';selectedFace=null;props();paint()}
 })
 try{
  engine=viewport($('#aStage'),{pick:hit,miss:()=>notify('请点击当前可见的实体表面。')})
  detail=viewport($('#aMini'),{pick:()=>{},miss:()=>{}})
  if(route==='example')exampleFile().then(file=>load(file,true))
  else{
   const chosen=cases.find(p=>p.id===key)
   selectModel(key,query&&chosen?decodeParams(chosen,query):null).then(()=>{if(!dead&&route==='open')open()})
  }
 }catch(e){$('.aLoading').textContent='需要启用 WebGL 2 才能显示三维模型。'}
 return ()=>{dead=true;ctl.abort();engine?.dispose();detail?.dispose()}
}
