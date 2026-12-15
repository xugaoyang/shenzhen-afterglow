import {buildRaster} from './raster.mjs'
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const read=path=>readFile(root+path,'utf8')
const styles=['style','street','baybook','grades','garage','encore'].map(name=>read('src/ui/'+name+'.css'))
const [template,css,license,bundle]=await Promise.all([
  read('src/ui/shell.html'),Promise.all(styles),read('node_modules/three/LICENSE'),
  build({absWorkingDir:root,entryPoints:['src/main.js'],bundle:true,write:false,
    define:{__AFTERGLOW_RASTER__:JSON.stringify(await buildRaster(root))},
    legalComments:'inline',minify:true,charset:'utf8',target:'es2020',format:'iife'})
])
const notices=await Promise.all(['LICENSE','NOTICE'].map(name=>read('node_modules/assemblyscript/'+name)))
const engineLicense=await read('node_modules/playcanvas/LICENSE')
const game='/* '+license+'\nPlayCanvas\n'+engineLicense+'\nAssemblyScript standard library\n'+notices.join('\n')+' */\n'+bundle.outputFiles[0].text
const html=template.replace('/*STYLE*/',()=>css.join('\n'))
  .replace('/*GAME*/',()=>game.replace(/<\/script/gi,'<\\/script'))

// Pages serves the committed artifact. Verify without overwriting a stale one.
if(process.argv.includes('--check')){
  if(await read('index.html')!==html)throw new Error('index.html is stale. Run npm run build and commit the result.')
  console.log('Verified standalone index.html')
}else{
  await writeFile(root+'index.html',html)
  console.log('Built standalone index.html')
}
