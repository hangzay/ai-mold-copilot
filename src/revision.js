import {original,defaults,labels,bounds,rounded,changedKeys,delta,invalid,catalog,columns,bill,compare,decision,parseCsv,csv,proposal,featureDefs} from './changes.js'
import {drawing} from './insert.js'
const initial=()=>({p:{...defaults},qty:catalog.map(row=>row[4])})
const save=(blob,filename)=>{
 const href=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=href;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(href),5000)
}
const status=review=>review?'已复核':'待复核'
const rev=p=>changedKeys(p).length?'B':'A'
const diff=(p,qty)=>[...delta(p),...catalog.flatMap(([code,name,,,n],i)=>qty[i]!==n?[name+' '+n+' → '+qty[i]+' 件']:[])]
const reviewFields=['工程师','改模原因','试模结果或后续安排']
const checklist=['已核对槽位、孔径和图纸版次','已复查脱模方向及抽芯空间','已核对采购变更和停单项']
export function revision({app,ic,esc,local,liveAnswer,notify}){
 let state=initial(),past=[],future=[],review=null,checks=[false,false,false],notes=['','',''],tab='part',mode='overlay',step=.1,dispose=null,sequence=0,alive=true
 let message='',task=null,origin=null,external=null,request=0,key=0
 const $=s=>app.querySelector(s)
 const bind=(k,t,c='',extra='')=>`<button data-r="${k}" class="${c}" ${extra}>${t}</button>`
 const all=()=>bill(state.p,state.qty)
 const changed=()=>all().filter(r=>r.reason!=='沿用')
 const shift=()=>{const dx=rounded(state.p.x-original.x),dy=rounded(state.p.y-original.y)
  return [dx?(dx>0?'右移 ':'左移 ')+Math.abs(dx)+' mm':'',dy?(dy>0?'上移 ':'下移 ')+Math.abs(dy)+' mm':''].filter(Boolean).join('，')||'位置未变'}
 const baseMsg=()=>`定位槽${shift()}。${rev(state.p)==='B'?'镶件仍为 1 件，图纸由 A 版变为 B 版。请核对抽芯空间，避免车间沿用旧图。':'镶件与 A 版一致。'}`
 function invalidate(){
  if(review)notify('修改已使复核失效，请重新核对。')
  request++;review=null;checks=checks.map(()=>false);message='';task=null
 }
 function commit(next,source=''){
  const why=invalid(next.p)
  if(why)return notify(why)
  if(JSON.stringify(state)===JSON.stringify(next)){render();return}
  past=[...past.slice(-29),state];future=[];state=next;invalidate();message=source
  if(mode==='old')mode='overlay'
  render()
 }
 function history(back){
  const from=back?past:future,to=back?future:past
  if(!from.length)return
  to.push(state);state=from.pop();invalidate();mode='overlay';render()
 }
 function field(k){
  const [lo,hi]=bounds[k],n=state.p[k]
  return `<label>${labels[k]}<span>${bind('minus-'+k,'−','','aria-label="减小'+labels[k]+'"')}<input type="number" data-v="${k}" aria-label="${labels[k]}" min="${lo}" max="${hi}" step="0.01" value="${n}">${bind('plus-'+k,'+','','aria-label="增大'+labels[k]+'"')}</span></label>`
 }
 const simple=(title,content)=>`<section class="paper rBox"><h2>${title}</h2>${content}</section>`
 function part(){
  const p=state.p
  return `<section class="paper rCanvas">
   <div class="rRow"><strong>INS-017　定位镶件</strong><div class="rSeg">${[['overlay','改前 / 改后'],['old','原图 A'],['new','现图'],['solid','3D']].map(([k,t])=>bind('mode-'+k,t,mode===k?'on':'')).join('')}</div></div>
   <div id="rStage">${mode==='solid'?'':drawing(mode==='old'?original:p,mode==='old'?'A':rev(p),mode==='old'?'基准':status(review),mode==='overlay')}</div>
   <div class="rLegend">${mode==='solid'?'拖动旋转，滚轮缩放':mode==='old'?'基准图 · 左下角为原点':(mode==='overlay'?'<b>原槽位</b>':'')+'<b>当前槽位</b>拖动槽位或输入尺寸'}<span>单位 mm</span></div>
  </section>
  <section class="paper rBox rControl"><div class="rRow"><h2>特征尺寸</h2><label>步长 <select id="rStep" aria-label="步长">${[.01,.1,1,5].map(n=>`<option ${step===n?'selected':''}>${n}</option>`).join('')}</select></label></div>
   <div class="rFields">${Object.keys(labels).map(field).join('')}</div>
   <div class="rHint" id="rHint" role="status">以左下角为原点。槽与孔、板边至少留 1 mm，供演示校验。</div>
   <div class="rActions">${bind('svg',ic('Download',15)+'图样 SVG','btn outline')+bind('stl',ic('Box',15)+'模型 STL','btn outline')}</div></section>`
 }
 function table(rows,signed,externalMode=false){
  const val=(r,i)=>r?esc(r[i]):'—'
  const pair=(r,i)=>val(r.old,i)===val(r.next,i)?val(r.next,i):val(r.old,i)+' → '+val(r.next,i)
  return `<div class="rScroll"><table><thead><tr><th>料号 / 名称</th><th>规格</th><th>版次</th><th>数量</th><th>变化</th><th>采购建议</th></tr></thead><tbody>${rows.map(r=>`<tr><td><strong>${pair(r,1)}</strong><br><small>${esc(r.id)}</small></td><td>${pair(r,2)}</td><td>${pair(r,3)}</td><td>${pair(r,4)}</td><td class="${r.reason==='沿用'?'':'rDiff'}">${esc(r.reason)}${!externalMode&&r.id===catalog[0][0]&&r.reason!=='沿用'?'<br><small>'+shift()+'</small>':''}</td><td>${decision(r,signed)}</td></tr>`).join('')}</tbody></table></div>`
 }
 function bom(){
  return `<div class="rMainCol">${simple('图纸与采购变更',`<p>INS-017 · 定位槽${shift()}，数量 1 件。按料号逐项核对。</p>${table(all(),review)}<div class="rActions">${bind('exampleB',ic('Download',16)+'新版 BOM','btn outline')+bind('tab-review','工程师复核 '+ic('ArrowRight',16),'btn deep')}</div>`)}
  ${simple('对照自己的两版 BOM',`<p>按料号匹配 UTF-8 CSV，核对名称、规格、版次和数量。文件只在浏览器内处理，与上方示例独立。</p>
  <div class="rFiles"><label>原版 A<input type="file" accept=".csv" id="fileA"></label><label>新版 B<input type="file" accept=".csv" id="fileB"></label></div>
  <div class="rActions">${bind('csvCompare','核对两版','btn deep')+bind('exampleA','下载 A 版样表','textlink')+bind('exampleB','下载 B 版样表','textlink')}</div><div id="csvOut" aria-live="polite">${external?extResult():''}</div>`)}</div>
  ${simple('标准件选用',`<p>示例料号 · 数量为 0 时从新版移除</p><div class="rQty">${catalog.slice(1).map(([sku,name,spec],i)=>`<label><span>${name}　${spec}<small>${sku}</small></span><input aria-label="${name}数量" type="number" data-qty="${i+1}" min="0" max="999" value="${state.qty[i+1]}"></label>`).join('')}</div>`)}`
 }
 function extResult(){
  const n=external.filter(r=>r.reason!=='沿用').length
  return `<h3>自选清单 · 共 ${external.length} 个料号，${n} 项有变更</h3>${table(external,false,true)}${bind('downloadExternal','导出独立核对表','btn outline')}`
 }
 function form(){
  const changes=diff(state.p,state.qty)
  return `${simple('改模复核记录',`<p>INS-017 · ${rev(state.p)} 版　/　${status(review)}　${review?esc(review.time):''}</p>
  <div class="rSummary">${changes.length?changes.join('　/　'):'与基准一致'}</div>
  <div class="rChecks">${checklist.map((label,i)=>`<label><input type="checkbox" data-check="${i}" ${checks[i]?'checked':''} ${review?'disabled':''}>${label}</label>`).join('')}</div>
  <div class="rNotes">${reviewFields.map((label,i)=>`<label>${label}${i<2?' *':''}<input placeholder="${['填写姓名','记录为何修改','可在试模后补充'][i]}" maxlength="150" data-note="${i}" value="${esc(notes[i])}" ${review?'readonly':''}></label>`).join('')}</div>
  <div class="rActions">${bind(review?'unlock':'sign',review?'重新编辑':'确认复核','btn deep')+bind('record',ic('Download',15)+'下载复核记录','btn outline')}</div>
  <p>仅在本页记录人工复核。再次改动会撤销确认。离开前请下载记录，系统不会发送资料或下单。</p>`)}
  ${simple('交付前核对',`<p>车间</p><strong>按 ${rev(state.p)} 版复核槽位和装配关系</strong><p>采购</p><strong>${changed().length} 个料号需重新核对</strong><p>工艺</p><strong>确认分型面、滑块行程与试模安排</strong><div class="rHint">当前图样只供改模讨论，缺少公差及加工要求，不能直接投产。</div>`)}`
 }
 function exportRows(rows,ext){
  const data=rows.map(r=>[r.id,...[1,2,3,4].flatMap(i=>[r.old?.[i],r.next?.[i]]),r.reason,decision(r,!ext&&review),ext?'独立核对':status(review),ext?'':notes[0],ext?'':review?.time||'',!ext&&r.id==='INS-017'?delta(state.p).join(' / '):''])
  save(csv([['料号',...columns.slice(1).flatMap(k=>['旧'+k,'新'+k]),'变更项','采购建议','状态','工程师','复核时间','尺寸变化'],...data]),ext?'BOM-compare.csv':'INS-017-'+rev(state.p)+'-'+status(review)+'.csv')
 }

 function agent(){
  return `<aside class="paper rBox rAgent"><h2>${ic('Sparkles',21)} 改模 Agent</h2><p>依据当前零件和示例清单核对</p>
  <div class="rAnswer" role="status">${esc(message||baseMsg())}
  ${task?'<div class="rActions">'+bind('apply','确认应用','btn deep')+bind('cancel','取消','btn outline')+'</div>':''}</div>
  <div class="rPrompts">${['槽宽改为 16，孔径改为 6.5','螺钉改为 6 件，水嘴改为 2 件','哪些零件要暂停下单？'].map(s=>bind('prompt',s)).join('')}</div>
  <form id="rAsk"><input id="rText" aria-label="改模指令" placeholder="例如，定位槽右移 2 mm" maxlength="260" required><button aria-label="发送改模指令">${ic('ArrowUp',18)}</button></form>
  ${local?bind('qwen','请 Qwen4 Max 复核','textlink')+'<small>点击才发送示例尺寸与清单变化，不含外部文件和人员信息。</small>':'<small>本地指令先预览，确认后生效。<br>工程师负责最终复核。</small>'}
  </aside>`
 }
 function command(text){
  request++;task=null
  const defs={...featureDefs},input={...state.p}
  catalog.forEach(([,name],i)=>{
   if(!i)return
   input['qty'+i]=state.qty[i];defs['qty'+i]={aliases:[name,...(i===1?['螺钉','螺丝']:[])],units:['个','颗','件']}
  })
  const out=proposal(text,defs,input)
  if(out){
   const next=structuredClone(state),items=[]
   for(const [k,n] of Object.entries(out))if(n!==input[k]){
    if(k.startsWith('qty')){
     const i=Number(k.slice(3))
     if(n<0||n>999||!Number.isInteger(n)){message='数量需为 0 至 999 的整数。';render();return}
     items.push(catalog[i][1]+' '+input[k]+' → '+n+' 件');next.qty[i]=n
    }else next.p[k]=n
   }
   items.unshift(...delta(next.p,state.p))
   message=invalid(next.p)||(!items.length?'当前已是这组参数。':'')
   if(!message){task=next;message='待确认的修改\n'+items.join('\n')+'\n应用后将重新生成图样和清单。'}
  }else if(/签字|签发|放行|直接下单|批准/.test(text))message='只有工程师可以确认复核。请打开复核记录逐项核对。'
  else if(/(哪些|什么|查看|核对|对比|检查|列出|比较|打开|谁|怎么|有无|能否|差异)/.test(text)&&/采购|下单|清单|bom|料号|零件/i.test(text)){
   message=changed().map(r=>r.name+' · '+r.reason+'变化，'+decision(r,review)).join('\n')||'与原版清单一致。';tab='bom'
  }else if(/(看|打开|检查|比较|对比).*(图|版本)/.test(text)){tab='part';mode='overlay';message=baseMsg()}
  else if(/怎么|哪里|变化|风险|原因|为什么|能用|区别|改了/.test(text))message=baseMsg()+'\n'+diff(state.p,state.qty).join('\n')
  else message='请输入明确的数值和单位，如“定位槽右移 2 毫米，板厚改为 18”。暂未修改任何参数。'
  render()
 }
 async function consult(){
  const id=++request;message='正在请 Qwen4 Max 复核…';task=null;render();$('[data-r=qwen]').disabled=true
  try{
   const answer=await liveAnswer({id:'revision',info:{changes:diff(state.p,state.qty).join('；'),review:status(review)},question:'说明本次示例镶件修改对车间和采购的影响，提出两个需要人工确认的问题。不要批准加工或代替签字。'})
   if(id===request&&alive){message='Qwen4 Max · 复核建议\n'+answer;render()}
  }catch{if(id===request&&alive){message='实时服务未响应。本地核对结果\n'+baseMsg();render()}}
 }
 function render(){
  dispose?.();dispose=null;const id=++sequence
  app.innerHTML=`<div class="wrap" id="revision">
  <div class="rTitle"><div><div class="breadcrumb"><a href="#home">首页</a>　/　GT 车壳模具　/　示例改模单 017</div><h1>改模工作台 <span class="${review?'signed':''}">${status(review)}</span></h1></div>
  <div class="rActions">${bind('undo',ic('RotateCcw',16)+'撤销','btn outline',past.length?'':'disabled')+bind('redo','重做','btn outline',future.length?'':'disabled')+bind('export',ic('Download',16)+'导出核对表','btn deep')}</div></div>
  <div class="rTabs">${[['part','零件与图样'],['bom','BOM 核对'],['review','复核记录']].map(([k,t])=>bind('tab-'+k,t,tab===k?'on':'')).join('')}<span>定位槽${shift()}　 ·　${changed().length} 个料号变化</span></div>
  <div class="rLayout ${tab}">${tab==='part'?part():tab==='bom'?bom():form()}${agent()}</div>
  <div class="rFoot">${ic('Info',15)} 示例尺寸与料号只用于流程验证。二维图和 STL 不包含加工公差。<a href="#model">核对自己的模型</a><a href="#review/gt">查看车壳评审</a></div></div>`
  if(tab==='part'&&mode==='solid')import('./insert3d.js').then(m=>{if(alive&&id===sequence)dispose=m.mount($('#rStage'),state.p)}).catch(()=>{if(alive&&id===sequence)$('#rStage').textContent='三维视图不可用，请切换至二维图样。'})
 }
 const controller=new AbortController(),on=(name,fn)=>app.addEventListener(name,fn,{signal:controller.signal})
 function edit(k,n){
  const p={...state.p,[k]:n},err=invalid(p)
  if(err){$('[data-v="'+k+'"]').value=state.p[k];$('#rHint').textContent=err;$('#rHint').classList.add('error');return}
  commit({...state,p})
 }
 on('change',e=>{
  const x=e.target,{v,qty,check}=x.dataset
  if(x.id==='rStep')step=+x.value
  if(v)edit(v,x.valueAsNumber)
  if(qty){
   const next=structuredClone(state)
   if(!x.value||!x.validity.valid){x.value=state.qty[qty];return notify('请填写 0 至 999 的整数。')}
   next.qty[qty]=+x.value;commit(next)
  }
  if(check!==undefined)checks[check]=x.checked
  if(x.type==='file'){external=null;key++;$('#csvOut').replaceChildren()}
 })
 on('input',e=>{if(e.target.dataset.note!==undefined)notes[e.target.dataset.note]=e.target.value})
 on('submit',e=>{if(e.target.id==='rAsk'){e.preventDefault();command($('#rText').value)}})
 on('pointerdown',e=>{
  if(!e.target.dataset.handle||mode==='old'||e.button!==0)return
  const el=$('#rStage'),inv=el.querySelector('svg').getScreenCTM().inverse()
  const start=new DOMPoint(e.clientX,e.clientY).matrixTransform(inv)
  origin={el,inv,start,pt:state.p};el.setPointerCapture(e.pointerId);e.preventDefault()
 })
 on('pointermove',e=>{
  if(!origin)return
  const {el,start,inv}=origin,pos=new DOMPoint(e.clientX,e.clientY).matrixTransform(inv)
  const p={...state.p,x:rounded(state.p.x+Math.round((pos.x-start.x)/(6*step))*step),y:rounded(state.p.y-Math.round((pos.y-start.y)/(6*step))*step)}
  const err=invalid(p)
  $('#rHint').textContent=err||'松开应用 · X '+p.x+' / Y '+p.y+' mm'
  $('#rHint').classList.toggle('error',!!err)
  if(!err){origin.pt=p;el.innerHTML=drawing(p,rev(p),'预览',mode==='overlay');for(const k of ['x','y'])$('[data-v='+k+']').value=p[k]}
  else origin.pt=state.p
 })
 on('pointerup',()=>{if(origin){const {pt}=origin;origin=null;commit({...state,p:pt})}})
 on('pointercancel',()=>{if(origin){origin=null;render()}})
 on('click',async e=>{
  const b=e.target.closest('[data-r]')
  if(!b)return
  const [cmd,k]=b.dataset.r.split('-')
  switch(cmd){
   case 'tab':tab=k;render();break
   case 'mode':mode=k;render();break
   case 'minus':case 'plus':edit(k,rounded(state.p[k]+(cmd==='minus'?-step:step)));break
   case 'undo':case 'redo':history(cmd==='undo');break
   case 'prompt':command(b.textContent);break
   case 'cancel':message='已取消，未应用修改。';task=null;render();break
   case 'apply':if(task){tab=JSON.stringify(task.qty)!==JSON.stringify(state.qty)?'bom':'part';commit(task,'已应用修改。请核对新版图样和清单，或点击撤销。')}break
   case 'qwen':await consult();break
   case 'unlock':invalidate();render();break
   case 'sign':
    if(!checks.every(Boolean)||!notes[0].trim()||!notes[1].trim())return notify('请核对所有项目，并填写工程师和改模原因。')
    request++;review={time:new Date().toLocaleString('zh-CN')};task=null;message='已记录人工复核。未对外发送资料。';render();break
   case 'record':save(new Blob([['改模单 INS-017 · '+rev(state.p)+' 版 · '+status(review)+' '+(review?.time||''),...reviewFields.map((f,i)=>f+'　'+notes[i]),...checklist.map((x,i)=>(checks[i]?'☑ ':'☐ ')+x),...diff(state.p,state.qty),...all().map(r=>r.id+' '+r.name+' '+r.reason+'　'+decision(r,review)),'仅供复核，不作为加工指令。'].join('\r\n')],{type:'text/plain;charset=utf-8'}),'INS-017-review.txt');break
   case 'svg':save(new Blob([drawing(state.p,rev(state.p),status(review),false)],{type:'image/svg+xml'}),'INS-017-'+rev(state.p)+'-'+status(review)+'.svg');break
   case 'stl':save((await import('./insert3d.js')).stl(state.p),'INS-017-'+rev(state.p)+'-concept.stl');break
   case 'exampleA':case 'exampleB':save(csv([columns,...all().map(r=>cmd==='exampleA'?r.old:r.next).filter(Boolean)]),'BOM-'+cmd.at(-1)+'.csv');break
   case 'export':exportRows(all(),false);break
   case 'downloadExternal':if(external)exportRows(external,true);break
   case 'csvCompare':{
    const files=[$('#fileA').files[0],$('#fileB').files[0]],out=$('#csvOut'),id=++key
    if(files.some(f=>!f||!f.size||f.size>2*1024**2))return notify('请分别选择两份 2 MB 以内的 CSV。')
    try{
     const [a,b]=await Promise.all(files.map(async(f,i)=>{try{return parseCsv(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()))}catch(e){throw Error('AB'[i]+' 版 · '+(e instanceof TypeError?'请转为 UTF-8 编码':e.message))}}))
     if(!alive||key!==id||!out.isConnected)return
     external=compare(a,b);out.innerHTML=extResult()
    }catch(err){if(id===key)out.textContent=err.message}
    break
   }
  }
 })
 render()
 return ()=>{alive=false;controller.abort();dispose?.()}
}
