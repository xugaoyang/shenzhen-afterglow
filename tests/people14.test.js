import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera,Vector3} from 'three'
import {buildLife} from '../src/scene/actors/life.js'
import {lightstickReflection} from '../src/scene/markers/lightstick.js'
import {beginTransfer,transferAt} from '../src/domain/boarding.js'
import {passengerPlaces} from '../src/domain/passenger.js'

function rig(){
  const scene=new Scene()
  scene.userData.weather='rain'
  const life=buildLife(scene)
  const fan=scene.getObjectByName('Encore • guest')
  return {scene,life,fan,...fan.userData,wand:scene.getObjectByName('Encore • star')}
}
const pos=(node,y=0,z=0)=>new Vector3(0,y,z).applyMatrix4(node.matrixWorld)

test('Both transfer directions use the moving handle of each model before the passenger sits',()=>{
  const {life,fan,limbs,torso}=rig()
  const palm=limbs[0].elbow
  const open=palm.geometry
  for(const [vehicle,place] of passengerPlaces.entries())for(const entering of [true,false]){
    const car={x:-7.24,z:-120,heading:Math.PI+.11,speed:0,vehicle}
    const g={phase:entering?'boarding':'leaving'}
    const m=beginTransfer(car,{x:-11.1,z:-120},entering)
    for(const time of (entering?[.33,.48,1.21,1.57,1.84]:[1.84,1.57,1.21,.48,.33])){
      const age=entering?m.walk+time:m.duration-m.walk-time
      transferAt(m,g,age-m.age)
      life.present(0,age,car,{...car,driving:true},g,null,{people:[]})
      assert.equal(fan.visible,!m.seated)
      if(m.seated)continue
      for(const {knee} of limbs)assert.ok(pos(knee,-.47,-.178).y>-.012)
      if(time>.5){
        assert.equal(palm.geometry,open)
        assert.ok(torso.position.y<.84)
        if(time>1.5)assert.ok(Math.abs(pos(torso).y-place.seatY-.06)<.075)
        continue
      }
      assert.equal(palm.geometry,open.userData.grip)
      const a=m.open*1.12,r=place.handleZ-place.hingeZ
      const x=place.hingeX+r*Math.sin(a),z=place.hingeZ+r*Math.cos(a)
      const c=Math.cos(car.heading),s=Math.sin(car.heading)
      const handle=new Vector3(car.x+x*c-z*s,place.handleY,car.z+x*s+z*c)
      assert.ok(pos(palm,-.30).distanceTo(handle)<.025)
    }
  }
})

test('Calling the guest lifts the star and keeps eyes open during the held smile, using the same face',()=>{
  const {fan,head,limbs,wand}=rig()
  const g={x:29,z:54,phase:'waiting',heading:0,portrait:true,pose:0}
  const geo=head.geometry,attr=geo.attributes.position
  const blinkTime=3.87+.7*Math.sin(1.21*5)-1.21*3+.09
  const sample=t=>{
    fan.userData.pose(t,g,0)
    fan.updateMatrixWorld()
    return pos(wand,-.672)
  }
  const start=sample(1)
  const wrist=pos(limbs[0].elbow,-.30)
  g.pose=1
  const end=sample(1.5)
  assert.ok(end.y-start.y>.3)
  assert.ok(pos(limbs[0].elbow,-.30).y-wrist.y>.32)
  const version=attr.version
  sample(blinkTime)
  assert.equal(geo,head.geometry)
  assert.equal(attr.version,version)
  g.pose=0
  sample(blinkTime)
  assert.ok(attr.version>version)
  assert.ok(start.distanceTo(sample(1))<1e-6)
})

test('The rain reflection follows the actual wand and reuses its only mesh across retakes',()=>{
  const {scene,fan,wand}=rig(),update=lightstickReflection(scene)
  const g={phase:'waiting',portrait:true,pose:1,x:29,z:54,heading:0,speed:0}
  const model={guest:g,encore:{},weather:'rain'}
  const camera=new PerspectiveCamera()
  camera.position.set(29,1.8,49)
  const gleam=scene.getObjectByName('Encore • wet star')
  const geo=gleam.geometry
  const count=scene.children.length
  for(const pose of [1,0,.5,1]){
    g.pose=pose
    fan.userData.pose(.9,g,0)
    fan.updateMatrixWorld()
    update(model,.9,camera)
    const point=pos(wand,-.672)
    assert.ok(gleam.visible)
    assert.ok(Math.hypot(point.x-gleam.position.x,point.z-gleam.position.z)<.11)
    assert.equal(gleam.geometry,geo)
    assert.equal(scene.children.length,count)
  }
  model.weather='day'
  update(model,.9,camera)
  assert.ok(!gleam.visible)
  model.weather='rain'
  g.phase='riding'
  update(model,.9,camera)
  assert.ok(!gleam.visible)
})

test('A block rebounds to guard while a direct reaction trails the shoulder',()=>{
  const {life:{avatar}}=rig()
  const {head,torso,limbs}=avatar.userData
  function pose(action,progress){
    avatar.userData.pose(.4,{x:0,z:0,speed:0,heading:0,action,progress,side:1},0)
    avatar.updateMatrixWorld()
    return {neck:head.rotation.x,shoulder:torso.rotation.x,wrist:pos(limbs[0].elbow,-.30)}
  }
  const guard=pose('guard',1)
  const compressed=pose('block',.256),rebound=pose('block',.723)
  assert.ok(compressed.wrist.z>guard.wrist.z+.08)
  assert.ok(rebound.wrist.z<guard.wrist.z-.02)
  assert.ok(guard.wrist.distanceTo(pose('block',1).wrist)<1e-6)
  const first=pose('hit',.186),late=pose('hit',.324)
  assert.ok(late.neck>first.neck+.09)
  assert.ok(late.shoulder<first.shoulder)
})
