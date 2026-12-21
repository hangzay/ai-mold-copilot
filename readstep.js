importScripts('./kernel/occt-import-js.js')
self.onmessage = async ({data})=>{
 try{
   const occt=await occtimportjs({locateFile: name=>new URL('./kernel/'+name,self.location).href})
   const opts={linearUnit:'millimeter'}
   const settings={ultra:[.00004,.055],fine:[.00012,.11],coarse:[.004,.75]}[data.quality]
   if(settings)Object.assign(opts,{linearDeflectionType:'bounding_box_ratio',linearDeflection:settings[0],angularDeflection:settings[1]})
   const read=data.iges?occt.ReadIgesFile:occt.ReadStepFile
   const result=read(new Uint8Array(data.buffer),opts)
   if(!result.success||!result.meshes.length)throw Error()
   const send=[]
   const names=[]
   function visit(n,parent=''){
    const label=n.name||parent
    for(const i of n.meshes||[])names[i]=label
    for(const child of n.children||[])visit(child,label)
   }
   if(result.root)visit(result.root)
   const shapes=result.meshes.map((m,i)=>{
     const pos=new Float32Array(m.attributes.position.array),index=new Uint32Array(m.index.array)
     send.push(pos.buffer,index.buffer)
     return {pos,index,name:m.name||names[i]||'',color:m.color}
   })
   postMessage(shapes,send)
 }catch{postMessage(null)}
}
