export const shapes={
 gt:[['车身全长',120,240,182,1],['座舱高度',24,52,37,1]],
 shield:[['盾牌高度',65,126,88,1],['观察孔宽度',16,34,27,1]],
 shoulder:[['肩甲宽度',40,82,56,1],['通风槽宽度',2,6,3.5,.5]],
 hood:[['前盖宽度',64,128,90,1],['风口间距',24,47,34,1]],
 frame:[['窗框宽度',72,152,108,1],['中柱宽度',3,14,6,1]]
}
export const materials=['ABS','PP','PC','PC+ABS','PA6','POM']
const feature={gt:['车身总宽',45,110,78,.01],shield:['观察孔高度',4,12,10,.01],shoulder:['通风槽长度',6,12,11,.01],hood:['风口排数',2,5,4,1],frame:['窗框边宽',4,11,6,.01]}
export const fields=id=>({size:[...shapes[id][0].slice(0,4),.01],detail:[...shapes[id][1].slice(0,4),.01],feature:feature[id],wall:['名义壁厚',1,4,2,.01],mold:['模具温度',10,180,null,1],melt:['熔体温度',100,400,null,1],time:['注射时间',.1,45,null,.1]})
export function normalize(p,raw={}){
 const c={material:materials.includes(raw.material)?raw.material:'ABS'}
 for(const [k,[label,min,max,defaultValue,step]] of Object.entries(fields(p.id))){
  const val=raw[k]
  const n=Number(val)
  c[k]=val==null||val===''||!Number.isFinite(n)||n<min||n>max?defaultValue:+(Math.round(n/step)*step).toFixed(2)
 }
 for(let i=0;i<2;i++){
  const v=raw['point'+i]
  c['point'+i]=Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&n>=0&&n<=100)?v.map(n=>+n.toFixed(1)):p.point[i].slice()
 }
 return c
}
export function moved(p,c,i){return c['point'+i].some((n,j)=>n!==p.point[i][j])}
export function altered(p,c){return JSON.stringify(normalize(p,c))!==JSON.stringify(normalize(p))}
export function gateLabel(p,c,i){return moved(p,c,i)?'自定点 '+c['point'+i].join(' / ')+'%':p.gate[i]+'进胶'}
export function summary(p,c){
 const [s,d]=shapes[p.id]
 return [c.material,s[0]+' '+c.size+' mm',d[0]+' '+c.detail+' mm',feature[p.id][0]+' '+c.feature+(p.id==='hood'?' 排':' mm'),'壁厚 '+c.wall+' mm',c.mold?'模温 '+c.mold+' °C':'',c.melt?'熔温 '+c.melt+' °C':'',c.time?'注射 '+c.time+' s':''].filter(Boolean).join(' · ')
}
export function encodeParams(p,c){
 if(!altered(p,c))return ''
 const def=normalize(p),query=new URLSearchParams()
 for(const [k,v] of Object.entries(c))if(String(v)!==String(def[k]))query.set(k,v)
 return '?'+query
}
export function decodeParams(p,query){
 const raw=Object.fromEntries(new URLSearchParams(query))
 for(const key of ['point0','point1'])if(raw[key])raw[key]=raw[key].split(',').map(Number)
 return normalize(p,raw)
}
