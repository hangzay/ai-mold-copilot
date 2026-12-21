export const original={x:32,y:30,w:14,h:24,r:2,d:6,t:16}
export const defaults={...original,x:44}
export const labels={x:'槽中心 X',y:'槽中心 Y',w:'槽宽',h:'槽长',r:'槽圆角',d:'孔径',t:'板厚'}
export const bounds={x:[2,94],y:[2,58],w:[3,66],h:[3,50],r:[0,12],d:[2,14],t:[3,48]}
export const bores=[[10,10],[86,10],[86,50],[10,50]]
export const rounded=x=>+x.toFixed(2)
export const changedKeys=p=>Object.keys(original).filter(k=>p[k]!==original[k])
export const delta=(p,prev=original)=>Object.keys(labels).filter(k=>prev[k]!==p[k]).map(k=>labels[k]+' '+prev[k]+' → '+p[k]+' mm')
export function invalid(p){
 for(const [k,[lo,hi]] of Object.entries(bounds)){
  if(!Number.isFinite(p[k])||p[k]<lo||p[k]>hi||p[k]!==rounded(p[k]))return labels[k]+' 需在 '+lo+' 至 '+hi+' mm 之间，最多两位小数。'
 }
 if(2*p.r>=Math.min(p.w,p.h))return '圆角半径应小于短边的一半。'
 if(Math.min(p.x-p.w/2,96-p.x-p.w/2,p.y-p.h/2,60-p.y-p.h/2)<1)return '槽与板边请至少留 1 mm。'
 // Signed distance from the hole centre to the rounded slot.
 for(const [x,y] of bores){
  const u=Math.abs(x-p.x)-p.w/2+p.r,v=Math.abs(y-p.y)-p.h/2+p.r
  if(Math.hypot(Math.max(0,u),Math.max(0,v)) + Math.min(0,Math.max(u,v))-p.r-p.d/2 <1-1e-9)return '槽与安装孔重叠或间距小于 1 mm，请调整槽位或孔径。'
 }
 return ''
}
export const catalog=[
 ['INS-017','定位镶件','96 × 60 × 16','A',1],
 ['STD-604','内六角螺钉','M6 × 25','A',4],
 ['STD-210','定位销','Φ6 × 20','A',2],
 ['STD-309','水嘴','PT 1/8','A',0],
 ['STD-510','司筒','Φ8 × 5 × 100','A',0],
 ['BASE-01','标准模架','厂内规格 01','A',0]]
