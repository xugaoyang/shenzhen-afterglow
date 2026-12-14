import http from 'node:http'
import {readFileSync} from 'node:fs'
const port=Number(process.env.PORT || 4173), game=readFileSync(new URL('../index.html',import.meta.url))
http.createServer((req,res)=>{
 if (!['/','/index.html'].includes(req.url.split('?')[0])) return res.writeHead(404).end()
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(game)
}).listen(port,'0.0.0.0',()=>console.log('http://localhost:'+port))
