import {jobs,clamp,dist,delta,district} from '../domain/game.js'
import {wallet} from '../domain/neighborhood.js'
import {trafficNames} from '../domain/street.js'
import {drawMap} from './map.js'

const turnNames={left:'左转',right:'右转',straight:'直行',finish:'终点',stop:'停车'}

// Read mutable mission/errand references on every update. Only the model
// and DOM elements are stable over the life of this HUD instance.
export function createHud({session,world,street,streetUI,bay,ui,actions}){
  const {model}=session
  const {car,player,save}=model
  const {$,txt,icon,pad,isTouch}=ui
  const {building,placeDetails,nearby,accuracy,down,cockpit,mapState,outside}=actions
  const doc=$('hud').ownerDocument
  let speedText='',lastArea='',missionPrompt=''

  function updateQuest(){
    const {job,run,errand,stage,candidate}=session
    const j=jobs[job],room=model.room,task=j?run:errand,phase=errand?errand.step:stage
    const type=j?j.type:errand?'街头邂逅':room?'点击离开':model.goal?'路线导航':'深圳湾'
    txt('qtype',type+(task?'   '+pad(phase+1)+' / '+pad(task.points.length):''))
    txt('qtitle',room?building(room.id).name:j?.title||errand?.title||model.goal?.name||'自由漫游')
    $('steps').innerHTML=task?task.points.map((_,i)=>'<i class="'+(i<=phase?'done':'')+'"></i>').join(''):''
    $('steps').hidden=!task
    $('timer').hidden=!j?.time&&!errand
    txt('wallet',wallet(save).toLocaleString('en-US'))
    $('quest').querySelector('use').setAttribute('href',room?'#walk':j?(job===2?'#view':'#flag'):errand?'#talk':'#map')
    $('quest').dataset.act=room?'leave':task?'menu':'explore'
    $('quest').title=room?'离开 (F)':task?'查看当前挑战':'街区地图'
    $('hud').classList.toggle('room',!!room)
    $('swap').hidden=!!errand
    if(!errand)model.eventNpc=room||j?null:candidate.npc
  }

  function controlHints(){
    $('telemetry').hidden=!player.driving
    $('swap').innerHTML=icon(player.driving?'walk':'wheel')
    $('swap').setAttribute('aria-label',player.driving?'下车':'上车')
    $('hand').hidden=!player.driving
    txt('brake',player.driving?'刹车':'后退');txt('gas',player.driving?'油门':'前进')
    $('keys').innerHTML=[['WASD',player.driving?'驾驶':'步行'],['Shift',player.driving?'加速':'奔跑'],['F',player.driving?'下车':'上车'],['V','视角'],['M','地图'],['Esc','菜单']].map(([key,title])=>'<span><kbd>'+key+'</kbd>'+title+'</span>').join('')
  }

  function progressMeters(gap,filming){
    const {job,run,errand}=session
    const progress=$('progress')
    progress.classList.toggle('seeking',model.searching)
    if(model.searching)progress.style.setProperty('--signal',model.pulse||0)
    const cup=$('cup')
    cup.hidden=job!==1||filming
    if(!cup.hidden){
      cup.style.setProperty('--tilt',Math.round(run.tilt*34)+'deg')
      cup.style.setProperty('--level',(88-run.comfort*.63)+'%')
      cup.classList.toggle('risk',Math.abs(run.tilt)>.61||(gap<48&&Math.abs(car.speed)>18)||down('KeyS','ArrowDown')&&Math.abs(car.speed)>13)
    }
    progress.hidden=(!errand&&![1,3,4].includes(job))||filming
    if(errand){
      const search=errand.index===0,fragile=errand.index===1
      const amount=search?model.searching?clamp(100-gap*1.72,0,100):100:fragile?(2-errand.damage)*50:Math.min(100,errand.drift/12*100)
      txt('statusName',search?model.searching?'耳机信号':'找到耳机':fragile?'相机完好度':'漂移奖励')
      txt('quality',search&&!model.searching?'送回阿泽':search||fragile?Math.round(amount)+'%':Math.floor(errand.drift)+' / 12 m')
      $('fill').style.width=amount+'%'
      progress.classList.toggle('danger',fragile&&amount<100)
    }else if(!progress.hidden){
      const amount=job===4?Math.min(100,run.drift/45*100):run.comfort
      txt('statusName',job===4?'漂移距离':job===1?'咖啡余量':run.steady>1&&run.restored<12?'平稳驾驶…':'乘客好感')
      txt('quality',job===4?Math.floor(run.drift)+' / 45 m':Math.ceil(amount)+'%')
      $('fill').style.width=amount+'%'
      progress.classList.toggle('danger',job!==4&&amount<40)
    }
  }

  function photoFrame(){
    const {innerWidth,innerHeight}=doc.defaultView
    const {dx,dy,score,ok,zone,name,hint}=accuracy()
    $('lens').style.setProperty('--zone',zone*100+'%')
    $('lens').classList.toggle('ready',ok)
    $('lens').style.setProperty('--dx',clamp(dx,-innerWidth*.4,innerWidth*.4)+'px')
    $('lens').style.setProperty('--dy',clamp(dy,-innerHeight*.36,innerHeight*.36)+'px')
    txt('focusText',ok?name+'  ·  '+score+' 分':hint)
    $('snap').classList.toggle('ready',ok)
  }

  function waypoint(goal,gap,touch,filming){
    $('objective').hidden=!goal||model.framing||filming||model.searching
    if($('objective').hidden)return
    const pos=world.screenspace(goal,Math.min(3.4,gap*.15))
    const diff=delta(Math.atan2(goal.x-player.x,player.z-goal.z),model.angle)
    const {innerWidth:w,innerHeight:h}=doc.defaultView
    const offscreen=!pos.visible||pos.x<50||pos.x>w-50
    const padX=touch&&w>h?Math.min(147,w*.21):52
    const x=offscreen?(diff>0?w-padX:padX):clamp(pos.x,padX,w-padX)
    $('objective').classList.toggle('edge',x>w-padX-100)
    const y=offscreen?h*.54:clamp(pos.y+4,h*.33,h*.64)
    $('objective').style.left=x+'px';$('objective').style.top=y+'px'
    const name=turnNames[model.turn]||''
    txt('meters',(name&&!offscreen?name+'  ·  ':'')+Math.round(gap)+' m')
    $('diamond').querySelector('svg').style.transform='rotate('+((offscreen?(diff>0?0:180):model.turn==='left'?180:model.turn==='right'?0:90)-45)+'deg)'
  }

  function objective(){
    const {job,run,errand,candidate,started,time}=session
    const goal=model.goal,touch=isTouch(),onFoot=!player.driving
    const gap=goal?dist(player,goal):0
    let prompt=''
    const filming=!!run?.motion
    const spot=nearby(),ready=spot&&(onFoot||Math.abs(car.speed)<=2.5)
    $('use').hidden=!ready
    if(ready&&$('use').dataset.label!==spot.title){
      $('use').dataset.label=spot.title
      $('use').innerHTML=icon(spot.icon)+spot.title+'<kbd>E</kbd>'
    }
    $('ticket').hidden=job!==null||!!errand||!!model.room||!!goal||!!spot||player.firstPerson
    if(!$('ticket').hidden){
      txt('eventName',candidate.title+' · '+candidate.npc.name)
      txt('eventPlace',candidate.npc.area+'  '+Math.round(dist(player,candidate.npc))+' m')
    }
    $('keys').hidden=player.driving&&player.firstPerson||filming||model.framing
    $('telemetry').hidden=onFoot||player.firstPerson||filming
    $('touch').classList.toggle('inactive',filming)
    doc.body.classList.toggle('inside',player.driving&&player.firstPerson)
    progressMeters(gap,filming)
    if(onFoot&&!errand&&!model.room&&dist(player,car)<4.8)prompt=touch?'点方向盘上车':'按 F 上车'
    if(goal){
      if(errand?.index===0){
        if(!model.searching){
          const angle=delta(Math.atan2(goal.x-player.x,player.z-goal.z),player.heading)
          prompt=Math.abs(angle)>.85?(angle>0?'向右转，回到阿泽身边 →':'← 向左转，回到阿泽身边'):'把耳机送还给阿泽'
        }
        else {
          const target=player.x<21&&gap>15?{x:26,z:player.z}:goal
          const angle=delta(Math.atan2(target.x-player.x,player.z-target.z),player.heading)
          prompt=Math.abs(angle)>.68?(angle>0?'向右转  →':'←  向左转'):gap<14?'留意长椅脚边的闪光':target===goal?'沿步道向前，留意信号强弱':'走到海边的步道上'
        }
      }
      else if(goal.kind==='photo'){
        if(model.framing){
          photoFrame()
          prompt=''
        }else prompt=player.driving&&gap<45?(touch?'停稳后点左侧下车':'停稳后按 F 下车'):goal.name
      }else if(model.guest?.phase==='thanks')prompt='小夏  ·  谢谢你陪我走到这里！'
      else if(goal.kind==='walk')prompt=player.driving?(touch?'点左侧下车，步行到东门':'按 F 下车，步行到东门'):'走到东门灯牌下'
      else if(filming)prompt=model.guest.phase==='boarding'?'小夏正在上车':'小夏  ·  谢谢，赶上开场了！'
      else if(onFoot&&job!==null&&dist(player,car)>=4.8)prompt='上车继续当前挑战'
      else if(model.turn==='stop'&&gap<75)prompt=(run||errand).park>0?'保持停车…':gap<30?'在黄圈内刹车停稳':goal.name
      else if(['left','right'].includes(model.turn)&&gap<95)prompt=gap<45&&Math.abs(car.speed)>21?(job===1?'先松油门 · 留意液面':'减速 · '+goal.name.slice(0,2)):gap>48?goal.name:''
      else if(!started&&job===0&&!onFoot&&player.firstPerson)prompt=touch?'按住油门出发':'按 W 出发，沿箭头过弯'
      else if(job===4&&gap<100&&model.turn==='straight')prompt=goal.name
    }
    if(run?.bend&&player.driving&&!filming&&!model.framing){
      const b=run.bend
      if(time>b.until||Math.abs(delta(b.heading,player.heading))<.42)run.bend=null
      else prompt=b.turn==='left'?'←  在这里左转':'在这里右转  →'
    }
    if(model.room){
      const p=model.room.action
      const offset=delta(Math.atan2(p.x-player.x,player.z-p.z),player.heading)
      const direction=Math.abs(offset)>.79?(offset>0?'向右转，':'向左转，'):'向前'
      prompt=direction+'走到'+placeDetails[model.room.id][3]+' · 点左上角离开'
    }
    if(spot&&!ready)prompt='停稳后可'+spot.title
    if(missionPrompt!==prompt){missionPrompt=prompt;txt('prompt',prompt)}
    waypoint(goal,gap,touch,filming)
  }

  function hud(){
    const {time,noteEnd,job,errand,run,elapsed}=session
    if(model.outing?.id==='gulls')bay.birdHUD(model.outing)
    if(model.handover||model.outing)return
    if(time>noteEnd)txt('notice','')
    if(!model.room&&session.radarTime<=time){
      session.radarTime=time+.062
      drawMap($('mini'),mapState())
      const area=district(player)
      if(lastArea!==area){lastArea=area;txt('area',area)}
    }
    const j=jobs[job]
    if(j?.time||errand){
      const remain=Math.max(0,Math.ceil(errand?errand.limit-errand.clock:j.time-elapsed))
      txt('clocktext',pad(Math.floor(remain/60))+':'+pad(remain%60))
      $('timer').style.color=remain<=10?'#ff8173':''
    }
    const speed=Math.round(Math.abs(car.speed)*3.6)
    const str=String(speed).padStart(3,'0')
    if(str!==speedText){
      speedText=str;$('speed').innerHTML='<span>'+str.slice(0,3-String(speed).length)+'</span>'+speed
    }
    txt('gear',car.speed<-.1?'R':speed<1?'N':String(Math.min(6,1+Math.floor(speed/28))))
    $('energy').style.width=car.energy+'%'
    cockpit(run?.motion?{player:{driving:false},car}:model,time)
    objective()
    bay.activityHUD()
    const walk=!player.driving&&!model.room&&!model.framing&&!run?.motion&&!model.outing&&!model.handover
    const {ride,duel}=street
    const target=walk&&outside()?street.targetHUD():null
    streetUI.update({walk,active:duel.active,busy:ride.busy,duel,target,
       progress:street.progress,temporary:trafficNames[car.tempStyle],intro:street.intro})
  }

  return {updateQuest,controlHints,hud}
}