export const columns=['料号','名称','规格','版次','数量']
export function bill(p,qty){
 const base=catalog.filter(row=>row[4]>0)
 const next=catalog.map(([code,name,spec,rev],i)=>i?[code,name,spec,rev,qty[i]]:[code,name,'96 × 60 × '+p.t,changedKeys(p).length?'B':'A',1]).filter(row=>row[4]>0)
 return compare(base,next)
}
export function compare(a,b){
 const m=new Map(a.map(r=>[r[0],r])),n=new Map(b.map(r=>[r[0],r]))
 return [...new Set([...m.keys(),...n.keys()])].map(id=>{
  const old=m.get(id),next=n.get(id)
  const reason=!old?'新增':!next?'删除':columns.filter((s,i)=>old[i]!==next[i]).join('、')||'沿用'
  return {id,old,next,reason,name:(next||old)[1]}
 })
}
export const decision=(row,confirmed)=>row.reason==='沿用'?'照旧':row.reason==='删除'?'停止下单':confirmed?'按新版复核':'暂缓下单'
export function parseCsv(text){
 const rows=[]
 let row=[],value='',quoted=false
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')+'\n'
 for(let i=0;i<text.length;i++){
  const c=text[i]
  if(c==='"'){
   if(quoted&&text[i+1]==='"'){value+='"';i++}
   else quoted=!quoted
  }else if(!quoted&&(c===','||c==='\n')){
   row.push(value.trim());value=''
   if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
  }else value+=c
 }
 if(quoted||rows.length<2||rows.length>2001)throw Error('请检查引号及数据行数，每版支持 1 至 2,000 行。')
 const headers=rows.shift().map(x=>({图号:'料号',物料编码:'料号',版本:'版次',图纸版本:'版次',品名:'名称'}[x]||x))
 const idx=columns.map(x=>headers.indexOf(x))
 if(idx.includes(-1))throw Error('缺少列。请使用 UTF-8 CSV，表头为 '+columns.join('、')+'。')
 const seen=new Set()
 return rows.map((r,i)=>{
  const v=idx.map(j=>r[j]||'')
  if(!v[0]||!v[1]||!v[3]||!/^\d+$/.test(v[4])||+v[4]<1||+v[4]>1e7||v.some(x=>x.length>120)||r.length!==headers.length)throw Error('第 '+(i+2)+' 行存在缺项、列数错误或无效数量。')
  if(seen.has(v[0]))throw Error('第 '+(i+2)+' 行料号重复，请合并后再导入。')
  seen.add(v[0]);v[4]=Number(v[4]);return v
 })
}
export function csv(rows){
 const cell=val=>{let t=String(val??'');if(/^\s*[=+\-@\t\r]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"'}
 return new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
}
// Only explicit changes can enter the confirmation stage. Reject entire mixed requests.
export function proposal(text,defs,before){
 const result={...before},seen=new Set()
 const clean=text.normalize('NFKC').replace(/\s+/g,'').replace(/[。！!]$/,'').toLowerCase()
 if(/[吗么呢?]|如果|能否|可否|不要|禁止|取消/.test(clean))return null
 const clauses=clean.split(/[,、;]|然后|同时|并且/).filter(Boolean)
 if(!clauses.length)return null
 for(let part of clauses){
  part=part.replace(/^(请)?(帮我)?(再)?(把|将)?/,'')
  const match=part.match(/^(.+?)(修改为|调整到|设为|改到|改为|调至|调到|设成|改成|调整为|右移|左移|上移|下移|增加|减小|减少|加宽|加厚|加长|缩小|放大|=)(\d+(?:\.\d+)?)(mm|毫米|排|个|颗|件|%|度|°c|秒|s)?$/)
  if(!match)return null
  const [,subject,op,num,unit]=match
  const move={右移:'x',左移:'x',上移:'y',下移:'y'}[op]
  const key=move&&/^(定位槽|槽)$/.test(subject)?move:Object.keys(defs).find(k=>defs[k].aliases.includes(subject))
  if(!defs[key]||seen.has(key)||move&&move!==key||unit&&!defs[key].units.includes(unit))return null
  if(/加宽|加长|加厚/.test(op)&&({加宽:'w',加长:'h',加厚:'t'}[op]!==key))return null
  seen.add(key)
  const step=/右移|上移|增加|加宽|加厚|加长|放大/.test(op)?1:/左移|下移|减少|减小|缩小/.test(op)?-1:0
  if(step&&before[key]==null)return null
  result[key]=step?+(before[key]+step*Number(num)).toFixed(6):Number(num)
 }
 return result
}
export const mm=['mm','毫米']
export const featureDefs=Object.fromEntries(Object.entries({
 x:['槽中心x','槽位x','x'],y:['槽中心y','槽位y','y'],w:['槽宽','定位槽宽度','定位槽宽'],h:['槽长','定位槽长','定位槽长度'],r:['圆角','槽圆角','圆角半径'],t:['厚度','板厚','镶件厚度'],d:['孔径','安装孔直径','孔直径']
}).map(([k,aliases])=>[k,{aliases,units:mm}]))
export function confirmChanges(pop,items,apply){
 pop('Agent · 确认修改',`<div class="reviewIntent"><h3>请核对变更</h3>${items.map(x=>'<p>'+x+'</p>').join('')}<small>确认后更新模型并清除旧评审结果，原文件保留不变。</small><div class="actions"><button class="btn deep" id="approveIntent">确认应用</button><button class="btn outline" data-act="close">取消</button></div></div>`)
 document.querySelector('#approveIntent').onclick=()=>{document.querySelector('#modal').close();apply()}
}
