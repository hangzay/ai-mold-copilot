// Package a read-only checkout of AI Mold Copilot as a single browser file.
const fs=require('node:fs')
const path=require('node:path')
const {createRequire}=require('node:module')
const {pathToFileURL}=require('node:url')
const {gzipSync}=require('node:zlib')
const assert=require('node:assert/strict')
const site=path.resolve(__dirname,'..')
const pages=path.join(site,'dist')
const req=createRequire(path.join(site,'package.json'))
const target=path.join(site,'.offline-target')
const dir=path.resolve(site,fs.existsSync(target)?fs.readFileSync(target,'utf8').trim():'offline')
const dest=path.join(dir,'AI-Mold-Copilot.html')
const bin=key=>fs.readFileSync(path.join(pages,key))
const read=key=>bin(key).toString('utf8')
const utf8=buf=>buf.toString('utf8')
const b64=buf=>buf.toString('base64')
const publicPage='https://hangzay.github.io/ai-mold-copilot/'
function change(source,a,b){
 assert(source.includes(a),'Missing template token '+a)
 return source.replaceAll(a,()=>b)
}
function transform(source,file){
 if(file==='main.js'){
  source=source.replace(/^import '\.\/[^']+\.css'\s*$/gm,'')
  source=change(source,"const local=location.origin==='http://127.0.0.1:8787'","const local=false")
  source=change(source,"const agentUrl=local?'/api/assistant':''","const agentUrl=''")
  source=source.replace(/async function liveAnswer\(payload\)\{[\s\S]*?\n\}/,'async function liveAnswer(){throw Error("离线版使用本地讲解")}')
  source=change(source,"const image=p=>'./media/'+p.id+'.webp'","const image=p=>OfflineMold.url('media/'+p.id+'.webp')")
  source=change(source,"await fetch('./shield.step')","new Response(OfflineMold.blob('shield.step'))")
  source=change(source,'href="./shield.step" download>','href="./shield.step" download="shield.step">')
  source=source.replace(/\.\/(media\/[a-z]+\.(?:mp4|webp)|mark\.svg|shield\.step)"/g,(_,s)=>'$'+'{OfflineMold.url("'+s+'")}"')
 }
 if(file==='solid.js'){
  source=change(source,"fetch('./kernel/manifold.wasm')","new Response(OfflineMold.blob('kernel/manifold.wasm'))")
 }
 if(file==='imported.js'){
  source=change(source,"location.href.split('#')[0]","OfflineMold.web")
  source=change(source,'链接含比例、点位、名称和工艺资料。','这是网页版链接，需联网打开。链接含比例、点位、名称和工艺资料。')
 }
 if(file==='viewer.js'){
  source=change(source,"new Worker('./readstep.js')","new Worker(OfflineMold.kernel())")
 }
 return source
}
async function run(){
 const {rolldown}=await import(pathToFileURL(req.resolve('rolldown')).href)
 const build=await rolldown({
  input:path.join(site,'src','main.js'),platform:'browser',
  plugins:[{name:'file-protocol',transform(code,id){
   if(id.replaceAll('\\','/').endsWith('/manifold-3d/manifold.js'))return {code:code.replaceAll('import.meta.url','document.baseURI'),map:null}
   if(!path.resolve(id).startsWith(path.join(site,'src')+path.sep))return
   return {code:transform(code,path.basename(id)),map:null}
  }}]
 })
 const {output}=await build.generate({format:'iife',codeSplitting:false,minify:true})
 await build.close()
 const chunks=output.filter(f=>f.type==='chunk')
 assert.equal(chunks.length,1)
 const js=chunks[0].code
 assert(!js.includes('./readstep.js')&&!js.includes("fetch('./shield.step')")&&!js.includes('/api/assistant'))
 assert(js.includes('OfflineMold.kernel'))
 let html=fs.readFileSync(path.join(site,'index.html'),'utf8')
 const cssFile=read('index.html').match(/href="\.\/(assets\/index-[^"]+\.css)"/)[1]
 let css=read(cssFile)
 css=css.replace(/url\([^)]*hero-[^)]*\)/g,'var(--mold-hero)')
 assert(css.includes('var(--mold-hero)'))
 assert(!/url\([^)]*\.webp/i.test(css))
 const media={'mark.svg':'image/svg+xml','shield.step':'application/step','media/tour.mp4':'video/mp4','kernel/manifold.wasm':'application/wasm'}
 for(const name of ['frame','gt','hero','hood','inspection','shield','shoulder'])media['media/'+name+'.webp']='image/webp'
 const packed=Object.fromEntries(Object.entries(media).map(([k,t])=>[k,[t,b64(bin(k))]]))
 const loader=read('kernel/occt-import-js.js')
 const workerMain=read('readstep.js')
  .replace(/^importScripts[^\n]+\n/,'')
  .replace(/const occt=await occtimportjs\(.+\)/,'const occt=await occtimportjs({wasmBinary:await unpackOcct(),locateFile: name=>name})')
 assert(workerMain.includes('wasmBinary:await unpackOcct()')&&!workerMain.includes('importScripts('))
 const wasm=b64(gzipSync(bin('kernel/occt-import-js.wasm'),{level:9}))
 const worker=loader+'\n;\n'+"async function unpackOcct(){const bytes=atob('"+wasm+"');const compressed=new Uint8Array(bytes.length);for(let i=0;i<bytes.length;i++)compressed[i]=bytes.charCodeAt(i);const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));return new Uint8Array(await new Response(stream).arrayBuffer())}\n"+workerMain
 function startFile(){
  const data=JSON.parse(document.getElementById('packed-media').textContent)
  const urls=new Map()
  function blob(name){
   const [type,bytes]=data[name]
   const raw=atob(bytes),out=new Uint8Array(raw.length)
   for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i)
   return new Blob([out],{type})
  }
  function url(name){
   if(!urls.has(name))urls.set(name,URL.createObjectURL(blob(name)))
   return urls.get(name)
  }
  function kernel(){
   if(!urls.has('kernel')){
    const script=document.getElementById('packed-worker').textContent
    urls.set('kernel',URL.createObjectURL(new Blob([script],{type:'text/javascript'})))
   }
   return urls.get('kernel')
  }
  document.documentElement.style.setProperty('--mold-hero','url("'+url('media/hero.webp')+'")')
  return {blob,url,kernel,web:document.getElementById('packed-media').dataset.web}
 }
 const notices=['licenses/three.txt','licenses/lucide.txt','licenses/manifold.txt','kernel/license.occt-import-js.txt','kernel/license.occt.txt'].map(f=>f+'\n'+read(f)).join('\n\n')
 const sanitize=s=>s.replace(/<\/script/gi,'<\\/script')
 const resources=[
  '<script type="application/json" id="packed-media" data-web="'+publicPage+'">'+JSON.stringify(packed)+'</script>',
  '<script type="text/plain" id="packed-worker">'+sanitize(worker)+'</script>',
  '<script type="text/plain" id="third-party-notices">'+sanitize(notices)+'</script>',
  '<script>const OfflineMold=('+startFile.toString()+')();\n'+sanitize(js)+'\n</script>'
 ].join('\n')
 html=change(html,'<title>AI Mold Copilot · 注塑开模评审助手</title>','<title>AI Mold Copilot · 离线评审</title>')
 html=change(html,'href="./mark.svg"','href="data:image/svg+xml;base64,'+b64(bin('mark.svg'))+'"')
 html=change(html,'<link rel="stylesheet" href="./src/style.css">','<style>\n'+css+'\n</style>')
 html=change(html,'<script type="module" src="./src/main.js"></script>',resources)
 html=change(html,'<main id="app"></main>','<main id="app"><noscript>请在浏览器中启用 JavaScript 以打开三维评审工作台。</noscript></main>')
 assert.equal((html.match(/<\/script>/g)||[]).length,4)
 assert(!/sk-[a-zA-Z0-9_-]{24,}|qwen3\.8\.csv|MOLD_API_KEY|D:\/workfile\/key|C:\/Users\/w2213/.test(html))
 fs.mkdirSync(dir,{recursive:true})
 fs.writeFileSync(dest+'.tmp',html)
 fs.renameSync(dest+'.tmp',dest)
 console.log('Packaged',fs.statSync(dest).size,'bytes; JS',js.length,'; media',Object.keys(packed).length,'; embedded STEP kernel',wasm.length)
}
run().catch(e=>{console.error(e.message.slice(0,500));process.exitCode=1})
