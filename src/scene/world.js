import {framePhoto,frameDoor} from './camera/afterglow.js'
import {prepareDistrict} from './preparation.js'
import {resolution} from './resolution.js'
import {frameStreet,smoothBack} from './camera/streetCamera.js'
import {frameTraffic} from './camera/trafficCamera.js'
import {buildStreetCars} from './vehicles/streetCars.js'
import {promenade,viewStop} from './bay/promenade.js'
import {createSunAtlas} from './lighting/sunAtlas.js'
import {frameResident,frameFarewell} from './camera/dialogueCamera.js'
import {vehicleShade} from './bay/waterfront.js'
import {buildConcert} from './city/concert.js'
import {buildGhost} from './markers/ghost.js'
import {lightstickReflection} from './markers/lightstick.js'
import {buildGuide} from './markers/guide.js'
import {skidMarks} from './vehicles/skid.js'
import * as T from 'three'
import {createRenderer,engineChoice,engineError} from './engine.js'
import {buildStreets} from './city/streets.js'
import {buildCity} from './city/city.js'
import {makeFleet} from './vehicles/fleet.js'
import {buildRoom} from './city/rooms.js'
import {buildAtmosphere} from './lighting/atmosphere.js'
import {buildDistrict} from './city/district.js'
import {buildBay} from './bay/bay.js'
import {buildLife} from './actors/life.js'
import {buildSky} from './lighting/sky.js'
import {clamp,dist,onRoad,tokens} from '../domain/game.js'
import {staticCollisions} from '../domain/collision.js'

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
  return function update(p,goal,collected,t,framing,postcard,marker=1){
    gate.visible=!!goal&&!goal.curb&&!goal.uturn&&!framing&&marker>0
    if(goal){
      const size=['walk','photo'].includes(goal.kind)?3:goal.kind==='stop'?6.5:9.6
      gate.position.set(goal.x,onRoad(goal)?.043:.108,goal.z)
      gate.scale.set(size,(2.2+Math.sin(t*3)*.35)*marker,size)
      ring.scale.setScalar(marker)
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
 // Some embedded contexts reject multisampling or the explicit GPU hint.
 const gl=canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance',alpha:false})
   ||canvas.getContext('webgl2',{antialias:false,alpha:false})
 const choice=engineChoice(location.search,key=>localStorage.getItem(key))
 const renderer=createRenderer(canvas,gl,choice)
 scene.userData.software=!gl
 scene.userData.playcanvas=renderer.engine==='PlayCanvas'
 const sky=buildSky(scene)
 const sunAtlas=gl?createSunAtlas(renderer,sky):null
 const updateWater=buildBay(scene,solids)
 const updateStreets=buildStreets(scene,solids,sunAtlas,sky)
 const updateCity=buildCity(scene,solids,sunAtlas,sky)
 const updateDistrict=buildDistrict(scene,solids,sunAtlas)
 const walkSites=promenade(scene,solids)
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
 function paint(color,vehicle=save.vehicle){
   paintColor=color
   body.userData.select(vehicle)
   body.userData.repaint(color)
   const sample=interiors.get('garage')?.showCar?.userData
   sample?.select(save.vehicle)
   sample?.repaint(color)
 }
 scene.add(body)
 const {advance,present,people,vehicles,gait,prepareActor,reserveSpawn}=buildLife(scene)
 const concert=buildConcert(scene,solids),ghost=buildGhost(scene),guide=buildGuide(scene)
 scene.userData.traffic=vehicles
 scene.userData.heroCar=car
 const markers=beacons(scene),wetLight=lightstickReflection(scene)
 const atmosphere=buildAtmosphere(scene,sky)
 if(sunAtlas)body.traverse(({material})=>{
   if(material?.userData?.carFinish)sunAtlas.receive(material,.72,.00125)
 })
 const streetCars=buildStreetCars(scene,body)
 const stamp=skidMarks(scene),shade=vehicleShade(scene)
 const scenery=staticCollisions(solids),architecture=staticCollisions(solids.filter(o=>o.blocksCamera))
 let ratio=1,bytes=0
 const quality=resolution(resize,!gl)
 async function prepare(progress){
   try{
     atmosphere(model,0,camera)
     sunAtlas?.bake()
     bytes=await prepareDistrict({renderer,scene,camera,body,streetCars,prepareActor,room,updateStreets,progress})
   }catch(error){
     if(renderer.engine==='PlayCanvas')throw engineError(error)
     throw error
   }
 }
 function metrics(){
   const info=renderer.info
   return {engine:renderer.engine??(gl?'Three.js':'software'),engineChoice:choice,software:!gl,accelerated:!!renderer.accelerated,scale:quality.scale,bytes,
     calls:info?.render.calls,triangles:info?.render.triangles,
     geometries:info?.memory.geometries,textures:info?.memory.textures}
 }
 function resize(){
   const width=Math.max(1,innerWidth),height=Math.max(1,innerHeight)
   ratio=width/height
   camera.aspect=ratio
   if(gl){
     const density=Math.min(devicePixelRatio,1.6,Math.sqrt(2100000/(width*height)))
     renderer.setDrawingBufferSize(width,height,density*quality.scale)
   }else renderer.setPixelRatio(quality.scale)
   camera.updateProjectionMatrix()
 }
 resize()
 window.addEventListener('resize',resize)
 const adjustQuality=quality.sample
 function setQuality(id){
   scene.userData.fullDetail=id==='high'||id==='ultra'
   quality.select(id)
 }
 const look=new T.Vector3()
 const screenspace=(target,h)=>{
   look.set(target.x,h,target.z).project(camera)
   return {x:(1+look.x)*innerWidth/2,y:(1-look.y)*innerHeight/2,visible:look.z<1&&look.z>0}
 }
 // Only at shutter time. Both sample rays stop before the subject itself.
 const blockers=[]
 scene.traverse(o=>{
   if(o.isMesh&&['Lighting masts','Palm bark','Palm fronds','Direction signs','Signal posts','Wind organ','Bay telescope'].includes(o.name))blockers.push(o)
 })
 function obstructed(aim,top,base){
   const ray=new T.Raycaster()
   return [top,base].every(y=>{
     const direction=new T.Vector3(aim.x,y,aim.z).sub(camera.position)
     ray.far=Math.min(45,direction.length()*.8)
     ray.set(camera.position,direction.normalize())
     return blockers.some(o=>o.visible&&o.parent.visible&&ray.intersectObject(o,false).length)
   })
 }
 function tick(dt,t){
   if(!model.room){
     advance(dt,t,car,player,model.guest)
     stamp(car,onRoad(car))
   }
 }
 const baseModel=model
 function render(dt,t,paused,view){
   const model=view?.model??baseModel
   const {player,car}=model
   scene.userData.traffic=view?.vehicles??vehicles
   scene.userData.heroCar=car
   if(camera.view?.enabled)camera.clearViewOffset()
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
     else renderer.render(interior.scene,camera,t,!paused)
     return
   }
   const s=Math.sin(angle),c=Math.cos(angle),a=player
   const base=onRoad(a)?0:.08
   const multiplier=clamp(1.05/ratio,1,1.68)
   const speed=Math.abs(car.speed)
   const speedNorm=drive?speed/48:0
   body.visible=!model.street?.vehicle
   body.position.set(car.x,onRoad(car)?0:.08,car.z)
   body.rotation.y=-car.heading
   const transfer=model.encore?.motion
   body.userData.passenger(transfer?.open??0,transfer?transfer.seated:model.guest?.phase==='riding',player.driving)
   body.userData.update(dt,car.speed,car.steer,model.braking,car.boost)
   const zoom=drive&&!first?multiplier:1
   let back=drive?(first?(car.vehicle===2?-.93:-.82):(7.25+speedNorm*.75)*zoom):first?0:4.1
   const y=drive?(first?[1.34,1.54,1.85][car.vehicle]:3.05+car.vehicle*.17+(zoom-1)*1.2):first?1.64:2.06
   // Offset the roaming camera to keep the door handle or a pedestrian in
   // front of the player visible. Clip along the actual diagonal camera ray.
   const shoulder=model.streetWalk&&!model.speaker&&!model.showcase&&!drive&&!first&&!framing
      ?clamp(1.25*ratio,1.24,2.20):0
   const lateral=shoulder/4.1,behind=Math.sqrt(1-lateral*lateral)
   const vx=-s*behind+c*lateral,vz=c*behind+s*lateral
   if(back>0){
     const steps=Math.ceil(back/.32)
     for(let i=1;i<=steps;i++){
       const r=back*i/steps
       const x=a.x+r*vx,z=a.z+r*vz
       if(architecture(x,z,.18)){back=Math.max(.1,r-.3);break}
     }
   }
   back=smoothBack(camera,model,back,paused?0:dt)
   const off=drive&&first?-.33:0
   camera.position.set(a.x+back*vx+c*off,y+base+(drive?0:Math.sin(t*10)*player.speed*.005),a.z+back*vz+s*off)
   const fov=(framing?63:drive?(first?72:56)+speedNorm*5:66)+clamp(1-ratio,0,1)*12+(drive&&car.boost?5:0)
   camera.fov+=(fov-camera.fov)*(dt?1-Math.exp(-dt*8):1)
   camera.updateProjectionMatrix()
   let tilt=drive?(first?-.078:-.139):first?-.045:-.126
   if(!first&&back>0&&back<(drive?5:3))tilt-=.085*((drive?5:3)-back)
   const toeIn=Math.atan2(back*lateral,back*behind+1.82)
   camera.rotation.set(framing?pitch:tilt+pitch,toeIn-angle,drive?-car.steer*speedNorm*.035:0,'YXZ')
   frameTraffic(camera,model,scene.userData.traffic,paused?0:dt)
   // Let the passenger cross the shot, with the car and meeting point both in view.
   const guest=model.guest
   const thanks=guest?.phase==='thanks'
   const sequence=guest&&['boarding','leaving','thanks'].includes(guest.phase)
   if(thanks){
     frameFarewell(camera,guest,ratio)
   }else if(transfer){
     frameDoor(camera,car,transfer,ratio)
   }else if(sequence){
     const side=guest.phase==='boarding'?1:-1
     camera.position.set(car.x+3.3,2.05,car.z+side*5.65)
     camera.lookAt((guest.x+car.x)/2,1,(guest.z+car.z)/2)
     camera.fov=62;camera.updateProjectionMatrix()
   }
   if(model.handover){
     const {npc,progress}=model.handover
     const ease=progress*progress*(3-2*progress)
     camera.position.set(npc.x+2.25-.17*ease,1.54+.03*ease,npc.z+.85-.17*ease)
     camera.fov=ratio<1?48:32
     camera.lookAt(npc.x,1.34-.074*Math.sin(progress*Math.PI),npc.z)
     camera.updateProjectionMatrix()
   }
   frameStreet(camera,model,ratio,architecture,paused?0:dt)
   if(model.showcase){
     // Look past the rear quarter of the car towards the water.
     const portrait=ratio<1.06
     const az=.71+Math.sin(t*.13)*.045
     const radius=portrait?Math.max(8.0,5.7/ratio):8.35
     camera.position.set(car.x-Math.sin(az)*radius,1.43+save.vehicle*.22,car.z+Math.cos(az)*radius)
     camera.fov=portrait?51:Math.max(34,65/ratio)
     const portraitTilt=-.021-clamp((830-innerHeight)/260,0,1)*.092-clamp((ratio-.52)*.22,0,.07)
     camera.rotation.set(portrait?portraitTilt:-.025,-az+(portrait?0:.182),0,'YXZ')
     camera.updateProjectionMatrix()
   }
   if(model.outing)viewStop(camera,model.outing,ratio)
   if(model.encore?.stage==='portrait')framePhoto(camera,model.encore,guest,ratio)
   walkSites(camera,t,model.outing||model.encore?.flight,player)
   const lookFrom=model.speaker?frameResident(camera,model.speaker,ratio):null
   camera.updateMatrixWorld()
   sky.position.copy(camera.position)
   atmosphere(model,t,camera)
   sunAtlas?.bake()
   updateDistrict(lookFrom?{...model,player:lookFrom,postcard:true}:model,t)
   updateCity?.(camera,t)
   scene.userData.pacer=model.pacer
   scene.userData.street=model.street
   streetCars(car,player,model.street,paused?0:dt,camera,model.braking)
   present(paused?0:dt,t,car,lookFrom||thanks||model.outing?{...player,firstPerson:true}:player,model.guest,camera,view)
   const hiddenGuide=lookFrom||(model.encore?.hideGoal&&!goal?.curb&&!goal?.uturn)||model.outing||sequence||model.searching||model.postcard
   guide(hiddenGuide?{goal:null}:model,t);ghost(model,t);concert(model,t,camera)
   shade(car,camera,onRoad(car))
   wetLight(model,t,camera)
   updateWater(t,camera)
   markers(player,goal,save.collected,t,framing||sequence||model.searching||model.postcard||!!lookFrom||!!model.outing,model.postcard||!!lookFrom||!!model.outing||framing,model.encore?.marker)
   updateStreets?.(camera,t)
   if(gl)renderer.render(scene,camera)
   else renderer.render(scene,camera,t,!paused&&!framing&&!model.postcard&&!model.outing&&!model.showcase)
 }
 return {render,prepare,metrics,get scale(){return quality.scale},gait,setQuality,obstructed,reserveSpawn,tick,resize,adjustQuality,solids,scenery,vehicles,people,screenspace,paint,room}
}
