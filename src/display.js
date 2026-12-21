import * as T from 'three'
import {V,center} from './solid.js'

export function callouts(el,target){
 const tags=[]
 function add(item,p,i,active){
  const line=document.createElement('span'),badge=document.createElement('button')
  line.className='aLeader';badge.className='aTag'+(active?' picked':'')
  badge.type='button';badge.textContent=p.code;badge.title=p.name;badge.dataset.e='part:'+i
  for(const obj of [line,badge])obj.style.setProperty('--piece',p.color)
  // Center of the box often lies in air. Use an actual triangle centroid as anchor.
  const {pos,index}=p.g,mid=V(center(p.g)),anchor=mid.clone(),pt=new T.Vector3(),tmp=new T.Vector3()
  let best=Infinity
  for(let j=0;j<index.length;j+=3*Math.max(1,Math.floor(index.length/15000))){
   pt.fromArray(pos,index[j]*3).add(tmp.fromArray(pos,index[j+1]*3)).add(tmp.fromArray(pos,index[j+2]*3)).multiplyScalar(1/3)
   const d=pt.distanceToSquared(mid)
   if(d<best){best=d;anchor.copy(pt)}
  }
  target.append(line,badge);tags.push({item,line,badge,active,anchor,split:!!p.rootName})
 }
 function screen(camera){
  if(!tags.length)return
  const w=el.clientWidth,h=el.clientHeight,rows=[[],[]]
  for(const t of tags){
   const pt=t.anchor.clone().applyMatrix4(t.item.group.matrixWorld).project(camera)
   t.badge.hidden=t.line.hidden=Math.abs(pt.x)>.99||Math.abs(pt.y)>.99||Math.abs(pt.z)>1
   if(t.badge.hidden)continue
   t.x=(1+pt.x)*w*.5;t.y=(1-pt.y)*h*.5
   rows[+(pt.x>=0)].push(t)
  }
  for(const [side,row] of rows.entries()){
   const step=31,cap=Math.max(1,Math.floor((h-143)/step))
   row.sort((a,b)=>Number(b.active)-Number(a.active)||Number(b.split)-Number(a.split))
   for(const t of row.splice(cap))t.badge.hidden=t.line.hidden=true
   row.sort((a,b)=>a.y-b.y)
   let bottom=56
   for(const [i,t] of row.entries()){
    const x=side?w-Math.min(.105*w,88)-14:Math.min(.105*w,88)+14
    const y=Math.max(bottom+step,Math.min(t.y-25,h-61-(row.length-i-1)*step))
    bottom=y
    t.badge.style.left=x+'px';t.badge.style.top=y+'px'
    t.line.style.left=t.x+'px';t.line.style.top=t.y+'px'
    t.line.style.width=Math.hypot(t.x-x,t.y-y)+'px'
    t.line.style.transform='rotate('+Math.atan2(y-t.y,x-t.x)+'rad)'
   }
  }
 }
 return {add,screen,clear(){for(const t of tags){t.line.remove();t.badge.remove()}tags.length=0}}
}

export function studio(scene,renderer,main){
 const key=new T.DirectionalLight(0xfff9ee,1.38)
 const ground=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShadowMaterial({opacity:.15,depthWrite:false}))
 if(main){
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.radius=9;key.shadow.bias=-.0004
  ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground)
 }
 scene.add(key,key.target)
 function place(box,ct,diam){
  key.position.copy(ct).addScaledVector(new T.Vector3(-.54,1.7,.72),diam)
  key.target.position.copy(ct)
  if(!main)return
  const c=key.shadow.camera,d=diam*.75
  Object.assign(c,{left:-d,right:d,bottom:-d,top:d,near:diam*.2,far:diam*4})
  c.updateProjectionMatrix();key.shadow.normalBias=diam*.0011
  ground.position.set(ct.x,box.min.y-diam*.0009,ct.z)
  ground.scale.setScalar(4*diam);renderer.shadowMap.needsUpdate=true
 }
 return {ground,place,dispose(){key.shadow.dispose();ground.geometry.dispose();ground.material.dispose()}}
}
export function distance(camera,dir,ct,items,radius,labels,main){
 const front=V(dir).normalize(),right=new T.Vector3().crossVectors(camera.up,front).normalize(),up=new T.Vector3().crossVectors(front,right)
 const f=Math.tan(T.MathUtils.degToRad(camera.fov*.5)),v=new T.Vector3()
 let d=radius*1.32
 const wx=labels?.69:.83,wy=main?.71:.80
 for(const item of items){
  if(!item.group.visible)continue
  const points=item.g.pos,step=Math.max(1,Math.floor(points.length/60000))*3
  for(let i=0;i<points.length;i+=step){
   v.fromArray(points,i).applyMatrix4(item.group.matrix).sub(ct)
   d=Math.max(d,v.dot(front)+Math.max(Math.abs(v.dot(right))/(wx*camera.aspect),Math.abs(v.dot(up))/wy)/f)
  }
 }
 return d
}
