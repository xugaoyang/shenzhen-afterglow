import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Scene,PerspectiveCamera} from 'three'
import {figure} from '../src/scene/actors/citizens.js'
import {buildBay} from '../src/scene/bay/bay.js'
import {vehicleShade} from '../src/scene/bay/waterfront.js'
import {X,Z,spawn,jobs,tokens,taxiRoutes,clamp,delta,dist,drive,hitsSolid,onRoad,overlaps,route,snap} from '../src/domain/game.js'
import {begin,chooseRoute,completed,direction,ghostFrame,kitReady,loadCareer,navigation,
  paintLock,recordFrame,score,settle,stars,stress,TRACE_STEP} from '../src/domain/career.js'
import {buildLife} from '../src/scene/actors/life.js'
import {createTraffic} from '../src/domain/traffic.js'
import {canStand,findFootPoint} from '../src/domain/placement.js'
import {encounter,fleet,goods,newResident,order,residents,restoreCity,switchVehicle,
  updateErrand,wages,wallet} from '../src/domain/neighborhood.js'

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
 const {trafficSignal}=await import('../src/domain/game.js')
 for(const x of [-240,-120,0])for(const z of [-180,-60,60,180]){
   const phases=new Set()
   for(let step=0;step<220;step++){
     const a=trafficSignal(x,z,step/10,'x'),b=trafficSignal(x,z,step/10,'z')
     phases.add(a);assert.ok(a==='red'||b==='red')
   }
   assert.equal(phases.size,3)
 }
})

const citySave=data=>restoreCity(loadCareer(data))
const reload=data=>citySave(JSON.parse(JSON.stringify(data)))

test('A v0.2 career keeps its progress and starts with a full wallet and the GT',()=>{
 const old=loadCareer({season:2,credits:2150,paint:2,grades:{0:3},records:{0:21.4},
   traces:{0:[[300,16000,0,0]]},kit:1,collected:[1,4],sound:2})
 const save=reload(old)
 assert.deepEqual(save,{...old,owned:[0],vehicle:0,spent:0,weather:'sunset',
   streetCount:0,visits:[]})
 assert.equal(wallet(save),2150)
 const legacy=citySave({records:{0:12},credits:800,paint:1})
 assert.deepEqual(legacy.previousRecords,{0:12})
 assert.equal(wallet(legacy),800)
 assert.equal(paintLock(legacy,1),'')
})

test('Unknown vehicles, unowned selections, bad weather and invalid spending recover safely',()=>{
 for(const spent of [-50,NaN,Infinity]){
   const s=citySave({credits:300,spent,owned:[0,1],vehicle:2,weather:'hail'})
   assert.equal(s.vehicle,0)
   assert.equal(s.weather,'sunset')
   assert.equal(wallet(s),300)
 }
 assert.equal(citySave({owned:[0,99],vehicle:99}).vehicle,0)
 assert.equal(wallet({credits:30,spent:90}),0)
})

test('Repairing garage data keeps the starter car, removes duplicates and repairs the visit list',()=>{
 for(const owned of [null,[],{},'0,1']){
   const save=citySave({owned,vehicle:1,visits:{}})
   assert.deepEqual(save.owned,[0])
   assert.deepEqual(save.visits,[])
   assert.equal(save.vehicle,0)
 }
 const recovered=citySave({owned:[2,2,-1,9,'1'],vehicle:2,visits:[1]})
 assert.deepEqual(recovered.owned,[0,2])
 assert.equal(recovered.vehicle,2)
 assert.deepEqual(reload(recovered),recovered)
})

