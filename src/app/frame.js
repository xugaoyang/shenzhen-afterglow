import {createMotion} from './motion.js'
import {navigation} from '../domain/career.js'
import {clamp} from '../domain/game.js'

// The host schedules animation frames. This function advances exactly one,
// which also lets headless tests supply deterministic timestamps.
export function createFrame({session,world,audio,street,bay,input,clock,step,hud,outside}){
  const {model}=session
  const {player,car}=model
  let playing=false,nextCover=0
  const motion=createMotion(session,world,clock)
  function suspend(){
    motion.reset()
    if(playing)world.adjustQuality?.()
    playing=false
  }
  const traffic=dt=>{
    if(!model.showcase)motion.beforeTraffic()
    world.tick(dt,session.time)
  }

  return function frame(now){
    const seconds=Math.max(0,(now-session.prevTime)/1000)
    const dt=Math.min(seconds,.1)
    session.prevTime=now
    if(session.mode||model.showcase)suspend()
    if(model.showcase){
      if(session.mode==='title')clock.frame(seconds,d=>{session.time+=d},traffic)
      if(session.dirty||session.mode==='title'&&session.time>=nextCover){
        world.render(dt,session.time,session.mode!=='title')
        session.dirty=false;nextCover=session.time+.05
      }
      return
    }
    // Animate the portrait without moving traffic or charging the task clock.
    if(session.mode==='chat'){
      session.chatTime+=dt
      if(session.dirty||session.chatTime>=session.nextChat){
        world.render(0,session.chatTime,true)
        session.dirty=false;session.nextChat=session.chatTime+.05
      }
      return
    }
    if(session.mode&&!session.dirty)return
    const ctrl=input.read()
    if(!session.mode){
      clock.frame(seconds,(d,wall)=>{
        motion.beforeStep()
        step(d,ctrl,wall)
        return !session.mode
      },traffic)
      // Only adjacent gameplay frames are comparable. The first paint
      // after a menu must not charge the pause to the renderer.
      if(session.mode)suspend()
      else if(playing)world.adjustQuality?.(seconds*1000)
      else playing=true
    }
    // A step may have changed the current job or opened a result panel.
    const {errand,run,stage,job,mode,time}=session
    model.path=model.searching?[]:navigation(player,model.goal,run?.points[stage+1]||errand?.points[errand.step+1])
    const crowd=clamp(1-Math.hypot(player.x+22,player.z+120)/105,0,1)
    audio.update({speed:player.speed,gas:ctrl.gas,driving:player.driving,boost:car.boost,drift:car.drift,
      crowd,weather:model.weather,room:model.room?.id||null,vehicle:car.vehicle,paused:!!mode})
    model.pacer=job===null&&!errand&&!model.room?bay.runner:null
    model.streetWalk=(outside()||bay.running)&&!player.driving&&!player.firstPerson&&!street.ride.busy&&!street.duel.active
    world.render(mode?0:dt,time,!!mode,mode?undefined:motion.sample(input.dragging))
    hud()
    session.dirty=false
  }
}
