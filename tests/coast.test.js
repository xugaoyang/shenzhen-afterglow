import {test} from 'node:test'
import assert from 'node:assert/strict'
import {composition,locator,stamp,stops,vinylTip} from '../src/domain/coast.js'
import {photoAlbum} from '../src/platform/album.js'
import {restoreProfile} from '../src/domain/profile.js'
import {begin,stress} from '../src/domain/career.js'
import {encounter,wages,updateErrand} from '../src/domain/neighborhood.js'
import {promenade,viewStop} from '../src/scene/bay/promenade.js'
import {simulation} from '../src/domain/simulation.js'
import {Scene,PerspectiveCamera} from 'three'

test('Locator intervals shorten all the way to the pickup at 30 and 60 fps',()=>{
 for(const fps of [30,60]){
   let last=Infinity
   for(const gap of [24,18,14,9,8,5]){
     const sim=simulation(),clock=locator(),times=[]
     for(let i=0;i<fps*30;i++){
       sim.frame(1/fps,dt=>{
         if(clock.tick(dt,gap)){
           assert.equal(clock.intensity,1)
           times.push(i/fps)
         }
       },()=>{})
     }
     const mean=(times.at(-1)-times[0])/(times.length-1)
     assert.ok(mean<last)
     assert.ok(Math.abs(.155+.032*gap-mean)<.002)
     last=mean
   }
 }
 const pulse=locator()
 assert.ok(!pulse.tick(.02,35))
 assert.equal(pulse.intensity,0)
 assert.ok(pulse.tick(.02,29))
 assert.ok(!pulse.tick(.02,29))
 assert.ok(pulse.intensity<1)
})

test('The lost case stays at a bench and must be approached on foot',()=>{
 for(const r of [0,.8]){
   const task=encounter(0,()=>r),g=task.points[0]
   assert.ok(Math.abs(g.z-(r?155:90))<1.2)
   assert.ok(g.x>25.45&&g.x<26.3)
   assert.equal(updateErrand(task,{x:g.x,z:g.z+3},{},.01),null)
   assert.deepEqual(updateErrand(task,{x:g.x,z:g.z+2},{},.01),{advance:true})
 }
})

test('Thirds and centre rate equally and both landmark endpoints must be on screen',()=>{
 for(const [w,h] of [[844,390],[390,844],[1440,900]]){
   for(const x of [w/2,w/3,w*2/3]){
     const points=[.5,.38,.61].map(y=>({x,y:y*h,visible:true}))
     const view=composition(points,w,h)
     assert.equal(view.ok,true)
     assert.equal(view.score,100)
     assert.equal(view.zone,x/w)
     points[1].y=-5
     assert.equal(composition(points,w,h).ok,false)
     points[1].y=h*.3;points[2].visible=false
     assert.equal(composition(points,w,h).ok,false)
   }
 }
})

test('A steady ride recovers passenger trust only while moving, with a per-trip cap',()=>{
 const car={speed:13,steer:0},guest=begin(3),cup=begin(1)
 guest.comfort=cup.comfort=53
 stress(guest,car,{},8,0,false)
 stress(guest,{...car,speed:0},{},5,0,true)
 assert.equal(guest.comfort,53)
 for(let i=0;i<6*60*4;i++){
   stress(guest,car,{},1/60,0,true)
   stress(cup,car,{},1/60,0,false)
 }
 assert.equal(guest.comfort,65)
 assert.equal(cup.comfort,53)
 stress(cup,{...car,steer:1},{},.5,0,false)
 assert.ok(cup.tilt<-.6)
 stress(cup,car,{},1,0,false)
 assert.ok(Math.abs(cup.tilt)<.01)
})

test('Active stamp visits do not duplicate after load, even on a different route',()=>{
 let save=restoreProfile({stamps:['bad',5]})
 for(const [i,n] of [2,0,1].entries()){
   assert.equal(stamp(save,stops[n].id),i===2?220:80)
   save=restoreProfile(JSON.parse(JSON.stringify(save)))
   assert.equal(stamp(save,stops[n].id),0)
 }
 assert.equal(save.credits,380)
 assert.equal(stamp(save,'bad'),0)
})

test('The rain story suggests an uncollected nearby record only when it covers the shortfall',()=>{
 const s=restoreProfile({credits:encounter(0).reward+wages(3)}),shop={x:-13.8,z:103}
 const tip=vinylTip(s,shop)
 assert.equal(tip.short,20)
 assert.equal(tip.point.name,'湾区唱片')
 s.collected.push(0)
 assert.equal(vinylTip(s,shop),undefined)
 s.collected=[];s.credits=800
 assert.equal(vinylTip(s,shop),undefined)
 s.credits=780;s.owned.push(1)
 assert.equal(vinylTip(s,shop),undefined)
})

test('All promenade cameras produce finite poses with nearby geometry and separate footpaths',()=>{
 const scene=new Scene(),solids=[],walk=promenade(scene,solids)
 for(const stop of stops)for(const ratio of [.46,2.16]){
   const camera=new PerspectiveCamera(56,ratio,.09,2100)
   for(const age of [0,1.1,4.4]){
     const visit={...stop,age}
     viewStop(camera,visit,ratio);walk(camera,age,visit)
     scene.updateMatrixWorld()
     assert.ok(camera.projectionMatrix.elements.every(Number.isFinite))
     assert.ok(scene.getObjectByName(stop.name).visible)
     scene.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
     assert.ok(solids.every(s=>Math.abs(s.x-stop.x)>s.w*.5+.29))
   }
 }
})

test('Album without IndexedDB still lets players view, reorder and remove their own pictures',async()=>{
 const album=photoAlbum()
 await album.ready
 assert.equal(album.transient,true)
 for(let i=0;i<15;i++)album.add({src:'data:image/jpeg;base64,A'+i,title:'图'+i})
 assert.equal(album.photos.length,12)
 assert.equal(album.photos[0].title,'图14')
 album.cover(1)
 assert.equal(album.photos[0].title,'图13')
 assert.equal(album.photos.length,12)
 album.add({src:'data:image/jpeg;base64,Aw==',title:'另一张'})
 assert.equal(album.photos[0].title,'图13')
 album.add({src:'broken',title:'bad'})
 album.remove(0)
 assert.equal(album.photos.length,11)
 assert.equal(album.photos[0].title,'另一张')
})

test('Gulls flutter near a runner, settle back on the rail, and still perform the full visit',()=>{
 const scene=new Scene(),camera=new PerspectiveCamera(),walk=promenade(scene,[])
 const stop=stops.find(s=>s.id==='gulls')
 const visitor={x:stop.x,z:stop.z,speed:8}
 camera.position.set(stop.x,2,stop.z)
 const bird=scene.getObjectByName(stop.name).children[1]
 walk(camera,0,null,{...visitor,driving:true})
 walk(camera,.4,null,{...visitor,speed:2})
 const base=bird.position.y
 assert.equal(base,1.36)
 walk(camera,.5,null,visitor)
 walk(camera,.93,null,visitor)
 assert.ok(bird.position.y>base+.2)
 walk(camera,2,null,visitor)
 assert.equal(bird.position.y,base)
 walk(camera,2.5,{...stop,age:2},visitor)
 assert.ok(bird.position.y>base+1.5)
})
