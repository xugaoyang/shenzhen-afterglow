import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Scene,Vector3} from 'three'
import {buildConcert} from '../src/scene/city/concert.js'
import {departure} from '../src/scene/city/aftershow.js'
import {buildDistrict} from '../src/scene/city/district.js'
import {tyreSpray} from '../src/scene/city/afterdark.js'

test('Two pairs walk out, wait under the shuttle roof, and return without crossing each other',()=>{
  const a={},b={}
  for(let t=0;t<42;t+=.075){
    departure(a,t,0)
    departure(b,t,1)
    const first=-115.05+a.travel*14.86,second=-116.87+b.travel*14.13
    assert.ok(first-second>1.3)
    assert.ok(a.fold===0||first>-104.9)
    assert.ok(b.fold===0||second>-104.9)
  }
  assert.equal(departure(a,15,0).fold,1)
  assert.equal(departure(a,15,1).fold,0)
  assert.equal(departure(a,42,0).travel,0)
  assert.equal(departure(a,42,0).yaw,departure(b,0,0).yaw)
})

for(const software of [true,false])test('Concert procession reuses its staged instances, shadows and umbrella geometry on '+(software?'CPU':'GPU'),()=>{
  const scene=new Scene(),solids=[]
  Object.assign(scene.userData,{software,weather:'rain'})
  const update=buildConcert(scene,solids)
  const crowd=scene.getObjectByName('Spring Cocoon • fans')
  const roof=scene.getObjectByName('Closing umbrellas'),buffer=roof.instanceMatrix
  const shadows=scene.getObjectByName('Fan shadows').geometry.attributes.position
  const view={player:{x:-10,z:-120},encore:{}}
  assert.equal(solids.length,1)
  assert.ok(solids[0].x+solids[0].w/2<-16 && solids[0].z-solids[0].d/2>-105)
  const pole=new Matrix4()
  const where=()=>{roof.getMatrixAt(0,pole);return new Vector3().setFromMatrixPosition(pole)}
  update(view,21)
  const start=where(),sz=shadows.getZ(20)
  assert.ok(start.z<-114 && start.x<-13.55)
  assert.ok(roof.visible)
  update(view,36)
  const stop=where()
  assert.ok(stop.z>-104.9 && stop.z<-98.7 && stop.x<-13.55)
  assert.ok(Math.abs(pole.elements[0])<.15)
  assert.ok(shadows.getZ(20)-sz>14)
  assert.equal(roof.instanceMatrix,buffer)
  assert.ok(buffer.array.every(Number.isFinite))
  scene.userData.weather='day'
  update(view,40)
  assert.equal(roof.visible,false)
  const camera=new PerspectiveCamera(44,1,.01,100)
  camera.position.set(4,1,-120)
  camera.lookAt(40,1,-120)
  const version=shadows.version
  update(view,41,camera)
  assert.equal(crowd.visible,false)
  assert.equal(version,shadows.version)
})

test('The two mart customers animate inside the existing glass and switch off away from the shop',()=>{
  const scene=new Scene(),solids=[]
  const update=buildDistrict(scene,solids)
  const customers=scene.getObjectByName('鹏城便利 · 夜班座位')
  const model={player:{x:-13,z:103}}
  const phone=scene.getObjectByName('客人 · 看手机')
  update(model,0)
  const yaw=phone.rotation.y
  assert.ok(customers.visible)
  update(model,2)
  assert.notEqual(phone.rotation.y,yaw)
  for(const mesh of customers.children){
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
    assert.equal(mesh.geometry.attributes.position.count,mesh.geometry.attributes.color.count)
    const v=new Vector3(),a=mesh.geometry.attributes.position
    for(let i=0;i<a.count;i++){
      const z=v.fromBufferAttribute(a,i).applyEuler(mesh.rotation).z+mesh.position.z
      assert.ok(z> -1.49&&z<.43)
    }
  }
  scene.userData.software=true
  model.player.z+=20
  update(model,3)
  assert.equal(customers.visible,false)
})

test('Rain mist stays behind both rear tyres, replayable at fixed time and empty at rest',()=>{
  const car={x:0,z:0,heading:0,speed:0},particles=[]
  const pool={add(...args){particles.push(args)}}
  tyreSpray(pool,car,0,1,0)
  assert.equal(particles.length,0)
  car.speed=32
  tyreSpray(pool,car,2,1,0)
  assert.equal(particles.length,48)
  for(const p of particles){
    assert.ok(p.every(Number.isFinite))
    assert.ok(Math.abs(p[0])>.83&&p[1]>.03&&p[2]>1.36)
  }
  const snapshot=particles.splice(0)
  tyreSpray(pool,car,2,1,0)
  assert.deepEqual(particles,snapshot)
})
