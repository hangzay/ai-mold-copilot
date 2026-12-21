import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {STLExporter} from 'three/addons/exporters/STLExporter.js'

// These procedural shells are isolated dimensional studies, not tooling surfaces.
const paint={gt:0x00af9c,shield:0x3061d9,shoulder:0xf4eae0,hood:0xf5b913,frame:0xe43726}
function path(points,hole=false){
 let p=hole?new T.Path():new T.Shape()
 points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.closePath();return p
}
function mirror(half){return half.concat([...half].reverse().map(([x,y])=>[-x,y]))}
function rect(x,y,w,h,r){
 r=Math.min(r,h*.48,w*.48)
 return [[x+r,y],[x+w-r,y],[x+w,y+r],[x+w,y+h-r],[x+w-r,y+h],[x+r,y+h],[x,y+h-r],[x,y+r]]
}
export function shell(id,{size:s,detail:d,feature:f,wall:t}){
 const group=new T.Group()
 function add(g,shade=paint[id]){
  g.computeVertexNormals()
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color:shade,roughness:.32,metalness:.21,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}))
  const edge=new T.LineSegments(new T.EdgesGeometry(g,35),new T.LineBasicMaterial({color:0x142738,transparent:true,opacity:.25}))
  m.add(edge);group.add(m);return m
 }
 function plate(outline,holes=[],depth=t,z=0,bevel=.35){
  const a=outline instanceof T.Shape?outline:path(outline)
  for(const ring of holes)a.holes.push(path(ring,true))
  const radius=Math.min(bevel,depth*.26)
  const geo=new T.ExtrudeGeometry(a,{depth:depth-2*radius,bevelThickness:radius,bevelSize:radius,bevelEnabled:radius>0,bevelSegments:5,curveSegments:48})
  geo.translate(0,0,z+radius)
  return add(geo)
 }
 if(id==='shield'){
  const contour=(k)=>mirror([[-1,-s*.52*k],[-.22*s*k,-.23*s*k],[-.30*s*k,.21*s*k],[-.27*s*k,.37*s*k],[-.21*s*k,.48*s*k],[-.065*s*k,.48*s*k],[-.05*s*k,.45*s*k]])
  const slot=rect(-d/2,.16*s,d,f,1.4)
  plate(contour(1),[slot]);plate(contour(.94),[slot],.82,t)
  plate(rect(-d/2-1.6,.16*s-1.6,d+3.2,f+3.2,2),[slot],1.3,t+.82)
  for(const i of [-1,1])plate([[i*1.5,-s*.39],[i*.19*s,-s*.08],[i*.215*s,s*.095],[i*.049*s,s*.07]],[],.82,t+.82)
 }else if(id==='frame'){
  const w=s/2,h=s*.38,k=5
  const holes=[rect(-w+f,-1,w-f-d/2,h-f,k*.54),rect(d/2,-1,w-f-d/2,h-f,k*.54)]
  for(let i=0;i<3;i++)holes.push(rect(-w*.5,-h*.24-3.7*i,w,1.9,.4))
  plate(rect(-w,-h,2*w,2*h,k),holes)
  for(let i of [-1,1]){
   plate(rect(i*(w-3)-1.6,-h+4,3.2,2*h-8,.6),[],s*.23,-s*.23)
   plate(rect(i*(w*.7)-s*.064,-h+4,s*.128,5,1.5),[],1.6,t)
  }
  plate(rect(-w+6,h-3,2*w-12,3,.7),[],s*.19,-s*.19)
 }else if(id==='hood'){
  const plateShape=mirror([[-.25*s,-.39*s],[-.44*s,-.34*s],[-.50*s,.29*s],[-.41*s,.38*s],[-.24*s,.32*s]])
  const holes=[]
  for(const sign of [-1,1])for(let i=0;i<f;i++)holes.push(rect(sign*d/2-.081*s,-.095*s+i*s*.05,.162*s,.033*s,.7))
  plate(plateShape,holes)
  for(const sign of [-1,1])plate([[sign*s*.29,-s*.30],[sign*s*.423,-s*.29],[sign*s*.48,s*.27],[sign*s*.411,s*.30]],[],1.7,t)
  plate(mirror([[-.005*s,-.31*s],[-.02*s,.29*s]]),[],1.4,t)
  for(let mesh of group.children)mesh.rotation.x=-.59
 }else if(id==='shoulder'){
  const out=mirror([[-s*.29,-s*.36],[-s*.47,-s*.25],[-s*.50,s*.17],[-s*.31,s*.39],[-s*.15,s*.43]])
  const vents=[-.23,0,.23].map(v=>rect(v*s-d/2,.01*s,d,f,.9))
  plate(out,vents)
  for(const sign of [-1,1]){
   const part=plate(rect(-s*.21,-s*.27,.42*s,.55*s,s*.09),[rect(-.085*s,-.085*s,s*.17,s*.17,s*.042)])
   part.rotation.y=sign*1.39;part.position.set(sign*s*.445,-.031*s,-.206*s)
  }
  plate(rect(-.34*s,-s*.33,s*.68,s*.12,1),[],s*.042,t)
 }else{
  // Sport coupe viewed broadside along Z. Wheel cut-outs and curved roof frame.
  const L=s/2, wheel=Math.min(s*.112,d*.415), w=(f-t-2.6)/2
  const fy=d*.54
  const side=new T.Shape()
  side.moveTo(-L,0);side.lineTo(-.425*s,0)
  side.bezierCurveTo(-.424*s,wheel*1.5,-.222*s,wheel*1.5,-.218*s,0)
  side.lineTo(.186*s,0);side.bezierCurveTo(.19*s,wheel*1.5,.401*s,wheel*1.5,.405*s,0)
  side.lineTo(.485*s,0);side.lineTo(L,fy*.89)
  side.quadraticCurveTo(.46*s,fy*1.32,.278*s,fy*1.23)
  side.bezierCurveTo(.19*s,d*1.01,.146*s,d,.05*s,d)
  side.bezierCurveTo(-.007*s,d,-.035*s,d,-.155*s,fy*1.16)
  side.bezierCurveTo(-.397*s,fy*1.50,-.47*s,fy*.70,-L,fy*.28);side.closePath()
  for(const sign of [-1,1]){
   const copy=side.clone()
   plate(copy,[[[-.12*s,fy*1.19],[.003*s,d-2],[.106*s,d-2],[.15*s,fy*1.225]],[[.126*s,d-2.5],[.168*s,fy*1.225],[.236*s,fy*1.245]]],t,sign*w-t/2,.23)
   const sill=plate([[-.2*s,.5],[.17*s,.5],[.15*s,3.2],[-.19*s,1.6]],[],1.3,sign>0?w+t/2:-w-t/2-1.3)
  }
  function bridge(nodes){
   const g=plate(nodes,[],2*w-t,-w+t/2,.23)
   return g
  }
  bridge([[-L,.3],[-L,fy*.28],[-s*.40,fy*1.03],[-s*.31,fy*1.19],[-s*.16,fy*1.15],[-s*.16,fy*1.15-t],[-s*.31,fy*1.19-t],[-s*.40,fy*1.03-t],[-L+t,fy*.28-t],[-L+t,.3]])
  bridge([[-s*.021,d-1],[s*.045,d],[s*.135,d-.65],[s*.135,d-.65-t],[s*.045,d-t],[-s*.021,d-1-t]])
  bridge([[s*.265,fy*1.20],[s*.431,fy*1.18],[L,fy*.89],[L,.6],[L-t,.6],[L-t,fy*.89-t],[s*.43,fy*1.18-t],[s*.265,fy*1.2-t]])
 }
 // Account for bevels and projecting flanges in the requested overall envelope.
 group.updateMatrixWorld()
 const box=new T.Box3().setFromObject(group,true)
 const axis=id==='shield'?'y':'x'
 group.scale[axis]=s/(box.max[axis]-box.min[axis])
 if(id==='gt'){group.scale.y=d/(box.max.y-box.min.y);group.scale.z=f/(box.max.z-box.min.z)}
 group.updateMatrixWorld()
 box.setFromObject(group,true)
 group.position.sub(box.getCenter(new T.Vector3()));group.updateMatrixWorld()
 return group
}
export function mount(el,p,params){
 let renderer
 try{renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})}
 catch{el.textContent='三维预览需要 WebGL 2。仍可编辑参数并保存评审条件。';return null}
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 el.replaceChildren(renderer.domElement)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.2,2000)
 const control=new OrbitControls(camera,renderer.domElement)
 control.enablePan=false
 scene.add(new T.HemisphereLight(0xffffff,0xcde8ff,1.65))
 for(const [x,y,z,a] of [[-4,7,4,2.2],[5,4,-2,2],[-1,-2,6,.84]]){
  const light=new T.DirectionalLight(0xffffff,a);light.position.set(x,y,z);scene.add(light)
 }
 const draw=()=>renderer.render(scene,camera)
 control.addEventListener('change',draw)
 let group,rad,wire=false
 function release(){if(!group)return;scene.remove(group);group.traverse(m=>{m.material?.dispose();m.geometry?.dispose()})}
 function reset(){
  const distance=p.id==='gt'?Math.max(1.53,2/camera.aspect):2.08/Math.min(1,camera.aspect)
  camera.position.set(...(p.id==='gt'?[-.61,.44,1]:[.46,.31,1])).normalize().multiplyScalar(rad*distance)
  control.target.set(0,0,0);control.update();draw()
 }
 function resize(){renderer.setSize(el.clientWidth,el.clientHeight);camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();if(group)draw()}
 function build(next){
  release();group=shell(p.id,next);scene.add(group);rad=new T.Box3().setFromObject(group).getSize(new T.Vector3()).length()
  group.children.forEach(x=>x.material.wireframe=wire)
  control.minDistance=rad*.28;control.maxDistance=rad*8
  if(camera.position.length()<rad*.45||camera.position.length()>rad*6)reset()
  draw()
 }
 resize();build(params);reset()
 const observer=new ResizeObserver(resize);observer.observe(el)
 return {build,reset,mesh(){wire=!wire;group.children.forEach(x=>x.material.wireframe=wire);draw();return wire},
  stl(){group.updateMatrixWorld(true);return new Blob([new STLExporter().parse(group,{binary:true})],{type:'model/stl'})},
  dispose(){release();control.dispose();renderer.dispose();renderer.forceContextLoss();observer.disconnect()}}
}
