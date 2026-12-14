import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Mesh,MeshPhongMaterial} from 'three'
import {buildLife} from '../src/scene/actors/life.js'
import {buildStreetCars} from '../src/scene/vehicles/streetCars.js'
import {makeFleet} from '../src/scene/vehicles/fleet.js'

test('Preloaded pedestrians keep their own faces and the first encounter reuses its rig',()=>{
  const scene=new Scene(),life=buildLife(scene)
  const actors=Array.from({length:9},(_,i)=>life.prepareActor(i))
  assert.equal(new Set(actors).size,9)
  assert.ok(actors.every(o=>!o.visible))
  const head=actors[0].userData.head.geometry,first=life.people[0]
  for(const p of life.people)p.x=-300
  Object.assign(first,{x:2,z:0,height:1,width:1,style:0})
  const car={x:0,z:0,heading:0,speed:0}
  const player={...car,driving:true}
  const count=scene.children.length
  life.present(0,1,car,player)
  assert.equal(scene.children.length,count)
  assert.equal(life.prepareActor(0),actors[0])
  assert.equal(actors[0].visible,true)
  assert.equal(actors[0].userData.head.geometry,head)
  const duplicate=life.prepareActor(0,1)
  assert.notEqual(duplicate.userData.head.geometry,head)
  assert.equal(duplicate.userData.torso.geometry,actors[0].userData.torso.geometry)
  assert.equal(life.prepareActor(8),actors[8])
})

test('Two near taxis share all geometry without sharing paint, door or brake state',()=>{
  const scene=new Scene(),body=new Mesh(undefined,new MeshPhongMaterial())
  body.material.userData.carFinish='paint'
  const present=buildStreetCars(scene,body)
  const taxi=present.prepare('taxi')
  assert.equal(taxi.visible,false)
  assert.equal(present.prepare('taxi'),taxi)
  const car={x:0,z:0,heading:0,speed:0}
  const player={driving:false}
  const vehicle={...car,style:'taxi',paint:0x3366ff}
  const subject={...vehicle,x:4,paint:0xffcc33}
  const street={vehicle,subject,door:1,progress:.25}
  present(car,player,street,0)
  const [a,b]=scene.children
  assert.equal(a,taxi)
  assert.notEqual(a,b)
  assert.equal(b.position.x,4)
  assert.ok(a.visible&&b.visible&&subject.detailed)
  assert.equal(a.getObjectByName('Driver door').rotation.y,0)
  assert.ok(b.getObjectByName('Driver door').rotation.y<0)
  const meshes=o=>{
    const list=[]
    o.traverse(m=>{if(m.isMesh)list.push(m)})
    return list
  }
  const ma=meshes(a),mb=meshes(b)
  assert.equal(ma.length,mb.length)
  assert.ok(ma.every((mesh,i)=>mesh.geometry===mb[i].geometry))
  const paints=list=>list.filter(m=>m.material.userData.carFinish==='paint')
  assert.ok(paints(ma).length>=2)
  assert.ok(paints(ma).every(m=>m.material.color.getHex()===vehicle.paint))
  assert.ok(paints(mb).every(m=>m.material.color.getHex()===subject.paint))
  assert.ok(ma.some((m,i)=>m.material.color.getHex()===0xff203a&&mb[i].material.color.getHex()===0xff9e7b))
  assert.equal(present.prepare('taxi'),a)
  assert.equal(a.visible,true)
  present(car,player,null,0)
  assert.ok(!a.visible&&!b.visible&&!subject.detailed)
  present(car,player,street,0)
  assert.equal(scene.children.length,2)
})

test('Warming both alternate cars leaves the selected vehicle and shared paint intact',t=>{
  // The car builder only needs a canvas for its plate, shadows and lamps.
  const ctx={fillRect(){},strokeRect(){},fillText(){},beginPath(){},arc(){},fill(){},putImageData(){},
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})}
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  t.after(()=>{delete globalThis.document})
  const fleet=makeFleet()
  const {prepare,select,repaint}=fleet.userData
  const gt=prepare(0),{paint}=gt.userData.finishes()
  repaint(0x18ceb0)
  const suv=prepare(2),compact=prepare(1)
  assert.ok(gt.visible&&!suv.visible&&!compact.visible)
  assert.equal(paint.color.getHex(),0x18ceb0)
  select(2)
  assert.equal(prepare(2),suv)
  assert.ok(!gt.visible&&suv.visible&&!compact.visible)
  assert.equal(paint.color.getHex(),0x18ceb0)
  assert.equal(fleet.children.length,3)
  const showroom=makeFleet()
  const snapshot=car=>{
    const state=[]
    car.traverse(o=>state.push([o.visible,...o.rotation.toArray(),o.material?.color.getHex(),o.material?.opacity]))
    return state
  }
  for(const id of [1,2]){
    select(id)
    showroom.userData.select(id)
    showroom.userData.repaint(0x778899)
    const sample=showroom.userData.prepare(id),outdoor=prepare(id)
    const otherPaint=sample.children.find(m=>m.material?.userData.carFinish==='paint')
    assert.equal(otherPaint.geometry,outdoor.children.find(m=>m.material===paint).geometry)
    assert.notEqual(otherPaint.material.userData.coatLight,paint.userData.coatLight)
    assert.equal(otherPaint.material.color.getHex(),0x778899)
    assert.equal(paint.color.getHex(),0x18ceb0)
    const parked=snapshot(sample),stationary=snapshot(outdoor)
    fleet.userData.update(.05,22,1,true,true)
    assert.notDeepEqual(snapshot(outdoor),stationary)
    assert.deepEqual(snapshot(sample),parked)
  }
})
