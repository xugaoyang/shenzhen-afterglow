import {clamp,delta,drive} from './game.js'

const PI=Math.PI
// +x is the water side. In both directions passengers step onto the right
// pavement. The driving line is deliberately different from the parking bay.
export const stops={
  pickup:{x:-7.25,z:-120,heading:PI,name:'春茧东门 · 接小夏'},
  bay:{x:7.25,z:33,heading:0,name:'海鸥栈道 · 海侧停车'},
  shop:{x:-7.25,z:103,heading:PI,name:'鹏城便利 · 送小夏回店'}
}
export const junctions={
  pickup:{x:2.7,z:-180,name:'春茧东门 · 前方掉头'},
  bay:{x:-7.25,z:60,name:'海鸥栈道 · 左掉头到海侧'},
  shop:{x:7.25,z:-60,name:'回便利店 · 前方路口掉头'}
}
export const faces=(car,stop)=>Math.abs(delta(stop.heading,car.heading))<.48
export function insideBay(car,goal){
  return Math.abs(car.x-goal.x)<1.6&&Math.abs(car.z-goal.z)<3.65&&faces(car,goal)
}
export function canHold(car,goal){
  if(goal?.kind!=='stop'||Math.abs(car.speed)>=1.5)return false
  return goal.curb?insideBay(car,goal):Math.hypot(goal.x-car.x,goal.z-car.z)<6.5
}
export function gapAhead(car,goal){
  return (car.z-goal.z)*Math.cos(goal.heading)
}

export function turnAvailable(car,gate){
  const d=gapAhead(car,gate)
  return d<84&&d> -5&&faces(car,gate)&&Math.abs(car.x)<9.6
}

// One left input arms the assist for this junction only. Late approaches
// brake before steering. The driver can stop anywhere on the arc or take
// over by steering right. Use the same three swept probes as normal driving.
function bend(car,s,ctrl,dt,blocked){
  const a=s.arc
  const v=ctrl.brake||ctrl.hand?Math.max(0,car.speed-19*dt)
    :clamp(car.speed+(ctrl.gas?8:-2.4)*dt,0,a.limit)
  const angle=Math.min(PI,a.angle+v*dt/a.radius)
  const x=a.x+a.sign*a.radius*(Math.cos(angle)-1)
  const z=a.z-a.sign*a.radius*Math.sin(angle)
  const heading=a.start-angle,sn=Math.sin(heading),cs=Math.cos(heading)
  for(const range of [0,1.32,-1.32]){
    if(blocked(x+sn*range,z-cs*range,1.01)&&
       !blocked(car.x+Math.sin(car.heading)*range,car.z-Math.cos(car.heading)*range,1.01)){
      car.speed=0
      s.yielding=true
      return 0
    }
  }
  s.yielding=false
  a.angle=angle
  Object.assign(car,{x,z,heading,speed:v,steer:-Math.sqrt(Math.sin(angle)),slip:0,drift:false,boost:false,reverseHold:0})
  if(angle===PI){
    car.heading=stops[s.stage].heading
    car.steer=0
    s.arc=null;s.armed=false;s.waitRelease=ctrl.turn<0
  }
  return 0
}

// Match the speed of a slower car in our lane instead of repeatedly
// nudging its bumper. Steering, handbrake and reverse stay manual.
export function followLimit(car,vehicles){
  const sn=Math.sin(car.heading),cs=Math.cos(car.heading)
  let limit=Infinity
  for(const v of vehicles){
    if(v.claimed)continue
    const dx=v.x-car.x,dz=v.z-car.z
    const ahead=dx*sn-dz*cs
    if(ahead<2||ahead>80||Math.abs(dx*cs+dz*sn)>1.14+v.width/2)continue
    const along=Math.cos(v.heading-car.heading)
    if(along<.82)continue
    const room=ahead-v.length/2-4.1
    limit=Math.min(limit,Math.sqrt((v.speed*along)**2+25*Math.max(0,room)))
  }
  return limit
}

export function driveCurb(car,s,goal,ctrl,dt,blocked,vehicles){
  if(ctrl.turn>0&&s.armed){s.armed=false;s.arc=null;s.yielding=false}
  if(!ctrl.turn)s.waitRelease=false
  if(s.arc)return bend(car,s,ctrl,dt,blocked)
  const d=gapAhead(car,goal)
  const entry=goal.uturn&&turnAvailable(car,goal)
  if(entry&&ctrl.turn<0&&!s.waitRelease&&car.speed>=0)s.armed=true
  if(!entry)s.armed=false
  let cap=Infinity
  if(s.armed&&d<1.5&&car.speed<=10&&car.speed>=0){
    const sign=Math.cos(goal.heading)
    const radius=(car.x-stops[s.stage].x)*sign/2
    if(radius>=3){
      s.arc={x:car.x,z:car.z,sign,radius,start:goal.heading,angle:0,limit:Math.min(8,radius*1.59)}
      return bend(car,s,ctrl,dt,blocked)
    }
    s.armed=false
  }
  // On the last few metres allow sustained throttle to creep through the
  // bay. Braking or releasing the throttle is still required to park.
  if(entry)cap=Math.sqrt(7**2+32*Math.max(0,d-4))
  else if(goal.curb&&faces(car,goal)&&d> -4&&d<80&&Math.abs(car.x)<11)
    cap=Math.sqrt(4.5**2+30*Math.max(0,d-8))
  const limit=vehicles&&car.speed>=0&&!ctrl.hand&&(!ctrl.turn||s.armed)?followLimit(car,vehicles):Infinity
  s.queue=limit<.7
  cap=Math.min(limit,cap)
  if(s.queue&&!ctrl.brake&&car.speed<.5){car.speed=0;car.steer=0;car.slip=0;return 0}
  const slow=car.speed>cap&&!ctrl.brake
  if(s.armed||s.waitRelease||slow){
    const input=s.assistInput
    input.turn=s.armed||s.waitRelease&&ctrl.turn<0?0:ctrl.turn
    input.gas=ctrl.gas&&!slow
    input.brake=ctrl.brake||slow
    input.hand=ctrl.hand
    input.boost=false
    return drive(car,input,dt,blocked)
  }
  return drive(car,ctrl,dt,blocked)
}
