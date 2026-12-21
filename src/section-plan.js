import {operation,dims,round} from './solid.js'
import samples from './step-demo.json'

// Section integrals estimate the material shares, never infer a CAD feature tree.
// Rotate the test direction to +Z so the original coordinates remain unchanged.
export function candidates(p,count){
 const size=dims(p.g)
 return operation(({load,use})=>{
  const obj=load(p.g),choices=[]
  if(obj.volume()<=0)throw Error('自动拆分需要封闭的正体积零件。')
  const n=p.g.index.length>600000?32:64
  for(let axis=0;axis<3;axis++){
   const aligned=axis===2?obj:use(obj.rotate(axis===0?[0,-90,0]:[90,0,0]))
   const profile=[],sum=[0],width=size[axis],start=p.g.box.min.getComponent(axis)
   if(width<=0)continue
   for(let i=0;i<n;i++){
    const sec=aligned.slice(start+(i+.5)*width/n)
    try{
     const area=Math.abs(sec.area())
     profile.push({area,rings:sec.numContour()});sum.push(sum[i]+area)
    }finally{sec.delete()}
   }
   const mass=sum[n],mean=mass/n
   if(!Number.isFinite(mean)||mean<1e-10)continue
   const at=(j)=>sum[j]/mass
   for(const balance of [2,8]){
    const cuts=[],areas=[],loops=[],share=[]
    let prev=0
    for(let q=1;q<count;q++){
     let best=Infinity,idx=0
     for(let i=prev+2;i<n-1;i++){
      const a=profile[i],bias=Math.abs(at(i)-q/count)
      if(a.area<mean*.008||!a.rings||bias>.48/count||at(i)-at(prev)<.32/count)continue
      const v=a.area/mean+.135*(a.rings-1)+bias*balance*count+.7*Math.abs(i/n-q/count)
      if(v<best){best=v;idx=i}
     }
     if(!idx)break
     const {area,rings}=profile[idx]
     cuts.push(round((idx+.5)*100/n));areas.push(round(area));loops.push(rings)
     share.push(round((at(idx)-at(prev))*100));prev=idx
    }
    if(cuts.length!==count-1||choices.some(x=>x.axis===axis&&x.cuts.join()===cuts.join()))continue
    share.push(round((1-at(prev))*100))
    const score=areas.reduce((a,b)=>a+b,0)/(mean*cuts.length)+Math.max(...loops)*.14+
      share.reduce((a,b)=>a+Math.abs(b/100-1/count),0)*1.4+.44*Math.max(...size)/width
    choices.push({axis,cuts,areas,loops,share,score})
   }
   // Include exact fractional stations for nearly uniform sections.
   const cuts=Array.from({length:count-1},(_,i)=>round(100*(i+1)/count))
   const ids=cuts.map(q=>Math.floor(q*n/100)),secs=ids.map(i=>profile[i])
   const portions=[0,...ids,n],share=portions.slice(1).map((v,i)=>round((at(v)-at(portions[i]))*100))
   if(secs.every(x=>x.area>mean*.008)&&Math.min(...share)>32/count){
    const areas=secs.map(s=>round(s.area)),loops=secs.map(s=>s.rings)
    const score=areas.reduce((a,b)=>a+b,0)/(mean*cuts.length)+Math.max(...loops)*.14+
     share.reduce((a,b)=>a+Math.abs(b/100-1/count),0)*1.4+.44*Math.max(...size)/width-.035
    choices.push({axis,cuts,areas,loops,share,score})
   }
  }
  if(!choices.length)throw Error('没有找到适合的平行切面。请改用手动分割。')
  // On ordinary parts validate physical separation before asking the agent.
  // Free temporary solids immediately so each candidate costs one partition.
  const shortlist=[]
  for(const c of choices.sort((a,b)=>a.score-b.score)){
   if(p.g.index.length>300000){shortlist.push(c);continue}
   const temps=[]
   try{
    const normal=[0,0,0];normal[c.axis]=1
    let tail=obj
    const pieces=[]
    for(const k of c.cuts){
     const pair=tail.splitByPlane(normal,p.g.box.min.getComponent(c.axis)+size[c.axis]*k/100)
     temps.push(...pair);pieces.push(pair[1]);tail=pair[0]
    }
    pieces.push(tail)
    c.share=pieces.map(x=>round(x.volume()/obj.volume()*100))
    if(Math.min(...c.share)<1)continue
    const groups=pieces.map(x=>{
     const bodies=x.decompose();temps.push(...bodies)
     return bodies.filter(b=>b.volume()>0).length
    })
    c.extra=groups.reduce((v,n)=>v+Math.max(0,n-1),0)
    shortlist.push(c)
   }catch{continue}finally{for(const temp of temps.reverse())temp.delete()}
  }
  if(!shortlist.length)throw Error('未得到有效分件。请改用手动分割。')
  return shortlist.sort((a,b)=>(a.extra||0)-(b.extra||0)).map(({score,extra,...p},id)=>({...p,id,extra:extra||0}))
 })
}

export async function recommend(p,count,live,local,demo=false){
 const options=await candidates(p,count),size=dims(p.g).map(round)
 const report=plan=>'预计各段体积占比约 '+plan.share.map(v=>+v.toFixed(1)+'%').join(' / ')+'。截面轮廓数为 '+plan.loops.join(' / ')+'。'+(plan.extra?'部分分段包含不相连的区域。':'')
 if(local){
  try{
   const a=await live({id:'split',info:{size,count,options},question:'选择一组用于分件展示的切面。'})
   const result=JSON.parse(a),plan=options.find(o=>o.id===result.id)
   if(!plan)throw Error()
   return {plan,source:'Qwen4 Max',reason:report(plan)}
  }catch{
   return {plan:options[0],source:'本地几何分析',reason:'未取得有效的 Qwen4 Max 建议，已按截面面积、轮廓数与各段体积占比推荐。'}
  }
 }
 if(demo){
  const sample=samples[count]
  const plan=sample&&size.join()===sample.size.join()&&options.find(x=>x.axis===sample.plan.axis&&x.cuts.join()===sample.plan.cuts.join())
  if(plan)return {plan,source:'Qwen4 Max 样例',reason:'预选方案。'+report(plan)}
 }
 return {plan:options[0],source:'本地几何分析',reason:report(options[0])}
}
