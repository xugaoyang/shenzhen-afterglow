import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Scene} from 'three'
import {buildBay} from '../src/scene/bay/bay.js'
import {hitsSolid,overlaps} from '../src/domain/game.js'
import {staticCollisions} from '../src/domain/collision.js'
import {restoreProfile} from '../src/domain/profile.js'
import {encounter} from '../src/domain/neighborhood.js'
import {enterInterior,exitInterior,planEncounter,startOnFoot,advanceEncounter,planHandover} from '../src/domain/visits.js'
import {runnerLook} from '../src/scene/actors/runner-look.js'

const free=()=>false
function state(x=15.23,z=132){
  return {
    car:{x,z,heading:Math.PI/2,width:2.04,length:4.68,speed:1,slip:1,boost:true},
    player:{x,z,heading:0,driving:true,speed:1},
    save:restoreProfile({season:2,credits:1300,spent:800,owned:[0,1],vehicle:1})
  }
}

test('A static footprint can span several cells on either side of zero',()=>{
  const boxes=[
    {x:-48,z:0,w:75,d:50},{x:0,z:-72,w:.2,d:18.7},
    {x:24,z:24,w:2,d:2},{x:-200,z:170,w:5.3,d:12.5}
  ]
  const collides=staticCollisions(boxes)
  for(const x of [-372,-371,-200,-88,-48,-24,-12,-10.5,-.3,0,1.1,21,22,23,24,25,26,32,34]){
    for(const z of [-312,-300,-82,-72,-61,-24,0,23,24,25,26,170,311]){
      for(const r of [0,.18,.33,1.01,2.5,25]){
        assert.equal(collides(x,z,r),hitsSolid(x,z,r,boxes),JSON.stringify({x,z,r}))
      }
    }
  }
})

test('Store, garage and apartment visits are unique, with safe exits and a blocked-door fallback',()=>{
  for(const [id,x,z] of [['shop',-12.8,103],['garage',-133.8,-120],['home',-13,228.8]]){
    const m=state(x,z),door={x:x-1,z,heading:Math.PI/2},room={start:{x:0,z:2}}
    assert.ok(enterInterior(m,id,room))
    assert.equal(m.car.speed,0)
    assert.equal(m.car.boost,false)
    assert.ok(exitInterior(m,door,free,true,false))
    assert.ok(!overlaps(m.player.x,m.player.z,.29,m.car))
    assert.equal(m.player.driving,false)
    assert.equal(enterInterior(m,id,room),false)
    assert.equal(exitInterior(m,door,()=>true,true,false),false)
    assert.ok(m.player.driving)
    assert.equal(m.player.x,x);assert.equal(m.player.z,z)
    assert.deepEqual(m.save.visits,[id])
    assert.equal(m.room,null)
  }
})

test('Both earbud routes settle once, regardless of cutscene duration or repeated updates',()=>{
  for(const branch of [.25,.75]){
    const m=state(),t=encounter(0,()=>branch)
    const before=structuredClone(m)
    assert.equal(planEncounter(t,m.car,()=>true),null)
    assert.deepEqual(m,before)
    const plan=planEncounter(t,m.car,free)
    assert.equal(plan.driving,false)
    startOnFoot(m,plan.spot)
    assert.equal(m.car.speed,0)
    assert.ok(!overlaps(m.player.x,m.player.z,.29,m.car))
    Object.assign(m.player,t.points[0])
    assert.ok(advanceEncounter(t,m,.1,0).advance)
    assert.equal(m.save.credits,1300)
    Object.assign(m.player,t.points[1])
    const result=advanceEncounter(t,m,.1,0,.1,()=>branch)
    assert.equal(result.reward,420)
    assert.equal(m.save.nextResident,branch<.5?1:2)
    const pos=planHandover(m.player,m.car,t.npc,free)
    assert.ok(!overlaps(pos.x,pos.z,.29,m.car))
    assert.equal(advanceEncounter(t,m,90,0),null)
    assert.equal(t.clock,.2)
    assert.equal(m.save.streetCount,1)
    assert.equal(m.save.credits-m.save.spent,920)
  }
})

test('A foreground hitch consumes task time without granting extra drift distance or pay',()=>{
  const m=state(),t=encounter(2)
  m.car.speed=20;m.car.drift=true
  t.clock=t.limit-.3
  assert.ok(advanceEncounter(t,m,.01,0,.5).fail)
  assert.equal(t.drift,.2)
  assert.equal(m.save.credits,1300)
  assert.equal(m.save.streetCount,0)
  assert.equal(m.save.nextResident,undefined)
})

test('Renaming bay geometry cannot remove its tint or skyline windows',()=>{
  const scene=new Scene(),solids=[]
  buildBay(scene,solids)
  const land=scene.getObjectByName('Across the bay')
  land.name='replacement skyline'
  assert.equal(land.material.userData.weatherTints.length,4)
  const windows=scene.userData.bayWindows
  assert.ok(windows.length>140)
  assert.ok(windows.every(face=>Object.values(face).every(Number.isFinite)))
  assert.ok(solids.some(o=>o.blocksCamera))
  assert.ok(solids.some(o=>!o.blocksCamera))
})

test('Runner facial details switch at two distances without flickering, or changing near geometry',()=>{
  const head={geometry:runnerLook.head()},original=head.geometry
  const update=distance=>runnerLook.animateHead(head,{t:2.72,distance,look:.5,nod:.6})
  update(12)
  const simplified=head.geometry
  assert.ok(simplified.attributes.position.count<original.attributes.position.count)
  update(10);assert.equal(head.geometry,simplified)
  update(8);assert.equal(head.geometry,original)
  update(10);assert.equal(head.geometry,original)
  assert.ok(head.geometry.attributes.position.array.every(Number.isFinite))
})
