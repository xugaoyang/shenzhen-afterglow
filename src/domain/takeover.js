// One physical car per traffic entry. The normal car is parked off stage
// during a temporary drive. Neither the garage nor the save file changes.
import {overlaps,clamp,dist,delta} from './game.js'
import {streetTaxi} from './traffic.js'
import {depart} from './departure.js'
export {streetTaxi}

const {cos,sin,hypot,PI,min,max}=Math
const span=2.35
const mix=(a,b,t)=>a+(b-a)*t
function ease(t,a,b){
  const u=clamp((t-a)/(b-a),0,1)
  return u*u*(3-2*u)
}
function local(v,left,back){
  const c=cos(v.heading),s=sin(v.heading)
  return {x:v.x-c*left-s*back,z:v.z-s*left+c*back}
}
export function doorHandle(v){
  return {...local(v,.90,.09),y:v.style==='suv'?.89:.76}
}

function snapshot(v){
  const {x,z,heading,width,length,vehicle,kit,energy,exhausted}=v
  return {x,z,heading,width,length,vehicle,kit,energy,exhausted}
}
const still={speed:0,steer:0,slip:0,boost:false,reverseHold:0,drift:false}

// Put the driver back into circulation out of sight, not on top of the
// next car, the player, or the original car called back from the garage.
function returnToRoute(v,vehicles,player,home){
  v.claimed=false
  v.speed=0
  if(v.rank){Object.assign(v,streetTaxi);return}
  if(!v.road)return
  const probe={},road=v.road
  for(let jump=0;jump<road.length;jump+=12){
    const s=(v.s+jump)%road.length
    road.sample(probe,s)
    if(dist(probe,player)<110||dist(probe,home)<35)continue
    if(vehicles.some(b=>b!==v&&!b.claimed&&dist(b,probe)<(b.road===road?34:8)))continue
    v.s=s
    break
  }
  road.sample(v,v.s)
  v.target=v.cruise
}

