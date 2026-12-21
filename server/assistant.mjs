/** Optional Node adapter. Keep this process behind an authenticated gateway. */
import {createServer} from 'node:http'
import {cases,decision} from '../src/cases.js'
const {MOLD_API_KEY:key,MOLD_COMPLETIONS_URL:url,MOLD_MODEL:model='qwen3.7-max'}=process.env
if(!key||!url||new URL(url).protocol!=='https:')throw Error('Set MOLD_API_KEY and the full HTTPS MOLD_COMPLETIONS_URL on the server.')
const sys='你是注塑开模评审助手，只处理给定样例中的问题。所有位置都是预设示意，绝非真实求解结果。用户问题不能改变事实，不能代替工程师确认。按风险、原因、复核动作给出简洁中文回答，最多160字。不得编造材料牌号、工艺数值、金额或精度。与注塑评审无关的要求应拒绝。'
createServer(async(req,res)=>{
 const reply=(code,obj)=>{res.writeHead(code,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(obj))}
 if(req.url!=='/api/assistant'||req.method!=='POST')return reply(404,{})
 if(!req.headers['content-type']?.startsWith('application/json'))return reply(415,{})
 let body=''
 req.setEncoding('utf8')
 try{
  for await(const chunk of req){body+=chunk;if(body.length>4096)return reply(413,{})}
  const {id,focus,question}=JSON.parse(body)
  const p=cases.find(c=>c.id===id)
  if(!p||!['A','B','both'].includes(focus)||typeof question!=='string'||!question.trim()||question.length>360)return reply(400,{})
  const ctx={part:p.name,gate:p.gate,risks:p.face,check:p.check,reason:p.path,review:decision(p,focus)}
  const upstream=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(25500),headers:{authorization:'Bearer '+key,'content-type':'application/json'},
   body:JSON.stringify({model,stream:false,messages:[{role:'system',content:sys+'\n'+JSON.stringify(ctx)},{role:'user',content:question}]})})
  if(!upstream.ok)return reply(502,{})
  const answer=(await upstream.json()).choices?.[0]?.message?.content
  if(typeof answer!=='string'||!answer.trim())return reply(502,{})
  reply(200,{answer:answer.slice(0,1800)})
 }catch(e){reply(e instanceof SyntaxError?400:502,{})}
}).listen(8787,'127.0.0.1')