test('Vehicle purchases are explicit, affordable and charged once across reloads',()=>{
 const s=citySave({season:2,credits:2800,paint:2})
 assert.deepEqual(fleet.map(v=>v.cost),[0,800,2000])
 const before=structuredClone(s)
 assert.equal(switchVehicle(s,1),false)
 assert.equal(switchVehicle(s,99,true),false)
 assert.deepEqual(s,before)
 assert.equal(switchVehicle(s,1,true),true)
 assert.deepEqual([s.vehicle,s.paint,s.spent,wallet(s)],[1,0,800,2000])
 s.paint=1
 assert.equal(switchVehicle(s,1,true),true)
 assert.equal(s.paint,1,'Selecting the current car preserves custom paint')
 assert.equal(switchVehicle(s,2,true),true)
 assert.equal(wallet(s),0)
 assert.equal(s.credits,2800)
 assert.equal(paintLock(s,2),'','Paint eligibility follows total earnings')
 Object.assign(s,{weather:'rain',visits:[2,1],streetCount:2})
 const loaded=reload(s)
 assert.deepEqual(loaded,s)
 for(const id of [1,0,2,1]){
   assert.equal(switchVehicle(loaded,id,true),true)
   assert.equal(loaded.vehicle,id)
   assert.equal(loaded.spent,2800)
 }
 assert.deepEqual(loaded.owned,[0,1,2])
 const poor=citySave({credits:2799,spent:800,vehicle:1,owned:[0,1],paint:1})
 const snapshot=structuredClone(poor)
 assert.equal(switchVehicle(poor,2,true),false)
 assert.deepEqual(poor,snapshot)
})

// Inject both sides of the random split so these tests never depend on luck.
const variants=index=>[0,.5].map(draw=>encounter(index,()=>draw))
function tick(task,point,{driving=true,speed=0,drift=false,dt=.1,impact=0}={}){
 return updateErrand(task,{...point,driving},{speed,drift},dt,impact)
}
test('Residents rotate without a repeat and all six routes expire without payout',()=>{
 for(const [i,npc] of residents.entries()){
   const next=[0,.4999,.5,.9999].map(draw=>newResident(i,()=>draw))
   assert.deepEqual(new Set(next),new Set([0,1,2].filter(id=>id!==i)))
   const routes=variants(i)
   assert.notDeepEqual(routes[0].points,routes[1].points)
   for(const task of routes){
     assert.equal(task.npc,npc)
     assert.equal(task.step,0)
     for(const p of task.points){
       assert.ok(!hitsSolid(p.x,p.z,.5,[]))
       if(p.kind!=='walk')assert.ok(onRoad(p))
     }
     const end=task.points.at(-1)
     const result=tick(task,end,{dt:task.limit,driving:i!==0,drift:true,speed:i===2?15:0})
     assert.ok(result.fail)
     assert.deepEqual([result.reward,result.bonus],[0,0])
     assert.equal(tick(task,end),null)
   }
 }
})
test('Both headphone locations require pickup on foot and a return to the runner',()=>{
 const both=variants(0)
 assert.ok(both[0].points[0].z<residents[0].z&&both[1].points[0].z>residents[0].z)
 for(const task of both){
   const [item,home]=task.points,walk={driving:false}
   assert.equal(dist(task.npc,home),0)
   assert.equal(tick(task,home,walk),null)
   assert.equal(tick(task,item),null)
   assert.deepEqual(tick(task,item,walk),{advance:true})
   assert.equal(tick(task,home),null)
   assert.deepEqual(tick(task,home,walk),{reward:420,bonus:0,fail:''})
   assert.equal(tick(task,home,walk),null)
 }
})
test('Either camera drop requires a continuous stop and two hard impacts ruin the delivery',()=>{
 for(const task of variants(1)){
   const [door]=task.points
   assert.equal(tick(task,door,{driving:false,dt:1}),null)
   assert.equal(tick(task,door,{impact:8,dt:.5}),null)
   assert.equal(task.damage,0)
   assert.equal(tick(task,door,{speed:-1.5,impact:9}),null)
   assert.equal(task.damage,1)
   assert.equal(tick(task,door,{dt:.4}),null)
   assert.deepEqual(tick(task,door,{dt:.2}),{reward:600,bonus:0,fail:''})
   assert.equal(tick(task,door,{dt:1}),null)
 }
 for(const task of variants(1)){
   const [door]=task.points
   assert.equal(tick(task,door,{impact:9,dt:.5}),null)
   const result=tick(task,door,{impact:9,dt:.2})
   assert.ok(result.fail)
   assert.equal(result.reward,0,'Damage takes precedence over completing a stop')
   assert.equal(tick(task,door,{dt:1}),null)
 }
})
test('Test drives require ordered gates and award the drift bonus exactly at 12 m',()=>{
 for(const distance of [0,11.99,12])for(const task of variants(2)){
   const [start,turn,finish]=task.points
   assert.equal(tick(task,finish),null)
   assert.equal(tick(task,start,{driving:false,drift:true,speed:30,dt:1}),null)
   assert.deepEqual(tick(task,start,{speed:20}),{advance:true})
   assert.equal(tick(task,finish),null)
   assert.deepEqual(tick(task,turn,{drift:true,speed:distance,dt:1}),{advance:true})
   const bonus=distance>=12?150:0
   assert.deepEqual(tick(task,finish),{reward:550+bonus,bonus,fail:''})
   assert.equal(tick(task,finish),null)
 }
})
test('Three shop rounds sample distinct goods and pay for completed orders',()=>{
 for(let round=0;round<3;round++)for(const draw of [0,.45,.99999]){
   const picks=order(round,()=>draw)
   assert.equal(picks.length,round+1)
   assert.equal(new Set(picks).size,picks.length)
   assert.ok(picks.every(i=>Number.isInteger(i)&&goods[i]))
 }
 assert.deepEqual([0,1,2,3].map(wages),[0,80,190,360])
})

