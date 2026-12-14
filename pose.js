// Near-field action poses. Positions are in metres in a character-local frame
// with forward along -Z. All phases come from the simulation, not render FPS.
import * as T from 'three'
import {figure} from './citizens.js'

const {sin,cos,max,min,abs,PI}=Math
const combat=new Set(['stance','punch','guard','block','hit','dodge','down','rise'])
const ramp=(from,to,x)=>{
  const u=min(1,max(0,(x-from)/(to-from)))
  return u*u*(3-2*u)
}
const arc=(x,a,b,c)=>ramp(a,b,x)*(1-ramp(b,c,x))
const V=T.Vector3,Q=T.Quaternion
const origin=new V(),reach=new V(),bend=new V(),joint=new V(),line=new V()
const ex=new V(),ey=new V(),ez=new V(),basis=new T.Matrix4(),rotation=new Q(),inverse=new Q()

// The local wrist axis points down the sleeve. Use a framed direction instead
// of shortest-arc rotation so a raised hand never flips over at vertical.
function orient(direction,out) {
  ey.copy(direction).normalize().negate()
  ez.set(0,-ey.z,ey.y)
  if(ez.lengthSq()<.0001)ez.set(-ey.y,ey.x,0)
  ez.normalize()
  ex.crossVectors(ey,ez)
  out.setFromRotationMatrix(basis.makeBasis(ex,ey,ez))
}

// Solve shoulder and elbow against a target fist centre. Keep the elbow on
// the outside of the torso, even if the wrist crosses the body's midline.
function aim(limb,x,y,z,torso=null) {
  const {shoulder,elbow,s}=limb
  origin.copy(shoulder.position)
  if(torso)origin.applyQuaternion(torso.quaternion)
  reach.set(x,y,z).sub(origin)
  const d=max(.036,min(.572,reach.length()))
  reach.normalize()
  const upper=.274,lower=.300
  const along=(upper*upper-lower*lower+d*d)/(2*d)
  bend.set(.38*s,-1,.28)
  bend.addScaledVector(reach,-bend.dot(reach)).normalize()
  joint.copy(reach).multiplyScalar(along).addScaledVector(bend,Math.sqrt(max(0,upper*upper-along*along)))
  orient(joint,shoulder.quaternion)
  orient(line.copy(reach).multiplyScalar(d).sub(joint),rotation)
  elbow.quaternion.copy(inverse.copy(shoulder.quaternion).invert()).multiply(rotation)
  if(torso)shoulder.quaternion.premultiply(inverse.copy(torso.quaternion).invert())
}

function fist(limb,on){
  limb.open??=limb.elbow.geometry
  limb.elbow.geometry=on&&limb.open.userData.grip||limb.open
}

// One grip point in the same local frame as the instanced canopy.
export function holdCanopy({limbs,torso},rain){
  const arm=limbs[1]
  fist(arm,rain)
  if(rain)aim(arm,.145-torso.position.x,1.074-torso.position.y,-.16,torso)
}

function signals(p,t){
  const a=p.action,u=p.progress||0,side=p.side<0?-1:1
  const wind=a==='punch'?arc(u,0,.295,.5):0
  // Reach matches the simulation's 55% contact instant.
  const strike=a==='punch'?arc(u,.295,.55,.98):0
  const recoil=a==='hit'?arc(u,0,.195,1):0
  const dodge=a==='dodge'?arc(u,0,.44,1):0
  const caught=a==='block'?arc(u,0,.24,1):0
  const guard=a==='guard'||a==='block'?1:0
  const down=a==='down'?ramp(.02,.58,u):a==='rise'?1-ramp(.04,.98,u):0
  return {side,wind,strike,recoil,dodge,caught,guard,down,breath:sin(t*3.8)}
}

