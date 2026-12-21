import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {STLExporter} from 'three/addons/exporters/STLExporter.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {bores} from './changes.js'
function solid(p){
 const outline=new T.Shape()
 outline.moveTo(0,0).lineTo(96,0).lineTo(96,60).lineTo(0,60).closePath()
 const slot=new T.Path(),a=p.x-p.w/2,b=p.x+p.w/2,c=p.y-p.h/2,d=p.y+p.h/2,r=p.r
 if(r){
  slot.moveTo(a+r,c).lineTo(b-r,c).absarc(b-r,c+r,r,-Math.PI/2,0,false)
  slot.lineTo(b,d-r).absarc(b-r,d-r,r,0,Math.PI/2,false)
  slot.lineTo(a+r,d).absarc(a+r,d-r,r,Math.PI/2,Math.PI,false)
  slot.lineTo(a,c+r).absarc(a+r,c+r,r,Math.PI,Math.PI*1.5,false)
 }else slot.moveTo(a,c).lineTo(b,c).lineTo(b,d).lineTo(a,d).closePath()
 outline.holes.push(slot)
 for(const [x,y] of bores){const hole=new T.Path();hole.absarc(x,y,p.d/2,0,Math.PI*2,false);outline.holes.push(hole)}
 return new T.ExtrudeGeometry(outline,{depth:p.t,bevelEnabled:false,curveSegments:32})
}
export function stl(p){
 const g=solid(p),m=new T.Mesh(g)
 const bytes=new STLExporter().parse(m,{binary:true})
 g.dispose();m.material.dispose()
 return new Blob([bytes],{type:'model/stl'})
}
export function mount(el,p){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-80,80,60,-60,.1,1000)
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room)
 scene.environment=env.texture;room.dispose();pmrem.dispose()
 const key=new T.DirectionalLight(0xffffff,2.7);key.position.set(70,-70,120);scene.add(key)
 const body=new T.MeshStandardMaterial({color:0x9bacbf,metalness:.57,roughness:.36})
 const inner=new T.MeshStandardMaterial({color:0x058e84,metalness:.3,roughness:.38,side:T.DoubleSide})
 const geo=solid(p),pts=geo.attributes.position
 // Keep the slot's inner walls distinct from the four drilled holes.
 for(const group of geo.groups.slice()){
  if(group.materialIndex!==1)continue
  geo.groups.splice(geo.groups.indexOf(group),1)
  let current
  for(let i=group.start;i<group.start+group.count;i+=3){
   const near=[i,i+1,i+2].every(j=>Math.abs(pts.getX(j)-p.x)<=p.w/2+.0001&&Math.abs(pts.getY(j)-p.y)<=p.h/2+.0001)
   const index=Number(near)
   if(!current||current.materialIndex!==index){geo.addGroup(i,0,index);current=geo.groups.at(-1)}
   current.count+=3
  }
 }
 const obj=new T.Mesh(geo,[body,inner])
 obj.position.set(-48,-30,-p.t/2)
 const edges=new T.LineSegments(new T.EdgesGeometry(geo,27),new T.LineBasicMaterial({color:0x203950,transparent:true,opacity:.65}))
 obj.add(edges);scene.add(obj)
 cam.up.set(0,0,1);cam.position.set(82,-128,161)
 el.replaceChildren(renderer.domElement)
 const control=new OrbitControls(cam,renderer.domElement)
 control.minZoom=.5;control.maxZoom=12;control.update()
 const render=()=>renderer.render(scene,cam)
 const observer=new ResizeObserver(()=>{
  const w=el.clientWidth,h=el.clientHeight
  if(!w||!h)return
  const u=Math.max(142/w,116/h)/2
  Object.assign(cam,{left:-w*u,right:w*u,top:h*u,bottom:-h*u})
  cam.updateProjectionMatrix();renderer.setSize(w,h);render()
 })
 observer.observe(el);control.addEventListener('change',render)
 return ()=>{observer.disconnect();control.dispose();geo.dispose();edges.geometry.dispose();edges.material.dispose();body.dispose();inner.dispose();env.dispose();renderer.dispose();renderer.forceContextLoss()}
}
