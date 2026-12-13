import {vehicleShade} from './waterfront.js'
import {buildConcert} from './concert.js'
import {buildGhost} from './ghost.js'
import {buildGuide} from './guide.js'
import {skidMarks} from './skid.js'
import * as T from 'three'
import {softwareRenderer} from './software.js'
import {buildStreets} from './streets.js'
import {buildCity} from './city.js'
import {makeFleet} from './fleet.js'
import {buildRoom} from './rooms.js'
import {buildAtmosphere} from './atmosphere.js'
import {buildDistrict} from './district.js'
import {buildBay} from './bay.js'
import {buildLife} from './life.js'
import {buildSky} from './sky.js'
import {clamp,dist,onRoad,tokens,hitsSolid} from './game.js'

function beacons(scene){
  const gate=new T.Group()
  const gold=new T.MeshBasicMaterial({color:0xffe438,side:T.DoubleSide})
  const ring=new T.Mesh(new T.RingGeometry(.94,1,80).rotateX(-Math.PI/2),gold)
  const wall=new T.Mesh(new T.CylinderGeometry(1,1,1,60,1,true),new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:'varying float h; void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying float h;void main(){gl_FragColor=vec4(1.,.86,.19,.49*pow(1.-h,2.));}'
  }))
  wall.position.y=.5
  gate.add(ring,wall)
  scene.add(gate)
  const discs=tokens.map(p=>{
    const g=new T.Group()
    const vinyl=new T.Mesh(new T.RingGeometry(.09,.58,48),new T.MeshBasicMaterial({color:0x151f39,side:T.DoubleSide}))
    const edge=new T.Mesh(new T.TorusGeometry(.575,.047,6,40),new T.MeshBasicMaterial({color:0x56ffdf}))
    const label=new T.Mesh(new T.RingGeometry(.07,.24,32),new T.MeshBasicMaterial({color:0xff5085,side:T.DoubleSide}))
    label.position.z=.01
    g.add(vinyl,edge,label)
    g.position.set(p.x,1.22,p.z);scene.add(g)
    return g
  })
  return function update(p,goal,collected,t,framing,postcard){
    gate.visible=!!goal&&!framing
    if(goal){
      const size=['walk','photo'].includes(goal.kind)?3:goal.kind==='stop'?6.5:9.6
      gate.position.set(goal.x,onRoad(goal)?.043:.108,goal.z)
      gate.scale.set(size,2.2+Math.sin(t*3)*.35,size)
    }
    discs.forEach((g,i)=>{
      g.visible=!postcard&&!collected.includes(i)&&dist(tokens[i],p)<150
      g.position.y=1.2+.15*Math.sin(t*2.5+i);g.rotation.y=t*1.9
    })
  }
}

