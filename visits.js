// Scene-independent transitions. Callers supply the destination and collision
// query. These functions do not render, access the DOM, or write storage.
import {findFootPoint} from './placement.js'
import {snap} from './game.js'
import {updateErrand,newResident} from './neighborhood.js'

function stop(car){
  Object.assign(car,{speed:0,slip:0,steer:0,boost:false,drift:false})
}

export function enterInterior(model,id,room){
  const {player,car,save}=model
  stop(car)
  room.id=id
  model.room=room
  model.goal=model.eventNpc=null
  Object.assign(player,room.start,{speed:0,driving:false,firstPerson:true,heading:0})
  if(save.visits.includes(id))return false
  save.visits.push(id)
  return true
}

export function exitInterior(model,door,blocked,walkView,driveView){
  const {player,car}=model
  model.room=null
  const {x,z,heading}=door
  const point=findFootPoint({x:x+1,z,heading},car,blocked)
  if(point){
    Object.assign(player,point,{heading,speed:0,firstPerson:walkView,driving:false})
    return true
  }
  // Keep the player in a valid location even if every point by the exit is blocked.
  Object.assign(player,{x:car.x,z:car.z,heading:car.heading,speed:car.speed,driving:true,firstPerson:driveView})
  return false
}

export function planEncounter(task,car,blocked){
  const {x,z}=task.npc
  if(task.index!==0)return {driving:true,spot:{x:snap(task.npc).x-3,z,heading:Math.PI}}
  const heading=Math.PI/2
  const point=findFootPoint({x:x+1.85,z,heading},car,blocked)
  return point?{driving:false,spot:{...point,heading}}:null
}

export function startOnFoot(model,spot){
  stop(model.car)
  Object.assign(model.player,spot,{speed:0,firstPerson:true,driving:false})
}

// Only the transition to a finished task can generate a credit. Rendering,
// retrying a frame or skipping the shot cannot settle the same task twice.
export function advanceEncounter(task,model,dt,impact,wallTime=dt,random=Math.random){
  const {save,car,player}=model
  if(task.finished)return null
  const result=updateErrand(task,player,car,dt,impact,wallTime)
  if(!result||result.advance||result.fail)return result
  save.credits+=result.reward
  save.streetCount++
  save.nextResident=newResident(task.index,random)
  return result
}

export function planHandover(player,car,npc,blocked){
  const {x,z}=findFootPoint({x:npc.x+2.25,z:npc.z+.85,heading:Math.atan2(-2.25,.85)},car,blocked)??player
  return {x,z,speed:0,firstPerson:true,heading:Math.atan2(npc.x-x,z-npc.z)}
}
