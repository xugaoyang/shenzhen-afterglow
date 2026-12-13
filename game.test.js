import assert from 'node:assert/strict'
import {test} from 'node:test'
import {X,Z,spawn,jobs,tokens,delta,dist,drive,hitsSolid,onRoad,overlaps,route,snap} from './game.js'

const spawnCar=()=>({...spawn,speed:0,energy:100,steer:0,slip:0})
function travel(car,seconds,inputs,collision=()=>false,rate=120){
 let peak=0
 for(let i=0;i<Math.round(seconds*rate);i++)
   peak=Math.max(peak,drive(car,{turn:0,...inputs},1/rate,collision))
 return peak
}

test('Coastal sprint can finish before the limit without boost',()=>{
 const c=spawnCar(),j=jobs[0]
 let gate=0,t=0
 while(t<j.time&&gate<j.points.length){
   travel(c,.05,{gas:true});t+=.05
   if(dist(c,j.points[gate])<10)gate++
 }
 assert.equal(gate,3)
 assert.ok(t>10&&t<18)
})
test('Every road is connected and routes stay on the grid between snapped endpoints',()=>{
 for(const x of X)for(const z of Z)for(const u of X)for(const v of Z){
   const path=route({x,z},{x:u,z:v})
   let len=0
   for(let i=1;i<path.length;i++){
     let a=path[i-1],b=path[i]
     assert.ok(a.x===b.x||a.z===b.z)
     assert.equal(onRoad({x:(a.x+b.x)/2,z:(a.z+b.z)/2}),true)
     len+=dist(a,b)
   }
   assert.equal(len,Math.abs(u-x)+Math.abs(v-z))
 }
})
test('All challenge and collectible locations are within bounds',()=>{
 for(const p of [...tokens,...jobs.flatMap(j=>[j.start,...j.points])]){
   assert.ok(!hitsSolid(p.x,p.z,1,[]))
   assert.ok(dist(p,snap(p))<=28)
 }
})
test('Throttle, boost depletion and charging',()=>{
 const normal=spawnCar(),fast=spawnCar()
 travel(normal,2,{gas:true});travel(fast,2,{gas:true,boost:true})
 assert.ok(fast.speed>normal.speed+6)
 travel(fast,2,{gas:true,boost:true})
 assert.equal(fast.exhausted,true)
 assert.ok(fast.energy>=0)
 travel(fast,4,{})
 assert.ok(fast.energy>20&&!fast.exhausted)
})
test('Steering, drift and sustained braking into reverse',()=>{
 const c=spawnCar()
 travel(c,1.5,{gas:true});travel(c,.22,{turn:1,hand:true})
 assert.ok(c.drift&&c.heading>0&&c.slip<0)
 travel(c,2,{brake:true})
 assert.ok(c.speed<0&&c.speed>=-10)
 assert.ok(Math.abs(delta(Math.PI,-Math.PI))<1e-12)
})
test('Collision samples stop a boosted car before a thin barrier',()=>{
 const c=spawnCar()
 const fence=[{x:3,z:127,w:8,d:.1}]
 const peak=travel(c,2.5,{gas:true,boost:true},(x,z,r)=>hitsSolid(x,z,r,fence))
 assert.ok(peak>22&&c.z>128)
})
test('Traffic collisions rotate with the vehicle',()=>{
 const v={x:-30,z:60,width:2,length:8,heading:Math.PI/2}
 assert.ok(overlaps(-26,60,.5,v))
 assert.ok(!overlaps(-30,63,.5,v))
})
test('Frame subdivision gives consistent motion',()=>{
 const a=spawnCar(),b=spawnCar()
 travel(a,2.4,{gas:true},undefined,90);travel(b,2.4,{gas:true},undefined,144)
 assert.ok(dist(a,b)<.25)
})