function combatPose(rig,p,t,phase){
  const {torso,limbs,head}=rig
  const {side,wind,strike,recoil,dodge,caught,guard,down,breath}=signals(p,t)
  const low=sin(PI*down),fall=down*down
  const step=min(1,((p.engaged?p.stride:p.speed)||0)/2.4)*sin(phase)
  const slope=(1-down)*(.21+.23*strike+.09*guard+.14*dodge-.31*recoil-.086*caught)
  const yaw=(1-down)*(-.205+side*(.57*strike-.39*wind-.36*recoil+.17*dodge))
  const sway=side*(dodge*.215+recoil*.065)
  const slide=-strike*.098+wind*.05+recoil*.089+down*.16
  torso.rotation.set(-slope+fall*1.51-low*.215,yaw,-sway-.07*step+.017*breath)
  head.rotation.set(slope*.56-.13+.31*recoil-.3*down,-yaw*.94-side*.34*recoil,-.29*side*recoil+sway*.82)
  let ground=0
  for(const limb of limbs){
    const {s,hip,knee}=limb
    const lead=s<0
    // Stagger the feet. Fold at the knees on the way down, then settle
    // into a reclined pose with the weight on the pelvis and upper back.
    const tuck=.29*dodge+.15*guard+.10*wind+.055*strike
    const pitch=((lead?.59:.27)+.09*step*s+tuck)*(1-down)+1.55*down+.63*low
    // The front heel carries the weight. Solve the rear shin against
    // the same floor plane so its toe does not slide above the pavement.
    const spread=s*(.157+.048*dodge)-sway*.37
    const lift=step*s>0?.051*step*s:0
    const soleHeight=(ground-lift-abs(sin(spread))*.064)/cos(spread)-.397*cos(pitch)
    const rear=-Math.atan2(.178,.47)-Math.acos(max(0,min(1,soleHeight/.5026)))
    const shin=(lead?-.1-tuck-.12*step:rear)*(1-down)+1.19*down-.68*low
    hip.rotation.set(pitch,0,spread,'ZXY')
    knee.rotation.x=shin-pitch
    const h=.397*cos(pitch)+.47*cos(shin)+max(.065*sin(shin),-.178*sin(shin))
    ground=max(ground,h*cos(spread)+abs(sin(spread))*.064)
    const arm=s===side,ext=arm?strike:0,pull=arm?wind:0
    const x=s*(.176-.081*guard+.097*pull-.126*ext+.023*breath+.085*recoil+.24*down)
    const y=(.55+.031*s+.012*breath+.115*guard-.102*pull-.065*dodge+.011*ext-.157*recoil-.087*caught)*(1-down)-.104*down
    const z=(-.375+.052*s+.11*pull-.56*ext-.04*guard+.09*caught+.14*recoil)*(1-down)+.29*down
    fist(limb,down<.55)
    aim(limb,x,y,z,torso)
  }
  ground=max(ground,.222*down)
  torso.position.set(sway,ground+.006*breath,slide)
  for(const {hip,s} of limbs)hip.position.set(sway+s*.094,ground,slide)
}

let phoneGeo
function recording(limb,show){
  if(!show){
    if(limb.phone)limb.phone.visible=false
    return
  }
  if(!limb.phone){
    if(!phoneGeo){
      phoneGeo=new T.BoxGeometry(.076,.155,.011)
      const colors=[]
      for(let i=0;i<24;i++)colors.push(...new T.Color(i>=16&&i<20?0xffb399:0x172936).toArray())
      phoneGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    }
    const phone=limb.phone=new T.Mesh(phoneGeo,limb.elbow.material)
    phone.position.set(-.016,-.346,-.029)
    const lens=new T.Mesh(new T.CircleGeometry(.009,10),new T.MeshBasicMaterial({color:0x618caa,side:T.DoubleSide}))
    lens.position.set(-.019,.058,-.006)
    phone.add(lens);limb.elbow.add(phone)
  }
  limb.phone.visible=true
  limb.phone.quaternion.copy(limb.shoulder.quaternion).multiply(limb.elbow.quaternion).invert()
}

function boarding({torso,head,limbs},p,u){
  const seated=p.action==='exit'?1-u:u
  const crouch=ramp(.02,.88,seated),duck=arc(seated,.015,.55,.99)
  const seat=.865-.41*crouch-.065*duck
  torso.position.set(-.052*duck,seat,.04*duck)
  torso.rotation.set(-.07-.54*duck+.086*crouch,.18*duck,.11*duck)
  head.rotation.set(.02-.23*duck,-.25*duck,-.09*duck)
  for(const limb of limbs){
    const {s,hip,knee}=limb
    const lift=ramp(s>0?0:.15,s>0?.73:.97,seated)
    hip.position.y=seat
    hip.rotation.set(.094+1.42*lift+.25*duck,0,s*(.023+.166*duck+.041*crouch),'ZXY')
    knee.rotation.x=-.165-1.04*lift-.58*duck
    aim(limb,s*(.235+.091*duck),-.09+.329*crouch+.12*duck,-.153-.314*crouch,torso)
  }
}

