import * as T from 'three'
import {V} from './solid.js'
// Refine long triangles on the display copy only. An edge midpoint is shared by
// both neighbours so paths can cross the interior of broad planar CAD faces.
function subdivide(src,spacing){
 const limit=src.index.length/3+68000
 const tri=[],pos=Array.from(src.pos),mid=new Map()
 function span(a,b){
  return (pos[3*a]-pos[3*b])**2+(pos[3*a+1]-pos[3*b+1])**2+(pos[3*a+2]-pos[3*b+2])**2
 }
 function visit(a,b,c){
  const x=span(a,b),y=span(b,c),z=span(c,a)
  if(tri.length>limit*3)throw Error('budget')
  if(Math.max(x,y,z)<=spacing**2){tri.push(a,b,c);return}
  if(y>x&&y>=z)[a,b,c]=[b,c,a]
  else if(z>x&&z>y)[a,b,c]=[c,a,b]
  const code=Math.min(a,b)+':'+Math.max(a,b)
  if(!mid.has(code)){
   mid.set(code,pos.length/3)
   for(let i=0;i<3;i++)pos.push((pos[3*a+i]+pos[3*b+i])/2)
  }
  const j=mid.get(code)
  visit(a,j,c);visit(j,b,c)
 }
 const ix=src.index
 for(let i=0;i<ix.length;i+=3)visit(ix[i],ix[i+1],ix[i+2])
 return {pos:Float32Array.from(pos),index:Uint32Array.from(tri)}
}
// Shortest walk along triangle edges from multiple user-selected points.
// Coincident seam vertices share graph nodes. Disconnected regions stay grey.
export function reach(g,points){
 if(g.index.length>1050000)throw Error('距离色图最多支持 35 万个三角面，请用快速细分重新导入。')
 if(g.index.length<180000){
  const diag=g.box.min.distanceTo(g.box.max)
  for(const cells of [38,19,10]){
   try{g=subdivide(g,diag/cells);break}catch(e){if(e.message!=='budget')throw e}
  }
 }
 const book=new Map(),map=[],v=[],edges=[]
 for(let i=0;i<g.pos.length;i+=3){
  const key=g.pos[i].toFixed(5)+','+g.pos[i+1].toFixed(5)+','+g.pos[i+2].toFixed(5)
  if(!book.has(key)){book.set(key,v.length);v.push(new T.Vector3().fromArray(g.pos,i));edges.push([])}
  map.push(book.get(key))
 }
 const heap=[],d=v.map(()=>Infinity)
 function add(i,n){
  if(d[i]<=n)return
  d[i]=n
  let j=heap.length;heap.push(null)
  while(j>0){const p=(j-1)>>1;if(heap[p][0]<=n)break;heap[j]=heap[p];j=p}
  heap[j]=[n,i]
 }
 const idx=g.index,tri=new T.Triangle(),near=new T.Vector3()
 const seeds=points.map(p=>({at:V(p.at),min:Infinity,nodes:[]}))
 for(let i=0;i<idx.length;i+=3){
  const a=map[idx[i]],b=map[idx[i+1]],c=map[idx[i+2]]
  edges[a].push(b,c);edges[b].push(c,a);edges[c].push(a,b)
  tri.set(v[a],v[b],v[c])
  for(const seed of seeds){
   tri.closestPointToPoint(seed.at,near)
   const distance=near.distanceToSquared(seed.at)
   if(distance<seed.min){seed.min=distance;seed.nodes=[a,b,c]}
  }
 }
 for(const s of seeds)for(const i of s.nodes)add(i,v[i].distanceTo(s.at))
 while(heap.length){
  const [n,i]=heap[0],last=heap.pop()
  if(heap.length){
   let j=0
   while(true){
    let c=j*2+1
    if(c>=heap.length)break
    if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++
    if(heap[c][0]>=last[0])break
    heap[j]=heap[c];j=c
   }
   heap[j]=last
  }
  if(d[i]!==n)continue
  for(const k of edges[i])if(d[k]>n)add(k,n+v[i].distanceTo(v[k]))
 }
 const max=d.reduce((x,n)=>Number.isFinite(n)?Math.max(x,n):x,0)
 const colors=new Float32Array(g.pos.length)
 const ramp=['#1552b8','#00aed0','#24bb99','#fadc5d','#f2772f'].map(t=>new T.Color(t))
 const temp=new T.Color()
 map.forEach((id,i)=>{
  const x=d[id]/(max||1)*4,k=Math.min(3,Math.floor(x))
  if(!Number.isFinite(x))temp.set('#aab7c0')
  else temp.copy(ramp[k]).lerp(ramp[k+1],x-k)
  temp.toArray(colors,i*3)
 })
 return {colors,max,mesh:g}
}
