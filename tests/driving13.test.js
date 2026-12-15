import {test} from 'node:test'
import assert from 'node:assert/strict'
import {brakingCue,createHud} from '../src/ui/hud.js'
import {jobs} from '../src/domain/game.js'

test('Faster cars and wet pavement get more approach distance, grippy tyres need less',()=>{
  const car={speed:37,vehicle:0,kit:0,wet:false}
  assert.equal(brakingCue('left',65,car),'')
  assert.equal(brakingCue('left',60,car),'减速 · 左转')
  assert.equal(brakingCue('left',60,{...car,kit:1}),'')
  assert.equal(brakingCue('left',65,{...car,wet:true}),'减速 · 左转')
  assert.equal(brakingCue('left',65,{...car,wet:true,vehicle:2}),'')
  assert.equal(brakingCue('right',90,{...car,speed:51}),'减速 · 右转')
  assert.equal(brakingCue('right',90,car),'')
  assert.equal(brakingCue('stop',40,car),'减速 · 准备停车')
  assert.equal(brakingCue('stop',15,car),'在黄圈内刹车停稳')
  assert.match(brakingCue('right',65,car,true),/松油门/)
  assert.equal(brakingCue('left',9,{speed:-7}),'')
  for(const turn of ['straight','finish',null])assert.equal(brakingCue(turn,8,car),'')
})

function sessionView(){
  const nodes=new Map(),doc={defaultView:{innerWidth:1280,innerHeight:720}}
  function $(id){
    if(!nodes.has(id))nodes.set(id,{ownerDocument:doc,style:{setProperty(){}},dataset:{},
      classList:{toggle(){}},setAttribute(){},querySelector:id=>$('child '+id)})
    return nodes.get(id)
  }
  doc.body=$('body')
  const model={car:{speed:0,energy:100},player:{driving:true,firstPerson:false,x:0,z:0},framing:false,angle:0,save:{}}
  const session={model,time:1,radarTime:2,noteEnd:3,job:null,candidate:{npc:{x:5,z:0}}}
  let view
  const result=createHud({
    session,ui:{$,isTouch:()=>false,pad:n=>String(n).padStart(2,'0'),txt:(id,s)=>{$(id).textContent=s}},
    world:{scale:.65,screenspace:()=>({visible:true,x:640,y:315})},
    actions:{nearby:()=>null,down:()=>false,cockpit:(model,time,scale)=>{view={model,time,scale}}},
    bay:{activityHUD(){}},street:{ride:{},duel:{}},streetUI:{update(){}}
  })
  return {...result,$,session,model,getView:()=>view}
}

test('Cruising hides secondary controls, preserving upcoming turns and short warnings',()=>{
  const {hud,$,model,session}=sessionView()
  for(const [speed,hidden] of [[11,false],[14,true],[12,true],[8,false]]){
    model.car.speed=speed
    hud()
    assert.equal($('keys').hidden,hidden)
    assert.equal($('ticket').hidden,hidden)
  }
  Object.assign(session,{job:0,run:{grace:4},elapsed:5,started:true})
  model.turn='right';model.goal={x:0,z:-24}
  model.car.speed=28
  $('notice').textContent=jobs[0].brief
  hud()
  assert.equal($('notice').textContent,'')
  assert.equal($('prompt').textContent,'减速 · 右转')
  assert.equal($('clocktext').textContent,'00:'+String(jobs[0].time-1))
  $('notice').textContent='注意来车'
  hud()
  assert.equal($('notice').textContent,'注意来车')
})

test('Encore motion suppresses the cockpit and objective while preserving its own hint',()=>{
  const {hud,updateQuest,$,model,getView}=sessionView()
  model.encore={title:'散场以后',motion:true,hint:'稍等一下',hideGoal:true}
  model.goal={x:0,z:-2,name:'雨夜会合'}
  model.turn='stop'
  model.player.firstPerson=true
  updateQuest();hud()
  assert.equal($('swap').hidden,true)
  assert.equal($('qtitle').textContent,model.goal.name)
  assert.equal($('prompt').textContent,model.encore.hint)
  assert.equal($('objective').hidden,true)
  assert.equal(model.eventNpc,null)
  assert.equal(getView().model.player.driving,false)
  assert.equal(getView().scale,.65)
  Object.assign(model.encore,{motion:false,hint:'',park:.1,hideGoal:false})
  hud()
  assert.equal($('prompt').textContent,'保持停车…')
  assert.equal($('objective').hidden,false)
  assert.equal(getView().model,model)
})

test('Passenger and coffee HUD never round up to an unearned threshold',()=>{
  const {hud,$,session}=sessionView()
  session.run={comfort:89.95,tilt:0}
  for(const job of [1,3]){
    session.job=job
    hud()
    assert.equal($('quality').textContent,'89%')
  }
})
