import test from 'node:test'
import assert from 'node:assert/strict'
import {streetSession,walkerTarget} from '../src/domain/street.js'
import {createTraffic} from '../src/domain/traffic.js'
import {overlaps} from '../src/domain/game.js'

function city(){
 const world={...createTraffic(),scenery:()=>false,screenspace:(p,y)=>({...p,y,visible:true})}
 const car={x:3,z:130,heading:0,width:2.04,length:4.68,vehicle:2,kit:1,energy:86,speed:0}
 const player={...car,driving:false,firstPerson:false}
 const blocked=(x,z,r)=>world.vehicles.some(v=>!v.claimed&&overlaps(x,z,r,v))
 const street=streetSession({world,player,car,blocked,play:()=>{},notify:()=>{}})
 let cycle=0
 function tick(n,ctrl={}){
   let result
   while(n--){
    result=street.step(1/90,ctrl)
    if(++cycle%3===0)world.advance(1/30,cycle/90,car,player)
   }
   return result
 }
 function start(id){
  const pos=street.begin(id)
  assert.ok(pos)
  Object.assign(player,pos,{driving:false})
  const target=street.targetHUD()
  assert.equal(target.kind,id)
  assert.equal(target.visible,true)
  return target.ref
 }
 return {world,car,player,street,start,tick}
}

test('Street session requires an uninterrupted 0.6 s hold and never saves a temporary vehicle over the owned car',()=>{
 const {street,world,car,player,tick,start}=city()
 const taxi=start('car')
 assert.ok(taxi.rank)
 assert.equal(street.hold(true,'duel'),false)
 assert.equal(street.hold(true,'car'),true)
 assert.equal(tick(53),'hold')
 street.hold(false)
 tick(72)
 assert.equal(street.progress,0)
 assert.equal(street.ride.busy,false)
 street.hold(true)
 assert.equal(tick(54),'boarding')
 tick(120)
 assert.ok(street.ride.driver)
 street.hold(false)
 tick(100)
 assert.equal(street.ride.vehicle,taxi)
 assert.equal(player.driving,true)
 assert.equal(street.selection(),null)
 assert.equal(world.vehicles.filter(v=>v.claimed).length,1)
 assert.equal(street.reset(),true)
 assert.equal(street.reset(),false)
 assert.equal(world.vehicles.filter(v=>v.claimed).length,0)
 assert.deepEqual([car.vehicle,car.kit,car.energy,car.x,car.z,car.tempStyle],[2,1,86,3,130,undefined])
})

test('Street target loss and menu interruptions cancel holds without starting an encounter',()=>{
 const {street,world,player,tick,start}=city()
 const taxi=start('car')
 street.hold(true)
 tick(45)
 player.heading+=Math.PI
 tick(12)
 assert.equal(street.holding,false)
 assert.ok(!taxi.boarding)
 street.reset()
 const partner=start('duel')
 street.hold(true)
 tick(41)
 street.resetInput()
 tick(26)
 assert.equal(street.duel.active,false)
 assert.ok(partner.waiting)
 player.z+=10
 tick(1)
 assert.ok(!partner.waiting)
 assert.ok(!world.people.some(p=>p.engaged))
})

test('The beach shortcut reliably finds a live opponent and releases the crowd on exit',()=>{
 const {street,world,tick,start}=city()
 for(const pause of [0,180,1080,454]){
   tick(pause)
   const p=start('duel')
   assert.equal(street.hold(true,'duel'),true)
   assert.equal(tick(54),'duel')
   assert.equal(street.duel.foe,p)
   assert.equal(street.selection(),null)
   tick(18,{guard:true})
   assert.ok(street.duel.guard)
   street.pulse('leave')
   assert.ok(!street.duel.active)
   assert.ok(!p.engaged&&!world.people.some(q=>q.waiting))
   // Spectators put away phones and lower their arms before returning.
   tick(72)
   assert.ok(!world.people.some(q=>q.engaged||q.action))
 }
})

test('A wall, a cooldown or facing the wrong way prevents pedestrian selection',()=>{
 const player={x:0,z:0,heading:0}
 const behind={x:0,z:1},ahead={x:0,z:-2}
 const people=[behind,ahead]
 assert.equal(walkerTarget(player,people,()=>false),ahead)
 assert.equal(walkerTarget(player,people,(_,z)=>z<-.5),null)
 ahead.duelCooldown=1
 assert.equal(walkerTarget(player,people,()=>false),null)
})