export function makeWorld(canvas,model){
 const {car,player,save}=model
 const scene=new T.Scene(),solids=[],camera=new T.PerspectiveCamera(56,1,.09,2100)
 const gl=canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance',alpha:false})
 const renderer=gl?new T.WebGLRenderer({canvas,context:gl,antialias:true}):softwareRenderer(canvas)
 scene.userData.software=!gl
 const sky=buildSky(scene)
 const updateWater=buildBay(scene,solids)
 const updateStreets=buildStreets(scene,solids)
 const updateCity=buildCity(scene,solids)
 const updateDistrict=buildDistrict(scene,solids)
 const body=makeFleet()
 const interiors=new Map()
 let paintColor
 function room(id){
   if(!interiors.has(id))interiors.set(id,buildRoom(id))
   const space=interiors.get(id)
   const sample=space.showCar?.userData
   sample?.select(save.vehicle)
   sample?.repaint(paintColor)
   return space
 }
 function paint(color){
   paintColor=color
   body.userData.select(save.vehicle)
   body.userData.repaint(color)
   const sample=interiors.get('garage')?.showCar?.userData
   sample?.select(save.vehicle)
   sample?.repaint(color)
 }
 scene.add(body)
 const {update,vehicles,reserveSpawn}=buildLife(scene)
 const concert=buildConcert(scene),ghost=buildGhost(scene),guide=buildGuide(scene)
 scene.userData.traffic=vehicles
 scene.userData.heroCar=car
 const markers=beacons(scene)
 const atmosphere=buildAtmosphere(scene,sky)
 const stamp=skidMarks(scene),shade=vehicleShade(scene)
 const architecture=solids.filter(o=>Math.max(o.w,o.d)>5&&Math.min(o.w,o.d)>1)
 let scale=1,ratio=1
 function resize(){
   ratio=innerWidth/innerHeight
   camera.aspect=ratio
   renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(2100000/(innerWidth*innerHeight)))*scale)
   renderer.setSize(innerWidth,innerHeight,false)
   camera.updateProjectionMatrix()
 }
 resize()
 window.addEventListener('resize',resize)
 const adjustQuality=k=>{if(k!==scale){scale=k;resize()}}
 const look=new T.Vector3()
 const screenspace=(target,h)=>{
   look.set(target.x,h,target.z).project(camera)
   return {x:(1+look.x)*innerWidth/2,y:(1-look.y)*innerHeight/2,visible:look.z<1&&look.z>0}
 }
 function render(dt,t,paused){
   const {angle,pitch,goal,framing}=model
   scene.userData.weather=model.weather
   const drive=player.driving,first=player.firstPerson
   if(model.room){
     const interior=model.room
     interior.setWeather?.(model.weather)
     camera.position.set(player.x,1.63+.005*Math.sin(t*10)*player.speed,player.z)
     camera.fov=ratio<1?84:73;camera.updateProjectionMatrix()
     camera.rotation.set(-.095+pitch,-angle,0,'YXZ')
     atmosphere(model,t,camera)
     if(gl)renderer.render(interior.scene,camera)
     else renderer.render(interior.scene,camera,t,player.speed>1&&!paused)
     return
   }
   const s=Math.sin(angle),c=Math.cos(angle),a=player
   const base=onRoad(a)?0:.08
   const multiplier=clamp(1.05/ratio,1,1.68)
   const speed=Math.abs(car.speed)
   const speedNorm=drive?speed/48:0
   body.position.set(car.x,onRoad(car)?0:.08,car.z)
   body.rotation.y=-car.heading
   body.userData.update(dt,car.speed,car.steer,model.braking,car.boost)
   const zoom=drive&&!first?multiplier:1
   let back=drive?(first?(save.vehicle===2?-.93:-.82):(7.25+speedNorm*.75)*zoom):first?0:4.1
   const y=drive?(first?[1.34,1.54,1.85][save.vehicle]:3.05+save.vehicle*.17+(zoom-1)*1.2):first?1.64:2.06
   if(back>0){
     for(let r=.7;r<back;r+=.32){
       const x=a.x-r*s,z=a.z+r*c
       if(hitsSolid(x,z,.18,architecture)){back=Math.max(.1,r-.3);break}
     }
   }
   const off=drive&&first?-.33:0
   camera.position.set(a.x-back*s+c*off,y+base+(drive?0:Math.sin(t*10)*player.speed*.005),a.z+back*c+s*off)
   const fov=(framing?63:drive?(first?72:56)+speedNorm*5:66)+clamp(1-ratio,0,1)*12+(drive&&car.boost?5:0)
   camera.fov+=(fov-camera.fov)*(dt?1-Math.exp(-dt*8):1)
   camera.updateProjectionMatrix()
   let tilt=drive?(first?-.078:-.139):first?-.045:-.126
   if(!first&&back>0&&back<(drive?5:3))tilt-=.085*((drive?5:3)-back)
   camera.rotation.set(framing?pitch:tilt+pitch,-angle,drive?-car.steer*speedNorm*.035:0,'YXZ')
   // Let the passenger cross the shot, with the car and meeting point both in view.
   const guest=model.guest
   const sequence=guest&&['boarding','leaving'].includes(guest.phase)
   if(sequence){
     const side=guest.phase==='boarding'?1:-1
     camera.position.set(car.x+3.3,2.05,car.z+side*5.65)
     camera.lookAt((guest.x+car.x)/2,1,(guest.z+car.z)/2)
     camera.fov=62;camera.updateProjectionMatrix()
   }
   if(model.handover){
     const {npc,progress}=model.handover
     const ease=progress*progress*(3-2*progress)
     camera.position.set(npc.x+2.25-.17*ease,1.54+.03*ease,npc.z+.85-.17*ease)
     camera.fov=ratio<1?63:44
     camera.lookAt(npc.x,1.26-.08*Math.sin(progress*Math.PI),npc.z)
     camera.updateProjectionMatrix()
   }
   if(model.showcase){
     // Look past the rear quarter of the car towards the water.
     const portrait=ratio<1.06
     const az=.71+Math.sin(t*.13)*.045
     const radius=portrait?Math.max(6.7,5.7/ratio):8.35
     camera.position.set(car.x-Math.sin(az)*radius,1.43+save.vehicle*.22,car.z+Math.cos(az)*radius)
     camera.fov=portrait?51:Math.max(34,65/ratio)
     camera.rotation.set(portrait?.006:-.025,-az+(portrait?0:.182),0,'YXZ')
     camera.updateProjectionMatrix()
   }
   sky.position.copy(camera.position)
   atmosphere(model,t,camera)
   updateDistrict(model,t)
   updateCity?.(camera,t)
   update(paused?0:dt,t,car,player,model.guest)
   guide(sequence||model.searching||model.postcard?{goal:null}:model,t);ghost(model,t);concert(model,t,camera)
   if(!paused)stamp(car,onRoad(car))
   shade(car,camera,onRoad(car))
   updateWater(t,camera)
   markers(player,goal,save.collected,t,framing||sequence||model.searching||model.postcard,model.postcard)
   updateStreets?.(camera,t)
   if(gl)renderer.render(scene,camera)
   else renderer.render(scene,camera,t,Math.abs(player.speed)>1&&!paused)
 }
 return {render,reserveSpawn,resize,adjustQuality,solids,vehicles,screenspace,paint,room}
}
