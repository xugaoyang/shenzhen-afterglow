// The singer's fan carries the star in her right hand. The left hand stays
// free for the door, then rests on the strap while she poses for the camera.
import {Quaternion} from 'three'
import {aim,plant,fist} from './pose.js'
import {passengerPlaces} from '../../domain/passenger.js'

const {min,max,sin,cos}=Math
const ease=x=>x*x*(3-2*x)
const range=(x,a,b)=>ease(min(1,max(0,(x-a)/(b-a))))
const restUpper=new Quaternion(),restLower=new Quaternion()

function gesture(limb,torso,amount,x,y,z){
  if(!amount)return
  restUpper.copy(limb.shoulder.quaternion)
  restLower.copy(limb.elbow.quaternion)
  aim(limb,x-torso.position.x,y-torso.position.y,z,torso)
  limb.shoulder.quaternion.slerp(restUpper,1-amount)
  limb.elbow.quaternion.slerp(restLower,1-amount)
}

// Coordinates are local to the animated hip, not the door hinge. The app
// supplies the world position and heading, and the car-specific heights.
function ride({torso,head,limbs},p,ground,car){
  const door=p.doorPose
  const {reach=0,duck=0,sit=0,seatY=.49,handleY=.82}=door
  if(!(reach||duck||sit))return
  const fold=duck*(1-sit)
  const level=ground+(seatY/.963-ground)*sit-.158*fold-.041*reach
  torso.position.y=level
  torso.rotation.x+=-(.49+.88*max(0,.8-handleY))*reach-.61*duck+.07*sit
  torso.rotation.y+=.14*reach-.18*duck
  torso.rotation.z+=.07*reach+.132*duck
  head.rotation.x+=.1*reach+.21*duck
  head.rotation.y-=.21*reach-.18*duck
  head.rotation.z-=.13*duck
  for(const {s,hip,knee} of limbs){
    // The near leg lifts over the sill before the far foot leaves the ground.
    const step=range(sit,s<0?0:.14,s<0?.75:1)
    hip.position.y=level
    const travel=.157+.38*step
    const length=level*(1-step)+min(.338,.76*level)*step-.11*sin(step*Math.PI)
    plant(hip,knee,s*(.019+.075*fold),travel,length)
  }
  // Transform the door's moving handle through car space into the
  // passenger's local frame. Reverse playback uses the same contact point.
  let handX=-.11-.082*duck,handZ=-.47+.21*duck+.134*sit
  const joint=passengerPlaces[door.vehicle??car?.vehicle]
  if(car&&joint&&reach>0){
    const a=(door.open||0)*1.12,r=joint.handleZ-joint.hingeZ
    const x=joint.hingeX+r*sin(a),z=joint.hingeZ+r*cos(a)
    const c=cos(car.heading),s=sin(car.heading)
    const dx=car.x+x*c-z*s-p.x,dz=car.z+x*s+z*c-p.z
    handX+=reach*((dx*cos(p.heading)+dz*sin(p.heading))/.91-handX)
    handZ+=reach*((dz*cos(p.heading)-dx*sin(p.heading))/.94-handZ)
  }
  gesture(limbs[0],torso,max(reach,duck,sit),handX,(handleY/.963)*(1-sit)+.65*sit,handZ)
  // Fold the wand first so the star clears the door and the roof pillar.
  const tuck=range(max(reach,duck,sit),0,.65),right=limbs[1]
  right.shoulder.rotation.x+=tuck*(-.12+.41*sit-right.shoulder.rotation.x)
  right.shoulder.rotation.z+=tuck*(.28-.19*sit-right.shoulder.rotation.z)
  right.elbow.rotation.x+=tuck*(.61+.48*sit-right.elbow.rotation.x)
  right.elbow.rotation.z+=tuck*(.046-.86*sit-right.elbow.rotation.z)
}

function portrait({torso,head,limbs},p,t,expression){
  const u=min(1,max(0,p.pose||0))
  // Turn the eyes first, then settle the shoulders and lift the star.
  const glance=range(u,0,.44),face=range(u,.07,.72),raise=range(u,.14,.99)
  const sway=sin(t*1.79)*.04
  torso.rotation.y+=.31-.16*face
  torso.rotation.z+=.035+.034*face
  head.rotation.y=-torso.rotation.y+.42*(1-face)+.017*sin(t*.85)
  head.rotation.x=.024+.072*sin(face*Math.PI)
  head.rotation.z=-.033-.142*face
  const {shoulder,elbow}=limbs[1]
  shoulder.rotation.set(.22*(1-raise),0,.56+raise*1.47+sway)
  elbow.rotation.set(.31*(1-raise)+.021,0,1.78-raise*1.23-sway*.6)
  gesture(limbs[0],torso,.27+.73*face,-.105,1.203,-.192)
  limbs[0].hip.rotation.z-=.054
  limbs[1].hip.rotation.x+=.151*raise
  limbs[1].knee.rotation.x-=.19*raise
  expression.gaze=-.64*(1-glance)
  expression.smile=.15+.85*face
  expression.focus=glance
}

export function poseGuest(rig,p,t,walk,ground,expression,car){
  fist(rig.limbs[0],p.doorPose?.reach>.87)
  if(p.portrait){
    portrait(rig,p,t,expression)
    return
  }
  const {head,limbs,torso}=rig
  const {shoulder,elbow}=limbs[1], progress=min(1,max(0,p.progress||0))
  const wave=p.phase==='waiting'?1:p.phase==='boarding'?max(0,1-progress*6):0
  const bye=p.phase==='leaving'?max(0,1-Math.abs(progress-.68)*3)*(p.doorPose?.walk??1):0
  const raise=p.phase==='thanks'?min(1,progress*4)*(1-max(0,progress-.78)*4):bye||wave
  if(p.phase==='thanks'){
    const returned=range(progress,.1,.37)
    expression.gaze=-(1-returned)
    expression.smile=.92*returned
    head.rotation.y+=.72*(1-returned)
    head.rotation.x-=.163*sin(returned*Math.PI)
    head.rotation.z+=.091*sin(progress*Math.PI)
  }
  shoulder.rotation.z=.22+raise*(1.95+.31*sin(t*6))
  shoulder.rotation.x*=1-raise
  elbow.rotation.z=raise*(.68+.23*sin(t*6+.68))
  elbow.rotation.x=(1-raise)*(.97+walk*.27)+raise*.12
  if(p.doorPose){
    ride(rig,p,ground,car)
    return
  }
  // The timed taxi mission keeps its own shorter entrance and exit beats.
  const duck=p.phase==='boarding'?max(0,(progress-.86)/.14):
    p.phase==='leaving'?max(0,1-progress*7):0
  torso.rotation.x-=duck*.51
  head.rotation.x+=duck*.15
  torso.position.y-=duck*.169
  for(const {hip,knee} of limbs){
    hip.position.y-=duck*.169
    hip.rotation.x+=duck*.59
    knee.rotation.x-=duck*1.12
  }
}
