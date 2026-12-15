import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {createSession} from '../src/app/session.js'
import {createStep} from '../src/app/step.js'
import {createTraffic} from '../src/domain/traffic.js'
import {createEncore} from '../src/app/encore.js'
import {collisionQuery} from '../src/app/movement.js'
import {canHold,insideBay,stops,driveCurb,junctions,followLimit} from '../src/domain/curb.js'
import {framePhoto} from '../src/scene/camera/afterglow.js'
import {adjustPortrait,callGuest,posePortrait} from '../src/domain/portrait.js'
import {beginTransfer,transferAt} from '../src/domain/boarding.js'

test('A stop must face the kerb, fit its actual footprint, and allow reversing from the centre lane',()=>{
  for(const bay of Object.values(stops)){
    const goal={...bay,kind:'stop',curb:true}
    const car={...bay,speed:0}
    assert.ok(canHold(car,goal))
    assert.ok(!insideBay({...car,x:0},goal))
    assert.ok(!canHold({...car,x:bay.x+2.2},goal))
    assert.ok(!canHold({...car,z:bay.z+4.5},goal))
    assert.ok(!canHold({...car,heading:car.heading+Math.PI},goal))
    assert.ok(!canHold({...car,speed:2},goal))
    assert.ok(canHold({...car,z:bay.z+5},{...goal,curb:false}))
  }
})

test('No automatic U-turn without a left signal. Steering right takes back control mid-bend',()=>{
  const {model:{car}}=createSession()
  const goal={...junctions.pickup,heading:0,uturn:true}
  const story={stage:'pickup',assistInput:{}}
  Object.assign(car,{x:2.7,z:goal.z+1,speed:5})
  const input={gas:true,turn:0}
  const advance=()=>driveCurb(car,story,goal,input,1/90,()=>false,[])
  advance()
  assert.equal(car.heading,0)
  input.turn=-1;advance()
  assert.ok(story.arc)
  input.turn=0
  for(let i=0;i<35;i++)advance()
  assert.ok(car.heading<-.3)
  input.turn=1;advance()
  assert.equal(story.arc,null)
  assert.equal(story.armed,false)
  const lead={x:0,z:-6.25,length:4.5,width:2,speed:0,heading:0}
  const pos={x:0,z:0,heading:0}
  assert.equal(followLimit(pos,[lead]),0)
  assert.equal(followLimit(pos,[{...lead,x:4}]),Infinity)
})

test('Boarding and exit follow the same door and seat on all three cars',()=>{
  for(const vehicle of [0,1,2]){
    const car={...stops.pickup,vehicle}
    const curb={x:-11.1,z:-120}
    const enter=beginTransfer(car,curb,true),exit=beginTransfer(car,curb,false)
    for(let i=0;i<=50;i++){
      const a={},b={}
      const t=enter.duration*i/50
      const m={...enter},n={...exit}
      transferAt(m,a,t);transferAt(n,b,n.duration-t)
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<1e-7)
      assert.ok(Math.abs(m.open-n.open)<1e-7)
      if(m.pose.sit>.08&&m.pose.sit<.86)assert.ok(m.open>.93)
      if(i===50)assert.ok(a.hidden&&m.seated&&!m.open)
    }
  }
})

test('Special framing follows the live camera in widescreen and portrait. A smile can be requested again',()=>{
  const s={pan:0,tilt:0,wide:true},g={x:29,z:54}
  callGuest(s);posePortrait(s,g,.8)
  assert.equal(g.pose,1)
  for(const ratio of [2.16,16/9,4/3,.75,.46]){
    framePhoto(new PerspectiveCamera(50,ratio,.09,2100),s,g,ratio)
    assert.equal(s.framed,true)
  }
  adjustPortrait(s,.6,0)
  // At the same pan angle a landscape frame still contains the tower.
  framePhoto(new PerspectiveCamera(50,16/9,.09,2100),s,g,16/9)
  assert.equal(s.framed,true)
  framePhoto(new PerspectiveCamera(50,.46,.09,2100),s,g,.46)
  assert.equal(s.framed,false)
  adjustPortrait(s,-.7,-.4)
  framePhoto(new PerspectiveCamera(50,16/9,.09,2100),s,g,16/9)
  assert.equal(s.framed,false)
  posePortrait(s,g,5)
  assert.equal(g.pose,0)
  assert.equal(s.flight,null)
  callGuest(s);posePortrait(s,g,.76)
  assert.equal(g.pose,1)
})

// Full simulation, including the live traffic circuits. Only the menus,
// scene geometry, photo preview and sound are stubbed.
function ride(vehicle,delay,photo){
  const session=createSession({vehicle,owned:[0,1,2]})
  const {model}=session,{car,player}=model
  model.showcase=false
  const world=createTraffic(),noop=()=>{}
  world.scenery=()=>false
  const ui={notify:noop,txt:noop,feedback:noop,open:name=>session.mode=name,header:noop,btn:noop,
    row:noop,icon:noop,isTouch:()=>false,setWeather:w=>{car.wet=w==='rain'}}
  const syncPlayer=()=>Object.assign(player,{x:car.x,z:car.z,heading:car.heading,speed:car.speed})
  const actions={resume:()=>session.mode='',clearActivity:noop,release:noop,store:noop,
    teleport:pos=>{Object.assign(car,pos,{speed:0,steer:0,slip:0});player.driving=true;syncPlayer()},
    syncPlayer,alignCam:noop,controlHints:noop,updateQuest:noop,blocked:collisionQuery(world),outside:()=>false}
  const encore=createEncore({session,world,ui,album:{},actions})
  const step=createStep({session,ui,actions,encore,input:{down:()=>false},movement:{syncPlayer},
    missions:{drivingImpact:()=>false},bay:{advance:()=>false}})
  let n=0
  const traffic=()=>{if(++n%3===0)world.advance(1/30,session.time,car,player,model.guest)}
  for(let i=0;i<delay*90;i++){session.time+=1/90;traffic()}
  function leg(){
    let brake=false,armed=false
    for(let frame=0;frame<280;frame++){
      const s=model.encore,goal=model.goal
      if(!s||s.stage==='portrait'||session.mode)return
      const dist=Math.hypot(car.x-goal.x,car.z-goal.z)
      const turn=!armed&&goal.uturn&&dist<56?-1:0
      if(turn)armed=true
      if(goal.curb&&dist<2.72)brake=true
      const ctrl={turn,gas:!brake,brake}
      for(let i=0;i<18;i++){step(1/90,ctrl);traffic();if(session.mode)break}
    }
    assert.fail('stuck at '+model.encore.stage+' with vehicle '+vehicle+', delay '+delay)
  }
  const cmd=encore.command
  cmd('encore');cmd('encore-start');leg()
  assert.equal(session.mode,'encore-choice')
  cmd(photo?'encore-photo':'encore-direct');leg()
  if(photo){
    assert.equal(model.encore.stage,'portrait')
    session.mode='encore-picture'
    cmd('encore-keep');leg()
  }
  assert.equal(session.mode,'encore-result')
  assert.equal(model.save.credits,photo?450:300)
}

for(const vehicle of [0,1,2]){
  test('No deadlocks in either direction across five traffic offsets on car '+vehicle,()=>{
    for(const seed of [0,5,10,20,30])for(const photo of [false,true])ride(vehicle,seed,photo)
  })
}
