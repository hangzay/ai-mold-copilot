import {proposal,confirmChanges,mm} from './changes.js'
const fields=['mat','grade','mold','melt','time','wall']
const pinLabels={A:'进胶 A',B:'进胶 B',F1:'重点 1',F2:'重点 2',RA:'接痕 A',RB:'接痕 B'}
const modes={all:'三维',both:'对比',A:'方案 A',B:'方案 B'}
const baseKeys=['A','B','F1','F2']
const round=n=>+n.toFixed(3)
function saveFile(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),4500)
}
function encode(data){
 const bytes=new TextEncoder().encode(JSON.stringify(data))
 return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
function decode(text){
 if(!text||text.length>6000)throw Error()
 return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),s=>s.charCodeAt(0))))
}

export function importedReview({reader,info,local,liveAnswer,checkFields,notify,pop,esc,btn,ic,brand,setNote,example}){
 const $=s=>document.querySelector(s),app=$('#custom')
 const controller=new AbortController(),signal=controller.signal
 const on=(el,name,fn)=>el.addEventListener(name,fn,{signal})
 const make=(action,label,cls='',extra='')=>`<button type="button" class="${cls}" data-review="${action}" ${extra}>${label}</button>`
 const spotNames=()=>[$('#name1').value.trim()||'重点 1',$('#name2').value.trim()||'重点 2']
 const initial=reader.seed()
 reader.inherited?.forEach((q,i)=>{if(reader.valid(q))initial['AB'[i]]=q})
 const cfg={view:'all',tool:'',ratios:[1,1,1],points:{...initial},layers:{gates:true,focus:true,risks:true}}
 let selected='both',edited=new Set(),note='',answer='',revision=0,turns=[],pending=0
 reader.inherited?.forEach((q,i)=>{if(reader.valid(q))edited.add('AB'[i])})
 const blocks=['fileActions','fileBar','pinTray','sizeFields','assessment']
 const fill=(id,html)=>{const el=$('#'+id);el.innerHTML=html;el.hidden=false}
 app.classList.add('hasPart')
 fill('fileActions',make('help',ic('BookOpen',16)+'说明','btn outline')+make('share',ic('Link2',16)+'复制链接','btn outline')+make('report',ic('FileText',17)+'查看评审单','btn deep'))
 fill('fileBar',`<div class="fileTools"><div class="toggle">${Object.entries(modes).map(([k,label])=>make('view-'+k,label)).join('')}</div>
 <div class="fileLayers">${[['gates','进胶点'],['focus','重点位'],['risks','手标接痕']].map(([k,label])=>make('show-'+k,ic('Eye',15)+label)).join('')}</div></div>`)
 fill('pinTray',`<div class="pinTools">${Object.keys(pinLabels).map(k=>make('pin-'+k,'<i></i>'+pinLabels[k],'pinKey','data-pin-key="'+k+'"')).join('')}
 ${make('confirm','确认当前点位','linkSmall')+make('clearMarks','清除接痕','linkSmall')}</div>
 <div id="pinHint" role="status"></div>
 <div class="priorities"><strong>重点外观面</strong><div class="priorityBtns">${[['1','只看 1'],['2','只看 2'],['both','两处都看']].map(([i,label])=>make('focus-'+i,label,'chip')).join('')}</div>
 <label>1<input id="name1" aria-label="重点 1 名称" placeholder="命名重点 1" maxlength="18"></label>
 <label>2<input id="name2" aria-label="重点 2 名称" placeholder="命名重点 2" maxlength="18"></label></div>`)
 fill('sizeFields',`<div class="dimensionTitle"><h2>调整模型</h2>${make('restore',ic('RotateCcw',14)+'恢复默认','textlink')}</div>
 <div class="axisFields">${reader.source.map((v,i)=>`<label>${'XYZ'[i]} (mm)<input type="number" step="any" data-axis="${i}" value="${round(v)}" ${v<=0?'disabled':''}></label>`).join('')}</div>
 <div class="scaleRow"><label><input type="checkbox" id="lockAxes" checked> 等比缩放</label><output id="percent"></output></div>
 <input type="range" id="sizeRatio" aria-label="整体缩放百分比" min="25" max="250" value="100" step="1">
 <div class="stlRow"><small>壁厚仅作工艺记录</small>${make('export',ic('Download',15)+'导出 STL','textlink')}</div>
 <div class="draftTools"><strong>拔模角初筛</strong><div><label>开模方向<select id="draftAxis"><option value="">关闭</option>${['+Z','-Z','+Y','-Y','+X','-X'].map(x=>'<option>'+x+'</option>').join('')}</select></label>
 <label>角度阈值 (°)<input id="draftAngle" type="number" step="0.1" min="0.1" max="30" value="2"></label></div>
 <div id="draftKey" hidden><b>正向</b><b>低角度</b><b>反向</b></div><small id="draftSummary"></small><small>按面法向着色，反向面需人工核对倒扣。</small></div>`)
 let prevScale=''
 function screenDraft(){
  const axis=$('#draftAxis').value,angle=$('#draftAngle')
  if(!angle.value||!angle.validity.valid)angle.value=2
  $('#draftKey').hidden=!axis
  $('#draftSummary').textContent=reader.draft(axis,+angle.value)
  prevScale=String(cfg.ratios)
 }
 on($('#draftAxis'),'change',screenDraft);on($('#draftAngle'),'change',screenDraft)
 $('#wall').parentElement.parentElement.insertAdjacentHTML('afterend',`<details id="materialLibrary"><summary>材料记录与缩水预估</summary>
 <p>按牌号和工艺保存到当前浏览器。请先核实材料数据，默认不预设收缩率。</p>
 <label>线收缩率 (%)<input id="shrinkage" type="number" min="0" max="10" step=".001" placeholder="按材料单填写"></label>
 <small>输入范围 0 至 10%，以模腔尺寸为基准。按原件尺寸 ÷ (1 − 收缩率) 估算等向补偿。</small>
 <p id="allowance"></p>${make('compensate','预览补偿尺寸','textlink')}
 <label>保存的工艺记录<select id="processList"></select></label>
 <div>${make('saveGrade','保存当前','textlink')+make('loadGrade','载入','textlink')+make('deleteGrade','移除','textlink')}</div></details>`)
 const storeKey='mold-grade-v1'
 let saved=[]
 function options(){
  const valid=x=>Array.isArray(x)&&x.length===7&&x.every(v=>typeof v==='string'&&v.length<=60)
  try{saved=JSON.parse(localStorage.getItem(storeKey)||'[]').filter(valid).slice(0,50)}catch{saved=[]}
  $('#processList').innerHTML=saved.length?saved.map((v,i)=>`<option value="${i}">${esc(v[0]+' · '+v[1]+' / '+(v[6]?v[6]+'%':'待核'))}</option>`).join(''):'<option value="">暂无记录</option>'
 }
 function materialAction(action){
  const index=$('#processList').value,rec=saved[index]
  if(action!=='saveGrade'&&!rec)return notify('请先保存或选择记录。')
  if(action==='loadGrade'){
   fields.forEach((k,i)=>$('#'+k).value=rec[i]);$('#shrinkage').value=rec[6];allowance();clearRisks();update();notify('已载入工艺记录，请核对材料与适用条件。');return
  }
  let next=saved.slice()
  if(action==='saveGrade'){
   if(!$('#grade').value.trim()||!$('#shrinkage').validity.valid)return notify('请核对牌号和收缩率。')
   const row=[...fields.map(k=>$('#'+k).value.trim()),$('#shrinkage').value]
   if(saved.some(v=>JSON.stringify(v)===JSON.stringify(row)))return notify('相同记录已保存。')
   if(saved.length>=50)return notify('请先移除不再使用的记录。')
   next.unshift(row)
  }else next.splice(Number(index),1)
  try{localStorage.setItem(storeKey,JSON.stringify(next));options();notify(action==='saveGrade'?'已保存到当前浏览器。':'已移除当前记录。')}catch{notify('浏览器未允许保存本地记录。')}
 }
 function allowance(){
  const rate=$('#shrinkage')
  const k=rate.value&&rate.validity.valid?1/(1-Number(rate.value)/100):null
  $('#allowance').textContent=k?'预估包围盒 '+reader.source.map(n=>round(n*k)).join(' × ')+' mm':'请先填写经核对的收缩率。'
  return k
 }
 options();allowance();on($('#shrinkage'),'input',allowance)
 for(const id of ['mat','grade'])on($('#'+id),'input',()=>{$('#shrinkage').value='';allowance()})
 fill('assessment',`<section class="paper checks"><div class="dimensionTitle"><h2>进胶方案对比</h2>${make('compare',ic('Expand',15)+'并排查看','textlink')}</div>
 <div id="measure"></div><p id="verdict"></p><p class="fineprint">仅比较三维直线距离。接痕位置由工程师标注，距离不代表熔体流动路径或缺陷概率。</p></section>
 <div class="paper fileAI"><div class="atitle"><div class="aicon">${ic('Sparkles',20)}</div><h2>评审助手</h2><span>${local?'Qwen4 Max · 实时':'本地问答'}</span></div>
 <div id="fileLog" aria-live="polite"></div>
 <div class="questions">${['比较两套方案','还缺哪些参数？','怎么验证？'].map((label,i)=>make('ask-'+i,label,'question')).join('')}</div>
 <form id="importAsk"><input aria-label="评审问题" maxlength="420" placeholder="试试“X 改为 48 mm”或“打开评审单”" required><button aria-label="发送问题">${ic('ArrowUp',17)}</button></form>
 <p class="fineprint">${local?'提问时发送尺寸、工艺、标注摘要和最近两轮问答。原始文件与文件名留在本机。':'根据当前几何和工艺资料提供本地提示。支持切换重点、对比方案和打开评审单。'}</p></div>`)
 const banner=$('#recover')
 function recover(){
  const payload=new URLSearchParams(location.hash.split('?')[1]||'').get('setup')
  if(!payload)return
  banner.hidden=false
  try{
   const c=decode(payload)
   if(!reader.digest||c.id!==reader.digest){
    banner.textContent='文件与分享链接不匹配，未套用原评审设置。请重新选择分享者使用的同一份文件。'
    return
   }
   if(!Array.isArray(c.scale)||c.scale.length!==3||!c.scale.every(n=>Number.isFinite(n)&&n>=.01&&n<=100))throw Error()
   if(!baseKeys.every(k=>reader.valid(c.points[k])))throw Error()
   for(const k of Object.keys(pinLabels))if(c.points[k]&&!reader.valid(c.points[k]))throw Error()
   if(!Array.isArray(c.proc)||c.proc.length!==fields.length||!c.proc.every(t=>typeof t==='string'&&t.length<=60))throw Error()
   if(!Array.isArray(c.labels)||c.labels.length!==2||!c.labels.every(t=>typeof t==='string'&&t.length<=18))throw Error()
   if(!Array.isArray(c.edited)||!['1','2','both'].includes(c.focus)||!Object.hasOwn(modes,c.view))throw Error()
   if(!Array.from($('#mat').options).some(o=>o.value===c.proc[0]))throw Error()
   cfg.ratios=c.scale;cfg.points=Object.fromEntries(Object.keys(pinLabels).filter(k=>c.points[k]).map(k=>[k,c.points[k]]))
   cfg.view=c.view;selected=c.focus;edited=new Set(c.edited.filter(k=>baseKeys.includes(k)))
   $('#lockAxes').checked=!!c.lock
   if(['+X','-X','+Y','-Y','+Z','-Z'].includes(c.screen)&&Number.isFinite(c.angle)&&c.angle>=.1&&c.angle<=30){
    $('#draftAxis').value=c.screen;$('#draftAngle').value=c.angle
   }
   fields.forEach((k,i)=>$('#'+k).value=c.proc[i])
   c.labels.forEach((v,i)=>$('#name'+(i+1)).value=v)
   banner.textContent='已核对原始文件，评审参数和三维标注已恢复。'
   window.history.replaceState(null,'',example?'#model/example':'#model')
  }catch{banner.textContent='分享设置无效，当前为原始文件的默认设置。'}
 }
 recover()
 function direction(key){return cfg.view==='all'||cfg.view==='both'||key.startsWith('F')||key.endsWith(cfg.view)}
 function buttonState(action,on,cls='active'){
  const b=app.querySelector('[data-review="'+action+'"]')
  b.classList.toggle(cls,on);b.setAttribute('aria-pressed',String(on))
 }
 function show(){
  for(const id of Object.keys(modes))buttonState('view-'+id,cfg.view===id)
  for(const k of Object.keys(cfg.layers))buttonState('show-'+k,cfg.layers[k])
  for(const k of Object.keys(pinLabels)){
   buttonState('pin-'+k,cfg.tool===k)
   app.querySelector('[data-pin-key='+k+']').classList.toggle('confirmed',edited.has(k)||k.startsWith('R')&&!!cfg.points[k])
  }
  for(const id of ['1','2','both'])buttonState('focus-'+id,selected===id,'on')
  app.querySelector('[data-review=clearMarks]').disabled=!cfg.points.RA&&!cfg.points.RB
  app.querySelector('[data-review=confirm]').hidden=edited.size===4
  $('#pinHint').textContent=cfg.tool?'正在标注「'+pinLabels[cfg.tool]+'」。点击实体表面放置，再点按钮或按 Esc 取消。':(edited.size<4?'初始点位待确认。':'四个点位已指定。')+'拖动标记或选择上方点位后点击表面。标记可透视背面。'
  reader.update(cfg)
  if(prevScale!==String(cfg.ratios)&&$('#draftAxis').value)screenDraft()
  info.dims=reader.dims;$('#dimensions').textContent=info.dims
 }
 const dist=(a,b)=>reader.distance(cfg.points[a],cfg.points[b])
 const format=n=>String(+n.toFixed(2))+' mm'
 const xyz=k=>reader.coordinate(cfg.points[k]).map(v=>+v.toFixed(2)).join(', ')
 const activeFocus=()=>selected==='both'?['F1','F2']:['F'+selected]
 const markDistance=k=>cfg.points['R'+k]?Math.min(...activeFocus().map(f=>dist('R'+k,f))):null
 const markText=k=>markDistance(k)===null?'未标注':format(markDistance(k))
 function result(){
  const names=spotNames()
  const rows=activeFocus().map(f=>{
   const a=dist('A',f),b=dist('B',f),name=names[Number(f[1])-1]
   return name+'与'+(Math.abs(a-b)<.01?'两处进胶点等距。':(a<b?'A':'B')+' 点更近，相差 '+format(Math.abs(a-b))+'。')
  })
  const da=markDistance('A'),db=markDistance('B')
  let manual=''
  if(da!==null&&db!==null)manual=Math.abs(da-db)<.01?'两处手标接痕距所选检查位一样近。':'优先复核方案 '+(da<db?'A':'B')+' 的手标接痕，它距所选检查位最近。'
  else if(da!==null||db!==null)manual='只有方案 '+(da!==null?'A':'B')+' 标了接痕，另一方案仍需核查。'
  return (edited.size<4?'请先确认预设点位。':'')+manual+rows.join('')+' 选用方案前仍需复核浇口痕、充填和排气。'
 }
 function measurements(){
  const names=spotNames()
  return `<table class="compareDistances"><thead><tr><th>进胶点到检查位</th><th>方案 A</th><th>方案 B</th></tr></thead><tbody>
  ${['F1','F2'].map((k,i)=>`<tr class="${activeFocus().includes(k)?'target':''}"><th>${i+1}　${esc(names[i])}</th><td>${format(dist('A',k))}</td><td>${format(dist('B',k))}</td></tr>`).join('')}
  <tr><th>手标接痕至所选位的最近距离</th>${['A','B'].map(k=>'<td>'+markText(k)+'</td>').join('')}</tr></tbody></table>`
 }
 function update(){
  revision++;turns=[];answer='';pending=0;$('#print').replaceChildren()
  $('#fileLog').replaceChildren();$('#importAsk button').disabled=false
  show();checkFields()
  $('#measure').innerHTML=measurements();$('#verdict').textContent=result()
 }
 function axes(){
  const values=reader.source.map((s,i)=>round(s*cfg.ratios[i]))
  values.forEach((n,i)=>$('[data-axis="'+i+'"]').value=n)
  const pct=cfg.ratios[0]*100,uniform=cfg.ratios.every(r=>Math.abs(r-cfg.ratios[0])<1e-8)
  $('#sizeRatio').value=pct;$('#sizeRatio').disabled=!$('#lockAxes').checked
  $('#percent').textContent=uniform?round(pct)+'%':'独立尺寸'
 }
 function clearRisks(key){
  let removed=false
  for(const k of key?['R'+key]:['RA','RB'])if(cfg.points[k]){delete cfg.points[k];removed=true}
  if(removed)notify('相关条件已更改，旧的接痕标记已清除')
 }
 function resize(i,ratio){
  if(!Number.isFinite(ratio)||ratio<.01||ratio>100){notify('尺寸需为原尺寸的 1% 至 100 倍');axes();return}
  if($('#lockAxes').checked)cfg.ratios=[ratio,ratio,ratio]
  else cfg.ratios[i]=ratio
  clearRisks();axes();update()
 }
 for(let i=0;i<3;i++){
  const dim=$('[data-axis="'+i+'"]')
  on(dim,'change',()=>resize(i,dim.valueAsNumber/reader.source[i]))
  on(dim,'keydown',e=>{if(e.key==='Enter')dim.blur()})
 }
 on($('#lockAxes'),'change',()=>{if($('#lockAxes').checked)resize(0,cfg.ratios[0]);else axes()})
 on($('#sizeRatio'),'input',e=>resize(0,Number(e.target.value)/100))
 for(const k of fields)on($('#'+k),'input',()=>{clearRisks();update()})
 for(const i of [1,2])on($('#name'+i),'input',update)
 reader.bind((k,q)=>{
  if(['A','B'].includes(k))clearRisks(k)
  cfg.points[k]=q;if(baseKeys.includes(k))edited.add(k)
  cfg.tool='';update()
 },notify)
 function layerFor(k){return k.startsWith('F')?'focus':k.startsWith('R')?'risks':'gates'}
 function tool(key){
  if(cfg.tool===key)cfg.tool=''
  else{
   cfg.tool=key;cfg.layers[layerFor(key)]=true
   if(!direction(key))cfg.view=key.slice(-1)
  }
  show()
 }
 function view(mode){cfg.view=mode;cfg.tool='';show()}
 function focus(id){selected=id;cfg.layers.focus=true;update()}
 function details(){
  return '\n\n三维标注（X, Y, Z，毫米）\n'+Object.keys(pinLabels).filter(k=>cfg.points[k]).map(k=>pinLabels[k]+'　'+xyz(k)).join('\n')+
   '\n\n'+summary()+'\n直线距离不等同于流动路径。人工标注不代表仿真预测。'
 }
 function summary(){
  return ['重点外观面 '+activeFocus().map(k=>spotNames()[+k[1]-1]).join('、'),
   ...['A','B'].map(k=>k+' 到 1、2 的直线距离分别为 '+format(dist(k,'F1'))+'、'+format(dist(k,'F2'))+'，手标接痕至所选位最近距离 '+markText(k)),result()].join('\n')
 }
 function report(){
  const screening=$('#draftAxis').value
  if(screening)reader.draft('',0)
  const pics=reader.captures()
  if(screening)screenDraft()
  const name=info.name.slice(0,95)
  const proc=[[$('#mat').value,$('#grade').value.trim()].filter(Boolean).join(' '),...['mold','melt','time','wall'].map((k,i)=>['模温','熔温','注射时间','名义壁厚'][i]+' '+($('#'+k).value?$('#'+k).value+[' °C',' °C',' s',' mm'][i]:'待确认'))].join('　')
  pop('自选零件评审单',`<article class="sheet userSheet"><div class="rhead">${brand}<span>几何对比与人工标注，未执行仿真</span></div>
   <h2>${esc(name)} 开模前评审单</h2><p>${esc(info.dims)}</p><p>${esc(proc)}</p>
   <h4>重点外观面　${esc(activeFocus().map(k=>spotNames()[+k[1]-1]).join('、'))}</h4>
   <div class="fileShots">${['A','B'].map(k=>`<figure><img src="${pics[k]}" alt="方案 ${k}"><figcaption>进胶 ${k}　(${xyz(k)}) mm</figcaption></figure>`).join('')}</div>
   <p>${screening?'拔模初筛 '+screening+' / '+$('#draftAngle').value+'°　'+esc($('#draftSummary').textContent):'紫色为检查位，橙色为手动标注的接痕。背面标记可见。'}</p>
   ${measurements()}<p>${esc(result())}</p>
   <h4>试模复核</h4><p>按相同机位拍摄两处重点外观面，记录实际接痕并核对装配可见性。直线距离不代表熔体流动路径。</p>
   <h4>待确认资料</h4><p>${esc($('#missing').textContent)}　请确认浇口类型和实际尺寸。</p>
   <h4>工程师备注</h4><textarea id="note" rows="2" maxlength="110" placeholder="记录评审意见及试模安排">${esc(note)}</textarea>
   <div class="sign">复核人 ____________________　　　　试模日期 ____________________</div></article>
   <div class="modalfoot">${btn('print',ic('Printer',17)+'打印 / 另存 PDF','btn deep')}</div>`,true)
  setNote(note);$('#note').oninput=e=>{note=e.target.value;setNote(note)}
 }
 async function share(){
  if(!reader.digest)return notify('复制链接需要 HTTPS 或本机版')
  const hash=encode({id:reader.digest,view:cfg.view,scale:cfg.ratios,lock:$('#lockAxes').checked,edited:[...edited],points:cfg.points,focus:selected,
   screen:$('#draftAxis').value,angle:Number($('#draftAngle').value),labels:[$('#name1').value,$('#name2').value],proc:fields.map(k=>$('#'+k).value)})
  const url=location.href.split('#')[0]+(example?'#model/example':'#model')+'?setup='+hash+'&mesh='+reader.quality
  pop('分享评审设置',`<div class="modalbody"><p>链接含比例、点位、名称和工艺资料。请仅发给获准查看这些信息的人。链接不含图纸、文件名、备注或聊天记录。</p><p>${example?'接收方打开即可载入示例。':'接收方需在网页中选择同一份原始文件。'}</p><input aria-label="评审链接" id="reviewUrl" readonly value="${esc(url)}"><div class="actions"><button class="btn deep" id="copyReview">复制评审链接</button></div></div>`)
  $('#copyReview').onclick=async()=>{
   const input=$('#reviewUrl')
   try{await navigator.clipboard.writeText(url);$('#copyReview').textContent='已复制'}
   catch{input.focus();input.select();$('#copyReview').textContent='请手动复制已选中链接'}
  }
 }
 function drawLog(){
  $('#fileLog').innerHTML=turns.map(([q,a])=>'<b>'+esc(q)+'</b><p>'+esc(a)+'</p>').join('')
  $('#fileLog').scrollTop=$('#fileLog').scrollHeight
 }
 function fallback(q){
  if(/资料|材料|少|缺|参数/.test(q))return $('#missing').textContent+' 还需确认浇口形式、尺寸和 STL 单位。'
  if(/试模|验证|检查|复核/.test(q))return '在相同照明条件下检查'+activeFocus().map(k=>spotNames()[+k[1]-1]).join('、')+'。拍摄首轮试模照片，切换到对应方案，选择“接痕 A”或“接痕 B”记录实物位置。'
  if(/调整|尺寸|缩放|导出/.test(q))return info.dims+'。在调整模型中改动三轴尺寸，可取消等比缩放。导出的 STL 沿用当前外形，名义壁厚只作记录。'
  return summary()+'\n仅反映三维距离，无法推断熔接痕位置或优选工艺。'
 }
 async function ask(q){
  q=q.trim()
  if(!q||pending)return
  $('#importAsk input').value=''
  const axesKeys=['x','y','z']
  const dims=Object.fromEntries(axesKeys.map((k,i)=>[k,round(reader.source[i]*cfg.ratios[i])]))
  const next=proposal(q,Object.fromEntries(axesKeys.map(k=>[k,{aliases:[k,k+'轴',k+'尺寸'],units:mm}])),dims)
  if(next){
   const indices=[0,1,2].filter(i=>next[axesKeys[i]]!==dims[axesKeys[i]])
   if(!indices.length)return notify('当前已是该尺寸。')
   const ratios=cfg.ratios.slice(),locked=$('#lockAxes').checked
   for(const i of indices)ratios[i]=next[axesKeys[i]]/reader.source[i]
   if(ratios.some(v=>!Number.isFinite(v)||v<.01||v>100))return notify('请核对尺寸，需为原尺寸的 1% 至 100 倍。')
   if(locked&&indices.length>1)return notify('调整多个轴前，请取消等比缩放。')
   if(locked)ratios.fill(ratios[indices[0]])
   return confirmChanges(pop,axesKeys.map((k,i)=>k.toUpperCase()+'　'+dims[k]+' → '+round(reader.source[i]*ratios[i])+' mm'),()=>{
    cfg.ratios=ratios;clearRisks();axes();update();notify('三轴尺寸已更新。')
   })
  }
  const cmd=q.replace(/[，。！\s]/g,'')
  if(/^(请|帮我)?(生成|打开|查看|预览)(评审单|报告|评审报告)$/.test(cmd))return report()
  let code=''
  if(/^(请)?(只看|只检查|重点看|关注|选择)/.test(cmd)){
   const args=cmd.replace(/^(请)?(只看|只检查|重点看|关注|选择)/,'')
   const idx=spotNames().indexOf(args)
   if(idx>=0)code=String(idx+1)
   else if(/^(重点|重点位|检查位)?[12一二]$/.test(args))code=/1|一/.test(args)?'1':'2'
  }
  if(/^(两处都看|检查两处|两处都要检查|两处都要)$/.test(cmd))code='both'
  if(code){focus(code);answer='已更新重点外观面。'+result()}
  else if(/^(打开|切换到|查看|只看)?方案[AB]$/i.test(cmd)){view(cmd.slice(-1).toUpperCase());answer='已切换至方案 '+cfg.view+'。'}
  else if(/^(并排查看|打开对比|对比方案)$/.test(cmd)){view('both');answer=summary()}
  else answer=''
  const history=turns.slice(-2)
  const entry=[q,answer||'正在整理当前评审资料…']
  turns.push(entry);turns=turns.slice(-5);drawLog()
  if(answer)return
  if(!local)entry[1]=fallback(q)
  else{
   const rev=revision;pending=1;$('#importAsk button').disabled=true
   try{
    const data={dims:info.dims,material:$('#mat').value,grade:$('#grade').value,mold:$('#mold').value,melt:$('#melt').value,time:$('#time').value,wall:$('#wall').value,review:summary()}
    entry[1]='Qwen4 Max · '+await liveAnswer({id:'import',info:data,question:q,turns:history})
   }catch{entry[1]='实时请求未完成。以下为本地提示。'+fallbackSafe(q)}
   if(signal.aborted||rev!==revision)return
   pending=0;$('#importAsk button').disabled=false
  }
  drawLog()
 }
 function fallbackSafe(q){return signal.aborted?'':fallback(q)}
 on($('#importAsk'),'submit',e=>{e.preventDefault();ask($('#importAsk input').value)})
 on(document,'keydown',e=>{if(e.key==='Escape'&&cfg.tool){cfg.tool='';show()}})
 on(app,'click',e=>{
  const button=e.target.closest('[data-review]')
  if(!button)return
  const [act,arg]=button.dataset.review.split('-')
  switch(act){
   case 'view':view(arg);break
   case 'show':
    cfg.layers[arg]=!cfg.layers[arg]
    if(cfg.tool&&layerFor(cfg.tool)===arg)cfg.tool=''
    show();break
   case 'pin':tool(arg);break
   case 'confirm':edited=new Set(baseKeys);cfg.tool='';update();break
   case 'focus':focus(arg);break
   case 'clearMarks':delete cfg.points.RA;delete cfg.points.RB;cfg.tool='';update();break
   case 'compare':view('both');$('#fileBar').scrollIntoView({block:'start',behavior:'smooth'});break
   case 'report':report();break
   case 'saveGrade':case 'loadGrade':case 'deleteGrade':materialAction(button.dataset.review);break
   case 'compensate':{
    const k=allowance()
    if(!k)return notify('请先填写线收缩率。')
    return confirmChanges(pop,['按原始文件等向补偿，将替换当前缩放。',$('#allowance').textContent,'仅供核对尺寸，尚未考虑流向和局部收缩。'],()=>{
     cfg.ratios=[k,k,k];$('#lockAxes').checked=true;clearRisks();axes();update();notify('已按原始尺寸更新缩放。')
    })
   }
   case 'share':share();break
   case 'export':saveFile(reader.stl(),info.name.replace(/\.(step|stp|stl|igs|iges)$/i,'')+'-adjusted.stl');break
   case 'restore':
    $('#shrinkage').value='';allowance()
    $('#draftAxis').value='';$('#draftAngle').value=2;screenDraft()
    cfg.ratios=[1,1,1];cfg.points={...initial};cfg.layers={gates:true,focus:true,risks:true}
    cfg.view='all';cfg.tool='';selected='both';edited.clear()
    for(const k of fields)$('#'+k).value=k==='mat'?'ABS':''
    $('#name1').value=$('#name2').value=''
    $('#lockAxes').checked=true;banner.hidden=true;axes();update();reader.reset();notify('已恢复原始尺寸和默认设置');break
   case 'ask':ask(button.textContent);break
   case 'help':pop('自选模型评审',`<div class="modalbody"><h3>1　调整零件</h3><p>按照毫米核对三轴外形尺寸。解除等比缩放后可以单独改动一条轴。壁厚仅作记录，导出 STL 将保留当前缩放。</p><h3>2　标记两套方案</h3><p>拖动 A、B 和紫色标记到真实表面，或先点标注按钮，再点模型。初始位置用于引导，不代表推荐位置。对比视图支持同步旋转和缩放，背面标记也会显示。</p><h3>3　核对接痕</h3><p>根据试模照片或已有分析结果，使用橙色标记记录每个方案的一处接痕。更改尺寸或工艺后原接痕将清除。几何距离不能用于推断接痕。</p><h3>4　交付评审单</h3><p>查看评审单后填写意见，可打印或另存为 PDF。链接仅分享设置，接收人还需持有同一份文件。</p></div>`);break
  }
 })
 axes();update()
 return {details,destroy(){
  $('#materialLibrary')?.remove()
  controller.abort();app.classList.remove('hasPart')
  for(const id of blocks){const el=app.querySelector('#'+id);el.hidden=true;el.replaceChildren()}
  $('#viewport').removeAttribute('data-view')
 }}
}
