import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {buildBay} from '../src/scene/bay/bay.js'
import {buildDistrict} from '../src/scene/city/district.js'
import {buildConcert} from '../src/scene/city/concert.js'

function vertices(mesh){
  const position=mesh.geometry.attributes.position
  return Array.from({length:position.count},(_,i)=>new Vector3().fromBufferAttribute(position,i))
}

test('Distant stadium keeps one continuous UV ring and a recessed, warm entrance within the software budget',()=>{
  const scene=new Scene()
  scene.userData.playcanvas=true
  buildBay(scene,[])
  const shell=scene.getObjectByName('Spring Cocoon • distant')
  const {position,color,uv}=shell.geometry.attributes
  assert.equal(uv.count,position.count)
  assert.ok(uv.array.every(Number.isFinite))
  assert.equal(shell.geometry.groups.length,0)
  assert.ok(position.count/3<1000)
  // A texture seam is allowed at the end of the ring, not at each bay.
  const rim=[]
  let warm=0,cool=0
  for(let i=0;i<position.count;i++){
    if(uv.getY(i)===1)rim.push(uv.getX(i))
    if(position.getY(i)<6&&Math.abs(position.getZ(i)+120)<10&&position.getX(i)>-36){
      if(color.getX(i)>color.getZ(i)*2)warm++
      if(color.getZ(i)>color.getX(i)*2)cool++
    }
  }
  assert.ok(warm>0&&cool>0)
  const repeats=[...new Set(rim)].sort((a,b)=>a-b)
  assert.ok(repeats.length>30)
  assert.ok(repeats.every((u,i)=>u===i))
})

test('East pickup marker lies flush and the poster pylons stay below the stadium crown',()=>{
  const scene=new Scene()
  buildConcert(scene)
  const print=vertices(scene.getObjectByName('海风 LIVE • 深圳站'))
  const curb=print.filter(v=>v.x>-13)
  assert.ok(curb.length>=4)
  assert.ok(curb.every(v=>v.y>.07&&v.y<.1&&v.x<-9.65&&Math.abs(v.z+120)<2))
  const posters=print.filter(v=>Math.abs(v.z+120)>20)
  assert.ok(posters.length>=8)
  assert.ok(posters.every(v=>v.y<9))
  const rig=vertices(scene.getObjectByName('Spring Cocoon • tour rig'))
  assert.ok(!rig.some(v=>v.y>.1&&v.x>-14&&Math.abs(v.z+120)<3))
})

test('Mart service signs stay above the entrance and use the existing window atlas',()=>{
  const scene=new Scene(),solids=[]
  buildDistrict(scene,solids)
  const shop=scene.getObjectByName('鹏城便利')
  const glass=shop.getObjectByName('Window displays')
  const signs=vertices(glass).filter(v=>v.z>1.3&&v.y>2&&v.y<3)
  assert.equal(signs.length,8)
  assert.ok(signs.every(v=>v.y>2.3&&Math.abs(v.x)>1.36))
  assert.equal(glass.geometry.attributes.uv.count,glass.geometry.attributes.position.count)
  assert.ok(!solids.some(b=>Math.abs(b.x+13.8)<b.w/2+.6&&Math.abs(b.z-103)<b.d/2+.6))
})

test('Ferry boarding step and life ring travel with a single low-poly hull',()=>{
  const scene=new Scene()
  const advance=buildBay(scene,[])
  const hull=scene.getObjectByName('Bay commuter')
  const points=vertices(hull)
  assert.ok(points.some(v=>v.x<-7.2&&v.y>.4&&v.y<.8))
  assert.ok(points.some(v=>v.x<-6.94&&v.y>2.2))
  assert.ok(points.length/3<600)
  assert.equal(hull.geometry.groups.length,0)
  const start=hull.position.clone()
  advance(4)
  assert.ok(start.distanceTo(hull.position)>20)
  assert.deepEqual(vertices(hull),points)
})
