import {spawn} from '../domain/game.js'
import {restoreProfile} from '../domain/profile.js'
import {encounter} from '../domain/neighborhood.js'
import {locator} from '../domain/coast.js'

// Only model.save persists. Model is the stable scene-facing object. Timers,
// input preferences and task handles belong to this play session alone.
export function createSession(raw){
  const save=restoreProfile(raw)
  const car={...spawn,vehicle:save.vehicle,wet:save.weather==='rain',kit:save.kit,
    width:2.04,length:4.68,speed:0,slip:0,steer:0,energy:100}
  const player={...spawn,driving:true,firstPerson:false,speed:0}
  const model={car,player,save,weather:save.weather,showcase:true,handover:null,
    encore:null,room:null,eventNpc:null,searching:false,angle:0,pitch:0,goal:null,framing:false,braking:false}
  return {
    model,candidate:encounter([0,1,2].includes(save.nextResident)?save.nextResident:0),signal:locator(),
    job:null,run:null,errand:null,stage:0,elapsed:0,started:false,lastHit:-10,
    mode:'',time:0,prevTime:0,radarTime:0,chatTime:0,nextChat:0,noteEnd:0,dirty:true,
    firstWalk:true,firstDrive:false,steerLook:0,resetLook:0
  }
}

export function resetActivities(session){
  if(session.errand&&session.candidate===session.errand){
    session.candidate=encounter(session.errand.index)
  }
  Object.assign(session,{errand:null,job:null,run:null,stage:0,elapsed:0,started:false,lastHit:-10,radarTime:0})
  Object.assign(session.model,{speaker:null,encore:null,outing:null,handover:null,showcase:false,
    ghost:null,guest:null,turn:null,goal:null,searching:false,eventNpc:null})
}

export function isFreeRoam(session,bay){
  const {model,errand,job}=session
  return !model.encore&&!bay.active&&!model.showcase&&!model.room&&!errand&&job===null&&
    !model.framing&&!model.outing&&!model.handover
}
