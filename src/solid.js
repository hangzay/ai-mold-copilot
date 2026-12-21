import * as T from 'three'
import factory from 'manifold-3d'
import {STLExporter} from 'three/addons/exporters/STLExporter.js'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import {step} from './viewer.js'
export const V=a=>new T.Vector3().fromArray(a)
export const round=n=>+n.toFixed(3)
export const dims=g=>g.box.getSize(new T.Vector3()).toArray()
export const center=g=>g.box.getCenter(new T.Vector3()).toArray()
export function geometry(pos,index){
 const box=new T.Box3().setFromBufferAttribute(new T.BufferAttribute(pos,3))
 if(!pos.length||!index.length||pos.length%3||index.length%3||!pos.every(Number.isFinite)||!index.every(i=>i<pos.length/3)||!box.min.distanceTo(box.max))throw Error('几何为空或坐标无效')
 return {pos,index,box}
}
export const threeGeom=g=>{
 const b=new T.BufferGeometry()
 b.setAttribute('position',new T.BufferAttribute(g.pos,3));b.setIndex(new T.BufferAttribute(g.index,1))
 return b
}
export function readGeom(obj){
 const a=obj.getAttribute('position')
 return geometry(new Float32Array(a.array),obj.index?new Uint32Array(obj.index.array):Uint32Array.from({length:a.count},(_,i)=>i))
}
export function part(g,name,color='#2e9499'){
 return {g,base:g,pivot:center(g),name,color,move:[0,0,0],angles:[0,0,0],gates:[],edits:[],hidden:false}
}
export function matrix(p){
 const rotation=new T.Quaternion().setFromEuler(new T.Euler(...p.angles.map(T.MathUtils.degToRad)))
 return new T.Matrix4().makeRotationFromQuaternion(rotation).setPosition(V(p.pivot).add(V(p.move)).sub(V(p.pivot).applyQuaternion(rotation)))
}
export function bounds(parts){
 const b=new T.Box3()
 const v=new T.Vector3()
 for(const part of parts){
  if(!part.angles.some(Boolean))b.union(part.g.box.clone().translate(V(part.move)))
  else{
   const m=matrix(part),pos=part.g.pos
   for(let i=0;i<pos.length;i+=3)b.expandByPoint(v.fromArray(pos,i).applyMatrix4(m))
  }
 }
 return b
}
export function onSurface(g,xyz){
 const pt=V(xyz),tri=new T.Triangle(),near=new T.Vector3(),n=new T.Vector3()
 let min=Infinity,winner=null
 for(let i=0;i<g.index.length;i+=3){
  tri.a.fromArray(g.pos,3*g.index[i]);tri.b.fromArray(g.pos,3*g.index[i+1]);tri.c.fromArray(g.pos,3*g.index[i+2])
  tri.closestPointToPoint(pt,near)
  const d=near.distanceToSquared(pt)
  if(d<min&&tri.getNormal(n).lengthSq()>.9){min=d;winner={at:near.toArray(),normal:n.toArray()}}
 }
 if(!winner)throw Error('没有有效的表面。')
 return winner
}
export function resizePart(p,axis,val,uniform=false){
 const n=dims(p.g)[axis]
 if(!n||!Number.isFinite(val)||val<.01||val>100000||val/n<.001||val/n>1000)throw Error('请检查目标尺寸和原始厚度。')
 const scale=new T.Vector3(1,1,1);if(uniform)scale.setScalar(val/n);else scale.setComponent(axis,val/n)
 const pivot=V(p.pivot),warp=v=>v.sub(pivot).multiply(scale).add(pivot)
 const pos=p.g.pos.slice(),tmp=new T.Vector3()
 for(let i=0;i<pos.length;i+=3)warp(tmp.fromArray(pos,i)).toArray(pos,i)
 const gates=p.gates.map(a=>({...a,at:warp(V(a.at)).toArray(),normal:V(a.normal).divide(scale).normalize().toArray()}))
 const g=geometry(pos,p.g.index)
 return {...p,g,gates}
}
let pending
async function kernel(){
 if(!pending)pending=(async()=>{
  const wasmBinary=new Uint8Array(await (await fetch('./kernel/manifold.wasm')).arrayBuffer())
  const m=await factory({wasmBinary,locateFile:name=>name});m.setup();return m
 })().catch(e=>{pending=null;throw Error('几何内核未能加载，请重新打开工作台。')})
 return pending
}
export async function operation(fn){
 const m=await kernel(),lib=m.Manifold
 const pool=[],use=v=>{pool.push(v);return v}
 function load(g){
  const mesh=new m.Mesh({numProp:3,vertProperties:g.pos,triVerts:g.index})
  const merge=mesh.merge(Math.max(1e-7,g.box.min.distanceTo(g.box.max)*1e-7))
  const obj=use(new lib(merge))
  if(obj.isEmpty()||obj.status()!=='NoError')throw Error('模型含开口或非流形边，无法进行实体运算。')
  return obj
 }
 const extract=obj=>{
  if(obj.isEmpty()||obj.status()!=='NoError')throw Error('当前操作没有保留有效实体。')
  const r=obj.getMesh()
  return geometry(r.vertProperties.slice(),r.triVerts.slice())
 }
 function tool(a,type){
  const n=V(a.normal),v=V(a.at)
  const cut=['hole','pocket'].includes(type),depth=a.h
  const overlap=Math.min(.25,Math.max(.015,depth*.18)),h=depth+overlap
  const start=cut?-depth:-overlap
  const quat=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),n)
  const box=type==='pocket'||type==='rib'
  const base=box?use(lib.cube([a.d,a.w,h],true)):use(lib.cylinder(h,a.d/2,a.d/2,128,true))
  const mat=new T.Matrix4().makeRotationFromQuaternion(quat).setPosition(v.addScaledVector(n,start+h/2))
  return use(base.transform(mat.elements))
 }
 try{return fn({load,extract,use,tool,lib})}
 catch(e){if(/[\u3400-\u9fff]/.test(e.message))throw e;throw Error('该零件的网格未封闭或面方向不一致。请修复后再进行实体操作。')}
 finally{for(const obj of pool.reverse())obj.delete()}
}
// Parallel planes are in the parent's local frame. Only commit the finished batch.
export function split(p,axis,k){
 const cuts=Array.isArray(k)?k:[k]
 if(![0,1,2].includes(axis)||!cuts.length||cuts.some((n,i)=>!Number.isFinite(n)||n<=0||n>=100||(i&&n<=cuts[i-1])))throw Error('切面位置无效。')
 return operation(({use,load,extract})=>{
  const obj=load(p.g),normal=[0,0,0];normal[axis]=1
  const offsets=cuts.map(n=>p.g.box.min.getComponent(axis)+n*dims(p.g)[axis]/100)
  const slices=[]
  let rest=obj
  for(const offset of offsets){
   const [plus,minus]=rest.splitByPlane(normal,offset).map(use)
   slices.push(minus);rest=plus
  }
  slices.push(rest)
  const total=obj.volume()
  if(slices.some(x=>x.isEmpty()||x.volume()<1e-7)||Math.abs(slices.reduce((v,x)=>v+x.volume(),0)-total)>Math.max(1e-6,Math.abs(total)*.0001))throw Error('当前切面未得到有效分件。请调整方向或位置。')
  return slices.map((x,i)=>{
   const g=extract(x),pivot=center(g),move=V(pivot).applyMatrix4(matrix(p)).sub(V(pivot)).toArray()
   const code=p.code+'.'+(i+1)
   const color=['#098980','#4376bc','#d77d32','#805aaf'][i%4]
   const name=(p.rootName||p.name)+' · '+code
   const spread=V(p.spread||[0,0,0]).addScaledVector(V(normal).transformDirection(matrix(p)),(i-(slices.length-1)/2)*p.g.box.min.distanceTo(p.g.box.max)*.35)
   return {...part(g,name,color),spread:spread.toArray(),code,rootName:p.rootName||p.name,angles:p.angles,move,gates:p.gates.filter(a=>offsets.filter(d=>a.at[axis]>=d).length===i),edits:[...p.edits,'分割 '+'XYZ'[axis]+' '+cuts.join(' / ')+'%']}
  })
 })
}
export function modify(p,features){
 return operation(({use,load,extract,tool})=>{
  let result=load(p.g)
  const before=result.volume()
  for(const f of features){
   const t=tool(f,f.type)
   const removed=['pocket','hole'].includes(f.type)
   const next=use(removed?result.subtract(t):result.add(t))
   const difference=next.volume()-result.volume()
   if(!Number.isFinite(difference)||Math.abs(difference)<1e-7)throw Error('特征与已有实体没有有效变化。请调整位置或尺寸。')
   if(!removed&&difference>=t.volume()-1e-7)throw Error('新增特征与零件分离，请重新在表面取点。')
   result=next
  }
  return {g:extract(result),volume:result.volume()-before}
 })
}
export async function withGates(p){
 if(!p.gates.length)return p
 return {...p,...await modify(p,p.gates)}
}
export async function exportStl(parts,residue=false){
 const group=new T.Group(),mat=new T.MeshBasicMaterial()
 for(const p of parts){
  const b=residue?await withGates(p):p
  const mesh=new T.Mesh(threeGeom(b.g),mat)
  mesh.applyMatrix4(matrix(p));group.add(mesh)
 }
 group.updateMatrixWorld(true)
 const out=new STLExporter().parse(group,{binary:true})
 group.children.forEach(m=>m.geometry.dispose());mat.dispose()
 return new Blob([out],{type:'model/stl'})
}
async function components(g){
 // A STEP solid can include enclosed void shells. Never turn these into additional material.
 try{return await operation(({load,use,extract})=>{
  const items=load(g).decompose().map(use)
  if(items.length>1&&items.length<250&&items.every(s=>s.volume()>0))return items.map(extract)
  return [g]
 })}catch{return [g]}
}
export async function importParts(file,quality,live){
 if(!file.size||file.size>30*1024**2)throw Error('文件需在 30 MB 以内。')
 if(!/\.(stp|step|stl|igs|iges)$/i.test(file.name))throw Error('可导入 STEP、IGES 或 STL 文件。')
 const raw=await file.arrayBuffer(),list=[],stl=/\.stl$/i.test(file.name)
 if(stl&&raw.byteLength>=84&&new DataView(raw).getUint32(80,true)>Math.floor((raw.byteLength-84)/50)&&!new TextDecoder().decode(raw.slice(0,100)).trimStart().startsWith('solid'))throw Error('STL 数据不完整')
 const geos=stl?[new STLLoader().parse(raw)]:await step(raw,live,/\.ige?s$/i.test(file.name),quality)
 if(!geos.length)throw Error('未找到三角网格')
 let i=0
 for(const geo of geos){
  if(!live())return
  const g=readGeom(geo)
  const chunks=g.index.length>1500000?[g]:await components(g)
  const name=geo.name&&!geo.name.startsWith('Open CASCADE')?geo.name.slice(0,55):'实体'
  for(const chunk of chunks){
   const c=geo.userData.tint
   list.push(part(chunk,name+' · '+String(++i).padStart(2,'0'),c?.length>=3?'#'+new T.Color().fromArray(c).getHexString():['#238e94','#6187ad','#92a8b4','#4974a0'][(i-1)%4]))
  }
  geo.dispose()
 }
 return list
}
