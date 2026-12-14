import test from 'node:test'
import assert from 'node:assert/strict'
import {dist,overlaps} from './game.js'
import {createTakeover,doorHandle,streetTaxi} from './takeover.js'
import {createTraffic} from './traffic.js'

const setup=(scenery=()=>false)=>{
  const car={x:3,z:130,heading:0,vehicle:2,width:2.04,length:4.68,speed:0,kit:2,energy:56}
  const player={x:-11.25,z:111.7,heading:1.24,speed:0,driving:false,firstPerson:true}
  const sim=createTraffic(),{vehicles,people}=sim
  const events=[]
  const api=createTakeover({car,player,vehicles,scenery,react:(x,z)=>events.push([x,z]),play:s=>events.push(s)})
  let time=0
  function run(n){
    for(let i=1;i<=n;i++){
      api.step(1/90)
      if(i%3===0)sim.advance(1/30,time+=1/30,car,player)
    }
  }
  return {api,car,player,vehicles,people,run,events,taxi:vehicles.find(v=>v.rank)}
}

test('Taxi at Pengcheng Mart stays reachable while through traffic passes unhindered',()=>{
  const {taxi,api,vehicles,run}=setup()
  let passed=0
  for(let i=0;i<180;i++){
    run(45)
    assert.equal(api.target,taxi)
    assert.equal(taxi.speed,0)
    const cars=vehicles.filter(v=>v!==taxi&&Math.abs(v.z-111)<4&&Math.abs(v.x+6.75)<.1)
    for(const v of cars){
      assert.ok(!overlaps(v.x,v.z,v.width*.5,taxi))
      assert.ok(v.speed>5)
      passed++
    }
  }
  assert.ok(passed)
  assert.deepEqual(doorHandle(taxi),{x:streetTaxi.x-.90,z:111.09,y:.76})
})

test('Only the visible parked driver door can be taken, no bus, wall, stale or moving target',()=>{
  const {api,taxi,player}=setup()
  assert.equal(api.target,taxi)
  taxi.style='bus'
  assert.equal(api.target,null)
  taxi.style='car';taxi.speed=4
  assert.equal(api.start(taxi),false)
  taxi.speed=0;player.heading+=Math.PI
  assert.equal(api.target,null)
  player.x=taxi.x+1.5
  assert.equal(api.target,null)
  const blocked=setup((x,z)=>x< -10.2&&z>110)
  assert.equal(blocked.api.target,null)
  assert.equal(blocked.api.start(blocked.taxi),false)
})

test('Door, driver, boarding, and cancellation restore player control without duplicating a vehicle',()=>{
  const {api,taxi,player,run,events,car,vehicles}=setup()
  const start={...player}
  assert.ok(api.start(taxi));assert.equal(api.start(taxi),false)
  assert.equal(api.target,null)
  run(42)
  assert.equal(player.action,'reach')
  run(49)
  assert.equal(api.door,1)
  assert.ok(api.driver)
  assert.equal(api.subject,taxi)
  assert.ok(api.busy)
  api.cancel()
  assert.ok(!api.busy&&!taxi.claimed&&!taxi.boarding)
  assert.ok(!api.driver)
  for(const k in start)assert.equal(player[k],start[k])
  events.length=0
  assert.ok(api.start(taxi))
  run(183)
  assert.equal(player.action,'enter')
  assert.ok(player.hidden)
  run(35)
  assert.equal(api.door,0)
  assert.equal(api.vehicle,taxi)
  assert.equal(api.subject,null)
  assert.ok(player.driving&&!player.hidden)
  assert.equal(car.tempPaint,taxi.paint)
  assert.equal(car.tempStyle,'taxi')
  assert.equal(car.vehicle,1)
  assert.equal(vehicles.filter(v=>v.claimed).length,1)
  assert.deepEqual(events,['door','horn',[taxi.x,taxi.z],'door'])
  car.z-=15;run(30)
  assert.equal(taxi.z,car.z)
  api.reset()
  assert.equal(car.vehicle,2)
  assert.equal(car.kit,2)
  assert.equal(car.energy,56)
  assert.equal(car.tempStyle,undefined)
  assert.ok(!taxi.claimed)
  assert.equal(dist(taxi,streetTaxi),0)
})

test('Ten consecutive changes including different headings restore the original car and traffic slots',()=>{
  const {api,taxi,player,car,vehicles}=setup()
  const old={...car}
  for(let i=0;i<10;i++){
    const v=i===0?taxi:vehicles[(i+4)%vehicles.length]
    if(i){
      Object.assign(v,{heading:i*Math.PI/2,x:-300+17*i,z:98,speed:0,style:i%2?'car':'suv'})
      Object.assign(player,{driving:false,x:v.x-1.8*Math.cos(v.heading),z:v.z-1.8*Math.sin(v.heading),heading:v.heading+Math.PI/2})
    }
    assert.ok(api.start(v))
    for(let i=0;i<240;i++)api.step(1/90)
    assert.equal(vehicles.filter(v=>v.claimed).length,1)
    assert.equal(api.vehicle,v)
    assert.equal(car.tempStyle,v.style)
    assert.equal(car.tempPaint,v.paint)
    assert.equal(car.heading,v.heading)
    assert.equal(car.x,v.x)
  }
  api.reset()
  for(const k in old)assert.equal(car[k],old[k])
  assert.ok(!vehicles.some(v=>v.claimed))
})

test('Practice actors wait and temporarily displaced walkers walk back without snapping',()=>{
  const {people,run}=setup()
  const p=people[8],home={...p}
  p.waiting=true;p.waitingHeading=1.45
  run(30)
  assert.equal(p.heading,1.45)
  assert.equal(p.stride,0)
  p.waiting=false;p.engaged=true;p.x+=2;p.z+=1
  run(30)
  assert.equal(p.x,home.x+2)
  p.engaged=false;p.resumeOffset={x:2,z:1}
  run(3)
  assert.ok(Math.abs(dist(p,home)-Math.sqrt(5)+.06)<1e-5)
  run(111)
  assert.ok(!p.resumeOffset)
  assert.ok(dist(p,home)<.07)
})

test('The blue sedan at the first light remains selectable beside the 4.8 m self-car radius',()=>{
  const {api,player,car,run,vehicles}=setup()
  Object.assign(car,{z:160})
  Object.assign(player,car,{driving:true})
  run(12*90)
  const sedan=vehicles.find(v=>v.paint===0x3773ad&&dist(car,v)<7)
  assert.ok(sedan&&sedan.speed<.1)
  Object.assign(player,{x:sedan.x+1.8,z:sedan.z,driving:false,heading:-Math.PI/2})
  assert.ok(dist(player,car)<4.8)
  assert.equal(api.target,sedan)
  run(11*90)
  assert.equal(api.target,sedan)
  assert.equal(sedan.speed,0)
  assert.ok(api.start(sedan))
  run(220)
  assert.equal(api.vehicle,sedan)
  assert.equal(car.tempPaint,0x3773ad)
})
