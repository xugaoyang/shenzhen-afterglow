import test from 'node:test'
import assert from 'node:assert/strict'
import {createMissions} from '../src/app/missions.js'
import {createSession,resetActivities} from '../src/app/session.js'
import {jobs,spawn} from '../src/domain/game.js'

function fixture(){
  const session=createSession({})
  const {model}=session
  const {car,player,save}=model
  session.mode='title'
  const pages=[],photos=[],events=[],nodes={}
  const noop=()=>{}
  const ui={
    $:id=>nodes[id]??={classList:{add:noop,remove:noop}},txt:noop,icon:String,
    header:(_,title)=>title,row:(...args)=>args.join(' '),btn:(act,title)=>act+' '+title,
    money:String,pad:String,notify:noop,feedback:event=>events.push(event),
    open(mode,html){session.mode=mode;pages.push(html)},
    viewport:()=>({width:800,height:400}),capturePostcard:(_,name)=>name+'.jpg'
  }
  const world={
    reserveSpawn:noop,render:()=>assert.ok(model.postcard),
    screenspace:()=>({x:400,y:200,visible:true}),obstructed:()=>false
  }
  const actions={
    clearActivity(){resetActivities(session)},
    teleport(pos){Object.assign(car,pos);Object.assign(player,pos,{driving:true})},
    resume(){session.mode=''},blocked:()=>false,store:()=>events.push('saved'),
    syncPlayer:noop,updateQuest:noop,release:noop,alignCam:yaw=>{model.angle=yaw},
    exitFrame:()=>{model.framing=false}
  }
  const album={add:photo=>photos.push(photo)}
  const missions=createMissions({session,world,ui,actions,album})
  function reach(dt=.1,driving=true){
    const {x,z}=model.goal
    Object.assign(player,{x,z,driving})
    if(driving)Object.assign(car,{x,z,speed:0})
    missions.mission(dt)
  }
  return {session,model,save,pages,photos,events,world,missions,reach}
}

test('Race timing starts on movement, counts a hitch and clears ghost and targets on retry',()=>{
  const {session,model,save,pages,events,missions,reach}=fixture()
  save.traces[0]=[[100,0,0,0],[200,0,0,0]]
  missions.command('job-0')
  missions.mission(.01,100)
  assert.equal(session.elapsed,0)
  session.started=true
  missions.mission(.01,.0625)
  assert.equal(model.ghost.x,1.5)
  missions.mission(.01,jobs[0].time)
  assert.equal(session.job,null)
  assert.equal(model.ghost,null)
  assert.equal(model.goal,null)
  assert.match(pages.at(-1),/已超时/)
  assert.deepEqual(events,['fail'])
  missions.startJob(0)
  session.started=true
  for(const point of jobs[0].points){
    assert.equal(model.goal,point)
    reach(.2)
  }
  assert.equal(session.mode,'result')
  assert.match(pages.at(-1),/追逐落日/)
  assert.equal(save.records[0],.8)
  assert.ok(save.traces[0].length>2)
  assert.equal(events.filter(e=>e==='saved').length,1)
})

test('Driving reports a failed delivery once, and stops charging impacts outside a job',()=>{
  const {save,pages,missions,events}=fixture()
  const hit=()=>missions.drivingImpact({},.1,30)
  missions.startJob(1)
  assert.equal(hit(),false)
  assert.equal(hit(),false)
  assert.equal(hit(),true)
  assert.equal(hit(),false)
  assert.match(pages.at(-1),/咖啡洒光了/)
  assert.deepEqual(events,['spill','spill','spill','fail'])
  assert.equal(save.credits,0)
})

test('Photo jobs restore the camera on failure, permit retakes, and only store confirmed shots',()=>{
  const {session,model,missions,world,photos,save,pages,reach}=fixture()
  missions.startJob(2)
  reach(.1,false)
  missions.cancelPhoto()
  assert.equal(model.framing,false)
  reach(.1,false)
  assert.equal(model.framing,true)
  missions.adjustPhoto(.05,.02)
  world.obstructed=()=>true
  missions.shoot()
  assert.equal(model.postcard,false)
  assert.equal(session.mode,'')
  world.obstructed=()=>false
  for(let stage=0;stage<2;stage++){
    reach(.1,false)
    missions.command('shoot')
    assert.equal(session.mode,'picture')
    assert.equal(photos.length,stage)
    missions.command('accept')
    missions.command('accept')
    assert.equal(photos.length,stage+1)
    assert.equal(model.framing,false)
  }
  assert.deepEqual(photos.map(p=>p.src),['春笋.jpg','深圳湾大桥.jpg'])
  assert.equal(session.mode,'result')
  assert.equal(save.grades[2],3)
  assert.match(pages.at(-1),/两张照片平均 100 分/)
})

for(const route of ['coast','live']){
  test('Concert route '+route+' pauses for boarding and settles after the correct final shot',()=>{
    const {session,model,missions,save,events,reach}=fixture()
    missions.command('job-3')
    session.started=true
    reach(.3)
    assert.equal(model.guest.phase,'waiting')
    reach(.31)
    assert.equal(model.guest.phase,'boarding')
    missions.advanceGuest(5)
    assert.equal(session.mode,'trip')
    assert.equal(session.elapsed,.61)
    assert.ok(missions.command('trip-'+route))
    assert.equal(missions.command('trip-'+route),false)
    assert.equal(session.stage,1)
    while(model.goal.kind==='gate')reach()
    reach(.61)
    assert.equal(model.guest.phase,'leaving')
    missions.advanceGuest(5)
    if(route==='live'){
      assert.equal(model.guest.phase,'escort')
      assert.equal(model.goal.kind,'walk')
      for(let i=0;i<20&&!session.run.motion;i++)reach(.1,false)
      assert.equal(model.guest.phase,'thanks')
      assert.equal(save.credits,0)
      assert.ok(missions.command('interact'))
      assert.ok(save.escort)
    }
    missions.advanceGuest(5)
    assert.equal(model.guest,null)
    assert.equal(session.mode,'result')
    assert.ok(save.records['3-'+route])
    assert.equal(events.filter(e=>e==='saved').length,1)
  })
}

test('Free navigation keeps its own arrival radius without starting a city job',()=>{
  const {session,model,missions}=fixture()
  model.goal={kind:'waypoint',vinyl:true,x:spawn.x+3,z:spawn.z}
  missions.mission(.1)
  assert.ok(model.goal)
  model.player.x+=1
  missions.mission(.1)
  assert.equal(model.goal,null)
  assert.equal(session.job,null)
  assert.equal(missions.command('menu'),false)
})

test('Drift scoring still advances on driving frames without a collision',()=>{
  const {session,model,missions,save,reach}=fixture()
  missions.startJob(4)
  session.started=true
  Object.assign(model.car,{drift:true,speed:15})
  for(let i=0;i<30;i++)assert.equal(missions.drivingImpact({},.1,0),false)
  assert.equal(session.run.drift,45)
  for(const point of jobs[4].points)reach()
  assert.equal(save.grades[4],3)
  assert.ok(save.traces[4].length>1)
})
