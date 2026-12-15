import {dist,clamp} from '../domain/game.js'
import {earnTicket} from '../domain/encore.js'
import {awardEncoreDrive} from '../domain/garage.js'
import {createEncorePanels} from '../ui/encorePanels.js'
import {makePostcard} from '../ui/postcard.js'

// Each leg has a safe restart, independent of the timed career routes.
const legs={
  pickup:{start:{x:2.7,z:103,heading:0},x:-1.6,z:-120,name:'春茧东门 · 接小夏'},
  bay:{start:{x:0,z:-120,heading:Math.PI},x:2.4,z:54,name:'海鸥栈道 · 靠边停车'},
  shop:{start:{x:0,z:-120,heading:Math.PI},x:-3.4,z:103,name:'鹏城便利 · 送小夏回店'}
}
const atGate={x:-11.1,z:-120}
const atStore={x:-12.65,z:103}
const byWater={x:29,z:54}
const facing=(from,to)=>Math.atan2(to.x-from.x,from.z-to.z)

export function createEncore({session,world,ui,album,actions}){
  const {model}=session
  const {car,player,save}=model
  const {release,teleport,syncPlayer,updateQuest,resume,clearActivity,store,controlHints}=actions
  const {notify,feedback}=ui
  const panels=createEncorePanels(ui,save)
  function cancel(){
    if(!model.encore)return
    if(!player.driving){
      player.driving=true;player.firstPerson=session.firstDrive
      syncPlayer();actions.alignCam(car.heading)
    }
    model.encore=model.guest=model.goal=model.turn=null
    ui.setWeather(save.weather)
  }

  function leg(stage){
    const story=model.encore,point=legs[stage]
    const start=stage==='shop'&&story.route==='photo'?{...point.start,z:54}:point.start
    Object.assign(story,{stage,park:0,marker:1,hideGoal:false,searchTime:0,motion:null,hint:'',title:point.name})
    model.goal={x:point.x,z:point.z,name:point.name,kind:'stop'}
    model.turn='stop'
    world.reserveSpawn(start)
    teleport(start)
    model.guest={phase:stage==='pickup'?'waiting':'riding',...atGate,heading:Math.PI/2,progress:0,speed:0}
    ui.txt('notice','')
    updateQuest()
    resume()
  }

  function start(){
    clearActivity()
    model.encore={route:null,wide:false}
    // Rain belongs to this chapter. Even an audio preference write or a
    // reload during the drive should retain the player's own forecast.
    ui.setWeather('rain',false)
    leg('pickup')
    notify('小夏　我在东门挥灯，靠路边停就好！',3.5)
  }

  function choose(route){
    model.encore.route=route
    leg(route==='photo'?'bay':'shop')
    feedback('door')
    notify(route==='photo'?'小夏　去海鸥栈道吧，我想留张照片。':'小夏　店里还有热饭团吗？',3)
  }

  function doorShot(entering){
    const s=model.encore,g=model.guest
    const side=Math.cos(car.heading)>0?-1:1
    const door={x:car.x+Math.cos(car.heading)*side*1.48,z:car.z+Math.sin(car.heading)*side*1.48}
    const from=entering?atGate:door,to=entering?door:atStore
    s.motion={age:0,from,to,duration:clamp(dist(from,to)/3.4+.55,1.7,5)}
    s.hint=entering?'小夏正在上车':'小夏　到啦，雨也快停了。'
    s.hideGoal=true
    Object.assign(g,from,{phase:entering?'boarding':'leaving',progress:0,heading:facing(from,to),speed:0})
    Object.assign(car,{speed:0,steer:0,slip:0,boost:false,drift:false})
    release();syncPlayer()
    ui.txt('notice','')
    feedback('door')
  }

  function portrait(){
    const s=model.encore
    s.stage='portrait'
    s.title='海鸥栈道 · 雨夜留影'
    s.hint='切换远近景'
    model.turn=model.goal=null
    release()
    Object.assign(car,{speed:0,steer:0,slip:0,boost:false,drift:false})
    Object.assign(player,{x:24.6,z:55.3,heading:1.29,driving:false,firstPerson:true,speed:0})
    Object.assign(model.guest,byWater,{phase:'waiting',heading:facing(byWater,player),speed:0,progress:0})
    actions.alignCam(player.heading)
    updateQuest();controlHints()
    feedback('door')
    notify('小夏　把灯棒也拍进去吧！')
  }

  function shutter(){
    model.postcard=true
    try{
      world.render(0,session.time,true)
      const src=makePostcard(ui.$('screen'),'散场以后 · 海鸥栈道','雨夜')
      model.encore.photo={src,title:'散场以后 · 雨夜'}
      feedback('camera')
      panels.photo(src)
    }catch{
      panels.photo(null)
    }finally{model.postcard=false}
  }

  function finish(){
    const {route,photo}=model.encore
    const fare=earnTicket(save,route)
    const prize=awardEncoreDrive(save)
    cancel()
    store();updateQuest();controlHints()
    feedback('win')
    panels.result(route,fare,prize,!!photo)
  }

  function animate(dt){
    const s=model.encore
    if(!s)return false
    if(s.stage==='portrait')return true
    const m=s.motion,g=model.guest
    if(!m)return false
    m.age+=dt
    g.progress=Math.min(1,m.age/m.duration)
    const f=clamp((g.progress-.08)/.8,0,1)
    g.x=m.from.x+(m.to.x-m.from.x)*f
    g.z=m.from.z+(m.to.z-m.from.z)*f
    g.speed=f>0&&f<1?dist(m.from,m.to)/(.8*m.duration):0
    if(g.progress>=1){
      s.motion=null;s.hint=''
      if(g.phase==='boarding'){
        g.phase='riding'
        model.goal=model.turn=null
        s.stage='choose'
        panels.choose()
      }else finish()
    }
    return true
  }

  function tick(dt,impact){
    const s=model.encore
    const gap=dist(car,model.goal)
    const pickup=s.stage==='pickup',near=pickup&&gap<27
    // Let the lightstick take over from the marker. Restore guidance if
    // the driver stops too far away, misses the entrance or waits too long.
    s.searchTime=near?s.searchTime+dt:0
    s.hideGoal=near&&s.searchTime<4&&car.z>atGate.z-6
    const fade=s.hideGoal?0:1
    s.marker=clamp((s.marker??1)+(fade?1:-1)*dt*4,0,1)
    s.park=gap<6.5&&Math.abs(car.speed)<1.5?s.park+dt:0
    s.hint=s.park?'保持停车…':s.hideGoal?'东门灯棒旁 · 刹车停稳':''
    const past=(s.stage==='pickup'?-1:1)*(car.z-model.goal.z)
    if(past>6.5)s.hint=ui.isTouch()?'已驶过 · 点左上角重回本段':'已驶过 · 倒车或按 R 重回本段'
    if(impact&&s.route)notify('小夏　雨天路滑，我们不赶时间。',2)
    if(s.park>=.6){
      if(s.stage==='bay')portrait()
      else doorShot(pickup)
    }
  }

  const spot=()=>model.encore?.stage==='portrait'?{title:'为小夏拍照',icon:'view'}:null
  function command(act){
    const {mode}=session,s=model.encore
    if(!s){
      if(act==='encore'&&!session.run&&!session.errand&&!model.room&&!model.outing)panels.invite()
      else if(act==='encore-start'&&['encore-intro','encore-result'].includes(mode))start()
      else return false
      return true
    }
    if(act==='audio'||act==='title'||act==='free')return false
    if(mode==='encore-choice'){
      if(act==='encore-direct'||act==='encore-photo')choose(act.slice(7))
    }else if(mode==='encore-picture'){
      if(act==='encore-keep'){
        if(s.photo)album.add(s.photo)
        leg('shop')
        notify('小夏　沿滨海大道往南，便利店就在前面。')
      }else if(act==='resume'){s.photo=null;resume()}
    }else if(act==='resume'&&mode==='encore-pause')resume()
    else if(act==='recover'&&!s.motion&&legs[s.stage])leg(s.stage)
    else if(mode)return true
    else if(['menu','explore','jobs','map'].includes(act))panels.pause(s)
    else if(s.motion)return true
    else if(s.stage==='portrait'){
      if(act==='view')s.wide=!s.wide
      if(act==='interact'||act==='shoot')shutter()
    }else if(act==='horn'||act==='view')return false
    else if(['swap','interact'].includes(act))notify('停进接送区后，小夏会自动上下车。')
    return true
  }
  return {invite:panels.invite,animate,command,tick,cancel,spot}
}
