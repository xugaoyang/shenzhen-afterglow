import test from 'node:test'
import assert from 'node:assert/strict'
import {createBayActivities} from '../src/app/bayActivities.js'
import {restoreProfile} from '../src/domain/profile.js'
import {stops} from '../src/domain/coast.js'
import {spawn} from '../src/domain/game.js'

function fixture(){
  const save=restoreProfile({})
  const car={...spawn,vehicle:0,kit:1,energy:38,width:2.04,length:4.68,speed:12}
  const player={...spawn,driving:true}
  const model={save,car,player,weather:'sunset'}
  const session={model,mode:'title',job:null,errand:null,time:23}
  const photos=[],events=[],nodes={}
  const noop=()=>{}
  const $=id=>nodes[id]??={style:{},dataset:{},classList:{add:noop,remove:noop,toggle:noop}}
  const ui={
    $,txt:(id,text)=>{$(id).textContent=text},open:mode=>{session.mode=mode},
    header:()=>'',row:()=>'',btn:()=>'',icon:()=>'',carArt:()=>'',money:String,
    pad:String,isTouch:()=>false,notify:noop,feedback:noop,capturePostcard:()=>'test.jpg'
  }
  const world={
    reserveSpawn:noop,paint:noop,
    render:(dt,time,paused)=>events.push([dt,time,paused,model.postcard])
  }
  const actions={
    free(goal){bay.cancel();session.mode='';model.goal=goal},
    resume(){session.mode=''},setWeather(w){model.weather=w},blocked:()=>false,
    teleport(){car.energy=100;player.driving=true},
    walk(dt,ctrl){player.speed=ctrl.gas?4.2:0;player.z-=dt*player.speed},
    applyCar:()=>events.push('restored'),store:()=>events.push('saved'),
    syncPlayer:noop,alignCam:noop,controlHints:noop,updateQuest:noop,release:noop,
    returnCar:noop,garage:noop
  }
  const album={add:photo=>photos.push(photo)}
  const bay=createBayActivities({session,world,ui,actions,album})
  return {bay,session,save,car,photos,events,$}
}

test('A trial allows driving but blocks other activities and restores the original car exactly once',()=>{
  const {bay,session,car,events}=fixture()
  assert.equal(bay.command('trial-start'),true)
  assert.ok(bay.active&&bay.trying)
  assert.equal(bay.command('menu'),false)
  assert.equal(bay.command('pace-start'),true)
  assert.equal(bay.running,false)
  assert.equal(bay.advance(60,{}),false)
  assert.equal(car.vehicle,1)
  assert.equal(bay.advance(1,{gas:true}),false)
  assert.equal(bay.advance(44,{}),true)
  assert.equal(session.mode,'trial-over')
  assert.deepEqual([car.vehicle,car.kit,car.energy],[0,1,38])
  bay.cancel()
  assert.deepEqual(events,['restored'])
  bay.command('trial-start')
  bay.cancel()
  assert.equal(bay.active,false)
  assert.deepEqual(events,['restored','restored'])
})

test('The runner waits for movement, then owns the step and settles one run',()=>{
  const {bay,save,session,car,events}=fixture()
  session.job=0
  bay.command('pace-start')
  assert.equal(bay.active,false)
  session.job=null
  bay.command('pace-rush')
  assert.equal(bay.active,false)
  bay.command('pace-start')
  assert.equal(car.speed,0)
  assert.equal(bay.advance(35,{}),true)
  assert.ok(bay.running)
  for(let i=0;i<1000&&bay.running;i++)assert.equal(bay.advance(1/60,{gas:true}),true)
  assert.equal(session.mode,'run-end')
  assert.equal(save.credits,120)
  assert.deepEqual(events,['saved'])
  bay.command('pace-rush')
  assert.ok(bay.running)
  bay.command('end-activity')
  assert.equal(bay.active,false)
  assert.equal(bay.advance(1/60,{}),false)
  assert.equal(save.credits,120)
})

test('The camera records a timed shot once. Keeping, skipping and timeout have separate effects',()=>{
  const {bay,session,save,events,photos,$}=fixture()
  bay.command('bird-start')
  assert.equal($('hud').hidden,true)
  assert.equal(bay.advance(1.9,{}),true)
  bay.command('bird-shoot')
  assert.equal(session.mode,'wings')
  assert.equal(session.model.postcard,false)
  assert.equal($('hud').hidden,false)
  assert.deepEqual(events,[[0,23,true,true],'saved'])
  assert.deepEqual(save.wingLights,['sunset'])
  assert.equal(photos.length,0)
  bay.command('bird-keep')
  bay.command('bird-keep')
  assert.equal(photos.length,1)
  bay.command('bird-light-day')
  bay.command('skip')
  assert.equal(session.mode,'stamp')
  assert.deepEqual(save.wingLights,['sunset'])
  assert.equal(save.credits,80)
  bay.beginStop(stops[0])
  assert.equal(bay.advance(4.6,{}),true)
  assert.equal(session.model.outing,null)
  assert.equal(save.credits,160)
})
