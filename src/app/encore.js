import {clamp,dist} from '../domain/game.js'
import {earnTicket} from '../domain/encore.js'
import {awardEncoreDrive} from '../domain/garage.js'
import {insideBay,faces,stops,junctions,gapAhead,turnAvailable,driveCurb} from '../domain/curb.js'
import {beginTransfer,transferAt} from '../domain/boarding.js'
import {callGuest,adjustPortrait,posePortrait} from '../domain/portrait.js'
import {createEncorePanels} from '../ui/encorePanels.js'
import {makePostcard} from '../ui/postcard.js'

const atGate={x:-11.1,z:-120},atStore={x:-12.65,z:103}
const startLine={x:2.7,z:103,heading:0}
const roadPose=({x,z,heading})=>({x,z,heading})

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

  function aim(turn){
    const s=model.encore,{stage}=s
    model.goal=turn?{...junctions[stage],uturn:true,kind:'gate',heading:stage==='bay'?Math.PI:0}
      :{...stops[stage],curb:true,kind:'stop'}
    model.turn=turn?'left':'stop'
    s.title=model.goal.name
    s.hideGoal=false;s.hint='';s.park=0;s.marker=1
    updateQuest()
  }
  function resetCar(start){
    world.reserveSpawn(start)
    teleport(roadPose(start))
  }
  function leg(stage,recover=false){
    const s=model.encore
    const first=stage==='pickup',afterShot=stage==='shop'&&s.route==='photo'
    const turn=recover?!!model.goal?.uturn:first||stage==='bay'||afterShot
    Object.assign(s,{stage,armed:false,queue:false,arc:null,yielding:false,waitRelease:false,motion:null,flight:null})
    if(recover){
      const goal=turn?junctions[stage]:stops[stage]
      const heading=turn?(stage==='bay'?Math.PI:0):goal.heading
      resetCar({x:goal.x,z:goal.z+Math.cos(heading)*(turn?65:stage==='bay'?19:32),heading})
    }else if(first)resetCar(startLine)
    else if(afterShot)resetCar(car)
    // The passenger stays in the car through the choice. Keep the exact
    // spot and heading where the player parked, including a manual turn.
    model.guest={phase:first?'waiting':'riding',curbside:true,...atGate,heading:Math.PI/2,progress:0,speed:0}
    aim(turn)
    ui.txt('notice','')
    resume()
  }
  function start(again=false){
    clearActivity()
    model.encore={route:null,wide:false,assistInput:{},clean:true}
    ui.setWeather('rain',false)
    if(again){
      resetCar(stops.pickup)
      model.encore.stage='choose'
      model.guest={phase:'riding',...atGate,heading:Math.PI/2,progress:1,speed:0}
      updateQuest()
      panels.choose()
      return
    }
    leg('pickup')
    notify('小夏　我在春茧东门，掉头后靠右来接我！',3.5)
  }
  function choose(route){
    model.encore.route=route
    leg(route==='photo'?'bay':'shop')
    notify(route==='photo'?'小夏　到栈道前方路口掉头，停在海边吧。':'小夏　慢点开，店里还有热饭团吗？',3)
  }
  function doorShot(entering){
    const s=model.encore,g=model.guest
    const curb=entering?atGate:atStore
    s.motion=beginTransfer(car,curb,entering)
    s.skip=save.encore.endings.length>0
    s.hint=entering?'小夏正在上车':'小夏　到啦，雨也快停了。'
    s.hideGoal=true
    Object.assign(g,curb,{phase:entering?'boarding':'leaving',progress:0,speed:0})
    transferAt(s.motion,g,0)
    Object.assign(car,{speed:0,steer:0,slip:0,boost:false,drift:false})
    release();syncPlayer()
    ui.txt('notice','')
  }
  function portrait(){
    const s=model.encore
    Object.assign(s,{stage:'portrait',title:'海鸥栈道 · 雨夜留影',hint:'',pan:0,tilt:0,wide:false,flight:null})
    model.turn=model.goal=null
    release()
    Object.assign(car,{speed:0,steer:0,slip:0,boost:false,drift:false})
    Object.assign(player,{x:24.6,z:55.3,heading:1.29,driving:false,firstPerson:true,speed:0})
    Object.assign(model.guest,{x:29,z:54,phase:'waiting',pose:0,portrait:true,hidden:false,speed:0,progress:0})
    posePortrait(s,model.guest,0)
    actions.alignCam(player.heading)
    updateQuest();controlHints()
    feedback('door')
    notify('小夏　喊我一声，我就举灯棒！',2.4)
  }
  function shutter(){
    const s=model.encore
    model.postcard=true;s.photo=null
    try{
      world.render(0,session.time,true)
      const special=s.framed&&model.guest.pose>.93
      const title=special?'星桥同框':'海鸥栈道'
      const src=makePostcard(ui.$('screen'),'散场以后 · '+title,'雨夜')
      s.photo={src,title:'散场以后 · '+(special?'星桥同框':'雨夜'),special}
      feedback('camera')
      panels.photo(src,special)
    }catch{
      panels.photo(null)
    }finally{model.postcard=false}
  }
  function finish(){
    const {route,photo,clean}=model.encore
    const fare=earnTicket(save,route,photo?.special===true)
    const prize=awardEncoreDrive(save)
    cancel()
    store();updateQuest();controlHints()
    feedback('win')
    panels.result(route,fare,prize,!!photo,clean)
  }

  function animate(dt,ctrl){
    const s=model.encore
    if(!s)return false
    if(s.stage==='portrait'){
      adjustPortrait(s,ctrl.turn*dt*.32,(Number(ctrl.gas)-Number(ctrl.brake))*dt*.23)
      posePortrait(s,model.guest,dt)
      return true
    }
    const m=s.motion,g=model.guest
    if(!m)return false
    const before=m.open
    const done=transferAt(m,g,dt)
    if(before<=.05&&m.open>.05||before>.05&&m.open<=.05)feedback('door')
    if(done){
      s.motion=null;s.hint='';s.skip=false
      if(m.entering){
        g.phase='riding';g.doorPose=null
        model.goal=model.turn=null
        s.stage='choose'
        panels.choose()
      }else finish()
    }
    return true
  }
  function tick(dt,impact){
    const s=model.encore,goal=model.goal
    const stop=stops[s.stage],touch=ui.isTouch()
    const again=touch?'点左上角重试':'按 R 重试'
    if(impact&&s.route){s.clean=false;notify('小夏　雨天路滑，我们不赶时间。',2)}
    if(s.queue&&!s.arc&&!insideBay(car,stop)&&!turnAvailable(car,goal)){
      s.hint='等前车起步 · 可转向绕行'
      return
    }
    if(goal.uturn){
      // A manual U-turn anywhere on the boulevard counts too.
      if(!s.arc&&faces(car,stop)&&Math.abs(car.x)<13){
        s.armed=false;aim(false)
      }else{
        const missed=gapAhead(car,goal)<-5
        s.hideGoal=!!s.arc
        s.hint=s.yielding?'等车流通过 · '+again:
          s.arc?'掉头中 · 保持油门':s.armed?'掉头辅助已开启 · 保持油门':
          missed?'已过路口 · 手动掉头或'+again:
          turnAvailable(car,goal)?(touch?'点左转 · 辅助掉头':'按 A · 辅助掉头'):
          dist(car,goal)<112?'前方路口 · 准备向左掉头':''
        return
      }
    }
    const ahead=gapAhead(car,stop)
    const gap=dist(car,stop)
    s.hideGoal=gap<11
    s.marker=clamp((s.marker??1)+(s.hideGoal?-1:1)*dt*4,0,1)
    s.park=insideBay(car,stop)&&Math.abs(car.speed)<1.5?s.park+dt:0
    s.hint=s.park?'停稳中　'+Math.min(100,Math.round(s.park/.6*100))+'%':
      ahead< -3.65?'已驶过 · 倒车或'+again:
      gap>65?'':
      !faces(car,stop)?'顺着车位箭头调整车头':
      Math.abs(car.x-stop.x)>=1.6?((stop.x-car.x)*Math.cos(stop.heading)>0?'往右靠 →':'← 往左靠'):
      gap<=3.6?'车已入位 · 刹车停稳':gap<16?'慢行 · 驶入车位':'减速 · 靠右进车位'
    if(s.park>=.6){
      if(s.stage==='bay')portrait()
      else doorShot(s.stage==='pickup')
    }
  }

  const spot=()=>model.encore?.stage==='portrait'?{title:'为小夏拍照',icon:'view'}:null
  function command(act){
    const {mode}=session,s=model.encore
    if(!s){
      if(act==='encore'&&!session.run&&!session.errand&&!model.room&&!model.outing)panels.invite()
      else if(act==='encore-start'&&['encore-intro','encore-result'].includes(mode))start()
      else if(act==='encore-again'&&save.encore.endings.length&&['encore-intro','encore-result'].includes(mode))start(true)
      else return false
      return true
    }
    if(act==='audio'||act==='title'||act==='free')return false
    if(mode==='encore-choice'){
      if(act==='encore-direct'||act==='encore-photo')choose(act.slice(7))
    }else if(mode==='encore-picture'){
      if(act==='encore-keep'){
        if(s.photo)album.add({src:s.photo.src,title:s.photo.title})
        leg('shop')
        notify('小夏　前方路口掉头，我们回店。')
      }else if(act==='resume'){s.photo=null;resume()}
    }else if(act==='resume'&&mode==='encore-pause')resume()
    else if(act==='recover'&&!s.motion&&stops[s.stage])leg(s.stage,true)
    else if(mode)return true
    else if(['menu','explore','jobs','map'].includes(act))panels.pause(s)
    else if(s.motion){
      if(s.skip&&act==='interact')animate(s.motion.duration)
    }else if(s.stage==='portrait'){
      if(act==='view'){notify('',0);s.wide=!s.wide;s.pan=s.tilt=0;posePortrait(s,model.guest,0)}
      if(act==='horn'||act==='encore-wave'){callGuest(s);notify('',0);feedback('chime')}
      if(act==='interact'||act==='shoot')shutter()
    }else if(act==='signal-left'&&model.goal?.uturn&&turnAvailable(car,model.goal)&&car.speed>=0)s.armed=true
    else if(act==='horn'||act==='view')return false
    else if(['swap','interact'].includes(act))notify('沿车位方向靠右，停稳后自动上下车。')
    return true
  }
  const drive=(ctrl,dt)=>driveCurb(car,model.encore,model.goal,ctrl,dt,actions.blocked,world.vehicles)
  return {invite:panels.invite,animate,command,tick,cancel,spot,drive}
}
