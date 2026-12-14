import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createSession,resetActivities,isFreeRoam} from '../src/app/session.js'
import {profileStorage,saveKey} from '../src/platform/storage.js'
import {createFrame} from '../src/app/frame.js'
import {simulation} from '../src/domain/simulation.js'

test('Cancelling a task retains actor identities, progress and preferences in that session only',()=>{
  const s=createSession(),other=createSession()
  const {player,save,car}=s.model
  save.credits=800
  save.collected.push(1)
  Object.assign(s,{started:true,job:3,stage:1,elapsed:12,firstWalk:false,run:{motion:{}}})
  Object.assign(s.model,{goal:{},guest:{},speaker:{},turn:{},handover:{}})
  assert.equal(isFreeRoam(s,{active:false}),false)
  resetActivities(s)
  assert.equal(isFreeRoam(s,{active:false}),true)
  assert.equal(isFreeRoam(s,{active:true}),false)
  for(const key of ['goal','guest','speaker','turn','handover'])assert.equal(s.model[key],null)
  assert.deepEqual([s.job,s.run,s.elapsed,s.started,s.firstWalk],[null,null,0,false,false])
  assert.equal(s.model.player,player)
  assert.equal(s.model.car,car)
  assert.equal(s.model.save,save)
  assert.equal(save.credits,800)
  assert.deepEqual(other.model.save.collected,[])
  assert.equal(other.model.save.credits,0)
})

test('Local saves remain readable as afterglow-v1 and never include transient activity handles',()=>{
  const memory=new Map()
  const storage=profileStorage(()=>({getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}))
  memory.set('afterglow-v1','{"season":2,"credits":800,"records":{"0":32.1},"paceBest":95}')
  const s=createSession(storage.load())
  assert.equal(s.model.save.credits,800)
  s.run={};s.model.car.speed=19
  assert.ok(storage.write(s.model.save))
  assert.equal(saveKey,'afterglow-v1')
  const copy=storage.load()
  assert.equal(copy.records[0],32.1)
  assert.equal(copy.paceBest,95)
  assert.ok(!('car' in copy)&&!('run' in copy))
  memory.set(saveKey,'bad json')
  assert.deepEqual(storage.load(),{})
  const denied=profileStorage(()=>{throw new Error('blocked')})
  assert.deepEqual(denied.load(),{})
  assert.equal(denied.write({}),false)
})

function harness(step){
  const s=createSession(),events=[]
  s.model.showcase=false
  const world={tick(){events.push('traffic')},render(){events.push('render')}}
  const frame=createFrame({
    session:s,clock:simulation(),world,street:{ride:{},duel:{}},bay:{},input:{read:()=>({})},
    audio:{update(){}},outside:()=>true,hud:()=>events.push('hud'),
    step(dt,ctrl,wall){events.push('step');step?.(s,dt,wall)}
  })
  return {s,frame,events}
}

test('Menus and dialogue do not tick traffic. Portrait time advances separately',()=>{
  const {s,frame,events}=harness()
  s.mode='menu'
  frame(1000);frame(1200)
  assert.deepEqual(events,['render','hud'])
  s.mode='chat'
  frame(1250)
  assert.equal(s.time,0)
  assert.equal(s.chatTime,.05)
  assert.deepEqual(events,['render','hud','render'])
  s.mode=''
  frame(1350)
  assert.equal(events.filter(e=>e==='step').length,9)
  assert.equal(events.filter(e=>e==='traffic').length,3)
})

test('A result panel stops catch-up immediately, even in a long foreground frame',()=>{
  const {frame,events}=harness(s=>{s.mode='result'})
  frame(1500)
  frame(2000)
  assert.deepEqual(events,['step','render','hud'])
})
