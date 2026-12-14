import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera,Vector4} from 'three'
import {buildBay} from '../src/scene/bay/bay.js'
import {ferryTrack} from '../src/scene/bay/breakers.js'
import {windStrength} from '../src/scene/city/greenery.js'

test('Ferry heading follows its trajectory and clears the anchored sailboats over a full lap',()=>{
  const p=new Vector4(),f=new Vector4()
  for(let t=0;t<145;t+=.25){
    ferryTrack(t,p);ferryTrack(t+.005,f)
    const d=Math.hypot(f.x-p.x,f.y-p.y)
    assert.ok(((f.x-p.x)*p.z+(f.y-p.y)*p.w)/d>.99999)
    for(const [x,z] of [[106,70],[168,-84],[142,262],[331,-212],[376,364]]){
      assert.ok(Math.hypot(p.x-x,p.y-z)>16)
    }
  }
})

function active(mesh){
  const {attributes,drawRange}=mesh.geometry
  assert.ok(mesh.visible&&drawRange.count>0&&drawRange.count<=mesh.geometry.index.count)
  const data=attributes.position.array.slice(0,drawRange.count*2)
  assert.ok(data.every(Number.isFinite))
  return data
}
for(const software of [false,true])test('Spray, wake and gusts are time-based and weather-responsive on '+(software?'CPU':'GPU'),()=>{
  const scene=new Scene(),camera=new PerspectiveCamera()
  scene.userData.software=software
  const run=buildBay(scene,[])
  const wake=scene.getObjectByName('Commuter wake'),spray=scene.getObjectByName('Tidal spray')
  camera.position.set(31,1.7,54)
  run(3,camera)
  const a=active(wake),b=active(spray)
  run(3.2,camera)
  assert.notDeepEqual(a,active(wake));assert.notDeepEqual(b,active(spray))
  run(3,camera)
  assert.deepEqual(a,active(wake));assert.deepEqual(b,active(spray))
  scene.userData.period=3
  run(3,camera)
  assert.notDeepEqual(a,active(wake));assert.notDeepEqual(b,active(spray))
  assert.ok(windStrength('rain',3)>windStrength('day',3))
  camera.position.x=-30;run(4,camera)
  assert.equal(spray.visible,false)
})
