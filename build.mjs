import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
const read=path=>readFile(path,'utf8')
const [html,css,license,result]=await Promise.all([read('shell.html'),Promise.all([read('style.css'),read('street.css'),read('baybook.css')]).then(s=>s.join('\n')),read('node_modules/three/LICENSE'),
  build({entryPoints:['main.js'],bundle:true,write:false,legalComments:'inline',minify:true,charset:'utf8',target:'es2020',format:'iife'})])
await writeFile('index.html',html.replace('/*STYLE*/',()=>css).replace('/*GAME*/',()=>('/* '+license+' */\n'+result.outputFiles[0].text).replace(/<\/script/gi,'<\\/script')))
console.log('Built standalone index.html')
