import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import {bounds,center,matrix,threeGeom,V,round} from './solid.js'
import {reach} from './reach.js'
const Z=new T.Vector3(0,0,1)
function dispose(root){
 root.traverse(o=>{o.material?.dispose();o.geometry?.dispose()})
 root.clear()
}
function marker(a,active){
 const n=V(a.normal),cut=['hole','pocket'].includes(a.type)
 const d=a.d,h=a.h,offset=.05
 const g=['rib','pocket'].includes(a.type)?new T.BoxGeometry(d,a.w,h):new T.CylinderGeometry(d/2,d/2,h+offset,56).rotateX(Math.PI/2)
 const obj=new T.Mesh(g,new T.MeshStandardMaterial({color:cut?'#e85a43':a.type==='gate'?'#ff912b':'#02c195',metalness:.22,roughness:.32,transparent:cut,opacity:cut?.64:1,depthTest:!cut,emissive:active?'#6e2400':'#111111'}))
 obj.quaternion.setFromUnitVectors(Z,n)
 obj.position.copy(V(a.at)).addScaledVector(n,cut?-h/2:(h-offset)/2)
 const ring=new T.LineSegments(new T.EdgesGeometry(g,18),new T.LineBasicMaterial({color:active?'#ffedd2':'#663011',depthTest:!cut}))
 obj.add(ring);return obj
}
export function viewport(el,events){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 const scene=new T.Scene(),root=new T.Group(),camera=new T.PerspectiveCamera(30,1,.05,5000)
 const pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pm.fromScene(room)
 scene.environment=env.texture;scene.environmentIntensity=.65;room.dispose();pm.dispose()
 scene.add(root,new T.HemisphereLight(0xffffff,0xadc5d4,.65))
 for(const [x,y,z,k] of [[3,6,4,1.2],[-4,1,-4,1.1],[1,-3,2,.23]]){
  const l=new T.DirectionalLight(0xffffff,k);l.position.set(x,y,z);scene.add(l)
 }
 const canvas=renderer.domElement;canvas.className='aGL';el.prepend(canvas)
 const ctrl=new OrbitControls(camera,canvas),ray=new T.Raycaster(),abort=new AbortController()
 const items=[],dots=[]
 const groupEl=el.querySelector('.aMarks'),legend=el.querySelector('.aLegend')
 let state,opts,clipping,planeGroup,disposed=false,raf=0,down
 function screen(){
  for(const dot of dots){
   const v=dot.obj.getWorldPosition(new T.Vector3()).project(camera)
   dot.badge.style.left=(v.x+1)*50+'%';dot.badge.style.top=(1-v.y)*50+'%'
   dot.badge.hidden=Math.abs(v.x)>1||Math.abs(v.y)>1||Math.abs(v.z)>1||!dot.obj.parent.visible
  }
 }
 function draw(){if(disposed)return;renderer.render(scene,camera);screen()}
 function invalidate(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})}
 ctrl.addEventListener('change',invalidate)
 function fit(view='iso'){
  const box=new T.Box3()
  for(const x of items)if(x.group.visible)box.union(x.g.box.clone().applyMatrix4(x.group.matrix))
  if(box.isEmpty())return
  const radius=box.getSize(new T.Vector3()).length()/2
  const center=box.getCenter(new T.Vector3())
  const dir={iso:[-.93,.62,1.42],top:[0,1,.0001],face:[0,0,1],side:[-1,0,0],keep:camera.position.clone().sub(ctrl.target).toArray()}[view]
  const d=Math.max(.1,radius)*3.83/Math.min(1,camera.aspect)
  ctrl.target.copy(center);camera.position.copy(center).addScaledVector(V(dir).normalize(),d)
  camera.near=d/5000;camera.far=d*150;camera.updateProjectionMatrix()
  ctrl.minDistance=d*.018;ctrl.maxDistance=d*14;ctrl.update();draw()
 }
 function resize(){
  const w=el.clientWidth,h=el.clientHeight
  if(!w||!h||disposed)return
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw()
 }
 const ro=new ResizeObserver(resize);ro.observe(el);resize()
 function clearMarkers(){
  for(const d of dots)d.badge.remove()
  dots.length=0
  for(const item of items)dispose(item.annotations)
  if(planeGroup){root.remove(planeGroup);dispose(planeGroup);planeGroup=null}
 }
 function render(s,o){
  state=s;opts=o;clearMarkers()
  const {parts,sel}=s
  const box=bounds(parts),ct=box.getCenter(new T.Vector3()),diam=box.getSize(new T.Vector3()).length()
  legend.hidden=true
  for(let i=0;i<parts.length;i++){
   const p=parts[i],active=i===sel,g=p.g
   let item=items[i]
   if(!item||item.g!==g){
    if(item){root.remove(item.group);item.base.dispose();dispose(item.group)}
    const group=new T.Group(),annotations=new T.Group()
    const smooth=g.index.length<320000
    const mesh=new T.Mesh(smooth?toCreasedNormals(threeGeom(g),.61):threeGeom(g),new T.MeshStandardMaterial({flatShading:!smooth,side:T.DoubleSide,metalness:.34,roughness:.33}))
    group.add(mesh,annotations);group.matrixAutoUpdate=false;root.add(group)
    const edges=g.index.length<360000?new T.LineSegments(new T.EdgesGeometry(mesh.geometry,39),new T.LineBasicMaterial({color:0x124653,transparent:true,opacity:.35})):null
    if(edges)group.add(edges)
    item=items[i]={group,g,annotations,mesh,edges,smooth,base:mesh.geometry}
   }
   const {group,mesh,edges,annotations}=item
   group.visible=!p.hidden&&(!o.solo||active)
   group.matrix.copy(matrix(p))
   if(o.explode&&!o.solo){
    const v=V(center(g)).applyMatrix4(group.matrix).sub(ct)
    if(v.length()<.01)v.set(0,1,0)
    const delta=v.normalize().multiplyScalar(o.explode/100*diam*(i===0?.16:.3))
    group.matrix.premultiply(new T.Matrix4().makeTranslation(...delta.toArray()))
   }
   group.matrixWorldNeedsUpdate=true
   if(!group.visible)continue
   mesh.userData.part=i
   const heat=active&&o.heat&&p.gates.length>0
   const mat=mesh.material
   mat.wireframe=o.wire
   if(mat.vertexColors!==!!heat){mat.vertexColors=!!heat;mat.needsUpdate=true}
   mat.color.set(heat?'#ffffff':p.color)
   mat.roughness=heat?.86:.32;mat.metalness=heat?0:.32
   mat.emissive.set(active&&!heat?'#002320':'#000000')
   if(edges){edges.visible=active&&!o.wire&&!heat;edges.material.color.set('#136462')}
   if(heat){
    if(item.heatKey!==p.gates){
     const data=reach(p.g,p.gates)
     if(mesh.geometry!==item.base)mesh.geometry.dispose()
     mesh.geometry=threeGeom(data.mesh)
     mesh.geometry.setAttribute('color',new T.BufferAttribute(data.colors,3));item.max=data.max;item.heatKey=p.gates
     mat.flatShading=true;mat.needsUpdate=true
    }
    legend.hidden=false;legend.querySelector('b').textContent=round(item.max)+' mm'
   }else if(mesh.geometry!==item.base){
    mesh.geometry.dispose();mesh.geometry=item.base;item.heatKey=null
    mat.flatShading=!item.smooth;mat.needsUpdate=true
   }
   const features=o.residue?p.gates.slice():[]
   if(active&&o.probe)features.push(o.probe)
   features.forEach((a,j)=>{
    const isGate=a.type==='gate',current=active&&isGate&&o.gate===j
    const obj=marker(a,current)
    annotations.add(obj)
    if(!isGate)return
    const badge=document.createElement('button')
    badge.className='aDot'+(current?' active':'');badge.type='button';badge.textContent='G'+(j+1);badge.dataset.dot=i+':'+j
    badge.title='重新定位 G'+(j+1);groupEl.append(badge)
    dots.push({obj,badge})
   })
   if(active&&o.plane){
    const {axis,k}=o.plane,v=V(center(g)),extent=g.box.getSize(new T.Vector3())
    v.setComponent(axis,g.box.min.getComponent(axis)+extent.getComponent(axis)*k/100)
    const g2=new T.PlaneGeometry(extent.getComponent(axis===0?2:0)*1.2,extent.getComponent(axis===1?2:1)*1.2)
    const plane=new T.Mesh(g2,new T.MeshBasicMaterial({side:T.DoubleSide,color:0x00b696,opacity:.32,transparent:true,depthWrite:false}))
    if(axis===0)plane.rotation.y=Math.PI/2
    if(axis===1)plane.rotation.x=-Math.PI/2
    plane.position.copy(v);annotations.add(plane)
   }
   if(active&&o.before&&p.base){
    const prev=new T.Mesh(threeGeom(p.base),new T.MeshBasicMaterial({wireframe:true,color:0xed8331,transparent:true,opacity:.21,depthWrite:false}))
    // The reference remains in assembly coordinates, including before a translation.
    prev.applyMatrix4(matrix(p).invert());annotations.add(prev)
   }
  }
  while(items.length>parts.length){const item=items.pop();root.remove(item.group);item.base.dispose();dispose(item.group)}
  canvas.style.cursor=o.pick?'crosshair':'grab'
  draw()
 }
 function hit(e){
  const rect=canvas.getBoundingClientRect()
  ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera)
  const target=ray.intersectObjects(items.filter(x=>x.group.visible).map(x=>x.mesh),false)[0]
  if(!target)return
  const i=target.object.userData.part
  return {i,at:target.object.worldToLocal(target.point.clone()).toArray(),normal:target.face.normal.toArray()}
 }
 const on=(name,fn)=>canvas.addEventListener(name,fn,{signal:abort.signal})
 on('pointerdown',e=>{if(e.button===0)down=[e.clientX,e.clientY]})
 on('pointerup',e=>{
  if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return
  down=null
  const target=hit(e)
  if(target)events.pick(target)
  else if(opts.pick)events.miss()
 })
 on('pointercancel',()=>down=null)
 return {render,fit,hit,save:()=>{draw();return canvas.toDataURL('image/png')},zoom(k){camera.position.sub(ctrl.target).multiplyScalar(k).add(ctrl.target);ctrl.update();draw()},
 dispose(){disposed=true;cancelAnimationFrame(raf);abort.abort();ro.disconnect();ctrl.dispose();items.forEach(i=>i.base.dispose());dispose(root);env.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove()}}
}
