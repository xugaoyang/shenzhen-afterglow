import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {buildDistrict} from '../src/scene/city/district.js'
import {residents} from '../src/domain/neighborhood.js'
import {buildLife} from '../src/scene/actors/life.js'
import {frameResident,frameFarewell} from '../src/scene/camera/dialogueCamera.js'

test('The charging case changes hands at the intended beat and follows the palm',()=>{
  const scene=new Scene(),update=buildDistrict(scene,[])
  const npc=residents[0],player=frameResident(new PerspectiveCamera(),npc,2)
  const prop=scene.getObjectByName('Wireless earbuds and charging case')
  const held=scene.getObjectByName('Returned earbuds')
  assert.equal(held.geometry,prop.geometry)
  const position=progress=>{
    update({player,handover:{npc,progress}},progress*2)
    return held.getWorldPosition(new Vector3())
  }
  position(.25)
  assert.equal(held.visible,false)
  const extended=position(.48)
  assert.equal(held.visible,true)
  assert.equal(held.scale.x,prop.parent.scale.x)
  const retracted=position(.92)
  assert.ok(extended.distanceTo(retracted)>.12)
  assert.equal(held.scale.x,prop.parent.scale.x)
  update({player,eventNpc:npc},3)
  assert.equal(held.visible,false)
})

test('The farewell shot keeps the raised star visible on mobile and desktop',()=>{
  const scene=new Scene()
  buildLife(scene)
  const fan=scene.getObjectByName('Encore • guest')
  const wand=fan.userData.limbs[1].elbow.children.find(c=>c.isMesh)
  const points=wand.geometry.attributes.position,q=new Vector3()
  for(const ratio of [.4,.46,.75,1,1.4,2.16]){
    const cam=new PerspectiveCamera(50,ratio,.09,2000)
    for(let i=0;i<=12;i++){
      const guest={x:-20.9,z:-118.15,progress:i/12,heading:1.94,speed:0,phase:'thanks'}
      frameFarewell(cam,guest,ratio)
      cam.updateMatrixWorld()
      fan.userData.pose(i*.13,guest,0)
      fan.position.y=.08
      fan.updateMatrixWorld()
      for(let j=0;j<points.count;j++){
        q.fromBufferAttribute(points,j).applyMatrix4(wand.matrixWorld).project(cam)
        assert.ok(Math.abs(q.x)<1 && q.y<1 && Math.abs(q.z)<1)
      }
    }
  }
})
