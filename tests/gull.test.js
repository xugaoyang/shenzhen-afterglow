import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {gullFrame} from '../src/domain/gull.js'
import {stops} from '../src/domain/coast.js'
import {promenade,viewStop} from '../src/scene/bay/promenade.js'

const stop=stops.find(s=>s.id==='gulls')

test('Shutter window follows the spread wings and resets on replay',()=>{
 for(const [age,quality] of [[0,'early'],[1.19,'early'],[1.2,'perfect'],[3,'perfect'],[3.01,'late'],[4.5,'late'],[0,'early']]){
   assert.equal(gullFrame(age).quality,quality)
   assert.ok(gullFrame(age).hint.length)
 }
})

test('Four birds and their wingtips stay in frame during the entire shutter window',()=>{
 const scene=new Scene(),walk=promenade(scene,[]),tips=[],v=new Vector3()
 scene.getObjectByName(stop.name).traverse(o=>{if(o.name==='Primary feathers')tips.push(o)})
 assert.equal(tips.length,8)
 for(const ratio of [.4,390/844,1,16/9,844/390,2.5]){
   const camera=new PerspectiveCamera(56,ratio,.09,2100)
   for(let frame=36;frame<=90;frame++){
     const age=frame/30,out={...stop,age}
     viewStop(camera,out,ratio);walk(camera,age,out)
     scene.updateMatrixWorld();camera.updateMatrixWorld()
     for(const wing of tips){
       v.set(-.165,.024,.695).applyMatrix4(wing.matrixWorld).project(camera)
       assert.ok(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<1)
     }
   }
 }
})

test('A runner flushes the nearest gull first, then all shadows return to the rail',()=>{
 const scene=new Scene(),walk=promenade(scene,[]),camera=new PerspectiveCamera()
 const root=scene.getObjectByName(stop.name)
 const visitor={x:root.position.x-.7,z:stop.z-.73,speed:7}
 camera.position.copy(root.position)
 const visible=name=>root.children.filter(o=>o.name===name&&o.visible).length
 for(const t of [0,.07])walk(camera,t,null,visitor)
 const birds=root.children.filter(o=>o.name==='Black-headed gull')
 assert.ok(birds[1].position.y>birds[0].position.y)
 walk(camera,.76,null,visitor)
 assert.equal(visible('Gull on water'),4)
 assert.equal(visible('Rail contact'),0)
 walk(camera,2,null,visitor)
 assert.equal(visible('Gull on water'),0)
 assert.equal(visible('Rail contact'),4)
})
