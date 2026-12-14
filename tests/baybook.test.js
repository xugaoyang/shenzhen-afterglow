import {test} from 'node:test'
import assert from 'node:assert/strict'
import {restoreProfile} from '../src/domain/profile.js'
import {paintLock} from '../src/domain/career.js'
import {gullFrame} from '../src/domain/gull.js'
import {stops,stamp} from '../src/domain/coast.js'
import {encounter,switchVehicle,wallet,weatherOrder} from '../src/domain/neighborhood.js'
import {advanceEncounter} from '../src/domain/visits.js'
import {nextCar,settlePace,snapWings,wingTitle,createTrial,pairs} from '../src/domain/baybook.js'

test('A clean profile can afford a first upgrade just by returning the earbuds and collecting the three seals',()=>{
 const save=restoreProfile({}),task=encounter(0,()=>.2)
 assert.equal(nextCar(save).short,800)
 for(const p of task.points)advanceEncounter(task,{save,car:{},player:{...p,driving:false}},.1,0)
 assert.equal(nextCar(save).short,380)
 for(const [i,s] of stops.entries()){
   stamp(save,s.id)
   assert.equal(nextCar(save).short,[300,220,0][i])
   assert.equal(stamp(save,s.id),0)
 }
 assert.equal(wallet(save),800)
 assert.equal(switchVehicle(save,1,false),false)
 assert.equal(switchVehicle(save,1,true),true)
 assert.equal(wallet(save),0)
 assert.equal(nextCar(save),null)
})

test('Only a timed picture records a new light. Removing photos or reloading cannot lock the paint again',()=>{
 const save=restoreProfile({credits:20000}),photos=[]
 assert.ok(paintLock(save,6)&&paintLock(save,7))
 for(const t of [.4,3.8]){
   const shot=snapWings(save,t,'sunset')
   assert.equal(shot.quality,gullFrame(t).quality)
   assert.equal(shot.fresh,false)
 }
 for(const [i,w] of weatherOrder.entries()){
   const shot=snapWings(save,1.75,w)
   assert.equal(shot.fresh,true)
   assert.equal(shot.paint,['','海盐白','','晚霞紫'][i])
   assert.equal(snapWings(save,1.7,w).fresh,false)
   const title=wingTitle(w,shot.quality)
   photos.push({title},{title})
   assert.equal(pairs(photos).length,i+1)
   assert.equal(!!paintLock(save,6),i<1)
   assert.equal(!!paintLock(save,7),i<3)
 }
 photos.splice(0,2)
 assert.equal(pairs(photos).length,3)
 const loaded=restoreProfile({...save,paint:7})
 assert.equal(loaded.paint,7);assert.equal(paintLock(loaded,7),'')
 assert.equal(wallet(save),20000)
})
test('Pace score cannot be farmed and the persistent personal best unlocks a separate finish',()=>{
 const s=restoreProfile({season:2,credits:220})
 const settle=(score,ok=true)=>settlePace(s,{score,ok})
 assert.deepEqual([settle(97,false).bonus,settle(58).bonus,settle(101).bonus],[0,0,0])
 assert.equal(s.paceBest,0)
 assert.equal(settle(65).bonus,120)
 assert.ok(paintLock(s,8))
 assert.deepEqual(settle(85),{bonus:0,record:true,paint:true})
 assert.equal(settle(78).record,false)
 assert.equal(settle(95).paint,false)
 assert.equal(s.paceBest,95)
 const next=restoreProfile(JSON.parse(JSON.stringify(s)))
 assert.equal(settlePace(next,{ok:true,score:100}).bonus,0)
 assert.equal(wallet(next),340)
 assert.equal(paintLock(next,8),'')
})
test('Migration keeps existing cars, paint, chapter and records. Invalid new badges are ignored',()=>{
 const s=restoreProfile({season:2,credits:1200,spent:800,owned:[0,1],vehicle:1,paint:1,records:{0:38},rainStory:'unlocked',
  paceBest:900,wingLights:['rain','rain','unknown',{}],legacyPaints:[7]})
 assert.deepEqual(s.wingLights,['rain'])
 assert.equal(s.paceBest,0)
 assert.equal(s.vehicle,1);assert.equal(s.paint,1);assert.equal(s.records[0],38)
 assert.equal(s.rainStory,'unlocked')
 assert.ok(paintLock(s,7));assert.equal(restoreProfile({...s,paint:7}).paint,0)
 assert.equal(nextCar(s),null)
})
test('Trial waits for the first movement input and returns the original car after timeout or early exit',()=>{
 const car={vehicle:2,kit:1,energy:34,speed:0,exhausted:false}
 const s=restoreProfile({credits:700}),before=JSON.stringify(s)
 const drive=createTrial(car)
 for(const cancel of [false,true]){
   assert.equal(drive.start(),true);assert.equal(drive.start(),false)
   assert.equal(car.vehicle,1);assert.equal(drive.tick(42,{}),false)
   assert.equal(drive.time,45);assert.equal(drive.tick(2,{gas:true}),false)
   if(!cancel)assert.equal(drive.tick(43,{}),true)
   car.speed=32
   assert.equal(drive.stop(),true);assert.equal(drive.active,false)
   assert.equal(drive.stop(),false)
   assert.deepEqual([car.vehicle,car.kit,car.energy,car.speed],[2,1,34,0])
 }
 assert.equal(JSON.stringify(s),before)
})

test('Interval run has its own record and cannot repeat the first finish bonus',()=>{
 const s=restoreProfile({})
 const run=score=>settlePace(s,{ok:true,score},true)
 assert.equal(run(90).record,false)
 assert.equal(settlePace(s,{ok:true,score:69}).bonus,120)
 assert.deepEqual(run(89),{bonus:0,record:true,paint:true})
 assert.equal(run(72).record,false)
 assert.equal(run(91).paint,false)
 assert.equal(paintLock(s,8),'')
 const loaded=restoreProfile({...s,paint:8})
 assert.deepEqual([loaded.paceBest,loaded.paceRush,loaded.paint,loaded.credits],[69,91,8,120])
 assert.equal(restoreProfile({paceRush:90}).paceRush,0)
})