function handling(vehicle,wet,ctrl,seconds,start={}){
 const c={...spawnCar(),vehicle,wet,speed:18,...start}
 travel(c,seconds,ctrl)
 return c
}
test('GT accelerates fastest, the hatch turns tightest and the SUV keeps speed off-road',()=>{
 const [gt,hatch,suv]=[0,1,2].map(id=>handling(id,false,{gas:true},1.5,{speed:0}))
 assert.ok(gt.speed>hatch.speed&&hatch.speed>suv.speed)
 const turns=[0,1,2].map(id=>handling(id,false,{turn:1},.35).heading)
 assert.ok(turns[1]>turns[0]&&turns[0]>turns[2])
 const offRoad=[0,1,2].map(id=>handling(id,false,{},.5,{x:24}).speed)
 assert.ok(offRoad[2]>Math.max(offRoad[0],offRoad[1]))
})
test('Rain increases stopping distance and cornering slip except for the all-terrain SUV',()=>{
 for(const vehicle of [0,1,2]){
   const brake=wet=>handling(vehicle,wet,{brake:true},.55)
   const turn=wet=>Math.abs(handling(vehicle,wet,{turn:1},.35).slip)
   const dry=brake(false),rain=brake(true)
   if(vehicle===2){
     assert.equal(rain.z,dry.z)
     assert.equal(turn(true),turn(false))
   }else{
     assert.ok(rain.z<dry.z&&rain.speed>dry.speed)
     assert.ok(turn(true)>turn(false))
   }
 }
})

test('Walking and crowd figures share geometry by outfit and keep valid joint meshes',()=>{
  const triangles=parts=>parts.reduce((n,g)=>n+g.index.count/3,0)
  for(let style=1;style<=4;style++){
    const person=figure(style,true,true),crowd=figure(style,false,true)
    assert.strictEqual(figure(style,true,true),person)
    assert.equal(person.length,6)
    assert.equal(crowd.length,3)
    assert.ok(triangles(crowd)<triangles(person))
    for(const g of [...person,person[5].userData.opposite,...crowd]){
      const {position,color,normal}=g.attributes
      assert.equal(position.count,color.count)
      assert.equal(position.count,normal.count)
      assert.ok(position.array.every(Number.isFinite))
      assert.ok(normal.array.every(Number.isFinite))
      assert.ok(g.index.array.every(i=>i<position.count))
    }
  }
})

test('The promenade keeps both earphone routes and the concert drop-off open',()=>{
  const scene=new Scene(),solids=[],update=buildBay(scene,solids)
  const camera=new PerspectiveCamera()
  for(const choice of [.25,.75]){
    const {npc,points:[target]}=encounter(0,()=>choice)
    for(let x=npc.x;x<target.x;x+=.25)assert.ok(!hitsSolid(x,npc.z,.33,solids))
    for(let z=Math.min(npc.z,target.z);z<=Math.max(npc.z,target.z);z+=.25)
      assert.ok(!hitsSolid(target.x,z,.33,solids))
  }
  for(const point of taxiRoutes.live)
    assert.ok(!hitsSolid(point.x,point.z,point.kind==='walk'?.33:1.01,solids))
  assert.ok(hitsSolid(-60,-120,.33,solids))
  const bike=scene.getObjectByName('共享单车')
  camera.position.copy(bike.position)
  update(0,camera)
  assert.ok(bike.visible)
  camera.position.set(-60,2,-120)
  update(1,camera)
  assert.ok(!bike.visible)
  assert.ok(scene.getObjectByName('春茧').visible)
})

