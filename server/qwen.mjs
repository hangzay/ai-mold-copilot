import {readFileSync} from 'node:fs'
export const model='qwen4-max'
export function credentials(path=process.env.MOLD_KEY_FILE){
 const cfg={}
 if(path){
  for(const row of readFileSync(path,'utf8').replace(/^\uFEFF/,'').split(/\r?\n/)){
   const pair=row.match(/^"?(apiKey|openAiCompatible)"?,\s*"?([^",\r\n]+)"?\s*$/)
   if(pair)cfg[pair[1]]=pair[2].trim()
  }
 }
 const key=cfg.apiKey||process.env.MOLD_API_KEY
 const url=cfg.openAiCompatible||process.env.MOLD_COMPLETIONS_URL
 if(!key||!/^sk-[!-~]{16,512}$/.test(key)||!url)throw Error('缺少有效的百炼配置。')
 const u=new URL(url)
 if(u.protocol!=='https:'||!/^([a-z0-9-]+\.[a-z0-9-]+\.maas|dashscope(?:-intl)?)\.aliyuncs\.com$/.test(u.host)||u.username||u.password||u.search||u.hash||!/^\/compatible-mode\/v1(?:\/chat\/completions)?\/?$/.test(u.pathname))throw Error('请使用百炼官方兼容接口。')
 return {key,endpoint:u.origin+'/compatible-mode/v1/chat/completions'}
}
export async function complete(auth,messages,{json=false,limit=650,signal}={}){
 const req=await fetch(auth.endpoint,{method:'POST',redirect:'error',signal:signal||AbortSignal.timeout(38000),
  headers:{Authorization:'Bearer '+auth.key,'Content-Type':'application/json'},
  body:JSON.stringify({model,stream:false,messages,enable_thinking:false,max_tokens:limit,...(json?{response_format:{type:'json_object'}}:{})})})
 if(!req.ok){const err=Error('模型服务返回错误');err.status=req.status;throw err}
 const data=await req.json(),answer=data?.choices?.[0]?.message?.content
 if(!data.model?.startsWith(model)||typeof answer!=='string'||!answer.trim()||data.choices[0].finish_reason==='length')throw Error('模型回复不完整。')
 return answer.trim()
}