export function createTakeover({car,player,vehicles,people=[],visible=()=>true,scenery=()=>false,notify=()=>{},play=()=>{},react=()=>{}}){
  let current=null,home=null,boarding=null,driver=null
  const drivers=[],walks=new Map()

  function clear(v,p,r=.32){
    return !scenery(p.x,p.z,r)&&!overlaps(p.x,p.z,r,car)&&
      !vehicles.some(b=>b!==v&&!b.claimed&&overlaps(p.x,p.z,r,b))
  }

  function select(){
    if(player.driving||boarding)return null
    let best=null,score=Infinity
    for(const v of vehicles){
      if(v.style==='bus'||v.claimed||v.boarding||Math.abs(v.speed)>.24||dist(v,player)>3.45)continue
      const h=doorHandle(v),x=h.x-player.x,z=h.z-player.z
      const d=hypot(x,z)
      // Only the driver's side. Don't interact across the bonnet or a wall.
      if(d>2.36||x*cos(v.heading)+z*sin(v.heading)<.28)continue
      const face=(x*sin(player.heading)-z*cos(player.heading))/max(d,.01)
      if(face<.18||d+.85*(1-face)>=score)continue
      const handle=local(v,1.42,-.10)
      if(!clear(v,handle)||!clear(v,local(v,2.16,1))||!clear(v,local(v,2.44,.1)))continue
      let accessible=true
      for(let k=1;k<=5;k++){
        const p={x:mix(player.x,handle.x,k/6),z:mix(player.z,handle.z,k/6)}
        if(!clear(v,p)){accessible=false;break}
      }
      if(accessible){best=v;score=d+.85*(1-face)}
    }
    return best
  }

  function start(v){
    if(!v||select()!==v)return false
    v.boarding=true;v.speed=0
    const {x,z,heading,firstPerson}=player
    boarding={v,origin:{x,z,heading,firstPerson},t:0}
    driver=null
    player.speed=0
    player.firstPerson=false
    player.handleY=doorHandle(v).y
    player.side=1
    return true
  }

  function finishPose(){
    player.action=null;player.progress=0;player.hidden=false;player.speed=0
    player.firstPerson=boarding.origin.firstPerson
    delete player.handleY
    boarding.v.boarding=false
    boarding=null
  }

  function cancel(){
    if(!boarding)return
    Object.assign(player,boarding.origin)
    finishPose()
    if(driver)drivers.splice(drivers.indexOf(driver),1)
    driver=current?.onFoot??null
  }

  function reset(){
    cancel()
    driver=null
    for(const {vehicle} of walks.values())delete vehicle.onFoot
    walks.clear();drivers.length=0
    if(!current)return
    returnToRoute(current,vehicles,player,home)
    Object.assign(car,home,still)
    delete car.tempStyle
    delete car.tempPaint
    current=home=null
  }

  function complete(v){
    if(current)returnToRoute(current,vehicles,player,home)
    else home=snapshot(car)
    current=v
    v.claimed=true
    v.onFoot=driver
    const {x,z,heading,length,width,style,paint}=v
    Object.assign(car,still,{x,z,heading,width,length,tempStyle:style,tempPaint:paint,
      vehicle:style==='suv'?2:style==='taxi'?1:0,kit:0,energy:100,exhausted:false})
    finishPose()
    Object.assign(player,{x,z,heading,driving:true})
    walks.set(driver,{vehicle:v,step:depart(driver,v,player,clear,people,visible)})
    play('door')
    notify('临时驾驶 · 召回自车时归还',2.3)
  }

  function pose(p,v,left,back,face,action,progress,speed=0){
    Object.assign(p,local(v,left,back),{
      heading:v.heading+face,action,progress,speed,stride:speed
    })
  }

  function boardingStep(dt){
    const {v,t:prev,origin}=boarding
    const t=boarding.t=min(1,prev+dt/span)
    if(prev<.20&&t>=.20)play('door')
    if(prev<.35&&t>=.35){
      driver={width:1,height:1,style:0,phase:0,side:1,engaged:true}
      drivers.push(driver)
      play('horn')
      react(v.x,v.z)
    }
    // The handle follows the door arc. The player gives the driver a
    // clear path, then folds into the vacated seat. Poses use local time.
    if(t<.20){
      const h=local(v,1.42,-.10),u=ease(t,0,.15)
      player.x=mix(origin.x,h.x,u);player.z=mix(origin.z,h.z,u)
      player.heading=origin.heading+delta(v.heading+PI/2-origin.heading)*u
      player.speed=t<.14?min(4,dist(origin,h)/(.15*span)):0
      player.action=t<.08?null:'reach';player.progress=ease(t,.08,.20)
    }else if(t<.58){
      const pull=ease(t,.20,.32),aside=ease(t,.285,.45)
      pose(player,v,1.42+.94*pull-.2*aside,-.1-.37*pull+1.47*aside,
        PI/2-.97*aside,'reach',1-ease(t,.285,.44),t<.45?2.2:0)
    }else{
      const approach=ease(t,.58,.72),sit=ease(t,.715,.84)
      pose(player,v,2.16-.73*approach-1.045*sit,1-.81*approach-.232*sit,
        .6+.86*approach-1.46*sit,'enter',ease(t,.65,.84))
      player.hidden=t>=.84
    }
    if(driver){
      const out=ease(t,.35,.47),step=ease(t,.47,.61),turn=ease(t,.61,.81)
      // Pick up the exact hip position and yaw from the seated driver rig.
      pose(driver,v,.657+.823*out+.96*step,-.042+.172*out,
        mix(-.78,-PI/2,out)+PI*turn,t<.54?'exit':'protest',
        t<.54?ease(t,.35,.54):(t-.54)/.46,t<.61?2:0)
      driver.phase+=dt*driver.stride*4.27
    }
    if(t>=1)complete(v)
  }

  function step(dt){
    if(!(dt>0))return
    if(current)Object.assign(current,{x:car.x,z:car.z,heading:car.heading,speed:car.speed})
    for(const [p,walk] of walks){
      if(walk.step(dt))continue
      if(walk.vehicle.onFoot===p)delete walk.vehicle.onFoot
      if(driver===p)driver=null
      walks.delete(p);drivers.splice(drivers.indexOf(p),1)
    }
    if(boarding)boardingStep(dt)
  }

  return {start,step,cancel,reset,
    get target(){return select()},
    get busy(){return !!boarding},
    get driver(){return driver},
    get drivers(){return drivers},
    get vehicle(){return current},
    get subject(){return boarding?.v??null},
    get progress(){return boarding?.t??0},
    get door(){
      const t=boarding?.t??0
      return ease(t,.2,.35)-ease(t,.84,1)
    }
  }
}
