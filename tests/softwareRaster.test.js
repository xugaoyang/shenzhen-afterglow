import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {buildRaster} from '../scripts/raster.mjs'
import {accelerator} from '../src/scene/software/accelerator.js'

const binary=await buildRaster(fileURLToPath(new URL('../',import.meta.url)))
const identity=[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
const zero={x:0,y:0,z:0,r:0,g:0,b:0}
const rgb={red:[1,0,0],green:[0,1,0],white:[1,1,1]}
const red=[255,0,0],green=[0,255,0],black=[0,0,0]

// Test the same JS-to-Wasm interface used by the browser, including buffer
// allocation and attribute copies. Draw at a fixed 16x16 pixel resolution.
function frame(){
  const lut=new Uint8Array(4097)
  lut[4096]=255
  globalThis.__AFTERGLOW_RASTER__=binary
  let raster
  try{raster=accelerator(lut)}finally{delete globalThis.__AFTERGLOW_RASTER__}
  assert.ok(raster)
  const image=new Uint8ClampedArray(16*16*4)
  raster.begin(image,16,16,8,8,8,8,0,0,0,0,0,false,zero,zero,zero,zero,zero)
  function draw(pos,color,index=null,tex=null,uv=null,colors=null){
    raster.mesh(pos,uv,index,3,3,null,colors,3,null,{userData:{}},tex,false,1,0,false,false,false)
    raster.instance(identity,identity,...color)
  }
  function at(x,y){
    raster.end(image)
    const i=4*(y*16+x)
    return Array.from(image.slice(i,i+3))
  }
  return {draw,at}
}

test('Small faces preserve equal depth, hidden spans and animated positions',()=>{
  const {draw,at}=frame()
  const pos=new Float32Array([0,.25,-1, -.25,-.25,-1, .25,-.25,-1])
  draw(pos,rgb.red)
  assert.deepEqual(at(8,8),red)
  pos[2]=pos[5]=pos[8]=-2
  draw(pos,rgb.green)
  assert.deepEqual(at(8,8),red)
  pos[2]=pos[5]=pos[8]=-1
  draw(pos,rgb.green)
  assert.deepEqual(at(8,8),green)
  assert.deepEqual(at(12,8),black)
})

test('Near-plane clipping preserves texture coordinates and the next untextured mesh',()=>{
  const {draw,at}=frame()
  const atlas={width:2,height:1,data:new Uint8Array([255,0,0,255, 0,255,0,255])}
  const pos=new Float32Array([0,.5,0, -.75,-.5,-1, .75,-.5,-1])
  const uv=new Float32Array([.5,0, 0,0, 1,0])
  draw(pos,rgb.white,new Uint16Array([0,1,2]),atlas,uv)
  assert.deepEqual(at(6,4),red)
  assert.deepEqual(at(10,4),green)
  assert.deepEqual(at(8,14),black)
  draw(new Float32Array([0,.1,-.25, -.1,-.1,-.25, .1,-.1,-.25]),rgb.green,new Uint32Array([0,1,2]))
  assert.deepEqual(at(7,8),green)
  assert.deepEqual(at(6,4),red)
})

test('Sorting projected vertices keeps the original face colour',()=>{
  const {draw,at}=frame()
  const pos=new Float32Array([-.25,-.25,-1, 0,.25,-1, .25,-.25,-1])
  const colors=new Float32Array([1,0,0, 0,1,0, 0,0,1])
  draw(pos,rgb.white,null,null,null,colors)
  assert.deepEqual(at(8,8),red)
})
