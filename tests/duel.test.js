import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createDuel} from '../src/domain/duel.js'
import {createTraffic} from '../src/domain/traffic.js'
import {dist} from '../src/domain/game.js'

function scene(gap=1,extras=[],blocked=()=>false){
  const player={x:0,z:0,heading:1,speed:0}
  const foe={x:0,z:-gap,style:2,bold:true,heading:0,speed:1.2,phase:0}
  const sounds=[],notes=[]
  const duel=createDuel({player,people:[foe,...extras],blocked,play:x=>sounds.push(x),notify:x=>notes.push(x)})
  return {player,foe,sounds,notes,duel}
}

test('A challenge needs a free, unobstructed, nearby pedestrian on foot',()=>{
  const {duel,foe,player}=scene(4)
  assert.equal(duel.start(foe),false)
  foe.z=-1;player.driving=true
  assert.equal(duel.start(foe),false)
  player.driving=false;foe.engaged=true
  assert.equal(duel.start(foe),false)
  const w=scene(2,[],(x,z)=>z<-.8&&z>-1.2)
  assert.equal(w.duel.start(w.foe),false)
  assert.equal(w.duel.active,false)
})

test('A timid walker yields, while a bold walker of the same style stays',()=>{
  const {duel,foe}=scene()
  foe.bold=false
  assert.equal(duel.start(foe),false)
  duel.step(.25)
  assert.equal(foe.action,'flee')
  assert.ok(foe.z< -1.2)
  duel.step(3)
  assert.equal(foe.engaged,false)
  foe.bold=true;foe.z=-1;foe.waiting=true
  assert.ok(duel.start(foe))
  assert.equal(foe.waiting,false)
  assert.equal(duel.foe,foe)
  assert.equal(duel.start(foe),false)
})

test('Punch contact, queued follow-up and AI guard are synchronized to their poses',()=>{
  const {duel,foe,player,sounds}=scene()
  duel.start(foe)
  duel.step(.20,{punch:true})
  assert.equal(player.action,'punch')
  assert.equal(duel.rivalHP,100)
  assert.ok(player.progress<.55)
  const first=player.side
  duel.step(.05,{punch:true})
  assert.equal(foe.action,'hit')
  assert.equal(duel.rivalHP,78)
  duel.step(.22)
  assert.equal(player.side,-first)
  assert.equal(player.action,'punch')
  duel.step(.31)
  assert.equal(duel.rivalHP,49)
  assert.deepEqual(sounds,['alert','hit','hit'])
  duel.step(.24)
  assert.equal(foe.action,'guard')
  duel.step(.28,{punch:true})
  assert.equal(duel.rivalHP,49)
  assert.equal(sounds.at(-1),'block')
})

test('A miss makes only the swing sound while guard consumes stamina',()=>{
  const a=scene(3.4)
  a.duel.start(a.foe)
  a.duel.step(.26,{punch:true})
  assert.deepEqual(a.sounds,['alert','swing'])
  assert.equal(a.duel.rivalHP,100)
  const b=scene()
  b.duel.start(b.foe)
  b.duel.step(1.2,{guard:true})
  assert.equal(b.duel.guard,true)
  assert.equal(b.duel.hp,100)
  assert.equal(b.duel.stamina,84)
  assert.ok(b.sounds.includes('block'))
  b.duel.step(1.3)
  assert.equal(b.duel.stamina,100)
})

test('Dodging evades an incoming swing. Movement cannot cross solid edges',()=>{
  const {duel,player,foe,sounds}=scene(1,[],(x,z,r)=>x+r>.57)
  duel.start(foe)
  duel.step(.98)
  assert.equal(foe.action,'punch')
  duel.step(.29,{x:1,dodge:true})
  assert.equal(duel.hp,100)
  assert.equal(duel.stamina,76)
  assert.ok(player.x>.1&&player.x<=.24)
  assert.ok(sounds.includes('dodge')&&sounds.includes('swing'))
  duel.step(.6,{y:1})
  assert.ok(dist(player,foe)>=.69-1e-6)
})

