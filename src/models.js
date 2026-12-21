import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {part,readGeom,geometry,operation,bounds} from './solid.js'
import {shell} from './shapes.js'
const labels={shield:['盾板基体','前装甲','观察孔边框','左加强筋','右加强筋'],frame:['窗框基体','左侧板','左定位座','右侧板','右定位座','顶部法兰'],hood:['前盖基板','左侧加强筋','右侧加强筋','中央加强筋'],shoulder:['肩甲基体','左连接耳','右连接耳','底部挡板']}
const colors={shield:['#214e86','#306aaa','#e5bd6a','#c4d8e7','#c4d8e7'],frame:['#c53834','#26374c','#bdccda','#26374c','#bdccda','#354d67'],hood:['#e5991d','#30425a','#30425a','#465b6e'],shoulder:['#bbcddd','#426690','#426690','#c7553a']}
export async function sample(id,c){
 if(id==='gt')return coupe(c)
 const s=shell(id,c),out=[]
 for(const [i,m] of s.children.entries()){
  m.geometry.applyMatrix4(m.matrixWorld)
  out.push(part(readGeom(m.geometry),labels[id][i],colors[id][i]))
 }
 s.traverse(m=>{m.material?.dispose();m.geometry?.dispose()})
 return out
}
// Profiles of the toy car are specified along the length of the vehicle.
function skin(rows,smooth=4){
 const curves=rows.map(([x,a,b,z])=>{
  const h=b-a
  const v=[[0,b],[z*.56,b-h*.035],[z*.82,b-h*.09],[z*.965,b-h*.21],[z,b-h*.35],[z*.972,a+h*.27],[z*.94,a+h*.06],[z*.71,a],[0,a],[-z*.71,a],[-z*.94,a+h*.06],[-z*.972,a+h*.27],[-z,b-h*.35],[-z*.965,b-h*.21],[-z*.82,b-h*.09],[-z*.56,b-h*.035]].map(([w,y])=>new T.Vector3(x,y,w))
  return new T.CatmullRomCurve3(v,true,'catmullrom',.31).getPoints(v.length*4).slice(0,-1)
 })
 const n=curves[0].length,count=(rows.length-1)*smooth
 const lines=curves[0].map((_,j)=>new T.CatmullRomCurve3(curves.map(r=>r[j]),false,'catmullrom',.38).getPoints(count))
 const xyz=[],tri=[]
 for(let k=0;k<=count;k++)for(let j=0;j<n;j++){
  const a=k*n+j,b=k*n+(j+1)%n
  xyz.push(...lines[j][k].toArray())
  if(k<count)tri.push(a,b,a+n,b,b+n,a+n)
 }
 const cap=xyz.length/3
 for(const [x,a,b] of [rows[0],rows.at(-1)])xyz.push(x,(a+b)/2,0)
 for(let j=0;j<n;j++){
  const base=count*n,l=(j+1)%n
  tri.push(cap,l,j,cap+1,base+j,base+l)
 }
 return geometry(new Float32Array(xyz),new Uint32Array(tri))
}
function geom(g,x,y,z,rot=[0,0,0]){
 g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));g.translate(x,y,z)
 const b=readGeom(g);g.dispose();return b
}
function roundBox(x,y,z,w,h,d,r,rot){return geom(new RoundedBoxGeometry(w,h,d,3,r),x,y,z,rot)}
function tire(x,y,z){
 const half=[[15,0],[15,1.07],[14.64,1.16],[14.64,1.48],[15,1.58],[15,3.57],[14.62,3.68],[14.62,4.05],[15,4.15],[14.96,4.9],[14.87,5.38],[14.62,5.86],[14.24,6.23],[13.72,6.46],[13.16,6.5],[13,6.38],[12.84,6.47],[11.88,6.47],[11.8,6.33],[11.6,6.33],[11.5,6.47],[10,6.47],[9.8,6.28]]
 const points=[...half,[.02,5.4],[.02,-5.4],...half.slice().reverse().map(([r,d])=>[r,-d])]
 return geom(new T.LatheGeometry(points.map(([r,d])=>new T.Vector2(r,d)),112),x,y,z,[Math.PI/2,0,0])
}
function alloy(){
 const shape=new T.Shape()
 shape.absarc(0,0,10.6,0,2*Math.PI,false)
 for(let j=0;j<10;j++){
  const phase=j*Math.PI/5
  const pts=[[2.88,-.126],[8.85,-.145],[9.55,-.095],[9.55,.245],[8.95,.313],[3.45,.161]]
  const slot=new T.Path()
  pts.forEach(([r,a],i)=>slot[i?'lineTo':'moveTo'](r*Math.cos(phase+a),r*Math.sin(phase+a)))
  slot.closePath();shape.holes.push(slot)
 }
 return new T.ExtrudeGeometry(shape,{depth:.89,bevelThickness:.14,bevelSize:.11,bevelSegments:3,curveSegments:64})
}
async function coupe(c){
 const teal='#007a77',glass='#0a1a2c',dark='#142332',silver='#b2c4d4',parts=[]
 const push=(name,g,color=teal)=>parts.push({...part(g,name,color),finish:name.endsWith('轮胎')?'tyre':name.endsWith('轮毂')?'chrome':color===glass?'glass':color===teal?'paint':'satin'})
 const outer=skin([[-91,5,12,30],[-88,3,17,34],[-76,2,22,37],[-58,2,29,39],[-40,2,24,37],[-27,2,22,35],[-5,2,21,34], [21,2,22,36],[39,2,25,38],[58,2,29,39],[75,3,25,38],[88,5,23,36],[91,8,19,34]],7)
 const body=await operation(({load,use,extract,lib})=>{
  let obj=load(outer)
  const punch=(g)=>{obj=use(obj.subtract(load(g)))}
  const inner=use(obj.scale([1-c.wall/91,1,1-c.wall/36]))
  obj=use(obj.subtract(use(inner.translate([0,-c.wall,0]))))
  for(const x of [-57,57])for(const sign of [-1,1]){
   const well=use(lib.cylinder(28,16.05,16.05,120,true))
   obj=use(obj.subtract(use(well.translate([x,9,sign*35]))))
   if(x<0){
    for(let k=0;k<3;k++){
     punch(roundBox(-32+k*2.85,14,sign*34.5,1.7,7,7,.53,[0,0,-.27]))
     punch(roundBox(-56+k*3.1,28,sign*14,1.6,11,13,.57,[0,sign*.14,0]))
    }
    punch(roundBox(-89.3,9.1,sign*25,11,4.2,8,1.4,[0,sign*.16,0]))
    punch(roundBox(30,11.3,sign*35,5,11,7,1.8,[0,sign*.22,-.4]))
   }
  }
  punch(roundBox(-91,9,0,5,6,37,1.6))
  return extract(obj)
 })
 push('车身外壳',body)
 push('座舱玻璃',skin([[-36,18,22,24],[-28,18,25,28],[-10,17,33.6,28],[4,17,36,27.5],[22,17,36,27.8],[36,18,33,28],[57,19,25,30],[61,21,23,28]],8),glass)
 push('车顶盖板',skin([[-11,33,34,18],[-4,34,36,22],[10,35,37,23],[21,35,36.8,23],[32,32.5,34.6,21],[39,30.8,32,17]],7))
 const grille=await operation(({load,use,extract})=>{
  let grille=load(roundBox(-90.22,9,0,1.5,5.7,36,1.2))
  for(let j=-7;j<=7;j++){
   const slot=load(roundBox(-90.95,9,2.19*j,1.3,4.25,1.26,.42,[.18,0,0]))
   grille=use(grille.subtract(slot))
  }
  return extract(grille)
 })
 push('前格栅',grille,dark)
 push('尾翼',await operation(({load,use,extract})=>{
  let wing=load(roundBox(79,30.6,0,10.2,1.45,72,.56,[0,0,.15]))
  for(const s of [-1,1])wing=use(wing.add(load(roundBox(79.8,30.5,s*35.9,13,4.7,.88,.36,[0,0,.18]))))
  return extract(wing)
 }),dark)
 for(const s of [1,-1]){
  const side=s===1?'左':'右'
  push(side+'侧裙',roundBox(0,3.6,s*34.35,77,4.4,4.1,1.4),'#224756')
  push(side+'前灯',roundBox(-83.8,16.1,s*24.4,9.8,2.9,14,1.38,[s*.13,-s*.55,.37]),'#caf3ff')
  push(side+'尾灯',roundBox(88.1,17,s*23,2.2,3,21,1.1,[0,s*.18,0]),'#ec4e3f')
  push(side+'尾翼支座',roundBox(79,26.5,s*18,5.6,7,2,.6),dark)
  push(side+'窗柱',roundBox(21,26.45,s*27.65,2.85,15.3,2.15,.74,[-s*.16,0,-.26]),dark)
  push(side+'后视镜',roundBox(-18.8,24,s*32.8,6,3.7,10.7,1.75,[s*.21,-s*.26,0]))
  for(const x of [-57,57]){
   const prefix=side+(x<0?'前':'后')
   push(prefix+'轮胎',tire(x,9,s*32),'#141a22')
   push(prefix+'轮毂',geom(alloy(),x,9,s*38.02,[0,s>0?0:Math.PI,0]),silver)
   push(prefix+'轴盖',geom(new T.CylinderGeometry(2.25,2.25,.7,64),x,9,s*39.21,[Math.PI/2,0,0]),'#132330')
  }
 }
 const envelope=bounds(parts).getSize(new T.Vector3())
 for(const p of parts){
  const g=p.g,a=g.pos
  for(let i=0;i<a.length;i+=3){a[i]*=c.size/envelope.x;a[i+1]*=c.detail/37;a[i+2]*=c.feature/envelope.z}
  Object.assign(p,part(geometry(a,g.index),p.name,p.color))
 }
 return parts
}
