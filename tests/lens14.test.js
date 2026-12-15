import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {frameTraffic} from '../src/scene/camera/trafficCamera.js'
import {buildGuide} from '../src/scene/markers/guide.js'
import {junctions,stops} from '../src/domain/curb.js'
import {onRoad,X,Z} from '../src/domain/game.js'

function chase(){
  const camera=new PerspectiveCamera(57,16/9,.09,2100)
  const car={x:0,z:0,vehicle:0,speed:28,heading:Math.PI}
  const bus={x:-2.85,z:17,heading:Math.PI,length:8.86,width:2.51,style:'bus',speed:10}
  const model={player:{driving:true},car,angle:Math.PI-1.12}
  function draw(dt,back=7.65){
    const {angle}=model
    camera.position.set(car.x-back*Math.sin(angle),3.05,car.z+back*Math.cos(angle))
    camera.rotation.set(-.139,-angle,0,'YXZ')
    frameTraffic(camera,model,[bus],dt)
    camera.updateMatrixWorld()
    return -.139-camera.rotation.x
  }
  return {camera,model,car,bus,draw}
}

test('Looking sideways while overtaking keeps the centre of the car above the bus roof in projection',()=>{
  for(const hz of [24,30,60,120]){
    const {camera,model,car,bus,draw}=chase()
    let previous=0,count=0,screenY
    for(let i=0;i<3*hz;i++){
      car.z=i/hz*car.speed
      bus.z=17+i/hz*bus.speed
      const rise=draw(1/hz)
      const eye=camera.position
      assert.ok(Math.abs(rise-previous)<=4/hz)
      assert.ok(Math.abs(camera.rotation.y+model.angle)<1e-9)
      const screen=new Vector3(car.x,.95,car.z).project(camera)
      if(!i)screenY=screen.y
      assert.ok(Math.abs(screen.y-screenY)<1e-6)
      // The closest longitudinal face of the 2.5 m wide bus.
      const u=(bus.x+1.27)/eye.x
      if(u<1&&Math.abs(car.z+u*(eye.z-car.z)-bus.z)<4.4){
        assert.ok(.95+u*(eye.y-.95)>3.01)
        count++
      }
      previous=rise
    }
    assert.ok(count>hz*.35)
    assert.equal(previous,0)
  }
})

test('Shortened camera rays stop at the wall, ignore a claimed car and reset on first person or a cut',()=>{
  const {camera,car,bus,model,draw}=chase()
  model.angle=Math.PI/2
  car.speed=bus.speed=0
  bus.z=0
  bus.x=-5
  assert.equal(draw(1/60,3),0)
  bus.claimed=true
  assert.equal(draw(1/60),0)
  bus.claimed=false
  const h=draw(1/60)
  assert.ok(h>0)
  bus.z=-60
  assert.equal(draw(0),h)
  car.z=25
  assert.equal(draw(1/60),0)
  bus.z=car.z
  assert.ok(draw(1/60)>0)
  model.player.firstPerson=true
  assert.equal(draw(1/60),0)
  assert.equal(camera.position.y,3.05)
  model.player.firstPerson=false
  bus.z=-60
  assert.equal(draw(1/60),0)
})

test('Both kerbs use a fixed directional bay, a fading off-lane sign and a six-tick stop meter',()=>{
  const scene=new Scene(),draw=buildGuide(scene)
  const sign=scene.getObjectByName('Route • parking sign')
  const paint=scene.getObjectByName('Route • markers')
  const pos=paint.geometry.attributes.position
  const points=()=>Array.from({length:paint.geometry.drawRange.count},(_,i)=>new Vector3().fromBufferAttribute(pos,i))
  for(const side of [-1,1]){
    const goal={kind:'stop',curb:true,heading:side>0?0:Math.PI,x:side*7.25,z:side>0?33:-120}
    const player={driving:true,x:goal.x,z:goal.z+side*24}
    const model={goal,player,encore:{park:0}}
    draw(model)
    assert.ok(sign.visible)
    const opacity=sign.material.opacity
    const s=sign.geometry.attributes.position
    for(let i=0;i<sign.geometry.drawRange.count;i++)assert.ok(side*s.getX(i)>9)
    player.z=goal.z+side*14
    draw(model)
    assert.ok(sign.material.opacity<opacity&&sign.material.opacity>0)
    player.z=goal.z+side*8
    draw(model)
    assert.equal(sign.visible,false)
    const near=points()
    assert.ok(near.length>0)
    for(const p of near){
      assert.ok(Math.abs(p.x-goal.x)<1.851&&Math.abs(p.z-goal.z)<=4)
      assert.ok(p.y<.1)
    }
    player.z=goal.z-side*5
    draw(model)
    assert.deepEqual(points(),near)
    player.z=goal.z
    model.encore.park=.3
    draw(model)
    const filled=points()
    assert.equal(filled.length,14*6)
    const colors=paint.geometry.attributes.color
    for(let i=0;i<6;i++)assert.equal(colors.getY((8+i)*6)>.8,i<3)
    assert.equal(paint.geometry.attributes.position,pos)
    draw({goal:null})
    assert.ok(scene.children.every(o=>!o.visible))
  }
})

test('U-turn guidance folds back to the correct passenger side and follows the active arc',()=>{
  const scene=new Scene(),draw=buildGuide(scene)
  const paint=scene.getObjectByName('Route • markers')
  const pos=paint.geometry.attributes.position
  for(const stage of ['pickup','bay','shop']){
    const sign=stage==='bay'?-1:1
    const heading=sign<0?Math.PI:0
    const goal={...junctions[stage],kind:'gate',uturn:true,heading}
    const player={driving:true,x:goal.x,z:goal.z+sign*4}
    const encore={stage}
    const model={goal,player,encore,turn:'left'}
    draw(model)
    const initial=paint.geometry.drawRange.count
    const check=()=>{
      const n=paint.geometry.drawRange.count
      assert.ok(n>0&&n<=pos.count)
      for(let i=0;i<n;i++)assert.ok(pos.getY(i)<.1&&Math.abs(pos.getX(i))<9.55)
      // The last chevron is aligned with the kerb, 13 m past the exit.
      assert.ok(Math.abs(pos.getX(n-1)-stops[stage].x)<1.2)
      assert.ok(Math.abs(pos.getZ(n-1)-(encore.arc?.z??goal.z)-sign*13)<.6)
    }
    check()
    const x=goal.x-sign*.7,z=goal.z+sign,radius=(x-stops[stage].x)*sign*.5
    encore.arc={x,z,radius,sign,angle:Math.PI/2}
    encore.hideGoal=true
    player.x=x-sign*radius
    player.z=z-sign*radius
    draw(model)
    check()
    assert.ok(paint.geometry.drawRange.count<initial)
  }
})

test('Road height and traction stay continuous through the mouths of cross streets, without extending onto the promenade',()=>{
  assert.ok(onRoad({x:7.25,z:53}))
  for(const x of X){
    for(const z of Z){
      for(const dx of [-9.45,-7.25,7.25,9.45]){
        for(const dz of [-9,-7,0,7,9])assert.ok(onRoad({x:x+dx,z:z+dz}))
      }
    }
  }
  for(const z of Z){
    for(const x of [-369.8,9.8,13,26])assert.equal(onRoad({x,z}),false)
    assert.ok(onRoad({x:-72,z:z+9.45}))
    assert.equal(onRoad({x:-72,z:z+9.8}),false)
  }
  for(const z of [-310,310])for(const x of X)assert.equal(onRoad({x,z}),false)
  assert.equal(onRoad({x:-63,z:-124}),false)
})
