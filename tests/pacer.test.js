import test from 'node:test'
import assert from 'node:assert/strict'
import {createPacer} from '../src/domain/pacer.js'
import {createTraffic} from '../src/domain/traffic.js'
import {dist} from '../src/domain/game.js'
import {stops} from '../src/domain/coast.js'

test('Seaside warmup is optional, on foot only, with a distinct actor',()=>{
 const pace=createPacer(), p={...pace.spawn}
 assert.equal(pace.start({...p,driving:true}),false)
 assert.equal(pace.start({...p,x:p.x-16}),false)
 assert.ok(pace.near(p))
 const before=pace.runner.phase
 for(let i=0;i<160;i++)assert.equal(pace.step(1/30,p),null)
 assert.notEqual(pace.runner.phase,before)
 assert.equal(pace.active,false)
 assert.equal(pace.remaining,30)
 assert.ok(pace.start(p))
 assert.equal(pace.start(p),false)
 assert.ok(!pace.near(p))
 pace.cancel()
 assert.equal(pace.active,false)
 pace.reset()
 assert.ok(pace.near(p))
})

test('Default walking pace can complete all three legs between the live promenade lanes and reach the gulls',()=>{
 const pace=createPacer(), p={...pace.spawn}, city=createTraffic()
 const car={x:3,z:130,heading:0,width:2.04,length:4.68,speed:0}
 const legs=new Set()
 assert.ok(pace.start(p))
 let result
 for(let i=0;i<30*90&&!result;i++){
   p.z-=4.2/90
   if(i%3===0){
     city.advance(1/30,i/90,car,p)
     assert.ok(city.people.every(w=>dist(p,w)>.65&&dist(pace.runner,w)>.65))
   }
   result=pace.step(1/90,p)
   legs.add(pace.segment)
 }
 assert.deepEqual([...legs],[1,2,3])
 assert.equal(result.ok,true)
 assert.equal(result.score,100)
 assert.ok(dist(p,stops.find(s=>s.id==='gulls'))<4.65)
 assert.equal(pace.active,false)
 for(let i=0;i<30*30;i++){
   const z=pace.runner.z
   assert.equal(pace.step(1/30,p),null)
   assert.ok(Math.abs(pace.runner.z-z)<.13)
 }
 assert.ok(pace.near(pace.spawn))
 assert.equal(pace.score,0)
})

test('Being nearby is not enough to score, and the sprint shortcut cannot win',()=>{
 for(const speed of [0,3,8]){
   const pace=createPacer(),p={...pace.spawn}
   assert.ok(pace.start(p))
   let result
   for(let i=0;i<30*90&&!result;i++){
     p.z-=speed/90
     result=pace.step(1/90,p)
   }
   assert.equal(result.ok,false)
   assert.ok(result.score<60)
   assert.equal(pace.step(1/90,p),null)
 }
})

test('A runner waiting just short of the finish times out exactly once',()=>{
 const pace=createPacer(),p={...pace.spawn}
 pace.start(p)
 let result
 for(let i=0;i<30*90;i++){
   p.z=Math.max(57,p.z-4.2/90)
   result=pace.step(1/90,p)
 }
 assert.equal(result?.ok,false)
 assert.equal(pace.remaining,0)
 assert.equal(pace.step(1/90,p),null)
})

test('Interval mode rewards matching changes of speed over simply holding forward',()=>{
 function play(vary){
   const pace=createPacer(),p={...pace.spawn}
   assert.ok(pace.start(p,true));assert.ok(pace.advanced)
   let result,speed=4.2
   for(let i=0;i<30*60&&!result;i++){
     if(vary&&i%12===0){
       const gap=p.z-pace.runner.z
       speed=pace.segment===2?(gap<3?0:4.2):(gap>3?8:4.2)
     }
     p.z-=speed/60
     result=pace.step(1/60,p)
   }
   pace.reset()
   assert.equal(pace.advanced,false)
   return result
 }
 assert.equal(play(false).ok,false)
 const run=play(true)
 assert.ok(run.ok&&run.score>=90)
})
