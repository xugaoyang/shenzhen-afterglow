import {createPerformancePanel,displayPreferences} from './platform/performance.js'
import {simulation} from './domain/simulation.js'
import {streetSession} from './domain/street.js'
import {engineError} from './scene/engine.js'
import {makeWorld} from './scene/world.js'
import {makeAudio} from './platform/audio.js'
import {createInput} from './platform/input.js'
import {profileStorage} from './platform/storage.js'
import {photoAlbum} from './platform/album.js'
import {createStreetUI} from './ui/streetUI.js'
import {createHud} from './ui/hud.js'
import {createInterface} from './ui/interface.js'
import {createMenus} from './ui/menus.js'
import {makeCockpit} from './ui/cockpit.js'
import {createSession,isFreeRoam} from './app/session.js'
import {createAtlas} from './app/atlas.js'
import {createMissions} from './app/missions.js'
import {createBayActivities} from './app/bayActivities.js'
import {createExploration} from './app/exploration.js'
import {createGarage} from './app/garage.js'
import {createPhotos} from './app/photos.js'
import {createMovement,collisionQuery} from './app/movement.js'
import {createEncore} from './app/encore.js'
import {createFlow} from './app/flow.js'
import {createCommands} from './app/commands.js'
import {createStep} from './app/step.js'
import {createFrame} from './app/frame.js'

// Composition root. No event binding or activation until the entire session
// has been wired. Forward callbacks run only after a controller is ready.
async function boot(){
  const storage=profileStorage(),session=createSession(storage.load())
  const {model}=session
  const {player,car,save}=model
  const store=()=>storage.write(save)
  const clock=simulation(),audio=makeAudio(),album=photoAlbum(),cockpit=makeCockpit()
  const release=()=>input.release()
  const ui=createInterface({session,audio,store,release,cockpit})
  const world=makeWorld(ui.$('screen'),model)
  const blocked=collisionQuery(world)
  const outside=()=>isFreeRoam(session,bay)
  // Keep a recently disembarked driver alive until safely outside the frame.
  function visible(person){
    const p=world.screenspace(person,.93)
    return p.visible&&p.x>-80&&p.x<innerWidth+80&&p.y>-100&&p.y<innerHeight+100
  }
  const street=streetSession({player,car,world,blocked,visible,play:ui.feedback,notify:ui.notify})
  model.street=street.ride;model.duel=street.duel
  function streetInput(pressed,kind){
    if(!pressed){street.hold(false);return false}
    return !session.mode&&outside()&&street.hold(true,kind)
  }
  function streetPulse(name){
    if(session.mode||!street.duel.active)return
    street.pulse(name)
    if(!street.duel.active){movement.alignCam(player.heading);release()}
  }
  const streetUI=createStreetUI({hud:ui.$('hud'),player,onHold:streetInput,onPulse:streetPulse})
  const input=createInput({session,street,streetUI,audio,outside,streetInput,streetPulse,
    command:act=>command(act),adjustPhoto:(x,y)=>missions.adjustPhoto(x,y),menu:()=>command('menu')})

  const updateQuest=()=>hud.updateQuest()
  const controlHints=()=>hud.controlHints()
  const exitFrame=()=>{if(ui.exitFrame())controlHints()}
  const resume=()=>flow.resume(),free=point=>flow.free(point),clearActivity=()=>flow.clearActivity()
  const base={session,world,ui}
  const movement=createMovement({...base,street,streetUI,input,actions:{controlHints,exitFrame,outside,blocked,resume,
    applyCar:()=>garage.applyCar(),leaveRoom:()=>exploration.leaveRoom(),cancelPhoto:()=>missions.cancelPhoto()}})
  const {returnCar,teleport,alignCam,syncPlayer,walk}=movement
  const garage=createGarage({...base,street,actions:{store,resume,returnCar,updateQuest,startJob:id=>missions.startJob(id),setWeather:ui.setWeather}})
  const shared={store,resume,release,blocked,updateQuest,teleport,alignCam,syncPlayer}
  const missions=createMissions({...base,album,actions:{...shared,clearActivity,exitFrame}})
  const roaming={...shared,controlHints,returnCar,free,garage:garage.garage,setWeather:ui.setWeather}
  const bay=createBayActivities({...base,album,actions:{...roaming,walk,applyCar:garage.applyCar}})
  const encore=createEncore({...base,album,actions:{...roaming,clearActivity}})
  const exploration=createExploration({...base,bay,actions:{...roaming,clearActivity,
    encore:encore.invite,storySpot:encore.spot,weatherButtons:ui.weatherButtons,shoot:missions.shoot}})
  const flow=createFlow({...base,street,bay,encore,clock,input,movement,exploration,actions:{controlHints,updateQuest,exitFrame}})
  const {building,placeDetails,locations,nearby,visit}=exploration
  const menus=createMenus({session,street,bay,ui,building,placeDetails,title:flow.title})
  const {mapState,atlas}=createAtlas({...base,locations,visit,free})
  const photos=createPhotos({...base,album})
  const hud=createHud({...base,street,streetUI,bay,actions:{building,placeDetails,nearby,
    accuracy:missions.accuracy,down:input.down,cockpit,mapState,outside}})
  const command=createCommands({session,street,ui,audio,bay,encore,missions,exploration,photos,garage,menus,movement,flow,atlas,store})
  const step=createStep({session,movement,input,ui,street,streetUI,bay,encore,missions,exploration,
    actions:{outside,store,controlHints,updateQuest,blocked}})
  const frame=createFrame({session,world,audio,street,bay,input,clock,step,hud:hud.hud,outside})

  garage.applyCar();ui.setWeather(save.weather);ui.changeSound()
  const progress=(message,fraction)=>{
    ui.txt('loadmsg',message+'…')
    ui.$('loadProgress').value=fraction
  }
  progress('准备驾驶舱',.1)
  world.setQuality(displayPreferences().quality)
  cockpit.prepare(world.scale)
  await world.prepare(progress)
  const display=createPerformancePanel(world,()=>{session.dirty=true})
  flow.title()
  model.path=[]
  progress('驶入深圳湾',1)
  // The title camera looks away from the road. Prime the actual starting
  // view behind the loading screen without taking a simulation step.
  const {software,engine}=world.metrics()
  try{
    if(software||engine==='PlayCanvas')world.render(0,0,false,{model:{...model,showcase:false}})
    world.render(0,0,false)
  }catch(error){
    if(engine==='PlayCanvas')throw engineError(error)
    throw error
  }
  input.bind()
  ui.$('loading').hidden=true
  session.prevTime=performance.now()
  function animate(now){
    frame(now)
    display.frame(now,!session.mode&&!model.showcase)
    requestAnimationFrame(animate)
  }
  requestAnimationFrame(animate)
}

requestAnimationFrame(async()=>{
  try{await boot()}
  catch(error){
    if(error.retryThree){
      console.warn(error,error.cause)
      const url=new URL(location.href)
      url.searchParams.set('engine','three')
      location.replace(url.href)
      return
    }
    console.error(error)
    document.getElementById('loadmsg').textContent='游戏启动失败，请重新加载。若持续出现，请保留存档并反馈启动错误。'
  }
})
