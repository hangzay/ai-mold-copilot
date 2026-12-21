import {defineConfig} from 'vite'
import {mkdirSync,copyFileSync,existsSync} from 'node:fs'
mkdirSync('public/kernel',{recursive:true})
mkdirSync('public/licenses',{recursive:true})
copyFileSync('node_modules/manifold-3d/manifold.wasm','public/kernel/manifold.wasm')
copyFileSync('node_modules/manifold-3d/LICENSE','public/licenses/manifold.txt')
for(const f of ['occt-import-js.js','occt-import-js.wasm','license.occt.txt','license.occt-import-js.txt']){
  copyFileSync('node_modules/occt-import-js/dist/'+f,'public/kernel/'+f)
}
for(const name of ['occt-import-js','three','lucide']){
  for(const l of ['LICENSE','LICENSE.txt','LICENSE.md']){
    const src='node_modules/'+name+'/'+l
    if(existsSync(src)){copyFileSync(src,'public/licenses/'+name+'.txt');break}
  }
}
export default defineConfig({base:'./',build:{chunkSizeWarningLimit:700},server:{host:'127.0.0.1'}})