test('A moving car casts a heading-dependent, finite silhouette only in sunlight',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(),shade=vehicleShade(scene)
  const mesh=scene.children[0],car=spawnCar()
  camera.position.set(car.x,2,car.z)
  scene.userData.period=1
  for(const vehicle of [0,1,2]){
    car.vehicle=vehicle
    let prev
    for(let i=0;i<16;i++){
      car.heading=i*Math.PI/8
      shade(car,camera,true)
      assert.ok(mesh.visible)
      const g=mesh.geometry,n=g.drawRange.count
      assert.ok(n>=6&&n<=g.index.count&&n%3===0)
      const pos=g.attributes.position.array.slice(0,n+6)
      assert.ok(pos.every(Number.isFinite))
      assert.notDeepEqual(pos,prev)
      prev=pos
    }
  }
  for(const period of [2,3]){
    scene.userData.period=period
    shade(car,camera,false)
    assert.equal(mesh.visible,false)
  }
})

test('An optional shop invitation and postcard survive reloads without changing the wallet',()=>{
  const previous=citySave({season:2,streetCount:1,credits:420})
  assert.equal(previous.rainStory,undefined)
  for(const status of ['helping','unlocked']){
    const save=reload({...previous,rainStory:status})
    assert.equal(save.rainStory,status)
    assert.equal(wallet(save),420)
  }
  assert.equal(reload({...previous,rainStory:'invalid'}).rainStory,undefined)
})

test('Traffic and walkers advance identically with no scene, skipped frames or repeated presentations',()=>{
  const sim=createTraffic(),life=buildLife(new Scene())
  const car=spawnCar(),player={...car,x:13,z:132,driving:false,speed:3}
  const guest={x:26,z:29,heading:0,phase:'waiting',speed:0}
  const sample=state=>[
    state.vehicles.map(v=>[v.s,v.x,v.z,v.speed,v.heading,v.clearance,v.target]),
    state.people.map(p=>[p.s,p.x,p.z,p.heading,p.phase,p.stride])
  ]
  const before=sample(sim),dt=1/90
  for(let i=1;i<=90;i++){
    sim.advance(dt,i*dt,car,player,guest)
    life.advance(dt,i*dt,car,player,guest)
    if(i%10===0)life.present(dt,i*dt,car,player,guest)
  }
  const expected=sample(sim)
  assert.notDeepEqual(expected[0],before[0])
  assert.notDeepEqual(expected[1],before[1])
  assert.deepEqual(sample(life),expected)
  const pose=()=>life.avatar.userData.limbs.map(l=>l.hip.rotation.x)
  const hips=pose()
  life.present(.2,1,car,player,guest)
  life.present(.2,1,car,player,guest)
  life.update(0,1,car,player,guest)
  assert.deepEqual(sample(life),expected)
  assert.deepEqual(pose(),hips)
})

test('Camera culling keeps traffic, walker and shadow instance colours paired and can be reversed',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(56,16/9,.1,1000)
  const car=spawnCar(),player={...car,driving:true},life=buildLife(scene)
  camera.position.set(car.x,3,car.z+7)
  camera.lookAt(car.x,2,car.z-5)
  life.advance(.02,.02,car,player)
  function render(view){
    life.present(0,.02,car,player,null,view)
    return scene.children.filter(o=>o.isInstancedMesh).map(o=>{
      assert.equal(o.visible,o.count>0)
      return Array.from({length:o.count},(_,i)=>{
        const transform=o.instanceMatrix.array.slice(i*16,i*16+16)
        const rgb=o.instanceColor?.array.slice(i*3,i*3+3)
        return JSON.stringify([transform,rgb])
      })
    })
  }
  const all=render(),visible=render(camera)
  assert.ok(visible.flat().length>0&&visible.flat().length<all.flat().length)
  for(const [i,batch] of visible.entries()){
    let next=0
    for(const instance of batch){
      const at=all[i].indexOf(instance,next)
      assert.ok(at>=next)
      next=at+1
    }
  }
  assert.deepEqual(render(),all)
})

