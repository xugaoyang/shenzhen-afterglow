import test from 'node:test'
import assert from 'node:assert/strict'
import {createSession,resetActivities} from '../src/app/session.js'
import {createExploration} from '../src/app/exploration.js'
import {stops} from '../src/domain/coast.js'

function fixture(raw={}){
  const session=createSession(raw)
  const {model}=session
  const {car,player,save}=model
  const events=[],nodes={},screens=[]
  const $=id=>nodes[id]??={}
  const noop=()=>{}
  const ui={
    $,txt:noop,header:(tag,title)=>title,btn:name=>name,row:(...a)=>a.join(' '),
    icon:String,money:String,notify:text=>events.push(text),feedback:name=>events.push(name),
    open(mode,html){session.mode=mode;screens.push(html)}
  }
  const bay={
    active:false,near:()=>false,beginStop:site=>events.push(site.id),
    paceInfo:()=>events.push('pace'),progress:()=>'balance'
  }
  const world={
    reserveSpawn:noop,
    room:()=>({start:{x:0,z:2},action:{x:0,z:2},exit:{x:0,z:9}})
  }
  const actions={
    release:noop,alignCam:noop,controlHints:noop,updateQuest:noop,blocked:()=>false,
    store:()=>events.push('store'),returnCar:()=>events.push('returnCar'),
    resume(){session.mode=''},
    clearActivity(){resetActivities(session)},
    free(target=null){resetActivities(session);model.goal=target;session.mode=''},
    teleport(spot){Object.assign(car,spot,{speed:0});Object.assign(player,spot,{driving:true})},
    syncPlayer:noop,shoot:()=>events.push('shoot'),setWeather:w=>save.weather=w
  }
  const kiosk=(_,cashOut)=>cashOut(190)
  const flow=createExploration({session,world,bay,ui,actions,kiosk})
  return {flow,session,model,player,car,save,bay,events,nodes,screens}
}

test('Seaside dialogue does not start the timer. Returning the case saves before playback and pays once',()=>{
  const {flow,session,model,player,save,events,nodes,screens}=fixture({nextResident:2})
  session.mode='title'
  assert.ok(flow.command('seaside'))
  assert.equal(session.mode,'chat')
  assert.equal(session.errand,null)
  assert.match(screens.at(-1),/阿泽/)
  flow.command('take')
  const t=session.errand
  assert.equal(t.clock,0)
  assert.ok(model.searching)
  assert.ok(events.includes('returnCar'))
  assert.equal(flow.nearby(),null)
  assert.ok(flow.locations().every(p=>p.id!=='npc'))
  for(const {x,z} of t.points){
    Object.assign(player,{x,z})
    flow.tickStreet(.02,0)
  }
  assert.equal(model.searching,false)
  assert.ok(events.includes('locator'))
  assert.ok(nodes.hud.hidden&&!nodes.returnCase.hidden)
  assert.equal(save.credits,420)
  assert.equal(save.nextResident,session.candidate.index)
  assert.notEqual(session.candidate.index,0)
  assert.equal(events.filter(v=>v==='store').length,1)
  flow.finishStreet(t,model.handover.result)
  assert.equal(session.mode,'streetresult')
  assert.equal(session.errand,null)
  assert.equal(model.handover,null)
  assert.equal(save.credits,420)
  assert.match(screens.at(-1),/invitation/)
  flow.command('invitation')
  assert.equal(session.mode,'invitation')
})

test('Errand retry starts a fresh timer. Breaking the camera twice pays nothing and offers a retry',()=>{
  const {flow,session,events,screens,save}=fixture({nextResident:1})
  flow.takeErrand()
  const previous=session.errand
  flow.tickStreet(.02,9)
  assert.equal(previous.damage,1)
  assert.ok(flow.command('retry'))
  assert.notEqual(session.errand,previous)
  assert.equal(session.errand.damage,0)
  assert.equal(session.errand.clock,0)
  flow.tickStreet(.02,10)
  flow.tickStreet(.02,10)
  assert.equal(session.mode,'streetresult')
  assert.equal(session.candidate.index,1)
  assert.equal(save.credits,0)
  assert.ok(!events.includes('store'))
  assert.match(screens.at(-1),/相机摔坏了/)
  assert.ok(!screens.at(-1).includes('balance'))
  assert.equal(flow.command('retry'),false)
})

test('Shop invitation supports navigation, fast travel, wages, a single unlock and returning to the street',()=>{
  const {flow,session,model,player,save,screens}=fixture({streetCount:1})
  flow.command('explore')
  assert.match(screens.at(-1),/invitation/)
  flow.command('invitation')
  assert.equal(session.mode,'invitation')
  flow.command('walk-shop')
  assert.equal(save.rainStory,'helping')
  assert.equal(model.goal.kind,'waypoint')
  assert.ok(player.driving)
  flow.command('jump-shop')
  assert.equal(flow.nearby().id,'shop')
  flow.command('interact')
  assert.equal(model.room.id,'shop')
  flow.command('interact')
  assert.equal(save.rainStory,'unlocked')
  assert.equal(save.credits,190)
  assert.equal(session.mode,'reward')
  flow.command('leave')
  assert.equal(model.room,null)
  assert.ok(!player.driving)
  flow.command('interact')
  flow.command('interact')
  assert.equal(save.credits,380)
  assert.equal(session.mode,'')
  assert.deepEqual(save.visits,['shop'])
})

test('The nearest waterfront action wins, while other activities and photo framing take priority',()=>{
  const {flow,session,model,player,bay,events}=fixture()
  const site=stops[0]
  Object.assign(player,{x:site.x,z:site.z,driving:false})
  bay.near=()=>true
  bay.runner={x:site.x-2,z:site.z}
  flow.interact()
  Object.assign(player,bay.runner)
  flow.interact()
  bay.active=true
  assert.equal(flow.nearby(),null)
  bay.active=false
  session.job=0
  assert.equal(flow.nearby(),null)
  model.framing=true
  flow.interact()
  assert.deepEqual(events,[site.id,'pace','shoot'])
  assert.equal(flow.command('menu'),false)
})
