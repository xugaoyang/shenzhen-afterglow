import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Mesh} from 'three'
import {animatePortrait,figure} from '../src/scene/actors/citizens.js'
import {buildLife} from '../src/scene/actors/life.js'

test('Blink and smile never mutate a shared face or accumulate between poses',()=>{
  const base=figure(3,true,true)[1],a=new Mesh(base),b=new Mesh(base)
  const neutral=base.attributes.position.array.slice()
  animatePortrait(a,1,{blink:1,gaze:.6,smile:.5})
  const face=a.geometry
  assert.notEqual(face,base)
  assert.equal(face.index,base.index)
  assert.notDeepEqual(face.attributes.position.array,neutral)
  assert.deepEqual(b.geometry.attributes.position.array,neutral)
  animatePortrait(a,1)
  assert.equal(face,a.geometry)
  assert.deepEqual(face.attributes.position.array,neutral)
  const version=face.attributes.position.version
  animatePortrait(a,1.01)
  assert.equal(face.attributes.position.version,version)
})

test('Pacer, drivers and a walker keep independent props as the rain clears',()=>{
  const scene=new Scene(),life=buildLife(scene)
  const viewer={x:75,z:-1,heading:0,driving:false,firstPerson:true,speed:0}
  const car={...viewer,x:90,z:25}
  const render=()=>life.present(0,1,car,viewer)
  for(const p of life.people)p.x=-300
  const driver={style:0,x:75,z:0,heading:0,height:1,width:1,phase:0,stride:0,engaged:true,action:'phone',progress:.5}
  scene.userData.street={drivers:[driver,{...driver,x:78,action:'watch'}]}
  scene.userData.pacer={...driver,pacer:true,engaged:false,action:'',stride:3}
  Object.assign(life.people[0],{...driver,x:73,engaged:false,action:''})
  render()
  const pedestrians=scene.children.filter(o=>o.name==='Pedestrian'&&o.visible)
  assert.equal(pedestrians.length,3)
  const [camera,,walker]=pedestrians
  const phone=camera.userData.limbs[1].phone
  const arm=walker.userData.limbs[1].shoulder
  const dry=arm.quaternion.clone()
  assert.ok(phone.visible)
  scene.userData.weather='rain'
  driver.recovery=1
  render()
  assert.ok(!phone.visible)
  assert.ok(scene.getObjectByName('Bay • pacer').visible)
  assert.equal(scene.getObjectByName('Rain canopies').count,1)
  assert.ok(arm.quaternion.angleTo(dry)>.01)
  scene.userData.weather='day'
  scene.userData.pacer=null
  render()
  assert.ok(arm.quaternion.angleTo(dry)<.00001)
  assert.ok(!scene.getObjectByName('Bay • pacer').visible)
})
