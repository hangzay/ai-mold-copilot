import {cases} from '../src/cases.js'
import {credentials,complete} from './qwen.mjs'
import {writeFileSync,existsSync,readFileSync} from 'node:fs'
const dest=new URL('../src/guides.json',import.meta.url)
const cred=credentials(),guides=existsSync(dest)?JSON.parse(readFileSync(dest,'utf8')):{}
for(const p of cases){
 if(guides[p.id])continue
 const messages=[
 {role:'system',content:'你是注塑模具评审助手。为中文静态演示站撰写短评。只能基于给定的教学示意图文字，不能假装做过仿真。无需列举任何工艺参数值、误差、节省、确定性的因果关系。只输出 JSON，字段 A、B、both、review 四项，各一句 32 到 55 个汉字。每句都结合这个部位具体的设计，口语自然。不要用 Markdown、冒号、分号、品牌名。'},
 {role:'user',content:JSON.stringify({零件:p.name,方案A:[p.gate[0]+'进胶',p.face[0]+'有示意接痕'],方案B:[p.gate[1]+'进胶',p.face[1]+'有示意接痕'],资料:p.path,任务:'字段 A 只关注'+p.face[0]+'时优先复核方案 B，说明为什么，提醒补查另一面。字段 B 只关注'+p.face[1]+'时优先复核方案 A，说明理由，提醒补查另一面。字段 both 两处都重要，两方案都需复核。字段 review 给出独立于选项的现场复核步骤。'})}]
 messages[0].content+='只输出四个指定键，所有值必须为纯文本字符串，例如 {"A":"句子","B":"句子","both":"句子","review":"句子"}。'
 let g
 for(let i=0;i<2;i++){
  g=JSON.parse(await complete(cred,messages,{json:true,limit:940}))
  if(Array.isArray(g))g=Object.assign({},...g)
  if(['A','B','both','review'].every(k=>typeof g[k]==='string'&&g[k].length<120&&!/sk-|https?:|[<>]/.test(g[k])))break
  console.log(Object.entries(g).map(([k,v])=>[k.slice(0,24),typeof v,v?.length]))
  g=null
 }
 if(!g)continue
 guides[p.id]=Object.fromEntries(['A','B','both','review'].map(k=>[k,g[k]]))
 console.log('完成',p.id)
 writeFileSync(dest,JSON.stringify(guides,null,2)+'\n')
}
if(Object.keys(guides).length!==cases.length)process.exitCode=1
