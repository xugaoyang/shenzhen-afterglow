import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {build} from 'esbuild'

// Ask the production bundler for resolved dependencies. This catches dynamic
// imports and re-exports as well as imports split across multiple lines.
const {metafile}=await build({
  entryPoints:['src/main.js'],bundle:true,metafile:true,write:false,external:['three','playcanvas'],logLevel:'silent'
})
const graph=metafile.inputs
const files=Object.keys(graph)
const policies={
  domain:['domain'],
  platform:['platform','domain'],
  scene:['scene','domain','three','playcanvas'],
  ui:['ui','domain'],
  app:['app','domain','ui']
}
function layer(file){
  const [dir,name]=file.split('/')
  return dir==='src'?name:dir
}

test('All source modules are reachable from the one composition root',async()=>{
  const present=(await readdir('src',{recursive:true})).filter(p=>p.endsWith('.js')).map(p=>'src/'+p.replaceAll('\\','/'))
  assert.deepEqual(files.sort(),present.sort())
})

test('Only the composition root joins layers, and only scene modules import graphics engines',()=>{
  for(const file of files){
    if(file==='src/main.js')continue
    const allowed=policies[layer(file)]
    assert.ok(allowed,'Unclassified source file '+file)
    for(const {path} of graph[file].imports)assert.ok(allowed.includes(layer(path)),file+' must not import '+path)
  }
})

test('Game logic and controllers do not access browser globals or templates',async()=>{
  for(const file of files.filter(f=>['domain','app'].includes(layer(f)))){
    const text=await readFile(file,'utf8')
    assert.doesNotMatch(text,/\b(window|document|localStorage|sessionStorage|indexedDB|navigator|innerWidth|innerHeight|requestAnimationFrame)\b|<button\b/,file)
  }
})

test('Application module imports are acyclic',()=>{
  const done=new Set()
  function walk(file,ancestors){
    if(done.has(file))return
    assert.ok(!ancestors.includes(file),[...ancestors,file].join(' -> '))
    for(const {external,path} of graph[file].imports)if(!external)walk(path,[...ancestors,file])
    done.add(file)
  }
  walk('src/main.js',[])
})
