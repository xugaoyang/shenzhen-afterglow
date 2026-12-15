import {delta} from '../domain/game.js'

const mix=(a,b,t)=>a+(b-a)*t
const turn=(a,b,t)=>a+delta(b,a)*t
// No actor moves a metre in a single tick, even under boost. Larger steps
// are spawn reservations, recovery or camera cuts and must be instantaneous.
const adjacent=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2<1
const controlled=a=>a.engaged||a.waiting||a.claimed||a.boarding

function save(out,a){
  out.x=a.x;out.z=a.z;out.heading=a.heading
  out.speed=a.speed;out.phase=a.phase
  out.action=a.action;out.progress=a.progress
}
function move(out,before,a,t){
  out.x=mix(before.x,a.x,t);out.z=mix(before.z,a.z,t)
  out.heading=turn(before.heading,a.heading,t)
}

function actionPose(before,actor,t){
  const pose={...actor}
  move(pose,before,actor,t)
  // Never blend the end of one action into the beginning of the next.
  if(actor.action===before.action&&Math.abs(actor.progress-before.progress)<.5){
    pose.progress=mix(before.progress,actor.progress,t)
  }
  if(Number.isFinite(before.phase)&&Number.isFinite(actor.phase))pose.phase=mix(before.phase,actor.phase,t)
  return pose
}

// Traffic owns fixed rosters. Reuse the pose buffers instead of allocating
// copies of every walker and vehicle on each paint. Actors controlled by a
// street interaction have their own 90 Hz poses and bypass the 30 Hz blend.
function roster(actors=[]){
  const previous=actors.map(()=>({}))
  const poses=actors.map(a=>({...a}))
  const visible=actors.slice()
  function capture(){
    for(let i=0;i<actors.length;i++){
      const p=previous[i],a=actors[i]
      p.skip=controlled(a)
      save(p,a)
    }
  }
  function sample(t,foe,other){
    for(let i=0;i<actors.length;i++){
      const p=previous[i],a=actors[i]
      if(other&&a===foe){visible[i]=other;continue}
      if(t===undefined||p.skip||controlled(a)||!adjacent(p,a)){
        visible[i]=a
        continue
      }
      const pose=poses[i]
      Object.assign(pose,a)
      move(pose,p,a,t)
      if(a.phase!==undefined)pose.phase=mix(p.phase,a.phase,t)
      visible[i]=pose
    }
    return visible
  }
  return {capture,sample}
}

// Draw between the last two completed ticks. Simulation, input, HUD and
// saves only see authoritative positions, even if rendering throws.
export function createMotion({model},world,clock){
  const {player,car}=model
  const people=roster(world.people),vehicles=roster(world.vehicles)
  const prev={player:{},car:{},foe:{}},gait={},view={}
  let heroEpoch=-1,cityEpoch=-1
  function reset(){heroEpoch=cityEpoch=-1}
  function cut(){
    return model.framing||model.handover||model.outing||model.speaker||
      (model.duel?.active&&!model.duel.foe)||(model.street?.busy&&!model.street.subject)||
      ['boarding','leaving','thanks'].includes(model.guest?.phase)
  }
  function beforeStep(){
    heroEpoch=cut()?-1:clock.epoch
    save(prev.player,player);save(prev.car,car)
    prev.rival=model.duel?.active?model.duel.foe:null
    prev.boarding=model.street?.busy?model.street.subject:null
    if(prev.rival)save(prev.foe,prev.rival)
    if(prev.boarding)prev.progress=model.street.progress
    prev.steer=car.steer;prev.angle=model.angle;prev.pitch=model.pitch
    prev.room=model.room;prev.vehicle=car.vehicle
    prev.driving=player.driving;prev.firstPerson=player.firstPerson
  }
  function beforeTraffic(){
    if(model.room){cityEpoch=-1;return}
    cityEpoch=clock.epoch
    people.capture();vehicles.capture()
    if(world.gait)Object.assign(gait,world.gait)
  }
  function sample(dragging){
    if(cut()){reset();return}
    view.model=model
    const rival=model.duel?.active?model.duel.foe:null
    const boarding=model.street?.busy?model.street.subject:null
    let other
    if(heroEpoch===clock.epoch&&prev.room===model.room&&prev.vehicle===car.vehicle&&
       prev.driving===player.driving&&prev.firstPerson===player.firstPerson&&
       prev.rival===rival&&prev.boarding===boarding&&(!rival||adjacent(prev.foe,rival))&&
       adjacent(prev.player,player)&&adjacent(prev.car,car)){
      const t=clock.alpha
      const p=actionPose(prev.player,player,t),c={...car}
      move(c,prev.car,car,t)
      p.speed=mix(prev.player.speed,player.speed,t)
      c.speed=mix(prev.car.speed,car.speed,t)
      c.steer=mix(prev.steer,car.steer,t)
      const scene={...model,player:p,car:c}
      // Frame the same interpolated bodies the renderer draws. Keep the
      // domain objects intact, especially their live target getters.
      if(rival){
        other=actionPose(prev.foe,rival,t)
        scene.streetPose={foe:other}
      }else if(boarding&&model.street.progress>=prev.progress){
        scene.streetPose={progress:mix(prev.progress,model.street.progress,t)}
      }
      // Look input can arrive between ticks. Preserve direct changes even
      // if the pointer is released before the next tick. In the car only
      // pitch changes directly; yaw is still integrated by the controller.
      if(dragging){
        prev.pitch=model.pitch
        if(!player.driving){
          prev.angle=model.angle
          prev.player.heading=p.heading=player.heading
        }
      }
      scene.angle=turn(prev.angle,model.angle,t)
      scene.pitch=mix(prev.pitch,model.pitch,t)
      view.model=scene
    }
    view.people=view.vehicles=view.gait=undefined
    if(!model.room&&cityEpoch===clock.epoch){
      const t=clock.trafficAlpha
      view.people=people.sample(t,rival,other)
      view.vehicles=vehicles.sample(t)
      if(world.gait)view.gait={player:mix(gait.player,world.gait.player,t),guest:mix(gait.guest,world.gait.guest,t)}
    }else if(other)view.people=people.sample(undefined,rival,other)
    return view
  }
  return {beforeStep,beforeTraffic,sample,reset}
}
