import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Scene} from 'three'
import {X,Z,spawn,jobs,tokens,taxiRoutes,clamp,delta,dist,drive,hitsSolid,onRoad,overlaps,route,snap} from './game.js'
import {begin,chooseRoute,completed,direction,ghostFrame,kitReady,loadCareer,navigation,
  paintLock,recordFrame,score,settle,stars,stress,TRACE_STEP} from './career.js'
import {buildLife} from './life.js'

const spawnCar=()=>({...spawn,speed:0,energy:100,steer:0,slip:0})
function travel(car,seconds,inputs,collision=()=>false,rate=120){
 let peak=0
 for(let i=0;i<Math.round(seconds*rate);i++)
   peak=Math.max(peak,drive(car,{turn:0,...inputs},1/rate,collision))
 return peak
}

test('Holding the throttle cannot win the revised coastal sprint',()=>{
 const c=spawnCar(),j=jobs[0]
 let gate=0
 for(let i=0;i<j.time*20&&gate<j.points.length;i++){
   travel(c,.05,{gas:true})
   if(dist(c,j.points[gate])<10.5)gate++
 }
 assert.equal(gate,2)
 assert.equal(c.x,spawn.x)
})

// Drive a stock car through each route with continuous steering. No traffic,
// teleportation or boost. Check the street footprint throughout the run.
function driveCourse(id,choice){
 const job=jobs[id],run=begin(id),c={...spawnCar(),...job.start}
 if(choice)chooseRoute(run,choice)
 const dt=.01,points=run.points.filter(p=>p.kind!=='walk')
 let gate=0,park=0,closest=Infinity
 for(let tick=1;tick<=job.time/dt;tick++){
   const p=points[gate],d=dist(p,c)
   const action=direction(points[gate-1]||job.start,p,points[gate+1])
   const stop=action==='stop'
   // Pick up the first disc in the adjacent lane before returning to the gate.
   const aim=id===0&&gate===0&&c.z>tokens[0].z+5?tokens[0]:p
   const angle=delta(Math.atan2(aim.x-c.x,c.z-aim.z),c.heading)
   // Brake for junctions and creep to a halt at each stop.
   let limit=action==='straight'||action==='finish'?32:
     Math.sqrt((stop?0:11**2)+Math.max(0,d-11)*27)
   if(stop&&d<=11)limit=d>4?3.5:0
   if(Math.abs(angle)>.25)limit=Math.min(limit,12)
   const ctrl={turn:clamp(angle*3.1,-1,1),gas:limit>c.speed+.05,brake:c.speed>limit+1}
   const impact=drive(c,ctrl,dt,()=>false)
   assert.equal(impact,0)
   assert.ok(onRoad(c),job.title+' left the road near '+p.name)
   closest=Math.min(closest,dist(c,tokens[0]))
   if(stop){
     park=dist(c,p)<6.5&&Math.abs(c.speed)<1.5?park+dt:0
     if(park<.6)continue
     park=0
   }else if(dist(c,p)>=10.5)continue
   if(++gate===points.length)return {seconds:tick*dt,closest}
 }
 assert.fail(job.title+' timed out at '+points[gate].name)
}

