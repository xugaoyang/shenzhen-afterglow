import {createTrial,settlePace,snapWings,wingTitle} from '../domain/baybook.js'
import {stops,stamp} from '../domain/coast.js'
import {dist,spawn} from '../domain/game.js'
import {weatherOrder} from '../domain/neighborhood.js'
import {createPacer} from '../domain/pacer.js'
import {findFootPoint} from '../domain/placement.js'
import {startOnFoot} from '../domain/visits.js'
import {createBayPanels} from '../ui/bayPanels.js'

const gulls=stops.find(p=>p.id==='gulls')
const sharedCommands=new Set(['menu','view','title','audio','resume'])

// Own the temporary trial, run and snapshot. Only the outing itself is
// shared with the scene, which uses its age to position the camera.
export function createBayActivities({session,world,album,ui,actions}){
  const {model}=session
  const {car,player,save}=model
  const {notify,feedback}=ui
  const {store,free,setWeather,alignCam,blocked,updateQuest,controlHints,walk,
    resume,returnCar,teleport,applyCar,syncPlayer,garage,release}=actions
  const pace=createPacer(),trial=createTrial(car)
  const panels=createBayPanels(save,ui)
  let pacing=false,birdPhoto=null

  function cancel(){
    if(trial.stop())applyCar()
    pace.cancel()
    pacing=false
    birdPhoto=null
    model.outing=null
    panels.stopControls()
  }

  function routeStop(i,jump){
    const p=stops[i]
    if(!p)return
    let start
    if(jump){
      start=findFootPoint({x:28.1,z:p.z+2.4,heading:1.06},car,blocked)
      if(!start){
        routeStop(i,false)
        notify('步道临时被挡住，已开始导航')
        return
      }
    }
    free({...p,kind:'waypoint'})
    if(start){
      startOnFoot(model,start)
      alignCam(Math.atan2(p.x-start.x,start.z-p.z))
      controlHints()
    }
    notify('步行靠近'+p.name+' · '+p.action,2.6)
  }

  function beginStop(p){
    release()
    model.goal=null
    model.path=[]
    model.outing={...p,age:0}
    panels.startControls(model.outing)
    feedback(p.id==='scope'?'camera':p.id==='chimes'?'windbell':'gulls')
  }

  function endStop(){
    const p=model.outing
    const award=stamp(save,p.id)
    if(award)store()
    model.outing=null
    panels.stopControls()
    updateQuest()
    if(award)feedback('pickup')
    panels.stampResult(p,award)
  }

  function quickBird(light){
    if(dist(player,gulls)>4.65||player.driving||model.showcase){
      routeStop(stops.indexOf(gulls),true)
      if(player.driving||dist(player,gulls)>4.65)return
    }else free()
    if(weatherOrder.includes(light)){setWeather(light);store()}
    beginStop(gulls)
  }

  function birdShoot(){
    const p=model.outing
    if(p.id!=='gulls'||session.mode)return
    const light=model.weather
    let src
    try{
      model.postcard=true
      world.render(0,session.time,true)
      src=panels.capture(light)
    }finally{model.postcard=false}
    const result=snapWings(save,p.age,light)
    const award=stamp(save,p.id)
    birdPhoto={src,title:wingTitle(light,result.quality),...result,light,award}
    if(award||result.fresh)store()
    model.outing=null
    panels.stopControls()
    updateQuest()
    feedback('camera')
    panels.showBird(birdPhoto)
  }

  function keepBird(){
    if(session.mode!=='wings'||!birdPhoto||birdPhoto.kept)return
    album.add({title:birdPhoto.title,src:birdPhoto.src})
    birdPhoto.kept=true
    panels.showBird(birdPhoto)
  }

  function startPace(advanced=false){
    if(advanced&&!save.paceBest)return
    const start=findFootPoint(pace.spawn,car,blocked)
    if(!start||dist(start,pace.spawn)>1.2)return panels.busy()
    free()
    startOnFoot(model,{...start,heading:0})
    player.firstPerson=false
    alignCam(0)
    pace.reset()
    pace.start(player,advanced)
    controlHints()
    updateQuest()
    panels.clearNotice()
    feedback('event')
  }

  function paceTick(dt,ctrl){
    walk(dt,ctrl)
    if(player.speed>.1)pacing=true
    if(!pacing)return
    const result=pace.step(dt,player)
    if(!result)return
    pacing=false
    const reward=settlePace(save,result,pace.advanced)
    if(reward.record)store()
    updateQuest()
    feedback(result.ok?'win':'fail')
    panels.paceResult(result,pace.advanced,reward)
  }

  function startTrial(){
    if(save.owned.includes(1))return
    free()
    // The trial must snapshot the owned car before relocation refills it.
    returnCar()
    trial.start()
    world.reserveSpawn(spawn)
    teleport(spawn)
    world.paint(undefined,1)
    panels.clearNotice()
    updateQuest()
    feedback('door')
  }

  function endTrial(){
    if(!trial.stop())return
    applyCar()
    syncPlayer()
    alignCam(car.heading)
    updateQuest()
    panels.trialResult()
  }

  // True consumes this simulation step. A trial still needs normal driving
  // physics, while running and cutscenes advance exclusively here.
  function advance(dt,ctrl){
    if(model.outing){
      model.outing.age+=dt
      if(model.outing.age>4.5)endStop()
      return true
    }
    if(pace.active){paceTick(dt,ctrl);return true}
    if(trial.active&&trial.tick(dt,ctrl)){endTrial();return true}
    if(session.job===null&&!session.errand)pace.step(dt,player)
    return false
  }

  function command(act){
    if(pace.active||trial.active){
      if(act!=='end-activity')return !sharedCommands.has(act)
      if(trial.active)endTrial()
      else{
        pace.cancel()
        pacing=false
        updateQuest()
        resume()
        notify('已结束跟跑')
      }
      return true
    }
    if(model.outing){
      if(act==='bird-shoot')birdShoot()
      else if(['skip','interact','menu'].includes(act))endStop()
      return true
    }
    if(session.job!==null||session.errand||model.room)return false
    switch(act){
      case 'journal':panels.journal();break
      case 'stroll':panels.stroll();break
      case 'bird-start':quickBird();break
      case 'bird-keep':keepBird();break
      case 'pace-info':panels.paceInfo();break
      case 'pace-start':startPace();break
      case 'pace-rush':startPace(true);break
      case 'trial-info':save.owned.includes(1)?garage():panels.trialInfo();break
      case 'trial-start':startTrial();break
      default:
        if(act.startsWith('bird-light-')&&session.mode==='wings'){
          quickBird(act.slice('bird-light-'.length))
        }else if(act.startsWith('trail-')||act.startsWith('near-')){
          routeStop(+act.split('-')[1],act.startsWith('near-'))
        }else return false
    }
    return true
  }

  return {
    get active(){return pace.active||trial.active},
    get running(){return pace.active},
    get trying(){return trial.active},
    get runner(){return pace.runner},
    near:pace.near,cancel,advance,command,beginStop,
    activityHUD:()=>panels.activityHUD(pace,trial,pacing),
    specialMenu:()=>panels.specialMenu(pace.active),
    birdHUD:panels.birdHUD,paceInfo:panels.paceInfo,progress:panels.progress
  }
}
