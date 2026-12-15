import {clamp,delta,dist} from './game.js'
import {passengerPlaces} from './passenger.js'

const mix=(a,b,t)=>a+(b-a)*t
const range=(x,a,b)=>clamp((x-a)/(b-a),0,1)
function ease(x,a,b){
  const u=range(x,a,b)
  return u*u*(3-2*u)
}
function toWorld(car,x,z){
  const c=Math.cos(car.heading),s=Math.sin(car.heading)
  return {x:car.x+c*x-s*z,z:car.z+s*x+c*z}
}

// The same continuous path in reverse keeps the trunk, hinges and feet in
// register on exit. The right hand folds the wand before the left reaches.
export function beginTransfer(car,curb,entering){
  const place=passengerPlaces[car.vehicle]
  const step=toWorld(car,place.hingeX+.44,place.handleZ-.12)
  const back=toWorld(car,place.hingeX+.85,place.handleZ+.56)
  const seat=toWorld(car,place.seatX,place.seatZ)
  const walk=clamp(dist(curb,step)/1.92,.78,2.65)
  const pose={reach:0,duck:0,sit:0,walk:0,vehicle:car.vehicle,handleY:place.handleY,seatY:place.seatY+.06}
  return {age:0,entering,curb,step,back,seat,walk,pose,open:0,duration:walk+2.15,
    yaw:car.heading,path:Math.atan2(step.x-curb.x,curb.z-step.z)}
}

export function transferAt(m,g,dt){
  m.age=Math.min(m.duration,m.age+dt)
  g.progress=m.age/m.duration
  const age=m.entering?m.age:m.duration-m.age
  const {walk,pose,curb,step,back,seat}=m
  const t=age-walk
  const stride=range(age,0,walk)
  const open=ease(t,.33,.88)
  const sit=ease(t,.95,1.74)
  const duck=ease(t,.77,1.22)*(1-ease(t,1.43,1.8))
  const reach=ease(t,-.08,.32)*(1-ease(t,.6,1))
  const target=m.path+(m.entering?0:Math.PI)
  const across=m.yaw-Math.PI/2
  const turn=target+delta(across,target)*ease(t,-.31,.21)
  g.heading=turn+delta(m.yaw,turn)*ease(t,1.05,1.7)
  for(const k of ['x','z']){
    const approach=mix(curb[k],step[k],stride)
    const hand=mix(approach,back[k],open)
    g[k]=mix(hand,seat[k],sit)
  }
  pose.walk=ease(stride,0,.12)*(1-ease(stride,.82,1))
  g.speed=pose.walk*dist(curb,step)/walk
  g.doorPose=pose
  pose.reach=reach;pose.duck=duck;pose.sit=sit
  m.open=open*(1-ease(t,1.73,2.10))
  pose.open=m.open
  m.seated=g.hidden=sit>.964
  return m.age>=m.duration
}