test('Coastal sprint allows a lane change, two turns and a finish under par',()=>{
 const j=jobs[0]
 assert.deepEqual(j.points.map((p,i,a)=>direction(a[i-1]||j.start,p,a[i+1])),
   ['straight','left','right','finish'])
 const run=driveCourse(0)
 assert.ok(run.closest<1)
 assert.ok(run.seconds>10&&run.seconds<j.par)
})
test('Coffee, both passenger routes and the outer circuit are driveable within the clock',()=>{
 for(const [id,choice] of [[1],[3,'coast'],[3,'live'],[4]]){
   assert.ok(driveCourse(id,choice).seconds<jobs[id].time)
 }
})
test('Starting a job clears conflicting traffic and followers brake for the waiting car',()=>{
 const {vehicles,reserveSpawn,update}=buildLife(new Scene())
 let forcedConflicts=0
 for(const {start} of jobs){
   const car={...start,speed:0},player={...car,driving:true}
   const blocked=()=>vehicles.some(v=>[-1.32,0,1.32].some(offset=>
     overlaps(car.x+offset*Math.sin(car.heading),car.z-offset*Math.cos(car.heading),1.01,v)))
   // Put a real traffic vehicle on its own route at the start if possible.
   const probe={}
   find:for(const v of vehicles){
     for(let s=0;s<v.road.length;s+=1){
       v.road.sample(probe,s)
       if(dist(probe,start)>=1)continue
       v.s=s;v.road.sample(v,s)
       assert.ok(blocked())
       forcedConflicts++
       break find
     }
   }
   reserveSpawn(start)
   assert.ok(!blocked())
   for(let i=0;i<30;i++){
     update(.1,i*.1,car,player)
     assert.ok(!blocked())
   }
 }
 assert.ok(forcedConflicts>=2)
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
 for(const p of [...tokens,...jobs.flatMap(j=>[j.start,...j.points]),...taxiRoutes.live]){
   assert.ok(!hitsSolid(p.x,p.z,1,[]))
   assert.ok(dist(p,snap(p))<=28)
 }
})
test('Throttle, boost depletion and charging',()=>{
 const normal=spawnCar(),fast=spawnCar(),sport={...spawnCar(),kit:2}
 travel(normal,2,{gas:true});travel(fast,2,{gas:true,boost:true})
 travel(sport,2,{gas:true,boost:true})
 assert.ok(fast.speed>normal.speed+6)
 assert.ok(sport.speed>fast.speed)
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
 const stock={...spawnCar(),speed:15},grip={...stock,kit:1}
 travel(stock,.4,{brake:true});travel(grip,.4,{brake:true})
 assert.ok(grip.speed<stock.speed)
 travel(grip,.35,{brake:true})
 assert.equal(grip.speed,0,'Brake holds a stopped car before reverse engages')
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
test('Resuming and replaying a job cannot claim the same rewards twice',()=>{
 const save=loadCareer(),run=begin(0)
 const first=settle(save,run,run.par+1)
 assert.equal(first.grade,2)
 assert.equal(first.change,jobs[0].reward+300)
 const reloaded=loadCareer(JSON.parse(JSON.stringify(save)))
 for(let i=0;i<9;i++)assert.equal(settle(reloaded,begin(0),run.par+1).change,0)
 assert.equal(reloaded.credits,first.change)
 // One grade step and one faster time pay independently.
 assert.equal(settle(reloaded,begin(0),run.par).change,150+120)
 assert.equal(settle(reloaded,begin(0),run.par-.01).change,0)
 assert.equal(settle(reloaded,begin(0),run.par-.1).change,120)
 assert.equal(settle(reloaded,begin(0),run.par+12).change,0)
 assert.equal(reloaded.grades[0],3)
 assert.equal(completed(reloaded),1)
})
test('An assisted run cannot set a time or overwrite an unassisted ghost',()=>{
 const save=loadCareer(),helped=begin(0)
 helped.rescues=1
 assert.equal(settle(save,helped,20).newRecord,false)
 assert.equal(save.records[0],undefined)
 assert.equal(save.traces[0],undefined)
 const clean=begin(0)
 recordFrame(clean,spawnCar(),0)
 assert.ok(settle(save,clean,22).newRecord)
 assert.equal(settle(save,helped,19).change,0)
 assert.equal(save.records[0],22)
 assert.deepEqual(save.traces[0],clean.trace)
 assert.equal(settle(save,begin(0),21).change,120)
})
test('Ghost positions and speeds interpolate, yaw crosses the ±π seam by the short arc',()=>{
 const run=begin(4)
 recordFrame(run,{x:-3,z:45,speed:20,heading:3.12},0)
 recordFrame(run,{x:-2,z:43,speed:24,heading:-3.12},TRACE_STEP)
 assert.equal(run.trace.length,2)
 const half=ghostFrame(run.trace,TRACE_STEP/2)
 assert.deepEqual([half.x,half.z,half.speed],[-2.5,44,22])
 assert.ok(Math.abs(Math.abs(half.heading)-Math.PI)<.001)
 assert.equal(ghostFrame(run.trace,2*TRACE_STEP),null)
 assert.equal(ghostFrame([],0),null)
})
test('Coffee is preserved by smooth driving and lost on hard turns, braking or collision',()=>{
 const coffee=begin(1)
 const fast={speed:31,steer:0}
 stress(coffee,fast,{},5,0,false)
 stress(coffee,{speed:10,steer:1},{brake:true},2,0,false)
 assert.equal(coffee.comfort,100)
 assert.equal(score(coffee,coffee.par).grade,3)
 stress(coffee,fast,{brake:true},1,0,false)
 assert.equal(coffee.comfort,87)
 stress(coffee,{...fast,steer:1},{},1,0,false)
 assert.equal(coffee.comfort,75)
 assert.equal(score(coffee,coffee.par).grade,2)
 stress(coffee,fast,{},.01,20,false)
 assert.equal(coffee.comfort,45)
 assert.equal(score(coffee,coffee.par).grade,1)
 for(let i=0;i<3;i++)stress(coffee,fast,{},.01,20,false)
 assert.equal(coffee.comfort,0)
 assert.equal(score(coffee,coffee.par).grade,0)
})
test('Photo grades depend on both compositions, without a race time or speed bonus',()=>{
 const photo=begin(2),save=loadCareer()
 photo.shots=[100,60]
 assert.deepEqual(score(photo,1),{points:80,grade:2})
 assert.deepEqual(score(photo,600),score(photo,1))
 settle(save,photo,600)
 photo.shots=[94,90]
 const better=settle(save,photo,120)
 assert.equal(better.grade,3)
 assert.equal(better.change,150)
 assert.equal(better.newRecord,false)
 assert.equal(save.records[2],undefined)
 const [first,second]=photo.points
 const path=navigation({...first,driving:false},second)
 assert.ok(path.every(p=>p.x>9.5),'Walking between viewpoints should stay on the promenade')
})
test('Circuit S requires the drift distance and the target time, without crashing',()=>{
 const run=begin(4)
 stress(run,{speed:7,drift:true},{},1,0,false)
 stress(run,{speed:31,drift:false},{},1,0,false)
 assert.equal(run.drift,0)
 stress(run,{speed:22,drift:true},{},2,0,false)
 assert.equal(run.drift,44)
 assert.equal(score(run,run.par).grade,2)
 stress(run,{speed:10,drift:true},{},.1,0,false)
 assert.equal(score(run,run.par).grade,3)
 assert.equal(score(run,run.par+.1).grade,2)
 stress(run,{speed:5},{},.1,9,false)
 assert.equal(score(run,run.par).grade,2)
})
test('Passenger comfort counts only while aboard and affects the final grade',()=>{
 const ride=begin(3)
 chooseRoute(ride,'coast')
 const rough={speed:30,steer:1,drift:true}
 stress(ride,rough,{brake:true},1,16,false)
 assert.equal(ride.comfort,100)
 assert.equal(score(ride,ride.par).grade,3)
 stress(ride,rough,{brake:true},1,16,true)
 assert.ok(ride.comfort<75)
 assert.ok(score(ride,ride.par).grade<3)
})
test('Alternative taxi routes share completion, with separate times and a one-off escort bonus',()=>{
 const save=loadCareer(),short=begin(3),long=begin(3)
 chooseRoute(short,'coast');chooseRoute(long,'live')
 assert.equal(short.points[0],long.points[0])
 assert.equal(short.points.at(-1).kind,'stop')
 assert.equal(long.points.at(-2).kind,'stop')
 assert.equal(long.points.at(-1).kind,'walk')
 assert.ok(long.par>short.par)
 assert.throws(()=>chooseRoute(begin(3),'unknown'))
 assert.throws(()=>chooseRoute(begin(0),'live'))
 settle(save,short,40)
 assert.equal(settle(save,long,60).change,400)
 assert.equal(settle(save,long,60).change,0)
 assert.equal(settle(save,short,39).change,120)
 assert.equal(completed(save),1)
 assert.deepEqual(save.records,{'3-coast':39,'3-live':60})
})
test('Completion, distinct high grades and collectibles unlock handling kits and paint',()=>{
 const s=loadCareer()
 assert.ok(kitReady(s,0)&&!kitReady(s,1)&&!kitReady(s,2))
 assert.ok(paintLock(s,1))
 settle(s,begin(0),22)
 assert.ok(kitReady(s,1)&&!kitReady(s,2))
 assert.equal(paintLock(s,1),'')
 settle(s,begin(0),21)
 assert.equal(stars(s),1)
 s.credits=10000
 assert.ok(paintLock(s,4)&&paintLock(s,5))
 settle(s,begin(1),47)
 assert.ok(kitReady(s,2))
 const photo=begin(2)
 photo.shots=[88,94]
 settle(s,photo,90)
 assert.equal(paintLock(s,4),'')
 const ride=begin(3)
 chooseRoute(ride,'coast')
 settle(s,ride,42)
 s.collected=[0,1,2,3]
 assert.ok(paintLock(s,5))
 settle(s,begin(4),72)
 s.collected.pop()
 assert.ok(paintLock(s,5))
 s.collected.push(3)
 assert.equal(paintLock(s,5),'')
 s.credits=6999
 assert.ok(paintLock(s,5))
})
test('Legacy saves preserve earnings, earned paint, settings and old times separately',()=>{
 const old={credits:7400,records:{0:13.68,3:31},paint:5,collected:[0,3],sound:2}
 const save=loadCareer(old)
 for(const field of ['credits','paint','collected','sound'])assert.deepEqual(save[field],old[field])
 assert.deepEqual(save.previousRecords,old.records)
 assert.deepEqual(save.records,{})
 assert.equal(completed(save),0)
 assert.equal(paintLock(save,4),'')
 assert.equal(paintLock(save,5),'')
 assert.ok(paintLock(loadCareer({credits:800}),4))
 settle(save,begin(0),22)
 assert.deepEqual(loadCareer(JSON.parse(JSON.stringify(save))),save)
})
test('Both approaches to the waterfront avoid the ends of guardrails',()=>{
 for(const z of Z)for(const driving of [true,false])for(const x of [3,26]){
   const path=navigation({x,z,driving},{x:29-x,z,kind:'waypoint'})
   let crossings=0
   for(let i=1;i<path.length;i++){
     const a=path[i-1],b=path[i]
     if((a.x<10.04)===(b.x<10.04))continue
     const crossing=a.z+(b.z-a.z)*(10.04-a.x)/(b.x-a.x)
     assert.ok(Z.every(n=>Math.abs(crossing-n)>10.5))
     crossings++
   }
   assert.equal(crossings,1)
 }
})
test('The two crossing traffic directions cannot both have a green light',async()=>{
 const {trafficSignal}=await import('./game.js')
 for(const x of [-240,-120,0])for(const z of [-180,-60,60,180]){
   const phases=new Set()
   for(let step=0;step<220;step++){
     const a=trafficSignal(x,z,step/10,'x'),b=trafficSignal(x,z,step/10,'z')
     phases.add(a);assert.ok(a==='red'||b==='red')
   }
   assert.equal(phases.size,3)
 }
})
