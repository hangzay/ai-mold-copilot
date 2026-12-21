import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {part,readGeom,geometry,operation} from './solid.js'
import {shell} from './shapes.js'
const labels={shield:['盾板基体','前装甲','观察孔边框','左加强筋','右加强筋'],frame:['窗框基体','左侧板','左定位座','右侧板','右定位座','顶部法兰'],hood:['前盖基板','左侧加强筋','右侧加强筋','中央加强筋'],shoulder:['肩甲基体','左连接耳','右连接耳','底部挡板']}
export async function sample(id,c){
 if(id==='gt')return coupe(c)
 const s=shell(id,c),out=[]
 for(const [i,m] of s.children.entries()){
  m.geometry.applyMatrix4(m.matrixWorld)
  out.push(part(readGeom(m.geometry),labels[id][i],['#2e8d98','#6292ac','#2b5a79','#a5bcc6','#709bac','#3f7286'][i]))
 }
 s.traverse(m=>{m.material?.dispose();m.geometry?.dispose()})
 return out
}
// Profiles of the toy car are specified along the length of the vehicle.
function skin(rows,smooth=4){
 const curves=rows.map(([x,a,b,z])=>{
  const h=b-a
  return [[0,b],[z*.61,b-h*.04],[z*.89,b-h*.15],[z*.99,b-h*.32],[z,a+h*.24],[z*.94,a+h*.03],[z*.69,a],[0,a],[-z*.69,a],[-z*.94,a+h*.03],[-z,a+h*.24],[-z*.99,b-h*.32],[-z*.89,b-h*.15],[-z*.61,b-h*.04]].map(([w,y])=>new T.Vector3(x,y,w))
 })
 const n=curves[0].length,count=(rows.length-1)*smooth
 const lines=curves[0].map((_,j)=>new T.CatmullRomCurve3(curves.map(r=>r[j]),false,'catmullrom',.38).getPoints(count))
 const xyz=[],tri=[]
 for(let k=0;k<=count;k++)for(let j=0;j<n;j++){
  const a=k*n+j,b=k*n+(j+1)%n
  xyz.push(...lines[j][k].toArray())
  if(k<count)tri.push(a,b,a+n,b,b+n,a+n)
 }
 for(let j=1;j<n-1;j++){
  const base=count*n
  tri.push(0,j+1,j,base,base+j,base+j+1)
 }
 return geometry(new Float32Array(xyz),new Uint32Array(tri))
}
function geom(g,x,y,z,rot=[0,0,0]){
 g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));g.translate(x,y,z)
 const b=readGeom(g);g.dispose();return b
}
function roundBox(x,y,z,w,h,d,r,rot){return geom(new RoundedBoxGeometry(w,h,d,3,r),x,y,z,rot)}
function tire(x,y,z,r,depth){
 const g=new T.CylinderGeometry(r,r,depth,72)
 return geom(g,x,y,z,[Math.PI/2,0,0])
}
async function coupe(c){
 const teal='#009e99',glass='#18364b',dark='#233446',silver='#b9ccda',parts=[]
 const push=(name,g,color=teal)=>parts.push(part(g,name,color))
 const outer=skin([[-91,5,12,30],[-88,3,17,34],[-76,2,22,37],[-58,2,29,39],[-40,2,24,37],[-27,2,22,35],[-5,2,21,34], [21,2,22,36],[39,2,25,38],[58,2,29,39],[75,3,25,38],[88,5,23,36],[91,8,19,34]],7)
 const body=await operation(({load,use,extract,lib})=>{
  let obj=load(outer)
  const punch=(g)=>{obj=use(obj.subtract(load(g)))}
  const inner=use(obj.scale([1-c.wall/91,1,1-c.wall/36]))
  obj=use(obj.subtract(use(inner.translate([0,-c.wall,0]))))
  for(const x of [-57,57])for(const sign of [-1,1]){
   const well=use(lib.cylinder(22,16.5,16.5,80,true))
   obj=use(obj.subtract(use(well.translate([x,9,sign*35]))))
  }
  punch(roundBox(-91,9,0,5,6,37,1.6))
  return extract(obj)
 })
 push('车身外壳',body)
 push('座舱玻璃',skin([[-36,18,22,26],[-28,18,25,30],[-10,17,34,29],[4,17,36,28],[22,17,36,28],[36,18,33,29],[57,19,25,30],[61,21,23,28]]),glass)
 push('车顶盖板',skin([[-11,33,34,18],[-4,34,36,22],[10,35,37,23],[21,35,36.8,23],[32,32.5,34.6,21],[39,30.8,32,17]]))
 push('前格栅',roundBox(-90.3,9,0,1.5,5.7,36,1.2),dark)
 push('尾翼',roundBox(79,30.6,0,11,2.1,72,.82,[0,0,.09]),'#226071')
 for(const s of [1,-1]){
  const side=s===1?'左':'右'
  push(side+'侧裙',roundBox(0,3.6,s*34.35,77,4.4,4.1,1.4),'#224756')
  push(side+'前灯',roundBox(-84,15,s*25,9,2.7,13,1.22,[0,-s*.35,.36]),'#d9f7ff')
  push(side+'尾灯',roundBox(88.1,17,s*23,2.2,3,21,1.1,[0,s*.18,0]),'#ec4e3f')
  push(side+'尾翼支座',roundBox(79,26.5,s*18,5.6,7,2,.6),dark)
  push(side+'窗柱',roundBox(21,27,s*25.9,3,16,2.2,.62,[-s*.28,0,-.26]),dark)
  push(side+'后视镜',roundBox(-19,25,s*34.5,7,3.6,8,1.5))
  for(const x of [-57,57]){
   const prefix=side+(x<0?'前':'后')
   push(prefix+'轮胎',tire(x,9,s*32,15,13),'#243443')
   const hub=await operation(({lib,extract,use})=>{
    let wheel=use(lib.cylinder(1.4,10.7,10.7,80,true))
    for(let i=0;i<8;i++){
     const hole=use(lib.cylinder(4,2.23,2.23,24,true))
     const a=i*Math.PI/4
     wheel=use(wheel.subtract(use(hole.translate([6.7*Math.cos(a),6.7*Math.sin(a),0]))))
    }
    return extract(use(wheel.translate([x,9,s*38.6])))
   })
   push(prefix+'轮毂',hub,silver)
   push(prefix+'轴盖',tire(x,9,s*39.4,3.4,.6),'#335167')
  }
 }
 for(const p of parts){
  const g=p.g,a=g.pos
  for(let i=0;i<a.length;i+=3){a[i]*=c.size/182;a[i+1]*=c.detail/37;a[i+2]*=c.feature/79.4}
  Object.assign(p,part(geometry(a,g.index),p.name,p.color))
 }
 return parts
}
