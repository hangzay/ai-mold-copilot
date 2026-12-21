import * as T from 'three'

export const keys=['A','B','F1','F2','RA','RB']
const colors={A:'#1065ba',B:'#087a72',F1:'#7045b4',F2:'#7045b4',RA:'#c45008',RB:'#c45008'}
const labels={A:'A',B:'B',F1:'1',F2:'2',RA:'痕A',RB:'痕B'}

// Offset only a colliding label. Keep its attachment and measurement on the mesh.
function placeLabel(taken,x,y,width,height,r){
 function fits(a,b){return a>=r&&a<=width-r&&b>=r&&b<=height-r&&taken.every(t=>Math.hypot(t.x-a,t.y-b)>r+t.r+2)}
 let a=x,b=y
 if(!fits(x,y)){
  outer:for(const gap of [2.5,3.6,5,7]){
   for(let j=0;j<12;j++){
    const dx=x+r*gap*Math.cos(j*Math.PI/6),dy=y+r*gap*Math.sin(j*Math.PI/6)
    if(fits(dx,dy)){a=dx;b=dy;break outer}
   }
  }
 }
 taken.push({x:a,y:b,r})
 return [a,b]
}

// Points refer to triangles in the unscaled file. Barycentric weights keep each point
// on its surface when an axis is resized, including during an A/B comparison.
export function surfaceDesk({el,renderer,control,camera,scene,root,meshes,dim,center}){
 const canvas=renderer.domElement,ray=new T.Raycaster(),controller=new AbortController()
 const overlay=document.createElement('div')
 overlay.className='surfaceOverlay';el.append(overlay)
 const source=dim.toArray()
 const triangle=new T.Triangle()
 function face(m,i){
  const g=meshes[m]?.geometry
  if(!g||!Number.isInteger(m)||!Number.isInteger(i)||i<0||i*3+2>=(g.index||g.attributes.position).count)return null
  const index=j=>g.index?g.index.getX(i*3+j):i*3+j
  triangle.a.fromBufferAttribute(g.attributes.position,index(0))
  triangle.b.fromBufferAttribute(g.attributes.position,index(1))
  triangle.c.fromBufferAttribute(g.attributes.position,index(2))
  return triangle
 }
 function valid(q){
  if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite))return false
  const [m,i,u,v]=q
  return u>=0&&v>=0&&u+v<=1.000001&&!!face(m,i)
 }
 function world([m,i,u,v]){
  const t=face(m,i)
  return new T.Vector3().addScaledVector(t.a,1-u-v).addScaledVector(t.b,u).addScaledVector(t.c,v).sub(center).multiply(root.scale)
 }
 function hit(x,y){
  ray.setFromCamera({x:x*2-1,y:1-y*2},camera)
  const h=ray.intersectObjects(meshes,false)[0]
  if(!h)return null
  const m=meshes.indexOf(h.object),i=h.faceIndex
  const b=face(m,i).getBarycoord(h.object.worldToLocal(h.point.clone()),new T.Vector3())
  if(!b)return null
  const u=T.MathUtils.clamp(b.y,0,1),v=T.MathUtils.clamp(b.z,0,1-u)
  return [m,i,+u.toFixed(7),+v.toFixed(7)]
 }
 let view='all',selected='',drag=null,onPick=()=>{},onMiss=()=>{},sites={},visible={gates:true,focus:true,risks:true}
 let w=1,h=1,subWidth=1,radius=dim.length(),fitDistance=1,raf=0,disposed=false
 const halves=()=>view==='both'?['A','B']:[view]
 function inPanel(key,panel){
  if(key.startsWith('F'))return visible.focus
  return (key.startsWith('R')?visible.risks:visible.gates)&&(panel==='all'||key.endsWith(panel))
 }
 function project(key){
  const v=world(sites[key]).project(camera)
  return [(v.x+1)/2,(1-v.y)/2,v.z]
 }
 function redrawPins(){
  let n=0
  halves().forEach((panel,j)=>{
   const taken=[]
   for(const key of keys){
    if(!sites[key]||!inPanel(key,panel))continue
    const [x,y,z]=project(key)
    if(z>1||z< -1||x<0||x>1||y<0||y>1)continue
    const pin=overlay.children[n++]||overlay.appendChild(document.createElement('span'))
    const [a,b]=placeLabel(taken,x*subWidth,y*h,subWidth,h,key.startsWith('R')?17:13)
    pin.dataset.pin=key;pin.textContent=labels[key];pin.style.left=a+j*subWidth+'px';pin.style.top=b+'px'
    const dx=x*subWidth-a,dy=y*h-b
    pin.style.setProperty('--stem',Math.hypot(dx,dy)+'px')
    pin.style.setProperty('--theta',Math.atan2(dy,dx)+'rad')
    pin.style.setProperty('--color',colors[key])
    pin.style.background=colors[key];pin.className='surfacePin'+(selected===key?' picking':'')+(key.startsWith('R')?' manualMark':'')
    pin.title='拖动调整点位'
   }
  })
  while(overlay.childElementCount>n)overlay.lastChild.remove()
 }
 function render(){
  if(disposed)return
  renderer.setScissorTest(true)
  halves().forEach((panel,i)=>{
   renderer.setViewport(i*subWidth,0,subWidth,h)
   renderer.setScissor(i*subWidth,0,subWidth,h)
   renderer.render(scene,camera)
  })
  renderer.setScissorTest(false)
  redrawPins()
 }
 function size(reset=false){
  if(!el.clientWidth||!el.clientHeight||disposed)return
  const old=fitDistance
  w=el.clientWidth;h=el.clientHeight;subWidth=w/halves().length
  const aspect=subWidth/h
  radius=dim.clone().multiply(root.scale).length()
  fitDistance=radius*1.86/Math.min(aspect,1)
  if(reset){
   control.target.set(0,0,0)
   camera.position.set(.52,.39,1).normalize().multiplyScalar(fitDistance)
  }else{
   const ratio=fitDistance/old
   control.target.multiplyScalar(ratio);camera.position.multiplyScalar(ratio)
  }
  camera.near=radius/2000;camera.far=fitDistance*60;camera.aspect=aspect;camera.updateProjectionMatrix()
  control.minDistance=radius*.08;control.maxDistance=fitDistance*8
  renderer.setSize(w,h)
  control.update();render()
 }
 const reset=()=>size(true)
 control.addEventListener('change',render);reset()
 const obs=new ResizeObserver(()=>size());obs.observe(el)
 // Spread initial, explicitly unconfirmed pins over the visible surface. The initial
 // positions carry no manufacturing inference. A sparse mesh may have no centre hit.
 function seed(){
  const initial={},pool=[]
  meshes.forEach((mesh,m)=>{
   const g=mesh.geometry,count=Math.floor((g.index||g.attributes.position).count/3)
   const stride=Math.max(1,Math.ceil(count*Math.min(meshes.length,100)/3200))
   for(let i=0;i<count;i+=stride){
    for(const b of count<6?[[.15,.15],[.7,.15],[.15,.7],[.33,.33]]:[[.33,.33]]){
     const q=[m,i,...b],v=world(q).project(camera)
     pool.push({q,x:(v.x+1)/2,y:(1-v.y)/2,z:v.z})
    }
   }
  })
  if(!pool.length)return initial
  const chosen=[]
  const bounds=pool.reduce((a,b)=>[Math.min(a[0],b.x),Math.max(a[1],b.x),Math.min(a[2],b.y),Math.max(a[3],b.y)],[1,0,1,0])
  for(const [key,rx,ry] of [['A',.13,.55],['B',.87,.5],['F1',.5,.2],['F2',.5,.83]]){
   const x=bounds[0]+rx*(bounds[1]-bounds[0]),y=bounds[2]+ry*(bounds[3]-bounds[2])
   let best,score=Infinity
   for(const v of pool){
    const dist=(v.x-x)**2+(v.y-y)**2+chosen.reduce((a,r)=>a+Math.max(0,.11-Math.hypot(r.x-v.x,r.y-v.y))*.9,0)
    if(dist<score){score=dist;best=v}
   }
   chosen.push(best)
   initial[key]=hit(best.x,best.y)||best.q
  }
  return initial
 }
 function update(config){
  const prev=view
  view=config.view;sites=config.points;selected=config.tool;visible=config.layers
  canvas.classList.toggle('pointing',!!selected)
  el.dataset.view=view
  const scale=config.ratios
  const needsResize=prev!==view||root.scale.toArray().some((x,i)=>x!==scale[i])
  root.scale.fromArray(scale)
  if(needsResize)size()
  else redrawPins()
 }
 function location(e,d){
  const rect=el.getBoundingClientRect()
  const x=(e.clientX-rect.left)/subWidth-d.column,y=(e.clientY-rect.top)/h
  if(x<0||x>1||y<0||y>1)return null
  return hit(x,y)
 }
 const listen=(event,fn)=>el.addEventListener(event,fn,{capture:true,signal:controller.signal})
 listen('pointerdown',e=>{
  const key=selected||e.target.dataset.pin
  if(!key||e.button!==0||drag)return
  e.stopPropagation();e.preventDefault()
  const column=view==='both'&&e.clientX-el.getBoundingClientRect().left>=subWidth?1:0
  if(view==='both'&&!key.startsWith('F')&&!key.endsWith('AB'[column])){onMiss('请在对应方案的视图内标注');return}
  drag={id:e.pointerId,key,column,old:sites[key],x:e.clientX,y:e.clientY,pin:e.target.dataset.pin}
  el.setPointerCapture(e.pointerId)
 })
 listen('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  e.preventDefault();cancelAnimationFrame(raf)
  raf=requestAnimationFrame(()=>{
   if(!drag)return
   const q=location(e,drag)
   if(q){sites[drag.key]=q;redrawPins()}
  })
 })
 function finish(e,cancel=false){
  if(!drag||drag.id!==e.pointerId)return
  cancelAnimationFrame(raf)
  const d=drag;drag=null
  const q=cancel?null:location(e,d)
  if(d.old)sites[d.key]=d.old;else delete sites[d.key]
  redrawPins()
  if(cancel)return
  if(d.pin===d.key&&!selected&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<3)return
  if(q)onPick(d.key,q)
  else onMiss('请点击模型的实体表面，避开空白和孔洞')
 }
 listen('pointerup',e=>finish(e));listen('lostpointercapture',e=>finish(e,true))
 listen('pointercancel',e=>finish(e,true))
 function captures(){
  // Use the same orientation on the two report images. Refit to include every pin.
  const save=camera.position.clone(),aspect=camera.aspect,quat=camera.quaternion.clone(),target=control.target.clone()
  const output={}
  try{
   camera.aspect=1.65;camera.position.sub(target).normalize().multiplyScalar(radius*1.88)
   camera.lookAt(0,0,0);camera.updateProjectionMatrix()
   renderer.setSize(660,400,false);renderer.setViewport(0,0,660,400)
   renderer.render(scene,camera)
   for(const panel of ['A','B']){
    const c=document.createElement('canvas');c.width=820;c.height=496
    const ctx=c.getContext('2d')
    ctx.fillStyle='#eff5f8';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(canvas,0,0,c.width,c.height)
    const taken=[]
    for(const key of keys){
     if(!sites[key]||(!key.startsWith('F')&&!key.endsWith(panel)))continue
     const [u,v]=project(key),[x,y]=placeLabel(taken,u*c.width,v*c.height,c.width,c.height,key.startsWith('R')?29:24)
     ctx.strokeStyle=colors[key];ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(u*c.width,v*c.height);ctx.lineTo(x,y);ctx.stroke()
     ctx.fillStyle=colors[key];ctx.lineWidth=4;ctx.strokeStyle='white';ctx.beginPath()
     ctx.arc(x,y,key.startsWith('R')?27:22,0,Math.PI*2);ctx.fill();ctx.stroke()
     ctx.fillStyle='white';ctx.font='bold 24px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(labels[key],x,y)
    }
    output[panel]=c.toDataURL('image/png')
   }
  }finally{
   camera.position.copy(save);camera.quaternion.copy(quat);camera.aspect=aspect;camera.updateProjectionMatrix()
   renderer.setSize(w,h);render()
  }
  return output
 }
 function closest(coords){
  const goal=new T.Vector3().fromArray(coords),q=new T.Vector3(),b=new T.Vector3()
  let min=Infinity,result
  for(let m=0;m<meshes.length;m++){
   const g=meshes[m].geometry,count=(g.index||g.attributes.position).count/3
   for(let i=0;i<count;i++){
    const t=face(m,i)
    t.closestPointToPoint(goal,q)
    const sq=q.distanceToSquared(goal)
    if(sq>=min||!t.getBarycoord(q,b))continue
    const u=Math.max(0,Math.min(1,b.y))
    result=[m,i,u,Math.max(0,Math.min(1-u,b.z))];min=sq
    if(min<1e-12)return result
   }
  }
  return result
 }
 return {source,reset,render,seed,update,valid,captures,closest,
  coordinate:q=>world(q).add(center).toArray(),
  distance:(a,b)=>world(a).distanceTo(world(b)),
  bind(pick,miss){onPick=pick;onMiss=miss},
  dispose(){disposed=true;cancelAnimationFrame(raf);controller.abort();obs.disconnect();overlay.remove()}
 }
}
