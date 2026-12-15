import {clamp,delta} from '../../domain/game.js'

const {abs,atan2,cos,exp,hypot,max,min,sin}=Math
const history=new WeakMap()

// Closest intersection of the finite camera ray with a traffic vehicle.
// Work in the vehicle's own frame so a turning bus does not fill its AABB.
function entry(x,z,vx,vz,w,l,reach){
  if(abs(vx)<1e-6){
    if(abs(x)>w)return Infinity
    vx=1e-6
  }
  if(abs(vz)<1e-6){
    if(abs(z)>l)return Infinity
    vz=1e-6
  }
  const ax=(x-w)/vx,bx=(x+w)/vx,az=(z-l)/vz,bz=(z+l)/vz
  const near=max(0,min(ax,bx),min(az,bz))
  return near<=min(reach,max(ax,bx),max(az,bz))?near:Infinity
}

// Orbit above intervening traffic while retaining the player's camera yaw
// and the projected position of the car. Static obstacles have already
// shortened this ray; the orbit can only shorten its horizontal reach.
export function frameTraffic(camera,model,vehicles,dt){
  const {player,car,angle,guest}=model
  if(!player.driving||player.firstPerson||model.showcase||model.handover||
     model.street?.busy||guest&&guest.phase!=='waiting'&&guest.phase!=='riding'){
    history.delete(camera)
    return
  }
  const eye=camera.position
  const dx=eye.x-car.x,dz=eye.z-car.z,back=hypot(dx,dz)
  if(back<1.2){history.delete(camera);return}
  let state=history.get(camera)
  const cut=!state||state.car!==car.vehicle||(state.x-car.x)**2+(state.z-car.z)**2>100
  if(cut){
    state={car:car.vehicle,angle,rise:0}
    history.set(camera,state)
  }
  const aim=.95
  const pitch=atan2(eye.y-aim,back)
  const yawRate=dt>0?clamp(delta(angle,state.angle)/dt,-2,2):0
  const forwardX=sin(car.heading)*car.speed,forwardZ=-cos(car.heading)*car.speed
  const range=back+7+.18*(abs(car.speed)+12)
  let target=0
  for(let i=0;i<vehicles.length;i++){
    const v=vehicles[i]
    if(v.claimed||v===car)continue
    const x=v.x-car.x,z=v.z-car.z
    if(abs(x)>range||abs(z)>range)continue
    const c=cos(v.heading),s=sin(v.heading)
    const w=v.width*.5+.14,l=v.length*.5+.12
    const roof=v.style==='bus'?3.18:v.style==='suv'?1.91:1.68
    const across=x*c+z*s,along=z*c-x*s
    const speedX=-forwardX*c-forwardZ*s,speedZ=forwardX*s-forwardZ*c-(v.speed||0)
    // Two short, constant-velocity lookaheads start the move before the
    // front edge reaches the sightline. No raycasting against render meshes.
    for(let j=0;j<3;j++){
      const time=j*.09,yaw=angle-v.heading+yawRate*time
      const near=entry(across+speedX*time,along+speedZ*time,-sin(yaw),cos(yaw),w,l,back)
      if(near===Infinity)continue
      const lift=atan2(roof-aim,max(1.25,near))-pitch
      target=max(target,lift*(1-.045*j))
    }
  }
  if(cut)state.rise=target
  else{
    const gap=target-state.rise
    const step=gap*(1-exp(-dt/(gap>0?.048:.165)))
    state.rise+=clamp(step,-2.7*dt,3.9*dt)
  }
  state.x=car.x;state.z=car.z;state.angle=angle
  if(state.rise<.0005){state.rise=0;return}
  const turn=state.rise,c=cos(turn),s=sin(turn)
  const factor=c-(eye.y-aim)/back*s
  eye.set(car.x+dx*factor,aim+(eye.y-aim)*c+back*s,car.z+dz*factor)
  camera.rotation.x-=turn
}
