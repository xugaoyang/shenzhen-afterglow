import test from 'node:test'
import assert from 'node:assert/strict'
import {rainSurface} from '../src/scene/city/roadGrain.js'

function road(){
  let uploads=0
  const pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
  const canvas=(width,height)=>({
    canvas:{width,height},createImageData:pixels,getImageData:(_,__,w,h)=>pixels(w,h),
    putImageData(image){this.image=image},
    drawImage(){},fillRect(){},beginPath(){},arc(){},stroke(){}
  })
  const paint={}
  return {...rainSurface(6471,canvas,ctx=>({id:++uploads,image:ctx.image}),paint),
    paint,uploads:()=>uploads}
}

function mockWorker(t,Worker){
  for(const [key,value] of Object.entries({Worker,OffscreenCanvas:class{}})){
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{if(original)Object.defineProperty(globalThis,key,original)
      else delete globalThis[key]})
  }
}

test('Concurrent rain preparation uses one worker and transfers both road and lane textures',async t=>{
  let workers=0,closed=0
  const data={image:{},marks:{}}
  mockWorker(t,class {
    postMessage(seed){
      workers++
      assert.equal(seed,6471)
      queueMicrotask(()=>this.onmessage({data}))
    }
    terminate(){closed++}
  })
  const r=road(),first=r.prepareRainAsync()
  assert.equal(first,r.prepareRainAsync())
  assert.equal((await first).image,data.image)
  assert.equal(r.paint.map.image,data.marks)
  assert.equal(r.prepareRain(),await r.prepareRainAsync())
  assert.deepEqual([workers,closed,r.uploads()],[1,1,2])
})

test('Blocked workers fall back to the same seeded surfaces as immediate rain',async t=>{
  mockWorker(t,class {constructor(){throw Error('worker unavailable')}})
  const a=road(),b=road()
  const delayed=await a.prepareRainAsync(),pending=b.prepareRainAsync()
  const immediate=b.prepareRain()
  assert.equal(immediate,await pending)
  assert.equal(a.prepareRain(),delayed)
  assert.deepEqual(delayed.image,immediate.image)
  assert.deepEqual(a.paint.map.image,b.paint.map.image)
  assert.deepEqual([a.uploads(),b.uploads()],[2,2])
})
