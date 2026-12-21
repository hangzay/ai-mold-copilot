import {fields,normalize,materials,moved} from './params.js'

export function studio({modal,p,settings,onApply,pop,btn,ic,image}){
 let config=normalize(p,settings), model, selected=0, dragging=false, pointer=-1, ab=null
 const $=s=>modal.querySelector(s)
 const range=(key)=>{const [name,min,max,def,step]=fields(p.id)[key];return `<div class="range"><span>${name}<span class="exact"><input type="number" aria-label="${name}数值" data-exact="${key}" min="${min}" max="${max}" step="${step}" value="${config[key]}" required> ${key==='feature'&&p.id==='hood'?'排':'mm'}</span></span><input aria-label="${name}" type="range" min="${min}" max="${max}" step="${step}" data-field="${key}" value="${config[key]}"></div>`}
 const number=(key)=>{const [name,min,max,def,step]=fields(p.id)[key];return `<label>${name} (${key==='time'?'s':'°C'})<input type="number" min="${min}" max="${max}" step="${step}" data-field="${key}" placeholder="待确认" value="${config[key]??''}"></label>`}
 function markup(){
 return `<form id="studio"><div class="studioGrid"><div class="leftStudio">
 <div class="viewport3d" id="geometry"><div class="spinner"></div></div>
 <div class="tools3"><span>简化三维模型 · 拖动旋转，滚轮缩放</span>
 <button type="button" data-cmd="wire">${ic('Grid2x2',15)}网格</button><button type="button" data-cmd="resetView">${ic('RotateCcw',15)}复位</button>
 <button type="button" data-cmd="stl" disabled title="下载简化模型，仅供调试">${ic('Download',15)}STL</button></div>
 <div class="gates"><div><h4>标注候选进胶点</h4>
 <p>选择方案，在右图点击或拖动标记。仅记录图上相对位置。</p>
 <button data-cmd="A" type="button">A · ${p.gate[0]}</button><button type="button" data-cmd="B">B · ${p.gate[1]}</button>
 <small id="relative"></small></div><div id="gatePic" class="${p.id}"><img draggable="false" src="${image(p)}" alt="进胶点标注图">
 <button type="button" class="pin pa" data-i="0">A</button><button type="button" class="pin pb" data-i="1">B</button></div></div>
 </div><div class="rightStudio">
 <h3>零件尺寸</h3>${range('size')+range('detail')+range('feature')+range('wall')}
 <h3>材料与工艺</h3>
 <div class="proc"><label>材料类别<select data-field="material">${materials.map(m=>`<option ${config.material===m?'selected':''}>${m}</option>`).join('')}</select></label>
 ${number('time')+number('mold')+number('melt')}</div>
 <p class="snotice">尺寸用于演示几何变化。工艺值由你填写，输入范围仅供调试，不能用作生产参数。修改后须重新求解。</p>
 </div></div><div class="modalfoot"><button type="button" class="textlink" data-cmd="reset">${ic('RotateCcw',16)}恢复默认值</button><span></span>
 <button type="button" class="btn outline" data-act="close">取消</button><button type="submit" class="btn deep">应用设置</button></div></form>`
 }
 pop(p.name+' · 调整模型与工艺',markup(),true)
 modal.classList.add('studioModal')
 const controller=new AbortController(),signal=controller.signal
 function draw(){
  $('button[data-cmd="A"]').classList.toggle('selected',selected===0)
  $('button[data-cmd="B"]').classList.toggle('selected',selected===1)
  for(let i=0;i<2;i++){
   const pin=i?$('.pb'):$('.pa')
   pin.style.left=config['point'+i][0]+'%';pin.style.top=config['point'+i][1]+'%'
   pin.classList.toggle('chosen',selected===i)
  }
  $('#relative').textContent=(moved(p,config,selected)?'自定点 ':'默认点 ')+config['point'+selected].join('% / ')+'%'
 }
 const plane=$('#gatePic')
 function setPoint(e){
  const rect=plane.getBoundingClientRect(),round=x=>+Math.min(98,Math.max(2,x*100)).toFixed(1)
  const coords=[round((e.clientX-rect.x)/rect.width),round((e.clientY-rect.y)/rect.height)]
  const other=config['point'+(1-selected)]
  if(Math.hypot(coords[0]-other[0],coords[1]-other[1])<7)return
  config['point'+selected]=coords
  draw()
 }
 plane.addEventListener('pointerdown',e=>{
  e.preventDefault()
  if(e.target.classList.contains('pin'))selected=+e.target.dataset.i
  else setPoint(e)
  pointer=e.pointerId;plane.setPointerCapture(pointer);dragging=true;draw()
 },{signal})
 plane.addEventListener('pointermove',e=>{if(dragging&&e.pointerId===pointer)setPoint(e)},{signal})
 plane.addEventListener('lostpointercapture',()=>dragging=false,{signal})
 function change(){
  for(const elem of modal.querySelectorAll('[data-field]')){
   const field=elem.dataset.field
   config[field]=field==='material'?elem.value:elem.value===''?null:Number(elem.value)
   if(elem.type==='range'&&document.activeElement!==$('[data-exact='+field+']'))$('[data-exact='+field+']').value=config[field]
  }
 }
 $('#studio').addEventListener('input',e=>{
  const exact=e.target.dataset.exact
  if(exact){
   if(!e.target.validity.valid)return
   $('[data-field='+exact+']').value=e.target.value
  }
  change()
  if(e.target.type==='range'||exact){
   cancelAnimationFrame(ab)
   ab=requestAnimationFrame(()=>{if(!signal.aborted)model?.build(config)})
  }
 },{signal})
 $('#studio').addEventListener('click',e=>{
  const target=e.target.closest('[data-cmd]'),key=target?.dataset.cmd
  if(!key)return
  if(['A','B'].includes(key)){selected=key==='A'?0:1;draw()}
  if(key==='wire')target.classList.toggle('selected',model?.mesh())
  if(key==='resetView')model?.reset()
  if(key==='reset'){
   config=normalize(p)
   for(const elem of modal.querySelectorAll('[data-field]'))elem.value=config[elem.dataset.field]??''
   change();draw();model?.build(config);model?.reset()
  }
  if(key==='stl'&&model){
   const file=URL.createObjectURL(model.stl()),a=document.createElement('a')
   a.href=file;a.download=p.id+'-concept-'+config.size+'mm.stl';a.click();setTimeout(()=>URL.revokeObjectURL(file),2500)
  }
 },{signal})
 $('#studio').addEventListener('submit',e=>{e.preventDefault();change();modal.close();onApply(normalize(p,config))},{signal})
 modal.addEventListener('close',()=>{controller.abort();cancelAnimationFrame(ab);model?.dispose()},{once:true})
 draw()
 import('./shapes.js').then(({mount})=>{
   if(!signal.aborted&&$('#geometry')){
    model=mount($('#geometry'),p,config)
    if(model)$('[data-cmd=stl]').disabled=false
   }
 }).catch(()=>{if($('#geometry'))$('#geometry').textContent='无法加载简化模型，请检查 WebGL 支持。'})
}
