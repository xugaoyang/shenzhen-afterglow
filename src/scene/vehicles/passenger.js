import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {passengerPlaces} from '../../domain/passenger.js'
import {figure} from '../actors/citizens.js'

// One draw per upholstered assembly. Build and share immutable geometry
// between the outdoor car and the display car, but never share a pivot.
const upholstery=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const cabins=[],people=[]
function trim(){
  const pos=[],norm=[],rgb=[],index=[],tint=new T.Color()
  function add(geo,color){
    const base=pos.length/3
    const {position,normal}=geo.attributes
    pos.push(...position.array)
    norm.push(...normal.array)
    if(color==null)rgb.push(...geo.attributes.color.array)
    else{
      tint.setHex(color)
      for(let i=0;i<position.count;i++)rgb.push(tint.r,tint.g,tint.b)
    }
    if(geo.index)for(const k of geo.index.array)index.push(base+k)
    else for(let i=0;i<position.count;i++)index.push(base+i)
    geo.dispose()
  }
  function box(color,x,y,z,w,h,d,r=0,pitch=0,roll=0){
    const geo=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    add(geo.rotateX(pitch).rotateZ(roll).translate(x,y,z),color)
  }
  function finish(){
    const geo=new T.BufferGeometry()
    for(const [name,a] of [['position',pos],['normal',norm],['color',rgb]]){
      geo.setAttribute(name,new T.Float32BufferAttribute(a,3))
    }
    geo.setIndex(index)
    return geo
  }
  return {add,box,finish}
}

// Bake a seated version of the actual mid-distance kit once, with bent
// elbows, knees and shoulder belt. The walking actor owns the transfer pose.
function seatedPose(guest){
  const {add,box,finish}=trim()
  const [kit,,sleeve]=figure(guest?5:0,false)
  add(kit.clone().rotateX(.076))
  for(const side of [-1,1]){
    const arm=sleeve.clone()
    const p=arm.attributes.position
    const reach=guest ? .36:1.02,bend=guest?1.31:1.72
    const elbowY=-.274*Math.cos(reach),elbowZ=-.274*Math.sin(reach)
    for(let i=0;i<p.count;i++){
      const fore=p.getY(i)<-.274
      const a=fore?bend:reach,y=p.getY(i)+(fore?.274:0),z=p.getZ(i)
      p.setXYZ(i,p.getX(i)+side*(.198+(fore?.12*y:0)),
        .434+(fore?elbowY:0)+y*Math.cos(a)-z*Math.sin(a),
        .018+(fore?elbowZ:0)+y*Math.sin(a)+z*Math.cos(a))
    }
    arm.computeVertexNormals()
    add(arm)
    box(guest?0x374977:0x253249,side*.092,.015,-.18,.16,.131,.425,.06,.1)
    box(guest?0xec926f:0x283449,side*.092,-.093,-.363,.099,.305,.105,.047,.23)
  }
  box(0x202333,0,.259,-.131,.045,.494,.012,0,.057,guest?-.68:.68)
  if(guest){
    for(const s of [-1,1]){
      add(new T.CylinderGeometry(.052,.052,.041,12).rotateZ(Math.PI/2)
        .translate(.097*s,.653,.03),0xff497c)
    }
  }
  return finish()
}

function interior(id){
  const {seatX:x,seatY:y,seatZ:z,hingeX:w,hingeZ:front}=passengerPlaces[id]
  const rear=[.59,.495,.072][id],belt=[.755,.928,1.145][id],low=[.216,.26,.368][id]
  const ink=0x111726,leather=0x2a3648,piping=[0xf77947,0x6ce2cc,0xe6ae5f][id]
  const {box,add,finish}=trim()
  // Recessed dark footwell, seat rails, dash and console.
  box(ink,0,low-.017,0,2*w-.171,.062,1.86)
  box(ink,0,belt-.109,front-.025,2*w-.19,.197,.38,.048)
  box(ink,0,y+.014,z-.179,.18,.194,.775,.031)
  box(0x778594,0,y+.125,z-.414,.054,.094,.062,.021)
  box(ink,0,(low+belt)/2,rear+.11,2*w-.19,belt-low,.21)
  for(const s of [-1,1]){
    if(id!==0){
      const back=id===2?1.14:1.08
      box(leather,s*x,belt+.056,back,.58,.168,.173,.041,.16)
      box(ink,s*x,belt+.184,back+.02,.289,.161,.115,.034)
    }
    box(leather,s*x,y-.045,z-.082,.497,.16,.484,.056)
    box(leather,s*x,y+.179,z+.183,.499,.54,.115,.048,.127)
    box(ink,s*x,y+.545,z+.222,.269,.188,.127,.043)
    for(const k of [-1,1]){
      box(0x425265,s*x+k*.2,y+.199,z+.115,.082,.482,.133,.039,.134)
      box(piping,s*x+k*.195,y+.212,z+.048,.013,.407,.012,0,.134)
      box(0x93a0a9,s*x+k*.069,y+.458,z+.214,.014,.126,.016)
    }
  }
  add(new T.TorusGeometry(.145,.016,5,20).rotateX(-.29)
    .translate(-x,y+.325,z-.526),ink)
  const shell=finish()
  const card=trim(),mid=(front+rear)/2,length=rear-front
  const inner=w-(id===0 ? .146:.113)
  card.box(ink,inner,(belt+low)*.5,mid,.131,belt-low-.03,length-.087,.034)
  card.box(leather,inner-.06,belt-.242,mid,.103,.077,length*.54,.023)
  card.box(piping,inner-.076,belt-.127,mid,.018,.012,length*.8)
  card.box(0xb9c1ce,inner-.079,belt-.159,mid-.17,.036,.032,.175,.012)
  card.box(0xff4c3c,inner+.013,low+.063,rear-.043,.061,.046,.014)
  return {shell,lining:card.finish()}
}

export function installCabin(car,id,leaf){
  const {seatX,seatY,seatZ,hingeX,hingeZ}=passengerPlaces[id]
  const {shell,lining}=cabins[id]??=interior(id)
  const hinge=new T.Group()
  hinge.name='Passenger door'
  hinge.position.set(hingeX,0,hingeZ)
  leaf.position.set(-hingeX,0,-hingeZ)
  leaf.add(new T.Mesh(lining,upholstery))
  hinge.add(leaf)
  car.add(hinge,new T.Mesh(shell,upholstery))
  function occupant(i){
    const mesh=new T.Mesh(people[i]??=seatedPose(i===1),upholstery)
    mesh.name=i?'Seated passenger':'Seated driver'
    mesh.scale.set(.91,id===0 ? .92:.963,.93)
    mesh.position.set(i?seatX:-seatX,seatY+.06,seatZ)
    mesh.visible=false
    car.add(mesh)
    return mesh
  }
  const guest=occupant(1),driver=occupant(0)
  car.userData.passenger=(open=0,seated=false,driving=false)=>{
    hinge.rotation.y=1.12*T.MathUtils.clamp(open,0,1)
    guest.visible=seated
    driver.visible=driving
  }
}
