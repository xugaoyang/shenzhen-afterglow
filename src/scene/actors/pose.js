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
export function aim(limb,x,y,z,torso=null) {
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

export function fist(limb,on){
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
  // All paths meet at the same 55% impact instant. Follow through on
  // empty air, compress on a block, briefly hold the silhouette on contact.
  const punch=a==='punch'
  const miss=punch&&p.contact==='miss'?arc(u,.55,.757,1):0
  const bounce=punch&&p.contact==='block'?arc(u,.55,.684,.925):0
  const strike=punch?ramp(.295,.55,u)*(1-ramp(p.contact==='hit'?.646:.55,.98,u)):0
  // A jolt travels from the shoulder to the head. Absorbing a blow on
  // the guard gives a shorter response and a spring back to the stance.
  const recoil=a==='hit'?arc(u,0,.186,.957):0
  const jolt=a==='hit'?arc(u,.075,.324,1):0
  const dodge=a==='dodge'?arc(u,0,.44,1):0
  const caught=a==='block'?arc(u,0,.256,.73)-.34*arc(u,.49,.723,1):0
  const guard=a==='guard'?ramp(0,.102,u):a==='block'?1:0
  const down=a==='down'?ramp(.02,.58,u):a==='rise'?1-ramp(.04,.98,u):0
  return {side,wind,strike,miss,bounce,recoil,jolt,dodge,caught,guard,down,breath:sin(t*3.8)}
}

// A leg is a two-link chain ending at the ball of the foot. Solve it
// backwards from a planted shoe so body rotation and follow-through don't
// drag the supporting foot forward. Distances match the shared sneaker kit.
const thigh=.397,sole=.47,toe=.178,lower=Math.hypot(sole,toe),offset=Math.atan2(toe,sole)
const angle=x=>Math.acos(min(1,max(-1,x)))
export function plant(hip,knee,dx,dz,height,down=0,low=0){
  const spread=Math.atan2(dx,height)
  const vertical=Math.hypot(dx,height)-abs(Math.tan(spread))*.052
  const d=Math.hypot(vertical,dz),axis=Math.atan2(dz,vertical)
  const upper=axis+angle((thigh*thigh+d*d-lower*lower)/(2*thigh*d))
  const ankle=axis-angle((lower*lower+d*d-thigh*thigh)/(2*lower*d))-offset
  const pitch=upper*(1-down)+1.55*down+.63*low
  const shin=ankle*(1-down)+1.19*down-.68*low
  hip.rotation.set(pitch,0,spread,'ZXY')
  knee.rotation.x=shin-pitch
  const h=thigh*cos(pitch)+sole*cos(shin)+max(.065*sin(shin),-toe*sin(shin))
  return h*cos(spread)+abs(sin(spread))*.052
}

function combatPose(rig,p,t,phase){
  const {torso,limbs,head}=rig
  const {side,wind,strike,miss,bounce,recoil,jolt,dodge,caught,guard,down,breath}=signals(p,t)
  const low=sin(PI*down),fall=down*down
  const step=min(1,((p.engaged?p.stride:p.speed)||0)/2.4)*sin(phase)
  const drive=strike+.36*miss-.5*bounce
  const slope=(1-down)*(.21+.224*drive+.109*miss-.04*wind+.11*guard+.14*dodge-.4*recoil-.178*caught)
  const yaw=(1-down)*(-.205+side*(.59*drive-.421*wind-.4*recoil+.17*dodge))
  const sway=side*(dodge*.195+recoil*.065+.04*wind-.027*drive)
  const slide=-drive*.094+wind*.04+recoil*.065+caught*.049
  const height=.806-.083*dodge-.045*guard-.03*wind-.026*drive-.034*recoil-.021*caught
  torso.rotation.set(-slope+fall*1.51-low*.215,yaw,-sway-.07*step+.017*breath)
  head.rotation.set(slope*.56-.13+.39*jolt-.3*down-.107*caught,-yaw*.94-side*.45*jolt,-.29*side*jolt+sway*.82)
  let ground=0
  for(const limb of limbs){
    const {s,hip,knee}=limb
    const dx=s*(.121+.043*dodge)-sway
    const dz=slide+(s<0?.302:-.031)+.057*step*s
    const lift=max(0,.05*step*s)
    ground=max(ground,plant(hip,knee,dx,dz,height-lift,down,low))
    const arm=s===side,ext=arm?strike:0,pull=arm?wind:0
    const follow=arm?miss:0,back=arm?bounce:0
    const x=s*(.176-.083*guard+.097*pull-.126*ext+.023*breath+.085*recoil+.24*down-.173*follow+.07*back)
    const y=(.55+.031*s+.012*breath+.115*guard-.102*pull-.065*dodge+.011*ext-.157*recoil-.061*caught-.152*follow+.082*back)*(1-down)-.104*down
    const z=(-.375+.052*s+.11*pull-.56*ext-.04*guard+.133*caught+.14*recoil+.342*back)*(1-down)+.29*down
    fist(limb,down<.55)
    aim(limb,x,y,z,torso)
  }
  ground=max(ground,.222*down)
  const depth=slide+down*.16
  torso.position.set(sway,ground+.006*breath,depth)
  for(const {hip,s} of limbs)hip.position.set(sway+s*.094,ground,depth)
}

let phoneGeo,lensGeo,lensMaterial
function recording(limb,show){
  if(!show){
    if(limb.phone)limb.phone.visible=false
    return
  }
  if(!limb.phone){
    if(!phoneGeo){
      phoneGeo=new T.BoxGeometry(.076,.155,.011)
      lensGeo=new T.CircleGeometry(.009,10)
      lensMaterial=new T.MeshBasicMaterial({color:0x618caa,side:T.DoubleSide})
      const colors=[]
      for(let i=0;i<24;i++)colors.push(...new T.Color(i>=16&&i<20?0xffb399:0x172936).toArray())
      phoneGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    }
    const phone=limb.phone=new T.Mesh(phoneGeo,limb.elbow.material)
    phone.position.set(-.016,-.346,-.029)
    const lens=new T.Mesh(lensGeo,lensMaterial)
    lens.position.set(-.019,.058,-.006)
    phone.add(lens);limb.elbow.add(phone)
  }
  limb.phone.visible=true
  limb.phone.quaternion.copy(limb.shoulder.quaternion).multiply(limb.elbow.quaternion).invert()
}

// Keep the phone and its lens hidden on the pooled rig so both GPU
// backends can warm the buffers together with the hand geometry.
export function prepareWitness(rig){
  const {torso,head,limbs}=rig
  rig.rest=[torso,head,limbs[0].shoulder,limbs[0].elbow,limbs[1].shoulder,limbs[1].elbow].map(bone=>[bone,new Q()])
  recording(limbs[1],true)
  recording(limbs[1],false)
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
    if(!rig.rest)prepareWitness(rig)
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
export function firstPersonArms(scene,material,light){
  const materials={coat:material.clone(),hand:material.clone()}
  const root=new T.Group()
  root.name='Player • first person'
  root.visible=false
  scene.add(root)
  const [, , , , sleeve,wrist]=figure(0,true)
  const arms=[-1,1].map(s=>{
    const shoulder=new T.Mesh(sleeve,materials.coat)
    const elbow=new T.Mesh(s>0?wrist.userData.opposite:wrist,materials.hand)
    elbow.position.set(0,-.274,0)
    shoulder.add(elbow)
    root.add(shoulder)
    return {shoulder,elbow,s}
  })
  return (camera,p,t)=>{
    root.visible=!!camera&&p.firstPerson&&!p.driving&&!p.hidden&&combat.has(p.action)
    if(!root.visible)return
    light?.(materials,p)
    root.position.copy(camera.position)
    root.quaternion.copy(camera.quaternion)
    const {side,wind,strike,miss,bounce,recoil,jolt,dodge,caught,guard,down,breath}=signals(p,t)
    const width=min(1,camera.aspect*1.2)
    for(const arm of arms){
      const {s,shoulder}=arm
      const reach=s===side?strike:0,pull=s===side?wind:0
      const follow=s===side?miss:0,back=s===side?bounce:0
      const x=s*((.174+.012*s-.087*guard-.118*reach-.15*follow+.05*back)*width+.044*pull+.05*recoil+.02*dodge)
      const y=-.117+.075*guard+.008*breath+.11*reach-.125*follow+.058*back-.04*pull-.052*recoil-.043*jolt-.054*caught-.035*dodge-.365*down
      const z=-.366+.023*s-.205*reach+.205*back+.055*pull+.067*caught-.025*guard
      shoulder.position.set(s*.21*width,-.337-.32*down,-.039-.138*reach)
      fist(arm,down<.55)
      aim(arm,x,y,z)
    }
  }
}
