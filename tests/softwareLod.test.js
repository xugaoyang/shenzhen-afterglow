import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Box3,PerspectiveCamera,Scene} from 'three'
import {buildBay} from '../src/scene/bay/bay.js'

test('Software stadium preserves the skyline and collision layout across both LOD thresholds',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(),solids=[]
  scene.userData.software=true
  const update=buildBay(scene,solids)
  const hall=scene.getObjectByName('春茧'),distant=scene.getObjectByName('Spring Cocoon • distant')
  const full=new Box3().setFromObject(hall),outline=new Box3().setFromObject(distant)
  assert.ok(Math.abs(full.max.y-outline.max.y)<.1)
  assert.ok(Math.abs(full.min.z-outline.min.z)<2)
  assert.ok(distant.geometry.attributes.position.count/3<1000)
  for(const [range,near] of [[60,true],[132,true],[150,false],[132,false],[120,true]]){
    camera.position.set(-60,2,-120+range)
    update(0,camera)
    assert.equal(hall.visible,near)
    assert.equal(distant.visible,!near)
  }
  const gpu=new Scene(),other=[]
  const updateGPU=buildBay(gpu,other)
  assert.deepEqual(other,solids)
  assert.equal(gpu.getObjectByName('Spring Cocoon • distant'),undefined)
  camera.position.set(-60,2,130)
  updateGPU(0,camera)
  assert.equal(gpu.getObjectByName('春茧').visible,true)
})
