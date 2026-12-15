import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {createDuel} from '../src/domain/duel.js'
import {buildLife} from '../src/scene/actors/life.js'

const actor=()=>({x:0,z:0,speed:0,heading:0,width:1,height:1,style:0,phase:0,stride:0})

test('Impact records only the current punch, and a held guard stays raised',()=>{
  const player=actor(),foe={...actor(),bold:true,z:-1}
  const duel=createDuel({player,people:[foe]})
  assert.ok(duel.start(foe))
  duel.step(.20,{punch:true})
  assert.equal(player.contact,'')
  duel.step(.05,{punch:true})
  assert.equal(player.contact,'hit')
  duel.step(.22)
  assert.equal(player.contact,'')
  duel.step(.31)
  duel.step(.24)
  duel.step(.28,{punch:true})
  assert.equal(player.contact,'block')
  duel.cancel()
  assert.equal(player.contact,'')
  const far={...actor(),bold:true,z:-3.4}
  const second=createDuel({player,people:[far],blocked:(_x,_z,r)=>r>.3})
  assert.ok(second.start(far))
  second.step(.26,{punch:true})
  assert.equal(player.contact,'miss')
  second.step(.22)
  for(let i=0;i<92;i++)second.step(1/90,{guard:true})
  assert.equal(player.action,'guard')
  assert.equal(player.progress,1)
})

test('Punch branches coincide at impact, plant the lead shoe and converge on recovery',()=>{
  const {avatar}=buildLife(new Scene())
  const {limbs}=avatar.userData
  const p={...actor(),side:1,action:'punch'}
  const lead=new Vector3(),sole=new Vector3()
  function pose(contact,progress){
    avatar.userData.pose(0,{...p,contact,progress},0)
    avatar.updateMatrixWorld()
    lead.set(0,-.47,-.178).applyMatrix4(limbs[0].knee.matrixWorld)
    assert.ok(Math.abs(lead.x+.214)<.003&&Math.abs(lead.z+.302)<.003)
    for(const {knee} of limbs){
      const pos=knee.geometry.attributes.position
      let bottom=Infinity
      for(let i=0;i<pos.count;i++)bottom=Math.min(bottom,sole.fromBufferAttribute(pos,i).applyMatrix4(knee.matrixWorld).y)
      assert.ok(bottom>=-.003&&bottom<.014)
    }
    return new Vector3(0,-.3,0).applyMatrix4(limbs[1].elbow.matrixWorld)
  }
  for(const outcome of ['block','miss']){
    for(const t of [0,.3,.55,1])assert.ok(pose('hit',t).distanceTo(pose(outcome,t))<1e-6)
  }
  const hit=pose('hit',.7)
  assert.ok(pose('block',.7).z>hit.z+.2)
  assert.ok(pose('miss',.7).x<hit.x-.1)
})

test('Neon spill is local, the concert gate keeps its key light and daylight clears the tint',()=>{
  const scene=new Scene()
  scene.userData.shopLights=[{x:0,z:0,nx:1,nz:0,neon:0xff0055}]
  scene.userData.weather='rain'
  const {avatar,prepareActor}=buildLife(scene)
  const other=prepareActor(0),guest=scene.getObjectByName('Encore • guest')
  other.userData.pose(1,{...actor(),x:12},0)
  avatar.userData.pose(1,{...actor(),x:1},0)
  const face=avatar.userData.head.material.color
  assert.ok(face.r>other.userData.head.material.color.r+.75)
  assert.ok(face.r>avatar.userData.torso.material.color.r)
  guest.userData.pose(1,{...actor(),phase:'waiting',x:-24,z:-120},0)
  assert.equal(guest.userData.head.material.color.r,3.84)
  scene.userData.weather='day'
  avatar.userData.pose(2,actor(),0)
  assert.deepEqual(face.toArray(),[1,1,1])
})

test('The preloaded second walker shares phone buffers and keeps detail through a boundary turn',()=>{
  for(const software of [true,false]){
    const scene=new Scene()
    scene.userData.software=software
    const life=buildLife(scene)
    const first=life.prepareActor(0),count=scene.children.length
    const phone=first.userData.limbs[1].phone
    const radius=software?6.5:9
    const player={...actor(),firstPerson:true}
    const present=x=>life.present(0,1,actor(),player,null,null,{people:[{...actor(),x:1},{...actor(),x}]})
    present(radius-.2)
    assert.equal(scene.children.length,count)
    const other=life.prepareActor(0,1),second=other.userData.limbs[1].phone
    assert.equal(second.geometry,phone.geometry)
    assert.equal(second.children[0].geometry,phone.children[0].geometry)
    assert.ok(other.visible&&!second.visible)
    present(radius+.3)
    assert.ok(other.visible)
    present(radius+1.2)
    assert.ok(!other.visible)
    present(radius+.3)
    assert.ok(!other.visible)
  }
})