test('A car on the runner start or a doorway leaves room for a first step without moving the car',()=>{
  const blocked=(x,z,r)=>hitsSolid(x,z,r,[])
  for(const [x,z] of [[15.23,132],[-12.8,103],[-133.8,-120],[-13,228.8]]){
    const target={x,z,heading:Math.PI/2}
    const car=Object.freeze({...target,width:2.04,length:4.68})
    assert.equal(canStand(x,z,car,blocked),false)
    const point=findFootPoint(target,car,blocked)
    assert.ok(point&&dist(point,target)<2)
    assert.deepEqual(findFootPoint(target,car,blocked),point)
    for(let i=0;i<=20;i++)assert.ok(canStand(point.x+i*.05,point.z,car,blocked))
  }
})

test('Foot placement respects traffic, scenery, boundaries and the photo retrigger radius',()=>{
  const car={...spawn,width:2.04,length:4.68}
  const target={x:31.7,z:-125},traffic={...target,width:1.9,length:4.5,heading:.4}
  const furniture=[{x:30,z:-125,w:1,d:5}]
  const blocked=(x,z,r)=>hitsSolid(x,z,r,furniture)||overlaps(x,z,r,traffic)
  const point=findFootPoint(target,car,blocked)
  assert.ok(point&&canStand(point.x,point.z,car,blocked))
  assert.deepEqual(findFootPoint({x:31,z:21},car,blocked),{x:31,z:21})
  assert.equal(findFootPoint(target,car,()=>true),null)
  const goal=jobs[2].points[0],exit={x:goal.x-4.15,z:goal.z}
  const photo=findFootPoint(exit,{...car,...exit},blocked,p=>dist(p,goal)>3.6)
  assert.ok(photo&&dist(photo,goal)>3.6)
})

import {simulation} from '../src/domain/simulation.js'
test('A foreground race and traffic advance consistently at all supported frame rates',()=>{
 for(const hz of [5,10,30,60,90,120]){
   const clock=simulation()
   let elapsed=0,physics=0,traffic=0
   for(let i=0;i<5*hz;i++)clock.frame(1/hz,(dt,seconds)=>{physics++;elapsed+=seconds},()=>traffic++)
   assert.ok(Math.abs(elapsed-5)<1e-8)
   assert.equal(physics,450)
   assert.equal(traffic,150)
 }
})
test('A slow foreground frame caps catch-up physics but preserves elapsed race time',()=>{
 const clock=simulation()
 let updates=0,age=0
 clock.frame(.5,(dt,wall)=>{updates++;age+=wall},()=>{})
 assert.equal(updates,18)
 assert.ok(Math.abs(age-.5)<1e-8)
 clock.frame(1/150,()=>assert.fail('partial step'),()=>{})
 clock.reset()
 clock.frame(1/150,()=>assert.fail('reset must clear the accumulated fraction'),()=>{})
})

import {restoreProfile} from '../src/domain/profile.js'
test('An invalid paint and a null collection do not prevent loading or erase valid progress',()=>{
 const bad={season:2,credits:2600,spent:800,owned:[0,1],vehicle:1,paint:999,collected:null,
   grades:{0:2,1:9},records:{0:23.4,1:'bad'},traces:{0:[[2,3,4,5]],4:[null]},other:{tag:8}}
 const p=restoreProfile(bad)
 assert.equal(p.paint,0);assert.deepEqual(p.collected,[]);assert.equal(wallet(p),1800)
 assert.equal(p.vehicle,1);assert.deepEqual(p.grades,{0:2});assert.deepEqual(p.records,{0:23.4})
 assert.deepEqual(p.traces,{0:[[2,3,4,5]]});assert.deepEqual(p.other,{tag:8})
 assert.equal(bad.collected,null);assert.equal(bad.paint,999)
 assert.deepEqual(restoreProfile(JSON.parse(JSON.stringify(p))),p)
})
test('Invalid root saves fall back, and old valid unlocks and records survive migration',()=>{
 for(const bad of [null,undefined,15,'city',[]])assert.deepEqual(restoreProfile(bad),restoreProfile({}))
 const p=restoreProfile({credits:2050,records:{0:32},collected:[0,1,1,null,999]})
 assert.deepEqual(p.collected,[0,1]);assert.deepEqual(p.previousRecords,{0:32})
 assert.ok(p.legacyPaints.includes(2));assert.deepEqual(restoreProfile(p),p)
})
