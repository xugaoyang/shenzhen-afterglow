// Camera-only presentation. Neither a cut nor a wall can move an actor.
import {clamp,dist} from '../../domain/game.js'
const {cos,sin,min,max}=Math
const chase=new WeakMap(),shots=new WeakMap()

// The current ray is a hard upper bound, even at dt=0. Hold brief gaps
// between adjacent wall samples, then ease out in real time, never per frame.
function retreat(state,limit,dt){
 if(state.reach===undefined||limit<=state.reach){
  state.reach=limit
  state.clear=0
 }else{
  const before=state.clear
  state.clear+=dt
  const elapsed=max(0,state.clear-max(.033,before))
  state.reach+=(limit-state.reach)*(1-Math.exp(-elapsed/.064))
  if(limit-state.reach<.0005)state.reach=limit
 }
 return state.reach
}

// Smooth the obstruction response only. Do not delay ordinary speed zoom,
// first person, view changes, or the camera after a respawn.
export function smoothBack(camera,model,limit,dt){
 const {player,car}=model
 if(limit<=0||model.showcase||model.framing||model.speaker||model.handover||
    model.outing||model.street?.busy||model.duel?.active){
  chase.delete(camera)
  return limit
 }
 let state=chase.get(camera)
 if(!state||state.driving!==player.driving||state.vehicle!==car.vehicle||dist(state,player)>10){
  state={driving:player.driving,vehicle:car.vehicle,reach:limit}
  chase.set(camera,state)
 }
 state.x=player.x;state.z=player.z
 if(!state.recovering&&limit-state.reach<.1)state.reach=limit
 const reach=retreat(state,limit,dt)
 state.recovering=reach<limit
 return reach
}

export function frameStreet(camera,model,ratio,architecture,dt=1/60){
 const {street,duel,player,streetPose}=model
 const subject=street?.busy?street.subject:duel?.active?duel.foe:null
 if(!subject){shots.delete(camera);return}
 const narrow=ratio<1
 let shot=shots.get(camera)
 if(!shot||shot.subject!==subject||shot.first!==player.firstPerson||shot.narrow!==narrow){
  shot={subject,first:player.firstPerson,narrow,side:1,offset:1,blocked:0}
  shots.set(camera,shot)
 }
 function track(a,heading,left,back,height,zoom,switchable){
  const c=cos(heading),s=sin(heading)
  // Test every point along the actual camera path, including the endpoint.
  function clearance(side){
   const dx=-c*left*side-s*back,dz=-s*left*side+c*back
   const len=Math.hypot(dx,dz),steps=Math.ceil(len/.18)
   for(let i=1;i<=steps;i++){
    const f=i/steps
    if(architecture(a.x+dx*f,a.z+dz*f,.13))return max(0,f-.22/len)
   }
   return 1
  }
  let limit=clearance(shot.side)
  if(switchable){
   // Only switch shoulders for a persistent, meaningful improvement. A
   // lamp post flickering at the edge of a ray must not flip the whole shot.
   if(shot.offset===shot.side&&limit<.8){
    const other=clearance(-shot.side)
    shot.blocked=other>limit+.2?shot.blocked+dt:0
    if(other>limit+.2&&(shot.reach===undefined||shot.blocked>=.14)){
     shot.side=-shot.side;shot.blocked=0
     if(shot.reach===undefined)shot.offset=shot.side
     limit=other
    }
   }else shot.blocked=0
   if(shot.offset!==shot.side){
    shot.offset+=clamp(shot.side-shot.offset,-dt*8,dt*8)
    limit=clearance(shot.offset)
   }
  }
  const fraction=retreat(shot,limit,dt)
  const dx=-c*left*shot.offset-s*back,dz=-s*left*shot.offset+c*back
  camera.position.set(a.x+dx*fraction,height+(1-fraction)*.9,a.z+dz*fraction)
  camera.lookAt(a.x,.93,a.z)
  camera.fov=min(91,zoom+(1-fraction)*28);camera.updateProjectionMatrix()
 }
 if(street?.busy){
  const v=subject,u=streetPose?.progress??street.progress
  const aim={x:v.x-1.04*cos(v.heading),z:v.z-1.04*sin(v.heading)}
  track(aim,v.heading,4.12+.42*sin(Math.PI*u),3.4-1.95*u,2.02+.26*u,narrow?78:45,false)
  return
 }
 const b=streetPose?.foe??subject
 if(player.firstPerson){
  // Keep the other player's face in view at arm's length.
  const fall=b.action==='down'?b.progress:b.action==='rise'?1-b.progress:0
  camera.rotation.x=-.225-.285*fall+clamp(model.pitch,-.42,.26)
  if(player.action==='down'||player.action==='rise'){
   const u=player.action==='down'?player.progress:1-player.progress
   camera.position.y-=1.03*u;camera.rotation.z=.31*u
  }
  return
 }
 const gap=dist(player,b)
 const aim={x:(player.x+b.x)/2,z:(player.z+b.z)/2}
 const back=(2.68+gap*.43)*(narrow?1.36:1)
 const left=(narrow?1.2:2.65)+min(gap,3)*.28
 track(aim,player.heading,left,back,max(1.98,2.13+gap*.18),narrow?62:49,true)
}
