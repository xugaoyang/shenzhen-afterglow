// Departing drivers retain their identity after the door closes, even if
// the player changes cars again. The cutscene and the street share one rig.
import {clamp,delta,dist} from './game.js'
import {joinSidewalk} from './traffic.js'

const {sin,cos,atan2,abs,min,max,hypot}=Math
const face=(a,b)=>atan2(b.x-a.x,a.z-b.z)
const turn=(p,h,dt)=>p.heading+=clamp(delta(h,p.heading),-dt*5.8,dt*5.8)
const arcs=[0,.65,-.65,1.25,-1.25,1.65,-1.65]

export function depart(person,v,player,clear,others,visible){
  const taxi=v.style==='taxi',wait=taxi?1.45:.65
  const goal={},probe={}
  let age=0,unseen=0,call=0,stuck=0,lane
  function join(){
    lane=joinSidewalk(person,target=>{
      const steps=Math.ceil(dist(person,target)/.55)
      for(let k=steps;k>0;k--){
        probe.x=person.x+(target.x-person.x)*k/steps
        probe.z=person.z+(target.z-person.z)*k/steps
        if(!clear(null,probe,.34))return false
      }
      return true
    })
    if(lane){
      lane.s+=1.35
      lane.route.sample(goal,lane.s)
    }
  }
  function free(heading,d){
    probe.x=person.x+sin(heading)*d;probe.z=person.z-cos(heading)*d
    if(!clear(null,probe,.34))return false
    const closer=q=>q!==person&&abs(probe.x-q.x)<.67&&abs(probe.z-q.z)<.67&&
      hypot(probe.x-q.x,probe.z-q.z)<min(.67,dist(person,q))
    return !closer(player)&&!others.some(closer)
  }
  return dt=>{
    age+=dt
    const far=dist(player,person)
    unseen=age>9&&far>20&&!visible(person)?unseen+dt:0
    if(far>116||unseen>1.5)return false
    person.progress=age%1
    person.stride=0
    if(age<wait){
      person.recovery=clamp(1-(wait-age)/.38,0,1)
      turn(person,face(person,player),dt)
      return true
    }
    // The driver from the rank pauses near the shop threshold to make a call.
    if(v.rank&&call<1.9&&(call||dist(person,{x:-13.8,z:103})<1.2)){
      call+=dt
      turn(person,1.5,dt)
      person.action='phone'
      person.recovery=clamp(max(1-call/.28,1-(1.9-call)/.45),0,1)
      return true
    }
    person.recovery=0
    person.action=''
    if(lane===undefined||stuck>.8){join();stuck=0}
    if(!lane){stuck+=dt;return true}
    // Aim slightly down the walk rather than stepping from waypoint to
    // waypoint. Look around bollards, cars and other walkers before turning.
    if(dist(person,goal)<1.15){
      lane.s+=.44
      lane.route.sample(goal,lane.s)
    }
    const direct=face(person,goal)
    const h=arcs.find(a=>free(direct+a,.39)&&free(direct+a,.03))
    if(h===undefined){stuck+=dt;return true}
    turn(person,direct+h,dt)
    const fast=age<wait+1.9
    const speed=(fast?2.38:1.39)*min(1,(age-wait)*4)
    const stride=speed*max(0,cos(delta(person.heading,direct+h)))
    if(stride<.1||!free(person.heading,stride*dt)){stuck+=dt;return true}
    stuck=0
    person.x=probe.x;person.z=probe.z
    person.stride=stride
    person.phase+=stride*dt*4.27
    if(fast)person.action='flee'
    return true
  }
}
