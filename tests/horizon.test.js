import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {makeHorizon} from '../src/scene/software/horizon.js'

const horizon=makeHorizon()
function draw(camera,t=0,period=0,width=160,height=90){
  const data=new Uint8ClampedArray(width*height*4)
  horizon(null,camera,t,{width,height,data},period)
  return data
}

test('Prepared weather tables survive repeated switches and keep the sea moving',()=>{
  const camera=new PerspectiveCamera(64,16/9,.09,2100)
  camera.position.set(31,1.6,87)
  camera.rotation.set(-.12,-Math.PI/2,0,'YXZ')
  const tables=[0,1,2,3].map(period=>horizon.prepare(period))
  const frames=tables.map((_,period)=>draw(camera,2,period))
  for(const [period,initial] of frames.entries()){
    assert.equal(horizon.prepare(period),tables[period])
    assert.notDeepEqual(initial,frames[(period+1)%4])
    assert.deepEqual(draw(camera,2,period),initial)
    const animated=draw(camera,3,period)
    const row=160*4
    assert.deepEqual(initial.subarray(0,row),animated.subarray(0,row))
    assert.notDeepEqual(initial.subarray(-row),animated.subarray(-row))
    assert.deepEqual(draw(camera,2,period),initial)
  }
})

test('Sky reuse respects camera roll, asymmetric framing, field of view and viewport',()=>{
  const camera=new PerspectiveCamera(56,16/9,.09,2100)
  camera.position.set(24,1.7,160)
  camera.rotation.set(-.1,-.3,.04,'YXZ')
  const capture=(w,h)=>draw(camera,1,2,w,h)
  const baseline=capture()
  capture()
  camera.position.z-=48
  const moved=capture()
  assert.deepEqual(moved.slice(0,640),baseline.slice(0,640))
  assert.notDeepEqual(moved,baseline)
  camera.position.z+=48
  camera.rotation.z=-.1
  assert.notDeepEqual(capture().slice(0,640),baseline.slice(0,640))
  camera.rotation.z=.04
  camera.setViewOffset(160,90,20,15,160,90)
  assert.notDeepEqual(capture(),baseline)
  camera.clearViewOffset()
  camera.fov=72;camera.updateProjectionMatrix()
  assert.notDeepEqual(capture(),baseline)
  camera.fov=56;camera.updateProjectionMatrix()
  const wide=capture(660,371)
  capture(660,371)
  assert.deepEqual(capture(660,371),wide)
  assert.deepEqual(capture(),baseline)
})
