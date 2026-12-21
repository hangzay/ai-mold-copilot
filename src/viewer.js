import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import {STLExporter} from 'three/addons/exporters/STLExporter.js'
import {surfaceDesk} from './surface.js'
export function step(buffer,live,iges,quality){
 return new Promise((resolve,reject)=>{
  const worker=new Worker('./readstep.js')
  const start=Date.now()
  const close=()=>{worker.terminate();clearInterval(timer)}
  const fail=()=>{close();reject(Error('解析失败，请检查 STEP 或 IGES 几何，或尝试快速细分。'))}
  const timer=setInterval(()=>{if(!live()||Date.now()-start>75000)fail()},400)
  worker.onerror=fail
  worker.onmessage=({data})=>{
    close()
    if(!data)return fail()
    resolve(data.map(m=>{
     const g=new T.BufferGeometry()
     g.name=m.name;g.userData.tint=m.color
     g.setAttribute('position',new T.BufferAttribute(m.pos,3))
     g.setIndex(new T.BufferAttribute(m.index,1))
     return g
    }))
  }
  worker.postMessage({buffer,iges,quality},[buffer])
 })
}
export async function preview(el,file,live,quality='auto'){
 const stl=/\.stl$/i.test(file.name),raw=await file.arrayBuffer()
 const digest=crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)).slice(0,16),n=>n.toString(16).padStart(2,'0')).join(''):''
 if(!live())return
 if(stl&&raw.byteLength>=84&&new DataView(raw).getUint32(80,true)>Math.floor((raw.byteLength-84)/50)&&!new TextDecoder().decode(raw.slice(0,250)).trimStart().startsWith('solid'))throw Error('无法识别 STL 数据')
 const geo=stl?[new STLLoader().parse(raw)]:await step(raw,live,/\.ige?s$/i.test(file.name),quality)
 if(!live())return
 const group=new T.Group(),scene=new T.Scene()
 const mat=new T.MeshStandardMaterial({color:0x178f9a,metalness:.25,roughness:.46,side:T.DoubleSide,flatShading:true})
 let faces=0
 const edgeMaterial=new T.LineBasicMaterial({color:0x083f54,transparent:true,opacity:.52})
 const edges=[]
 for(const g of geo){
   if(!g.attributes.position?.count||!g.attributes.position.array.every(Number.isFinite))throw Error('模型中存在无效的几何数据')
   faces+=(g.index?.count||g.attributes.position.count)/3
   group.add(new T.Mesh(g,mat))
 }
 const meshes=group.children.slice()
 const bbox=new T.Box3().setFromObject(group,true),dim=bbox.getSize(new T.Vector3()),scale=dim.length()
 if(!Number.isFinite(scale)||!scale||!faces)throw Error('模型中没有可预览的三角面')
 if(faces<55000&&geo.length<100){
  for(const g of geo){const outline=new T.EdgesGeometry(g,28);edges.push(outline);group.add(new T.LineSegments(outline,edgeMaterial))}
 }
 const dims=()=> '包围盒 '+dim.clone().multiply(root.scale).toArray().map(v=>+v.toFixed(3)).join(' × ')+' mm'+(stl?'（假设单位）':'')+'  ·  '+Math.round(faces).toLocaleString()+' 三角面'
 const root=new T.Group(),center=bbox.getCenter(new T.Vector3())
 group.position.sub(center);root.add(group)
 scene.add(root,new T.HemisphereLight(0xffffff,0x9cc3d6,1.82))
 for(const [x,y,z,amount] of [[6,7,3,2.9],[-6,4,-2,2.3],[-3,-6,3,.9]]){
  const d=new T.DirectionalLight(0xffffff,amount);d.position.set(x,y,z);scene.add(d)
 }
 const camera=new T.PerspectiveCamera(33,1,scale/500,scale*30)
 let renderer
 try{renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})}
 catch{throw Error('浏览器未启用 WebGL 2，请开启硬件加速，或直接查看内置样例。')}
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 el.replaceChildren(renderer.domElement)
 const control=new OrbitControls(camera,renderer.domElement)
 const desk=surfaceDesk({el,renderer,control,camera,scene,root,meshes,dim,center})
 const draftMat=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide,roughness:.7})
 const palette=[0x078880,0xf49c23,0x845bbb].map(color=>new T.Color(color)),expanded=[]
 function draft(axis,deg){
  if(!axis){
   meshes.forEach((m,i)=>{m.geometry=geo[i];m.material=mat});desk.render();return ''
  }
  if(faces>800000)return '三角面过多，请用快速细分重新导入。'
  const cut=Math.sin(deg*Math.PI/180),component='XYZ'.indexOf(axis[1]),sign=axis[0]==='-'?-1:1
  let total=0,low=0
  const a=new T.Vector3(),b=a.clone(),c=a.clone()
  meshes.forEach((mesh,i)=>{
   const g=expanded[i]??=(geo[i].index?geo[i].toNonIndexed():geo[i].clone())
   const attr=g.getAttribute('position')
   if(!g.getAttribute('color'))g.setAttribute('color',new T.BufferAttribute(new Float32Array(attr.count*3),3))
   const colors=g.getAttribute('color')
   for(let j=0;j<attr.count;j+=3){
    a.fromBufferAttribute(attr,j).multiply(root.scale)
    b.fromBufferAttribute(attr,j+1).multiply(root.scale).sub(a)
    c.fromBufferAttribute(attr,j+2).multiply(root.scale).sub(a)
    const normal=b.cross(c),area=normal.length()
    const k=sign*normal.getComponent(component)/area
    const index=Math.abs(k)<cut?1:k>0?0:2
    total+=area;if(index===1)low+=area
    for(let n=j;n<j+3;n++)palette[index].toArray(colors.array,n*3)
   }
   colors.needsUpdate=true;mesh.geometry=g;mesh.material=draftMat
  })
  desk.render()
  return '低角度面积占比 '+(100*low/(total||1)).toFixed(1)+'%（按三角面估算）'
 }
 return {...desk,get dims(){return dims()},digest,draft,quality,
  mesh(){draftMat.wireframe=mat.wireframe=!mat.wireframe;desk.render();return mat.wireframe},
  stl(){
   // Preserve the imported coordinate system. Scale around the model centre, not the camera.
   const output=new T.Group()
   for(const mesh of meshes)output.add(new T.Mesh(mesh.geometry,mat))
   output.scale.copy(root.scale);output.position.copy(center).sub(center.clone().multiply(root.scale))
   output.updateMatrixWorld(true)
   return new Blob([new STLExporter().parse(output,{binary:true})],{type:'model/stl'})
  },
  dispose(){desk.dispose();control.dispose();[...geo,...edges,...expanded].forEach(g=>g.dispose());edgeMaterial.dispose();mat.dispose();draftMat.dispose();renderer.dispose();renderer.forceContextLoss()}}
}
