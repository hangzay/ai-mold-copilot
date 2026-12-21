importScripts('./kernel/occt-import-js.js')
self.onmessage = async ({data})=>{
 try{
   const occt=await occtimportjs({locateFile: name=>new URL('./kernel/'+name,self.location).href})
   const result=occt.ReadStepFile(new Uint8Array(data),{linearUnit:'millimeter'})
   if(!result.success||!result.meshes.length)throw Error()
   const send=[]
   const shapes=result.meshes.map(m=>{
     const pos=new Float32Array(m.attributes.position.array),index=new Uint32Array(m.index.array)
     send.push(pos.buffer,index.buffer)
     return {pos,index}
   })
   postMessage(shapes,send)
 }catch{postMessage(null)}
}
