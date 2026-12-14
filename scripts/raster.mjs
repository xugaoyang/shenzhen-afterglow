import asc from 'assemblyscript/asc'

export async function buildRaster(root){
  const wasm='software.wasm'
  let binary
  const {error,stderr}=await asc.main([
    'src/scene/software/wasm/kernel.ts','--runtime','stub','--optimize','--noAssert',
    '--outFile',wasm,'--baseDir',root
  ],{writeFile(name,data){if(name===wasm)binary=data}})
  if(error||!binary)throw new Error(stderr.toString()||'Missing software renderer')
  const module=await WebAssembly.compile(binary)
  if(WebAssembly.Module.imports(module).length)throw new Error('Unexpected software renderer imports')
  return Buffer.from(binary).toString('base64')
}