test('Wins and losses play a recoverable fall, release both actors and never touch the wallet',()=>{
  for(const win of [true,false]){
    const {duel,foe,player}=scene(1.8)
    const loser=win?foe:player
    const credits=player.credits=720
    duel.start(foe)
    delete foe.bold // The intro releases its temporary target flag on start.
    for(let i=0;i<25*90&&!duel.ending;i++){
      duel.step(1/90,{punch:win&&i%29===0})
      assert.ok(duel.stamina>=0&&duel.stamina<=100)
      assert.ok(dist(player,foe)>.68)
    }
    assert.equal(duel.outcome,win?'won':'lost')
    assert.equal(loser.action,'down')
    assert.equal(win?duel.rivalHP:duel.hp,0)
    duel.step(1.5,{punch:true})
    assert.equal(loser.action,'rise')
    duel.step(.7)
    assert.equal(duel.active,false)
    assert.equal(foe.engaged,false)
    assert.equal(player.action,'')
    assert.equal(credits,player.credits)
    assert.ok(foe.duelCooldown>0)
    assert.equal(duel.start(foe),false)
    duel.step(3)
    assert.equal(foe.duelCooldown,0)
    assert.ok(duel.start(foe))
  }
})

test('Backing away ends the encounter, even in a corner. Cancellation releases witnesses too',()=>{
  const crowd=[0,1,3].map((style,i)=>({x:i+2,z:0,style}))
  const {duel,foe,player}=scene(1,crowd,(x,z)=>z>.01)
  duel.start(foe)
  duel.step(.12)
  assert.deepEqual(crowd.map(p=>p.action),['watch','phone','protest'])
  duel.step(1.2,{y:-1})
  assert.equal(duel.outcome,'escaped')
  assert.equal(duel.active,false)
  assert.equal(player.speed,0)
  duel.cancel()
  assert.ok([foe,...crowd].every(p=>!p.engaged&&!p.action&&!p.duelCooldown))
})

test('Car takeover also draws bystanders without recruiting the practice partner or starting a fight',()=>{
  const people=[{style:1,x:1,z:10},{style:2,x:3,z:0},{style:3,x:30,z:30}]
  const {duel,foe}=scene(1,people,(x,z)=>Math.hypot(x,z)<.6)
  duel.react(0,0)
  duel.step(.3)
  assert.equal(duel.active,false)
  assert.equal(people[0].action,'phone')
  assert.equal(people[1].action,'flee')
  assert.ok(!foe.engaged&&!people[2].engaged)
  duel.step(6)
  assert.ok(people.every(p=>!p.engaged&&!p.duelCooldown))
})

test('Traffic does not rewind an interrupted walk or teleport the actor on release',()=>{
  const {people,advance}=createTraffic()
  const npc=people.find(p=>p.x>25)
  npc.bold=true
  const car={x:3,z:160,heading:0,speed:0}
  const player={x:npc.x,z:npc.z+1,driving:false}
  const duel=createDuel({player,people})
  const anchor=npc.s
  assert.ok(duel.start(npc))
  for(let i=0;i<15;i++){
    duel.step(1/30,{punch:i===0})
    advance(1/30,i/30,car,player)
    assert.equal(npc.s,anchor)
  }
  duel.cancel()
  assert.ok(Math.hypot(npc.resumeOffset.x,npc.resumeOffset.z)>.1)
  for(let i=0;i<15;i++){
    const prev={...npc}
    advance(1/30,1+i/30,car,player)
    assert.ok(dist(prev,npc)<.061)
  }
  assert.ok(!npc.resumeOffset)
})

test('A spectator films the ongoing encounter then lowers the phone before leaving',()=>{
  const phone={x:4,z:0,style:1,heading:0}
  const watch={x:6,z:0,style:0,heading:0}
  const {duel,foe}=scene(1,[phone,watch])
  duel.start(foe)
  duel.step(.12)
  assert.equal(phone.action,'phone')
  assert.ok(phone.recovery>0&&phone.recovery<1)
  duel.step(5)
  assert.equal(phone.recovery,0)
  duel.leave()
  assert.ok(!duel.active&&!foe.engaged)
  duel.step(.28)
  assert.equal(phone.action,'phone')
  assert.ok(phone.recovery>.4&&phone.recovery<.7)
  assert.ok(watch.recovery<phone.recovery)
  duel.step(.26)
  assert.ok(!phone.engaged&&!phone.action&&watch.engaged)
  duel.step(.2)
  assert.ok(!watch.engaged&&!watch.action)
})
