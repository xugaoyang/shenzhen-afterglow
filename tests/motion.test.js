import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createFrame} from '../src/app/frame.js'
import {createMotion} from '../src/app/motion.js'
import {createSession} from '../src/app/session.js'
import {simulation} from '../src/domain/simulation.js'
import {delta} from '../src/domain/game.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`)

// Run the production loop with controlled velocities. Copy only sampled
// measurements as the renderer is allowed to reuse its interpolation buffers.
function harness(){
  const session=createSession(),clock=simulation()
  const {model}=session,{player,car}=model
  model.showcase=false
  player.speed=car.speed=38
  const street={ride:{},duel:{}}
  model.street=street.ride;model.duel=street.duel
  const input={read:()=>({})}
  const vehicle={x:0,z:0,heading:0},walker={x:0,z:0,heading:0,phase:0}
  const gait={player:0,guest:0}
  const draws=[]
  let steps=0,ticks=0
  const world={
    vehicles:[vehicle],people:[walker],gait,adjustQuality(){},
    tick(dt){
      ticks++
      vehicle.x+=11.2*dt
      walker.x+=1.2*dt;walker.phase+=4*dt
      gait.player+=dt*8
    },
    render(dt,time,paused,view){
      const m=view?.model??model
      const v=view?.vehicles?.[0]??vehicle,w=view?.people?.[0]??walker
      draws.push({x:m.player.x,car:m.car.x,angle:m.angle,heading:m.player.heading,
        traffic:v.x,walker:w.x,phase:w.phase,gait:(view?.gait??gait).player,
        actual:player.x,actualTraffic:vehicle.x,paused})
    }
  }
  const frame=createFrame({session,clock,world,input,street,bay:{},outside:()=>true,
    audio:{update(){}},hud(){},
    step(dt){
      steps++
      session.time+=dt
      player.x+=dt*player.speed
      if(player.driving)car.x=player.x
      model.angle+=dt*2
      player.heading=car.heading=model.angle
    }})
  return {session,model,clock,input,frame,draws,vehicle,walker,counts:()=>[steps,ticks]}
}

for(const hz of [60,120,144]){
  test(`At ${hz} Hz movement, chase camera, traffic and footsteps advance smoothly between ticks`,()=>{
    const {frame,draws,counts,model}=harness()
    const start=model.player.x
    for(let i=1;i<=hz;i++)frame(1000*i/hz)
    assert.deepEqual(counts(),[90,30])
    for(let i=0;i<draws.length;i++){
      const d=draws[i],t=(i+1)/hz
      const playerTime=Math.max(0,t-1/90),cityTime=Math.max(0,t-1/30)
      near(d.x,start+playerTime*38);near(d.car,d.x)
      near(d.angle,playerTime*2);near(d.heading,d.angle)
      near(d.traffic,cityTime*11.2);near(d.walker,cityTime*1.2)
      near(d.phase,cityTime*4);near(d.gait,cityTime*8)
      // Drawing must never rewind the actors seen by physics or the HUD.
      near(d.actual,start+38*Math.floor(t*90+1e-9)/90)
      near(d.actualTraffic,11.2*Math.floor(t*30+1e-9)/30)
    }
  })
}

test('Manual look, street cutscenes, view changes and reserved spawns never interpolate stale poses',()=>{
  const {frame,draws,model,input,vehicle,walker}=harness()
  model.player.driving=false
  frame(40)
  input.dragging=true
  model.angle=model.player.heading=.9
  vehicle.x=134
  walker.engaged=true;walker.x=.25
  frame(41) // no simulation tick
  const hand=draws.at(-1)
  near(hand.angle,.9);near(hand.heading,.9)
  near(hand.traffic,134);near(hand.walker,.25)
  input.dragging=false
  frame(41.5)
  near(draws.at(-1).angle,.9);near(draws.at(-1).heading,.9)
  model.player.firstPerson=true
  frame(42)
  near(draws.at(-1).x,model.player.x)
  model.player.firstPerson=false
  model.street.busy=true
  frame(50)
  near(draws.at(-1).x,model.player.x)
  model.street.busy=false;model.duel.active=true
  frame(67)
  near(draws.at(-1).x,model.player.x)
  model.duel.active=false
  frame(80)
  model.player.x=-300
  frame(81)
  near(draws.at(-1).x,-300)
})

test('Clock reset, pause and resume discard history even before a new physics tick',()=>{
  const {frame,draws,model,clock,session,counts,vehicle}=harness()
  frame(40)
  clock.reset()
  model.player.x=4.8;vehicle.x=.41
  frame(41)
  near(draws.at(-1).x,4.8);near(draws.at(-1).traffic,.41)
  frame(80)
  session.mode='menu';session.dirty=true
  const before=counts()
  frame(500)
  assert.equal(draws.at(-1).paused,true)
  near(draws.at(-1).x,model.player.x)
  session.mode=''
  frame(501)
  assert.deepEqual(counts(),before)
  near(draws.at(-1).x,model.player.x)
  near(draws.at(-1).traffic,vehicle.x)
})

test('A turn across the angle seam follows the short arc',()=>{
  const {frame,draws,model}=harness()
  model.angle=-Math.PI
  model.player.heading=Math.PI
  frame(1000/60)
  near(delta(draws.at(-1).heading,Math.PI),1/90)
})

test('In a continuous street shot, camera, actors and passing cars share sampled positions',()=>{
  const session=createSession(),clock={epoch:0,alpha:.5,trafficAlpha:.25}
  const {model}=session
  const foe={x:0,z:0,heading:0,phase:0,action:'dodge',progress:.3,engaged:true}
  const vehicle={x:0,z:0,heading:0}
  model.duel={active:true,foe}
  model.street={busy:false}
  model.player.action='punch';model.player.progress=.1
  const motion=createMotion(session,{people:[foe],vehicles:[vehicle]},clock)
  motion.beforeStep();motion.beforeTraffic()
  foe.x=.1;foe.progress=.4;vehicle.z=.32;model.player.progress=.2
  const view=motion.sample()
  near(view.model.player.progress,.15)
  near(view.vehicles[0].z,.08)
  near(view.people[0].x,.05)
  near(view.people[0].progress,.35)
  assert.equal(view.model.streetPose.foe,view.people[0])
  near(model.player.progress,.2);near(foe.x,.1);near(foe.progress,.4)
  model.player.action='hit';model.player.progress=.25
  near(motion.sample().model.player.progress,.25)
  model.duel.active=false
  model.street={busy:true,subject:vehicle,progress:.3}
  assert.equal(motion.sample().model,model)
  model.player.action='reach';model.player.progress=.86
  motion.beforeStep()
  model.street.progress=.34;model.player.progress=.76
  near(motion.sample().model.player.progress,.81)
  near(motion.sample().model.streetPose.progress,.32)
  near(model.street.progress,.34)
})
