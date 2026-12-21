import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import {STLExporter} from 'three/addons/exporters/STLExporter.js'
import {surfaceDesk} from './surface.js'
function step(buffer,live){
 return new Promise((resolve,reject)=>{
  const worker=new Worker('./readstep.js')
  const start=Date.now()
  const close=()=>{worker.terminate();clearInterval(timer)}
  const fail=()=>{close();reject(Error('解析失败，请确认文件为有效的 STEP 实体或尝试简化模型。'))}
  const timer=setInterval(()=>{if(!live()||Date.now()-start>75000)fail()},400)
  worker.onerror=fail
  worker.onmessage=({data})=>{
    close()
    if(!data)return fail()
    resolve(data.map(m=>{
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.BufferAttribute(m.pos,3))
     g.setIndex(new T.BufferAttribute(m.index,1))
     return g
    }))
  }
  worker.postMessage(buffer,[buffer])
 })
}
export async function preview(el,file,live){
 const stl=/\.stl$/i.test(file.name),raw=await file.arrayBuffer()
 const digest=crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)).slice(0,16),n=>n.toString(16).padStart(2,'0')).join(''):''
 if(!live())return
 if(stl&&raw.byteLength>=84&&new DataView(raw).getUint32(80,true)>Math.floor((raw.byteLength-84)/50)&&!new TextDecoder().decode(raw.slice(0,250)).trimStart().startsWith('solid'))throw Error('无法识别 STL 数据')
 const geo=stl?[new STLLoader().parse(raw)]:await step(raw,live)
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
 return {...desk,get dims(){return dims()},digest,
  mesh(){mat.wireframe=!mat.wireframe;desk.render();return mat.wireframe},
  stl(){
   // Preserve the imported coordinate system. Scale around the model centre, not the camera.
   const output=new T.Group()
   for(const mesh of meshes)output.add(new T.Mesh(mesh.geometry,mat))
   output.scale.copy(root.scale);output.position.copy(center).sub(center.clone().multiply(root.scale))
   output.updateMatrixWorld(true)
   return new Blob([new STLExporter().parse(output,{binary:true})],{type:'model/stl'})
  },
  dispose(){desk.dispose();control.dispose();[...geo,...edges].forEach(g=>g.dispose());edgeMaterial.dispose();mat.dispose();renderer.dispose();renderer.forceContextLoss()}}
}