export function poseAction(rig,p,t,phase){
  const {torso,head,limbs}=rig
  const a=p.action,u=p.progress||0,side=p.side<0?-1:1
  if(combat.has(a))return combatPose(rig,p,t,phase)
  if(a==='enter'||a==='exit')return boarding(rig,p,u)
  const sway=sin(2*PI*(a==='protest'?t*.72:u))
  // Copy the existing gait before posing. Returning to these quaternions
  // leaves a bystander in the same stance as the walker on the next tick.
  const release=ramp(0,1,p.recovery||0)
  if(release){
    rig.rest??=[torso,head,limbs[0].shoulder,limbs[0].elbow,limbs[1].shoulder,limbs[1].elbow].map(bone=>[bone,new Q()])
    for(const [bone,base] of rig.rest)base.copy(bone.quaternion)
  }
  if(a==='reach'){
    const weight=ramp(0,.75,u)
    torso.rotation.set(-.065-.36*weight,side*.12*weight,-side*.03)
    head.rotation.set(-.12-.21*weight,-side*.11,-.06)
    const hand=limbs[side>0?1:0]
    aim(hand,side*.19,(p.handleY??.76)-torso.position.y,-.09-.43*weight,torso)
  }else if(a==='phone'){
    head.rotation.x=-.08
    aim(limbs[1],.095,.504+.011*sway,-.432,torso)
    aim(limbs[0],-.037,.46+.011*sway,-.426,torso)

  }else if(a==='watch'){
    head.rotation.set(-.064+.063*sway,.12*sway,side*.086)
    torso.rotation.x=-.117
    aim(limbs[1],.079,.437,-.194,torso)
  }else if(a==='protest'){
    head.rotation.set(.015+.11*sway,.18*sway,side*.065)
    torso.rotation.y=.16*sway
    for(const limb of limbs)aim(limb,limb.s*.443,.337+.17*sway*limb.s,-.362,torso)
  }else if(a==='flee'){
    head.rotation.y=side*(.32+.53*max(0,sway))
    torso.rotation.x-=.08
  }
  if(release)for(const [bone,base] of rig.rest)bone.quaternion.slerp(base,release)
  if(a==='phone')recording(limbs[1],release<.91)
}

// Actors share a small pool across successive pedestrians. Restore every
// transform that a special pose can change before applying the next gait.
export function resetAction({torso,limbs}){
  torso.position.set(0,.863,0)
  for(const limb of limbs){
    limb.hip.position.set(.094*limb.s,.863,0)
    limb.hip.rotation.set(0,0,0,'XYZ')
    limb.shoulder.rotation.set(0,0,0)
    limb.elbow.rotation.set(0,0,0)
    fist(limb,false)
    recording(limb,false)
  }
}

// Full 3-D arms in the camera's frame. They share the player's clothing,
// handedness and hand meshes, with offsets tuned to keep the horizon visible.
export function firstPersonArms(scene,material){
  const root=new T.Group()
  root.name='Player • first person'
  root.visible=false
  scene.add(root)
  const [, , , , sleeve,wrist]=figure(0,true)
  const arms=[-1,1].map(s=>{
    const shoulder=new T.Mesh(sleeve,material)
    const elbow=new T.Mesh(s>0?wrist.userData.opposite:wrist,material)
    elbow.position.set(0,-.274,0)
    shoulder.add(elbow)
    root.add(shoulder)
    return {shoulder,elbow,s}
  })
  return (camera,p,t)=>{
    root.visible=!!camera&&p.firstPerson&&!p.driving&&!p.hidden&&combat.has(p.action)
    if(!root.visible)return
    root.position.copy(camera.position)
    root.quaternion.copy(camera.quaternion)
    const {side,wind,strike,recoil,dodge,caught,guard,down,breath}=signals(p,t)
    const width=min(1,camera.aspect*1.2)
    for(const arm of arms){
      const {s,shoulder}=arm
      const reach=s===side?strike:0,pull=s===side?wind:0
      const x=s*((.174+.012*s-.087*guard-.118*reach)*width+.044*pull+.05*recoil+.02*dodge)
      const y=-.117+.075*guard+.008*breath+.11*reach-.04*pull-.067*recoil-.038*caught-.035*dodge-.365*down
      const z=-.366+.023*s-.205*reach+.055*pull+.043*caught-.025*guard
      shoulder.position.set(s*.21*width,-.337-.32*down,-.039-.138*reach)
      fist(arm,down<.55)
      aim(arm,x,y,z)
    }
  }
}
