import {bayView} from './bookView.js'
import {gullFrame} from './gull.js'
import {createPacer} from './pacer.js'
import {nextCar,settlePace,snapWings,wingTitle,createTrial,pairs} from './baybook.js'
import {streetSession,trafficNames} from './street.js'
import {createStreetUI} from './streetUI.js'
import {photoAlbum} from './album.js'
import {locator,subjects,composition,stops,stamp,vinylTip} from './coast.js'
import {simulation} from './simulation.js'
import {enterInterior,exitInterior,planEncounter,startOnFoot,advanceEncounter,planHandover} from './visits.js'
import {talkPanel} from './talk.js'
import {playKiosk} from './kiosk.js'
import {makePostcard} from './postcard.js'
import {places} from './district.js'
import {fleet,weatherNames,weatherOrder,wallet,switchVehicle,encounter} from './neighborhood.js'
import {makeCockpit} from './cockpit.js'
import {completed,stars,kits,kitReady,ranks,paintLock,begin,chooseRoute,stress,settle,recordFrame,ghostFrame,direction,navigation} from './career.js'
import {makeWorld} from './world.js'
import {makeAudio} from './audio.js'
import {jobs,paints,tokens,spawn,clamp,dist,delta,overlaps,hitsSolid,drive,district,snap} from './game.js'
import {drawMap,atlasPoint} from './map.js'
import {canStand,findFootPoint} from './placement.js'

import {restoreProfile} from './profile.js'

const clock=simulation(),album=photoAlbum()
const $=id=>document.getElementById(id)
const icon=name=>'<svg><use href="#'+name+'"/></svg>'
const txt=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
const pad=n=>String(n).padStart(2,'0')
const isTouch=()=>getComputedStyle($('touch')).display!=='none'
const money=n=>'¥ '+n.toLocaleString('en-US')
const saveKey='afterglow-v1'
let saved
try{saved=JSON.parse(localStorage.getItem(saveKey)||'{}')}catch{}
const save=restoreProfile(saved)
let candidate=encounter([0,1,2].includes(save.nextResident)?save.nextResident:0),errand=null,signal=locator()
const cockpit=makeCockpit()
let run=null
const store=()=>{try{localStorage.setItem(saveKey,JSON.stringify(save))}catch{}}
const car={...spawn,vehicle:save.vehicle,wet:save.weather==="rain",kit:save.kit,width:2.04,length:4.68,speed:0,slip:0,steer:0,energy:100}
const player={...spawn,driving:true,firstPerson:false,speed:0}
const model={car,player,save,weather:save.weather,showcase:true,handover:null,room:null,eventNpc:null,searching:false,angle:0,pitch:0,goal:null,framing:false,braking:false}
const audio=makeAudio()
let street,streetUI
let world,job=null,stage=0,elapsed=0,started=false,lastHit=-10,mode='',time=0
let noteEnd=0,steerLook=0,resetLook=0,drag=null,prevTime=0,radarTime=0,dirty=true
let firstDrive=false,firstWalk=true,captured='',speedText='',lastArea='',missionPrompt=''
let input=new Set(),held=new Map()
const down=(...keys)=>keys.some(k=>input.has(k)||[...held.values()].includes(k))
function release(){
 street?.resetInput();streetUI?.reset()
 input.clear();held.clear();drag=null
 document.querySelectorAll('.held').forEach(b=>b.classList.remove('held'))
}
function notify(message,life=2.25){
 txt('notice',message);noteEnd=time+life
}
function feedback(event){
 audio.play(event)
 if(['crash','win','checkpoint','pickup'].includes(event))navigator.vibrate?.(event==='crash'?55:18)
}
function changeSound(cycle=false){
 if(cycle)save.sound=(save.sound+1)%3
 audio.setMode(save.sound)
 $('sicon').setAttribute('href','#'+['silent','sound','music'][save.sound])
 if(cycle){store();notify(['静音','环境与引擎音效','湾区电台  ·  余晖 FM'][save.sound])}
}
function updateQuest(){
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
function alignCam(yaw){
 model.angle=yaw;model.pitch=steerLook=resetLook=0;drag=null
}
function exitFrame(){
 if(model.framing){model.framing=false;model.pitch=0}
 $('snap').hidden=$('lens').hidden=true
 $('hud').classList.remove('composing')
 if(world&&$('gas').textContent==='向上')controlHints()
}
function returnCar(){
 if(!street?.reset())return
 car.vehicle=save.vehicle;car.kit=save.kit
 world.reserveSpawn(car)
 applyCar()
 if(player.driving){syncPlayer();alignCam(car.heading)}
}
function teleport(pos){
 returnCar()
 Object.assign(car,pos,{reverseHold:0,speed:0,steer:0,slip:0,energy:100,boost:false,drift:false,exhausted:false})
 player.driving=true;player.firstPerson=firstDrive
 syncPlayer();exitFrame();alignCam(car.heading);controlHints()
}
function syncPlayer(){
 player.x=car.x;player.z=car.z;player.heading=car.heading;player.speed=car.speed
}
function setTarget(){
 model.goal=run?.points[stage]||null
 const prev=stage===0?jobs[job]?.start:run?.points[stage-1]
 model.turn=model.goal&&prev?direction(prev,model.goal,run.points[stage+1]):null
 radarTime=0
}
function startJob(index,intro=true){
 clearActivity();job=index
 const j=jobs[job]
 run=begin(index)
 model.ghost=null;model.guest=job===3?{phase:'waiting',x:-251.8,z:206,heading:Math.PI/2,progress:0,speed:0}:null
 world.reserveSpawn(j.start)
 setTarget();teleport(j.start)
 if(job===0||job===4)recordFrame(run,car,0)
 txt('notice','');updateQuest();resume()
 if(intro)notify(job===3?'小夏  ·  我在路边挥灯，别开过啦！':j.brief,3.5)
}
function outside(){
 return !running&&!trial.active&&!model.showcase&&!model.room&&!errand&&job===null&&!model.framing&&!model.outing&&!model.handover
}
function streets(){
 open('streets',header('FREE ROAM　 /　 STREET','街头互动')+
 '<div class="street-choices">'+
 '<button data-act="try-car"><span>'+icon('wheel')+'便利店抢车</span><b>鹏城便利　/　出租车</b><p>站在驾驶门旁，长按「抢车」。下车后可再开，召车会换回自己的车。</p></button>'+
 '<button data-act="try-duel"><span>'+icon('walk')+'海边对峙</span><b>深圳湾步道　/　一对一</b><p>面向路人，长按「对峙」。出拳、格挡或闪避，后退可以离开。</p></button></div>'+
 '<p class="fine">'+(isTouch()?'左手推摇杆移动，右手拖动画面转向。长按时松手可取消。':'长按 F 抢车，长按 G 对峙。J 出拳，K 格挡，空格闪避，Q 离开。')+'</p>'+
 row(btn('resume',model.showcase?'返回首页':'返回'),btn('roam','自由漫游',true)))
}
function tryStreet(kind){
 free()
 const base={x:3,z:130,heading:0}
 teleport(base);world.reserveSpawn(car)
 const spot=street.begin(kind)
 if(!spot){notify('附近有些拥挤，换个位置再试');return}
 Object.assign(player,spot,{driving:false,speed:0,firstPerson:false})
 alignCam(spot.heading);controlHints();updateQuest()
 txt('notice','')
}
function streetInput(pressed,kind){
 if(!pressed){street?.hold(false);return false}
 return !mode&&outside()&&street.hold(true,kind)
}
function streetPulse(name){
 if(mode||!street.duel.active)return
 street.pulse(name)
 if(!street.duel.active){alignCam(player.heading);release()}
}
function free(target=null){
 clearActivity();model.goal=target
 updateQuest();controlHints();resume()
 notify(target?'已设置导航点':candidate.index?'点左上角探索街区，或打开地图找市民':'前方有街头邂逅 · 点击左上角探索街区',2.1)
}
function walkGuest(phase){
 const g=model.guest
 const side=Math.cos(car.heading)>0?-1:1
 const door={x:car.x+side*Math.cos(car.heading)*1.45,z:car.z+side*Math.sin(car.heading)*1.45}
 const entering=phase==='boarding'
 const from=entering?{x:g.x,z:g.z}:door,to=entering?door:{x:-13,z:-120}
 const length=dist(from,to)
 run.motion={from,to,age:0,duration:clamp(length/3.8+.42,1.6,3.8)}
 Object.assign(g,from,{heading:Math.atan2(to.x-from.x,from.z-to.z),phase,progress:0,speed:0})
 release();car.speed=car.steer=car.slip=0;syncPlayer()
 txt('notice','');feedback('door')
}
function advanceGuest(dt){
 const m=run.motion,g=model.guest
 m.age+=dt
 g.progress=clamp(m.age/m.duration,0,1)
 if(g.phase==='thanks'){
   g.heading=m.heading+delta(1.94,m.heading)*Math.min(1,g.progress*3)
   if(g.progress>=1){run.motion=null;pass()}
   return
 }
 const f=clamp((g.progress-.08)/.8,0,1)
 g.x=m.from.x+(m.to.x-m.from.x)*f;g.z=m.from.z+(m.to.z-m.from.z)*f
 g.speed=f>0&&f<1?dist(m.from,m.to)/(.8*m.duration):0
 if(g.progress<1)return
 release();run.motion=null
 if(g.phase==='boarding'){
   g.phase='riding'
   chooseTrip()
 }else{
   feedback('crowd')
   if(run.choice==='live'){
     g.phase='escort';g.heading=-Math.PI/2;g.speed=0
     pass();notify('小夏  ·  一起走到灯牌下面吧！',3)
   }else endJob(true)
 }
}
function chooseTrip(){
 const pathButton=(id,title,desc,perk,d)=>'<button class="trip" data-act="trip-'+id+'"><svg viewBox="0 0 114 76"><path class="streets" d="M6 8H108M6 23H108M6 44H108M6 66H108M14 3V73M50 3V73M94 3V73"/><path class="trace" d="'+d+'"/><circle cx="14" cy="66" r="3"/><circle cx="94" cy="16" r="4"/></svg><span><strong>'+title+'</strong><small>'+desc+'</small><em>'+perk+'</em>'+(save.records['3-'+id]?'<small>最佳 '+save.records['3-'+id].toFixed(1)+' 秒</small>':'')+'</span></button>'
 open('trip','<header><div><small>海风 LIVE　 /　 春茧东门</small><h1>赶上今晚的安可</h1></div><b class="remaining">余 '+Math.ceil(100-elapsed)+' 秒</b></header>'+
 '<p>小夏把灯棒收进背包。“走海边快一点。要是时间够，能陪我走到检票口吗？”</p>'+
 '<div class="trips">'+pathButton('coast','滨海直达','2 个弯 · 东门下车','用时 43 秒内可获 S','M14 66V44H94V16')+
 pathButton('live','绕行护送','4 个弯 · 下车同行',save.escort?'用时 65 秒内可获 S':'首次护送额外 +¥400','M14 66V23H50V8H94V16')+'</div>'+
 '<p class="fine">选路期间计时暂停。平稳驾驶，照顾乘客的感受。</p>')
}
function swap(){
 if(model.room)return leaveRoom()
 if(errand){notify(errand.index?'请驾车完成这趟委托':'请步行寻找耳机');return}
 if(model.framing){cancelPhoto();return}
 if(job===3&&stage>0&&model.goal.kind!=='walk'){notify('先送小夏到春茧东门');return}
 if(player.driving){
  if(Math.abs(car.speed)>2.65){notify('车速过快，请先刹车');return}
  const s=Math.sin(car.heading),c=Math.cos(car.heading)
  const doors=[[1.8,0],[-1.8,0],[0,3.1],[0,-3.1]]
  if(model.goal?.kind==='walk'&&c>0)[doors[0],doors[1]]=[doors[1],doors[0]]
  const point=doors.map(([l,d])=>({x:car.x+l*c+d*s,z:car.z+l*s-d*c})).find(p=>canStand(p.x,p.z,car,blocked,.05))
  if(!point){notify('车门被挡住，换个位置停车');return}
  Object.assign(car,{speed:0,steer:0,boost:false,drift:false})
  Object.assign(player,point,{driving:false,speed:0,heading:car.heading,firstPerson:firstWalk})
  const escort=model.goal?.kind==='walk'
  if(escort)player.heading=Math.atan2(model.goal.x-player.x,player.z-model.goal.z)
  alignCam(player.heading)
  notify(escort?'小夏  ·  看，门口就是演唱会！':firstWalk?'拖动画面环顾四周 · 可切换视角':'已下车')
 }else{
  if(outside()&&street.ride.target){notify('长按抢车 · 松开取消');return}
  if(dist(player,car)>4.8){notify('靠近车辆上车 · 菜单可以召车');return}
  exitFrame();player.driving=true;player.firstPerson=firstDrive;alignCam(car.heading);syncPlayer()
  notify('已上车')
 }
 controlHints();feedback('door')
}
function recover(){
 if(model.room)return
 if(street.ride.vehicle){
  const at={...snap(player),heading:player.heading}
  returnCar()
  world.reserveSpawn(at);teleport(at)
  resume();notify('已归还临时车辆 · '+fleet[save.vehicle].name+' 已召回')
  return
 }
 if(errand?.index===0){resume();notify(errand.step?'找到阿泽，送还耳机':errand.guide);return}
 if(model.goal?.kind==='walk'){resume();notify('沿步道走到东门即可');return}
 if(model.framing)cancelPhoto()
 const p=snap(player)
 const heading=Math.atan2((model.goal?.x??p.x)-p.x,-((model.goal?.z??p.z-1)-p.z))
 const card=Math.round(heading/(Math.PI/2))*Math.PI/2
 let best
 for(const n of [0,5,-5,10,-10,16,-16,22,-22]){
   const axis=[-360,-240,-120,0].includes(p.x)
   const q=axis?{x:p.x,z:clamp(p.z+n,-299,299)}:{x:clamp(p.x+n,-359,0),z:p.z}
   if(!blocked(q.x,q.z,2.5)){best=q;break}
 }
 if(!best){resume();notify('附近车流密集，请稍后再试');return}
 const energy=car.energy,exhausted=car.exhausted
 teleport({...best,heading:card})
 if(errand){errand.clock+=5;errand.park=0}
 if(run&&started){
   Object.assign(car,{energy,exhausted});run.rescues++;run.park=0
   if(jobs[job].time)elapsed+=5
 }
 resume()
 notify(errand?'已返回道路 · 脱困 +5 秒':run&&started?(jobs[job].time?'脱困 +5 秒 · 本局不计纪录':'已召车 · 本局扣 12 分'):'已回到最近的道路')
}
const header=(tag,title)=>'<header><div><small>'+tag+'</small><h1>'+title+'</h1></div><button class="round" data-act="resume" aria-label="关闭">'+icon('cross')+'</button></header>'
const btn=(action,title,main=false)=>'<button data-act="'+action+'" class="'+(main?'primary':'')+'">'+title+'</button>'
const row=(...items)=>'<div class="buttons">'+items.join('')+'</div>'
function open(name,html){
 model.speaker=name==='chat'?candidate.npc:null
 if(model.speaker){chatTime=time;nextChat=0}
 mode=name;release();dirty=true
 $('overlay').hidden=false;$('panel').innerHTML=html;$('panel').scrollTop=0
 audio.update({paused:true,driving:player.driving,speed:0})
}
function resume(){
 model.speaker=null
 if(model.showcase){title();return}
 mode='';release();dirty=true;$('overlay').hidden=true;prevTime=performance.now();radarTime=0
}
function menu(){
 if(running||trial.active)return specialMenu()
 if(street?.ride.busy||street?.duel.active){
   open('menu',header('STREET　 /　 PAUSED',street.ride.busy?'上车中':'街头对峙')+
    row(btn('resume','继续',true),btn('stop-street',street.ride.busy?'取消上车':'离开对峙'),btn('title','主界面')))
   return
 }
 if(model.showcase)return title()
 if(model.room){
   open('menu',header('SHENZHEN BAY',building(model.room.id).name)+'<p>'+placeDetails[model.room.id][1]+'</p>'+row(btn('resume','继续',true),btn('leave','回到街头'),btn('title','主界面')))
   return
 }
 if(run?.motion){
   open('menu',header('海风 LIVE','今晚的安可')+row(btn('resume','继续',true),btn('retry','重新挑战'),btn('free','自由漫游')))
   return
 }
 const active=jobs[job]||errand
 open('menu',header('SHENZHEN   /   AFTERGLOW　·　0.8','鹏城余晖')+
 '<p class="hint">'+(active?'<strong>'+active.title+'</strong>　'+(errand?.guide||active.brief):street.ride.vehicle?'正在驾驶临时车辆。召回自车、快速移动车辆或接单后会恢复自有车。':'靠近停稳的驾驶门或面向路人，长按可触发街头互动。')+'</p>'+
 row(btn('resume',icon('play')+'继续',true),btn('explore','街区'),btn('jobs','委托'),btn('map','地图'),btn('garage','车库'))+
 row(active?btn('retry','重新挑战'):'',active?btn('free','放弃挑战'):'',btn('recover',street.ride.vehicle?'召回自车':player.driving?'车辆脱困':'召车并上车'),btn('help','操作指南'),btn('title','主界面'))+
 row(!active?btn('streets','街头互动'):'',btn('album','我的影集'),!active?btn('journal','海湾手记'):'',!active&&save.rainStory==='unlocked'?btn('postcard',icon('view')+'拍明信片'):'')+
 '<p style="margin-top:18px">委托 '+completed(save)+' / 5　·　邂逅 '+save.streetCount+' 次　·　唱片 '+save.collected.length+' / 6　·　'+money(wallet(save))+'</p>')
}
function listJobs(){
 open('jobs',header('SHENZHEN BAY   /   '+completed(save)+' OF 05','城市委托')+
 '<div class="jobs">'+jobs.map((j,i)=>{
 const rank=save.grades[i],best=save.records[i]
 const rides=['coast','live'].filter(k=>save.records['3-'+k]).length
 const status=rank===undefined?money(j.reward):ranks[rank]+'  '+(i===3?rides+' / 2':Number.isFinite(best)?best.toFixed(1)+'s':'已完成')
 return '<button data-act="job-'+i+'" class="job '+(job===i?'current':'')+'"><b>'+pad(i+1)+'</b><div>'+j.title+'　<small>'+j.type+(j.time?' · '+j.time+' 秒':'')+'</small><p>'+j.brief+'</p></div><span>'+status+'</span></button>'
 }).join('')+'</div><p class="fine">从路线起点出发。首次完成、提高评级和刷新用时可获得奖金。</p>'+row(btn('free','自由漫游'),btn('menu','返回菜单')))
}
function garage(){
 if(street.ride.vehicle){
  open('garage',header('BAY MOTORS','正在使用临时车辆')+
    '<p>临时车辆不能入库或改装。归还后可选择自有车辆、改色和调整操控。</p>'+
    row(btn('resume','继续使用'),btn('return-garage','归还并打开车库',true)))
  return
 }
 open('garage',header('GARAGE   /   余额 '+money(wallet(save)),'湾区车坊')+
 '<div class="cars">'+fleet.map((v,i)=>'<button class="'+(save.vehicle===i?'selected':'')+'" data-act="auto-'+i+'">'+carArt(i)+v.name+'<small>'+v.detail+'</small><i>'+(save.vehicle===i?'驾驶中':save.owned.includes(i)?'换车':money(v.cost))+'</i></button>').join('')+'</div>'+
 '<p>累计收入 '+money(save.credits)+'　·　A 级及以上 '+stars(save)+' 项　·　唱片 '+save.collected.length+' / 6</p>'+
 '<h2>驾驶调校</h2><div class="tuning">'+kits.map(([name,desc],i)=>{
 const lock=!kitReady(save,i)
 return '<button class="'+(save.kit===i?'selected':'')+'" data-act="kit-'+i+'" '+(lock?'disabled':'')+'>'+name+'<small>'+(lock?(i===1?'完成任意委托':'两项达到 A 级'):desc)+'</small></button>'
 }).join('')+'</div><h2>车身涂装</h2><div class="paints">'+paints.map(([name,color],i)=>{
 const lock=paintLock(save,i)
 if(!i){name="原厂色";color=fleet[save.vehicle].color}
 return '<button class="'+(save.paint===i?'selected':'')+'" data-act="paint-'+i+'" '+(lock?'disabled':'')+'><i class="swatch" style="background:#'+color.toString(16).padStart(6,'0')+'"></i>'+name+(lock?'<small>'+lock+'</small>':'')+'</button>'
 }).join('')+'</div>'+row(btn('menu','返回菜单'),btn('resume',model.room?'回到车坊':model.showcase?'主界面':'返回街头',true)))
}
function help(){
 open('help',header('CONTROLS','操作指南')+
 '<p>海湾手记里，沿海跟跑时向前推摇杆或按 W，跟在领跑员身后。海鸥展翅时点抓拍或按空格，按 Esc 可跳过。<br><br>自由漫游中，面向停稳的车靠近驾驶门，长按 F 抢车。面向普通行人长按 G 对峙。J 出拳、K 格挡、空格闪避、Q 离开。手机用摇杆移动，拖动画面转向，长按屏幕动作键开始。<br><br>电脑使用 WASD 或方向键移动。按住 S 刹车，停稳后继续按可倒车。空格手刹过弯，Shift 加速或奔跑，H 鸣笛。<br><br>按 E 与市民互动或进店，按 F 上下车或离开室内，V 切换第一或第三人称，拖动画面看向四周。按 M 查看地图，J 选任务，N 切换电台与音效，R 脱困或召车，Esc 暂停。<br><br>手机建议横屏。左手转向，右手控制油门与刹车，按住闪电加速。点小地图设置导航，点左上角查看街区或当前挑战。<br><br>摄影委托需要下车并走进光圈。拖动构图，居中或左右三分都可得高分。点拍摄或按 E，按 V 退出。确认的照片可在「我的影集」查看。<br><br>停车需在黄圈内停稳 0.6 秒。计时中脱困加 5 秒，不记录最快成绩。竞速和环线完成后可挑战自己的车影。</p>'+row(btn('menu','返回菜单'),btn('resume','继续',true)))
}
function mapState(){
 return {player,car,angle:model.angle,collected:save.collected,target:model.searching?null:model.goal,path:model.path,locations:locations(),vehicles:world.vehicles}
}
function atlas(){
 open('map',header('SHENZHEN BAY','深圳湾地图')+'<canvas width="1040" height="1400" id="atlas"></canvas><p>点设施或市民查看详情，点道路设置导航。粉色圆点是唱片。</p>'+row(btn('menu','返回菜单'),btn('resume','继续',true)))
 const el=$('atlas')
 drawMap(el,mapState(),true)
 el.onclick=e=>{
   const p=atlasPoint(el,e.clientX,e.clientY)
   if(p.x< -387||p.x>40||Math.abs(p.z)>320)return
   let q=snap(p)
   if(p.x>10)q={x:26,z:clamp(p.z,-300,300)}
   const record=tokens.find((o,i)=>!save.collected.includes(i)&&dist(p,o)<16)
   const spot=locations().find(o=>dist(p,o)<15&&(!record||dist(p,o)<dist(p,record)))
   if(spot){visit(spot.id);return}
   if(record)q={x:record.x,z:record.z}
   const go=()=>free({...q,kind:'waypoint',name:district(q)})
   if(job!==null&&started||errand){
     open('route',header('NAVIGATION','结束当前挑战？')+'<p>前往'+district(q)+'会退出本次任务，已获得的奖金和纪录将保留。</p>'+row(btn('map','返回地图'),btn('guide','开始导航',true)))
     document.querySelector('[data-act=guide]').onclick=go
   }else go()
 }
}
function endJob(success,reason=''){
 const j=jobs[job],index=job
 Object.assign(car,{speed:0,boost:false,drift:false,steer:0,slip:0})
 if(player.driving)syncPlayer()
 exitFrame()
 let result='<p>'+reason+'</p>'
 if(success){
   const oldKits=kits.map((k,i)=>kitReady(save,i)),oldPaints=paints.map((p,i)=>!paintLock(save,i))
   const r=settle(save,run,elapsed)
   const unlocks=[...kits.filter((k,i)=>!oldKits[i]&&kitReady(save,i)).map(k=>k[0]+'调校'),
     ...paints.filter((p,i)=>!oldPaints[i]&&!paintLock(save,i)).map(p=>p[0]+'车漆')]
   store()
   const metrics=['碰撞 '+run.crashes+' 次','咖啡剩余 '+Math.ceil(run.comfort)+'%','两张照片平均 '+r.points+' 分',
     (run.choice==='live'?'全程护送':'滨海直达')+' · 好感 '+Math.ceil(run.comfort)+'%','漂移 '+Math.floor(run.drift)+' 米']
   const target=['少碰撞，切弯前先减速','入弯前松油门，保留更多咖啡','试试左、右三分构图',
     run.choice==='coast'?'试试绕行护送，陪小夏走到东门':'尽量平稳地完成护送','手刹过弯，累计漂移 45 米']
   const tip=r.grade===3?(index===0||index===4?'再跑一次，挑战自己的最佳车影。':'已获最高评级，去探索下一段旅程。'):
     (j.time?'S 级目标 '+run.par+' 秒内 · ':'S 级目标 92 分 · ')+target[index]
   const mark=run.rescues?'使用脱困，本局不计纪录':r.newRecord?'个人最佳':r.best?'最佳 '+r.best.toFixed(1)+' 秒':''
   result='<div class="report"><b>'+ranks[r.grade]+'</b><div><strong>'+j.title+' · '+r.points+' 分</strong><p>'+(j.time?elapsed.toFixed(1)+' 秒　':'')+metrics[index]+'</p><small>'+mark+'</small></div><span>+'+money(r.change)+'</span></div>'+
    '<p class="fine">'+(r.awards.map(([label,n])=>label+' +'+n).join('　')||'刷新纪录或提高评级可再获奖金。')+'</p>'+
    (unlocks.length?'<p class="new">解锁了 '+unlocks.join(' · ')+'</p>':'')+'<p>'+tip+'</p>'
 }
 if(success&&index===2){
   result+='<div class="shelf pair">'+run.pictures.map((p,i)=>'<button data-act="album"><img src="'+p.src+'" alt="'+p.title+'"><span>'+subjects[i].name+'　'+run.shots[i]+' 分 · 影集</span></button>').join('')+'</div>'
 }
 feedback(success?'win':'fail')
 job=null;model.goal=model.ghost=model.guest=model.turn=run=null;updateQuest()
 open('result',header(success?'MISSION COMPLETE':'TRY AGAIN',success?'委托完成':'挑战未完成')+result+
 row(success&&index<jobs.length-1?btn('job-'+(index+1),'下一项 · '+jobs[index+1].title,true):'',
 btn('job-'+index,'再来一次',!success),btn('jobs','全部任务'),btn('garage','车库'),btn('free','自由漫游')))
}
function pass(){
 const turn=model.turn
 if(++stage>=run.points.length){endJob(true);return}
 run.park=0;setTarget();exitFrame();updateQuest();feedback('checkpoint')
 if(turn==='left'||turn==='right'){
   const goal=model.goal
   run.bend={heading:Math.atan2(goal.x-player.x,player.z-goal.z),until:time+2.8,turn}
 }
 if(job===3&&stage===1)notify(run.choice==='coast'?'小夏  ·  沿海走吧，还能看会儿日落。':'小夏  ·  谢谢你陪我进场！',3)
 else if(job===2)notify('沿海滨步道向北走，可长按加速奔跑',3)
}
function accuracy(){
 const aim=model.goal.aim,{low,high}=subjects[stage]
 return composition([aim.y,high,low].map(y=>world.screenspace(aim,y)),innerWidth,innerHeight)
}
function shoot(){
 if(!model.framing||mode)return
 model.postcard=true
 try{
   world.render(0,time,true)
   const aim=accuracy(),subject=subjects[stage]
   if(!aim.ok){notify(aim.hint);return}
   if(world.obstructed(model.goal.aim,subject.high,subject.low)){
     notify('地标被挡住了 · 退出取景，换个位置试试');return
   }
   captured=makePostcard($('screen'),subject.name,weatherNames[model.weather])
   $('flash').classList.add('on');setTimeout(()=>$('flash').classList.remove('on'),420)
   feedback('camera')
   run.shots[stage]=aim.score
   run.pictures??=[]
   run.pictures[stage]={src:captured,title:subject.name+' · '+weatherNames[model.weather]}
   open('picture',header('海风来信   /   '+pad(stage+1)+'　'+aim.name,subject.name+'  ·  '+aim.score+' 分')+'<img class="shot" alt="'+subject.name+' 游戏实拍" src="'+captured+'"><a href="'+captured+'" download="深圳湾-'+subject.name+'.jpg">保存明信片</a>'+row(btn('resume','重拍'),btn('accept','收入影集并继续',true)))
 }finally{model.postcard=false}
}
function framePhoto(){
 const aim=model.goal.aim
 player.firstPerson=true;player.speed=0
 const yaw=Math.atan2(aim.x-player.x,player.z-aim.z)
 const pitch=Math.atan2(aim.y-1.64,dist(player,aim))
 run.aim={yaw,pitch}
 player.heading=yaw+(stage?-1:1)*Math.min(.31,.38*innerWidth/innerHeight)
 alignCam(player.heading);model.pitch=pitch-.10
 model.framing=true;$('snap').hidden=$('lens').hidden=false
 $('hud').classList.add('composing')
 txt('brake','向下');txt('gas','向上')
 $('swap').innerHTML=icon('cross')
 txt('notice','')
}
function adjustPhoto(dx,dy){
 const {yaw,pitch}=run.aim
 model.angle=player.heading=yaw+clamp(delta(player.heading+dx,yaw),-.66,.66)
 model.pitch=pitch+clamp(model.pitch+dy-pitch,-.35,.35)
}

function cancelPhoto(){
 exitFrame()
 if(model.goal){
   const goal=model.goal
   const point=findFootPoint({x:goal.x-4.15,z:goal.z,heading:player.heading},car,blocked,p=>dist(p,goal)>3.6)
   if(point)Object.assign(player,point)
 }
 player.firstPerson=firstWalk;alignCam(player.heading);release()
 notify('已退出取景 · 走回光圈可重拍')
}
const placeDetails={
 shop:['三轮收银兼职','走到收银台，记住顾客的购物清单，按顺序选货。每班最多赚 ¥360。','开始收银','收银台'],
 garage:['换车与改色','走到工位，用街头委托或兼职赚的奖金购车，也可以调整操控和车漆。','打开车库','车坊工位'],
 home:['休息与回顾','走到沙发休息，选择下一次出门的天气，查看探索进度。','坐下休息','沙发']
}
const building=id=>places.find(p=>p.id===id)
const contact=()=>({...candidate.npc,id:'npc'})
const locations=()=>job===null&&!errand?[...places,contact()]:places
function weatherButtons(){
 return '<div class="weather">'+weatherOrder.map(w=>'<button data-act="sky-'+w+'" aria-pressed="'+(model.weather===w)+'">'+icon(w)+weatherNames[w]+'</button>').join('')+'</div>'
}
function setWeather(w){
 if(!weatherOrder.includes(w))return
 model.weather=save.weather=w;car.wet=w==='rain'
 $('skySwitch').innerHTML=weatherButtons()
 $('forecast').innerHTML=icon(w)+weatherNames[w]
 dirty=true
}
function applyCar(){
 car.vehicle=save.vehicle
 world.paint(save.paint?paints[save.paint][1]:undefined)
 txt('carLabel',fleet[save.vehicle].name)
 dirty=true
}
function title(){
 clearActivity()
 model.showcase=true;mode='title';release()
 world.reserveSpawn(spawn);teleport(spawn)
 $('hud').hidden=true;$('welcome').hidden=false;$('overlay').hidden=true
 $('panel').replaceChildren();$('hud').classList.remove('room')
 document.body.classList.remove('inside')
 cockpit({player:{driving:false},car},time)
 txt('notice','');dirty=true
 audio.update({paused:true,driving:false,speed:0})
}
function clearActivity(){
 if(trial.stop())applyCar()
 running=pacing=false;pace.cancel()
 birdPhoto=null;$('birdCam').hidden=true
 street?.releasePartner();street?.duel.cancel()
 model.speaker=null;clock.reset()
 txt('notice','')
 model.outing=model.handover=null;$('returnCase').hidden=true
 if(model.room)leaveRoom()
 model.showcase=false;$('welcome').hidden=true;$('hud').hidden=false
 if(errand&&candidate===errand)candidate=encounter(errand.index)
 errand=null;job=run=model.ghost=model.guest=model.turn=model.goal=null
 model.searching=false;model.eventNpc=null
 stage=elapsed=0;started=false;lastHit=-10;radarTime=0
 exitFrame()
}
function explore(){
 const p=candidate.npc
 // All v0.3 players who finished an encounter have already met the runner.
 const sideStory=save.streetCount>0&&save.rainStory!=='unlocked'&&job===null&&!errand
 open('explore',header('SHENZHEN  /  '+save.visits.length+' OF 03','街区地图')+
 '<button class="contact" data-act="visit-npc">'+icon('talk')+'<span><b>'+candidate.title+'</b><p>'+p.area+' · '+p.name+'　+'+money(candidate.reward)+'</p></span>'+icon('arrow')+'</button>'+
 (job===null&&!errand?'<button class="walklink" data-act="journal">'+icon('walk')+'海湾手记 <small>漫步 · 跟跑 · 抓拍</small><b>'+save.stamps.length+' / 3</b>'+icon('arrow')+'</button>':'')+
 (job===null&&!errand?'<button class="walklink streetlink" data-act="streets">'+icon('street')+'街头互动 <small>抢车 · 海边对峙</small><b>'+icon('arrow')+'</b></button>':'')+
 '<div class="places">'+places.map(o=>'<button data-act="visit-'+o.id+'">'+icon(o.id)+o.name+'<small>'+placeDetails[o.id][0]+'</small></button>').join('')+'</div>'+
 '<p class="fine">选个地点，自己导航或快速前往。停稳后点互动按钮，也可按 E。</p>'+
 row(btn('map','导航地图'),btn('jobs','城市委托'),btn('garage','我的车库'),btn('album','我的影集'))+
 (sideStory?row(btn('invitation','阿泽的邀请 · 雨前最后一单')):''))
}
function invitation(){
 open('invitation',header('阿泽  /  鹏城便利','雨前最后一单')+
 '<p class="hint">“对街那家便利店是我姐开的。要下雨了，店里忙不过来，能去搭把手吗？”</p>'+
 '<p>到收银台配对至少一单，再领工资。店员会送你一张深圳湾明信片，照片由你来拍。</p>'+
 row(btn('resume','继续散步'),btn('walk-shop','沿街导航'),btn('help-shop','快速到店门口',true)))
}
function rewardCard(amount){
 const tip=vinylTip(save,building('shop'))
 open('reward',header('雨前最后一单　/　+'+money(amount),'解锁湾区明信片')+
 '<p class="hint">“谢谢你帮忙！我弟刚跑到桥边，说雨里的湾区灯火，拍下来特别好看。”</p>'+
 '<p>自由漫游中调好视角，打开暂停菜单，选择「拍明信片」。也可以留在店里，稍后再去。</p>'+
 (tip?row(btn('vinyl','薄荷 S 还差 '+money(tip.short)+' · 去找'+tip.point.name+'  +¥200')):'')+
 row(btn('resume','留在店里'),btn('bay-rain','快速前往 · 雨夜海湾',true)))
}
function postcard(){
 if(job!==null||errand||model.room||model.showcase||save.rainStory!=='unlocked')return
 const area=district(player),light=weatherNames[model.weather]
 // Read the WebGL frame synchronously before the drawing buffer is cleared.
 model.postcard=true
 try{
   world.render(0,time,true)
   captured=makePostcard($('screen'),area,light)
 }finally{model.postcard=false}
 feedback('camera')
 open('postcard',header('SHENZHEN BAY   /   '+light,area+' · 明信片')+
   '<img class="shot" alt="游戏内拍摄的湾区明信片" src="'+captured+'">'+
   '<a href="'+captured+'" download="鹏城余晖-'+area+'-'+light+'.jpg">保存明信片</a>'+
   row(btn('resume','继续取景'),btn('keep','收入影集',true)))
}
// Waterfront sessions use the same movement, render and pause clocks as
// street events. Neither retry nor leaving an activity can pay a visit twice.
const pace=createPacer(),trial=createTrial(car)
const book=bayView({save,btn,header,row,carArt,icon})
const gulls=stops.find(p=>p.id==='gulls')
let running=false,birdPhoto=null
function journal(){
 if(errand||job!==null||model.room)return
 open('journal',book.journal())
}
function quickBird(light){
 if(errand||job!==null||model.room)return
 if(dist(player,gulls)>4.65||player.driving||model.showcase){
   routeStop(stops.indexOf(gulls),true)
   if(player.driving||dist(player,gulls)>4.65)return
 }else free()
 if(weatherOrder.includes(light)){setWeather(light);store()}
 beginStop(gulls)
}
function stopControls(){
 $('birdCam').hidden=true
 $('hud').hidden=false
 $('returnCase').hidden=true
}
function birdHUD(p){
 const f=gullFrame(p.age)
 txt('birdTip',f.hint)
 $('birdCam').dataset.light=f.quality
 $('birdLine').style.transform='scaleX('+clamp(p.age/4.5,0,1)+')'
}
function birdShoot(){
 const p=model.outing
 if(!p||p.id!=='gulls'||mode)return
 const light=model.weather
 let src
 try{
   model.postcard=true;world.render(0,time,true)
   src=makePostcard($('screen'),'海鸥栈道',weatherNames[light])
 }finally{model.postcard=false}
 const result=snapWings(save,p.age,light)
 const award=stamp(save,p.id)
 birdPhoto={src,title:wingTitle(light,result.quality),...result,light,award}
 if(award||result.fresh)store()
 model.outing=null;stopControls();updateQuest()
 feedback('camera')
 $('flash').classList.add('on');setTimeout(()=>$('flash').classList.remove('on'),330)
 showBird()
}
function showBird(){
 const {src,quality,fresh,paint,light,kept,award}=birdPhoto
 const next=weatherOrder.find(w=>!save.wingLights.includes(w)&&w!==light)
 const tips=quality==='early'?'早了一点，等鸟群展开翅膀。':quality==='late'?'海鸥飞远了，试试早一点按快门。':
   paint?'已解锁「'+paint+'」车漆，去车库换色。':!next?'四种天气已集齐，可以在影集对比不同光线。':fresh?'新天气已记录，换个光线再拍一张。':'已拍到展翅，试试其他天气。'
 open('wings',header('BAY PHOTO　 /　 '+weatherNames[light]+(award?'　·　纪念章 +¥'+award:''),quality==='perfect'?'展翅瞬间':'海鸥掠影')+
  '<div class="wing-result"><img class="shot" alt="本次抓拍" src="'+src+'"><div><p>'+tips+'</p>'+book.lights()+
  row(kept?btn('album','已收藏 · 看影集'):btn('bird-keep','收入影集',true),btn('bird-start','原地重拍'))+
  row(quality==='perfect'&&next?btn('bird-light-'+next,'拍'+weatherNames[next],true):btn('journal','海湾手记'),paint?btn('garage','车库'):btn('stroll','去集章'))+
  '<a download="鹏城余晖-海鸥栈道-'+weatherNames[light]+'.jpg" href="'+src+'">下载这张明信片</a></div></div>')
}
function paceInfo(){
 open('pacer',header('听风廊　 /　 海鸥栈道','沿海跟跑')+
  '<p class="hint">跟住黄衣领跑员，落后 1–5 米得同步分。30 秒内抵达栈道，获得 60 分就过关。'+(isTouch()?'向前推摇杆，暂时不用按闪电。':'按住 W 跟上，暂时不用冲刺。')+'</p>'+
  '<p class="fine">'+(save.paceBest?'普通最佳 '+save.paceBest+' 分':'首次完成 +¥120')+'　·　'+(Math.max(save.paceBest,save.paceRush)>=85?'已解锁柠檬黄':'85 分解锁柠檬黄车漆')+'</p>'+
  (save.paceBest?'<p class="fine">变速挑战'+(save.paceRush?' · 最佳 '+save.paceRush+' 分':'')+'　首尾两段用'+(isTouch()?'闪电':'Shift')+'间歇冲刺，中段放慢。</p>':'')+
  row(btn('journal','海湾手记'),btn('pace-start',save.paceBest?'普通跟跑':'去起点',!save.paceBest),save.paceBest?btn('pace-rush','变速挑战',true):''))
}
function startPace(advanced=false){
 if(advanced&&!save.paceBest)return
 const start=findFootPoint(pace.spawn,car,blocked)
 if(!start||dist(start,pace.spawn)>1.2){
   open('busy',header('海湾手记','起点暂时被挡住了')+row(btn('resume','返回'),btn('recover','召车到路上')));return
 }
 free()
 startOnFoot(model,{...start,heading:0});player.firstPerson=false
 alignCam(0);pace.reset()
 running=pace.start(player,advanced)
 controlHints();updateQuest();txt('notice','');feedback('event')
}
let pacing=false
function paceTick(dt,ctrl){
 walk(dt,ctrl)
 if(player.speed>.1)pacing=true
 if(!pacing)return
 const result=pace.step(dt,player)
 if(!result)return
 running=pacing=false
 const advanced=pace.advanced
 const {bonus,record,paint}=settlePace(save,result,advanced)
 if(record)store()
 updateQuest();feedback(result.ok?'win':'fail')
 open('run-end',header((advanced?'变速挑战':'沿海跟跑')+'　 /　 '+result.reason,result.score+' 分'+(record?' · 个人新高':''))+
  '<p class="hint">'+(result.ok?'听到海鸥了吗？就在前面。':advanced?'首尾两段间歇冲刺，中段放慢，保持 1–5 米。':'跟在领跑员身后 1–5 米，保持同一方向。')+
  (bonus?'　首次完成 +¥'+bonus:'')+(paint?'　已解锁「柠檬黄」':'')+'</p>'+
  row(btn('resume','回到步道'),result.ok&&!advanced?btn('pace-info','变速挑战'):btn(advanced?'pace-rush':'pace-start','再跑一次',!result.ok),result.ok?btn('bird-start','抓拍海鸥',true):btn('journal','海湾手记'))+
  book.progress())
}
function trialInfo(){
 if(save.owned.includes(1))return garage()
 open('trial-info',header('BAY MOTORS　 /　 45 秒','试驾薄荷 S')+
  '<p class="hint">从滨海大道出发，试试两厢车的转向。踩下油门或刹车开始计时。可随时结束，免费归还，不会自动扣款。</p>'+
  row(btn('resume','返回'),wallet(save)>=fleet[1].cost?btn('auto-1','查看购车'):'',btn('trial-start','免费试驾',true)))
}
function startTrial(){
 if(errand||job!==null||save.owned.includes(1))return
 free();returnCar();trial.start()
 world.reserveSpawn(spawn);teleport(spawn);world.paint(undefined,1)
 txt('notice','');updateQuest();feedback('door')
}
function endTrial(){
 if(!trial.stop())return
 applyCar();syncPlayer();alignCam(car.heading);updateQuest()
 const c=nextCar(save)
 open('trial-over',header('BAY MOTORS　 /　 已归还','试驾结束')+
  '<p class="hint">已换回'+fleet[save.vehicle].name+'，余额 '+money(wallet(save))+'。'+(c.short?'离薄荷 S 还差 '+money(c.short)+'。':'可以在车坊购买薄荷 S。')+'</p>'+
  row(btn('resume','继续驾驶'),btn('trial-start','再试一次'),c.short?btn('journal','海湾手记',true):btn('auto-1','查看购车',true)))
}
function specialMenu(){
 open('activity',header('海湾手记',running?'沿海跟跑':'薄荷 S 试驾')+row(btn('resume','继续',true),btn('end-activity',running?'结束跟跑':'归还试驾车'),btn('title','主界面')))
}
function activityHUD(){
 const visible=running||trial.active
 $('activity').hidden=!visible
 $('hud').classList.toggle('activity',visible)
 if(!visible)return
 txt('guideTitle',running?(pace.advanced?'变速 ':'跟跑 ')+pace.segment+'/3　同步 '+pace.score+' 分':'薄荷 S　免费试驾')
 txt('guideHint',running?(pacing?pace.hint:(isTouch()?'向前推摇杆起跑':'按 W 起跑')):trial.moving?'随时可归还 · 不扣款':'踩油门开始试驾')
 txt('guideTime',Math.ceil(running?pace.remaining:trial.time)+'s')
 $('guideBar').style.transform='scaleX('+(running?pace.progress:trial.time/45)+')'
}

function stroll(){
 if(errand||job!==null||model.room)return
 open('stroll',header('BAY WALK　 /　 '+save.stamps.length+' OF 03','海湾漫步')+
 '<p>沿海步行，收集三枚纪念章。首访 +¥80，集齐时最后一站 +¥220。</p>'+
 stops.map((p,i)=>'<div class="stop" style="--ink:'+p.color+'"><b>'+ (save.stamps.includes(p.id)?'✓':pad(i+1))+'</b><div><strong>'+p.name+'</strong><p>'+p.hint+'</p></div>'+btn('trail-'+i,'导航')+btn('near-'+i,'到附近')+'</div>').join('')+
 row(btn('journal','海湾手记'),btn('album','我的影集'),btn('roam','自由漫游')))
}
function routeStop(i,jump){
 const p=stops[i]
 if(!p||errand||job!==null||model.room)return
 let start
 if(jump){
   start=findFootPoint({x:28.1,z:p.z+2.4,heading:1.06},car,blocked)
   if(!start){routeStop(i,false);notify('步道临时被挡住，已开始导航');return}
 }
 free({...p,kind:'waypoint'})
 if(start){
   startOnFoot(model,start)
   alignCam(Math.atan2(p.x-start.x,start.z-p.z));controlHints()
 }
 notify('步行靠近'+p.name+' · '+p.action,2.6)
}
function beginStop(p){
 release();txt('notice','')
 if(p.id==='gulls'){$('birdCam').hidden=false;birdHUD({age:0})}
 model.goal=null;model.path=[]
 model.outing={...p,age:0}
 $('hud').hidden=true;$('returnCase').hidden=false
 feedback(p.id==='scope'?'camera':p.id==='chimes'?'windbell':'gulls')
}
function endStop(){
 const p=model.outing
 if(!p)return
 const award=stamp(save,p.id)
 if(award)store()
 model.outing=null;stopControls()
 const next=stops.findIndex(s=>!save.stamps.includes(s.id))
 updateQuest()
 if(award)feedback('pickup')
 open('stamp',header('海湾漫步　/　'+save.stamps.length+' OF 03',p.name)+
 '<p class="hint">'+(award?'获得纪念章　+'+money(award):'这枚纪念章已收藏')+(next<0?'　·　海湾漫步已集齐':'')+'</p>'+
 '<div class="seals">'+stops.map(s=>'<span class="'+(save.stamps.includes(s.id)?'done':'')+'">'+s.name+'</span>').join('')+'</div>'+
 book.progress('journal')+
 row(btn('resume','继续散步'),p.id==='gulls'?btn('bird-start','重拍海鸥'):'',btn('stroll','全部地点'),next<0?btn('job-2','拍摄海风来信',true):btn('trail-'+next,'走去'+stops[next].name,true)))
}
function gallery(){
 const indices=pairs(album.photos)
 const images=album.photos
 open('album',header('BAY ALBUM　/　'+images.length+' OF 12','我的影集')+
 '<p class="fine">'+(album.transient?'本次游玩暂存，请及时下载。':'此浏览器最多保留 12 张。选中照片可以下载或设为封面。')+'</p>'+
 (indices.length>=2?'<h2>展翅对照　/　'+indices.length+' 种天气</h2><div class="wing-pairs">'+indices.map(i=>'<button data-act="show-'+i+'"><img alt="展翅" src="'+album.photos[i].src+'">'+album.photos[i].title+'</button>').join('')+'</div><h2>全部明信片</h2>':'')+
 (images.length?'<div class="shelf">'+album.photos.map((p,i)=>'<button data-act="show-'+i+'"><img alt="'+p.title+'" src="'+p.src+'"><span>'+(i?'':'封面 · ')+p.title+'</span></button>').join('')+'</div>':'<p class="hint">完成「海风来信」，或把自由漫游中拍下的明信片收入影集。</p>')+
 row(btn('resume','返回'),!errand&&job===null&&!model.room?btn('job-2','去拍海风来信',true):''))
}
function photoView(i,confirm=false){
 const p=album.photos[i]
 if(!p)return gallery()
 open('album',header('BAY ALBUM　/　'+pad(i+1),p.title)+'<img class="shot" alt="'+p.title+'" src="'+p.src+'">'+
 '<a download="鹏城余晖-'+p.title+'.jpg" href="'+p.src+'">下载明信片</a>'+
 (confirm?row(btn('show-'+i,'取消'),btn('remove-'+i,'确认移出影集',true)):row(btn('album','影集'),btn('delete-'+i,'移出'),i?btn('cover-'+i,'设为封面',true):'')))
}
function visit(id){
 const npc=id==='npc',p=npc?contact():building(id)
 open('visit',header(npc?p.area+'  /  '+p.name:'SHENZHEN BAY  /  '+Math.round(dist(player,p))+' m',npc?candidate.title:p.name)+
 '<p class="hint">'+(npc?candidate.brief:placeDetails[id][1])+'</p>'+
 (job!==null||errand?'<p class="fine">前往这里会结束当前挑战。</p>':'')+
 row(btn('explore','返回街区'),btn('go-'+id,'导航前往'),btn('jump-'+id,'快速前往',true)))
}
function walkTo(p){
 const heading=Math.atan2(p.x-car.x,car.z-p.z)
 const x=p.x-2.4*Math.sin(heading),z=p.z+2.4*Math.cos(heading)
 const point=findFootPoint({x,z,heading},car,blocked)
 if(!point)return
 Object.assign(player,point,{heading,speed:0,firstPerson:true,driving:false})
 alignCam(heading);controlHints()
}
function travel(id,jump){
 const p=id==='npc'?contact():building(id)
 if(!jump){free({...p,kind:'waypoint'});notify('导航至'+p.name+' · 靠近后停稳互动');return}
 free()
 const spot={x:snap(p).x+Math.sign(p.x-snap(p).x)*5.5,z:p.z,heading:id==='npc'&&candidate.index!==0?Math.PI:0}
 world.reserveSpawn(spot);teleport(spot);walkTo(p)
 updateQuest();txt('notice','')
}
function enterRoom(id){
 if(enterInterior(model,id,world.room(id)))store()
 alignCam(0);updateQuest();controlHints();resume();feedback('chime');txt('notice','')
}
function leaveRoom(){
 if(!model.room)return
 const onFoot=exitInterior(model,building(model.room.id),blocked,firstWalk,firstDrive)
 alignCam(player.heading);updateQuest();controlHints();resume();feedback('door');txt('notice','')
 if(!onFoot)notify('门口被挡住，已回到车内')
}
function rest(){
 open('home',header('SHENZHEN BAY  /  '+fleet[save.vehicle].name,'深圳湾公寓')+
 '<p>到访 '+save.visits.length+' / 3 处　·　完成 '+save.streetCount+' 次邂逅　·　收集 '+save.collected.length+' / 6 张唱片</p>'+
 '<h2>休息到什么时候？</h2>'+weatherButtons()+'<p class="fine">选好时段后就可以出门了。雨夜行车记得提前减速。</p>'+row(btn('resume','起身'),btn('leave','出门',true)))
}
function nearby(){
 if(running||trial.active||job!==null||errand||model.framing)return null
 if(!model.room&&!player.driving){
   const site=stops.find(s=>dist(player,s)<4.65)
   if(pace.near(player)&&(!site||dist(player,pace.runner)<dist(player,site)))return {id:'pace',title:'加入沿海跟跑',icon:'walk'}
   if(site)return {id:'stop',site,title:site.action,icon:site.id==='scope'?'view':'loc'}
 }
 if(model.room){
   const r=model.room
   if(dist(player,r.action)<2.15)return {id:'action',title:placeDetails[r.id][2],icon:r.id}
   if(dist(player,r.exit)<1.18)return {id:'leave',title:'回到街头',icon:'walk'}
   return null
 }
 const p=locations().find(p=>dist(player,p)<(player.driving?13.8:5.4))
 if(!p)return null
 return {id:p.id,title:p.id==='npc'?'和'+p.name+'聊聊':'进入'+p.name,icon:p.id==='npc'?'talk':p.id}
}
function interact(){
 if(model.framing){shoot();return}
 const spot=nearby()
 if(!spot||mode)return
 if(player.driving&&Math.abs(car.speed)>2.5){notify('先刹车停稳',1);return}
 if(spot.id==='pace')return paceInfo()
 if(spot.id==='stop'){beginStop(spot.site);return}
 if(spot.id==='leave'){leaveRoom();return}
 if(spot.id==='action'){
   switch(model.room.id){
     case 'garage':garage();return
     case 'shop':
       open('kiosk','')
       playKiosk($('panel'),amount=>{
         const earned=amount>0&&save.rainStory==='helping'
         if(earned)save.rainStory='unlocked'
         save.credits+=amount;store();updateQuest();resume()
         if(amount){
           feedback('pickup')
           if(earned)rewardCard(amount)
           else notify('兼职收入  +'+money(amount))
         }
       });return
     case 'home':rest();return
   }
 }
 if(spot.id==='npc'){
   feedback('event')
   open('chat',talkPanel(candidate));return
 }
 enterRoom(spot.id)
}
function streetTarget(){
 const t=errand
 model.searching=t.index===0&&t.step===0
 model.eventNpc=t.index===0?t.npc:null
 model.goal=t.points[t.step]
 model.turn=direction(t.points[t.step-1]||player,model.goal,t.points[t.step+1])
 radarTime=0;updateQuest()
}
function takeErrand(){
 returnCar()
 const t=candidate,plan=planEncounter(t,car,blocked)
 if(!plan){resume();notify('步道被挡住，请挪车后再试');return}
 errand=t;lastHit=-10;signal=locator();model.pulse=0
 if(plan.driving){
   world.reserveSpawn(plan.spot);teleport(plan.spot)
 }else{
   startOnFoot(model,plan.spot);controlHints();alignCam(player.heading)
 }
 streetTarget();resume();feedback('event');notify(t.index?t.guide:'跟着信号走 · 越近闪得越快',2.2)
}
function tickStreet(dt,impact,wallTime=dt){
 const t=errand
 if(t.index===1&&impact>8&&!t.damage)notify('相机有磕碰 · 再重撞一次就会损坏')
 if(model.searching){
   if(signal.tick(dt,dist(player,model.goal)))audio.play('locator')
   model.pulse=signal.intensity
 }
 const result=advanceEncounter(t,model,dt,impact,wallTime)
 if(!result)return
 if(result.advance){
   streetTarget();feedback('checkpoint')
   if(t.index===0)notify('已拾取耳机 · 沿箭头送回给阿泽')
   return
 }
 if(!result.fail){
   store()
   candidate=encounter(save.nextResident)
 }else candidate=encounter(t.index)
 // The payout is already persisted. Playback and skipping share a single
 // transition and the timer cannot run out after the case is returned.
 if(!result.fail&&t.index===0){
    release()
    const npc=t.npc
    Object.assign(player,planHandover(player,car,npc,blocked))
    alignCam(player.heading)
    model.eventNpc=npc;model.goal=null;model.path=[]
    model.handover={npc,progress:0,result}
    $('hud').hidden=true;$('returnCase').hidden=false
    feedback('chime')
    return
 }
 finishStreet(t,result)
}
function finishStreet(t,result){
 feedback(result.fail?'fail':'win')
 Object.assign(car,{speed:0,slip:0,boost:false,drift:false})
 if(player.driving)syncPlayer()
 clearActivity();updateQuest()
 open('streetresult',header('街头邂逅  /  '+t.title,result.fail||['“还好有你，跑步又有音乐了！”','“相机收到了，辛苦啦！”','“好车手，下回再来试车！”'][t.index])+
 (result.fail?'<p>'+t.guide+'</p>':'<div class="money">+'+money(result.reward)+'</div><p>用时 '+t.clock.toFixed(1)+' 秒'+(result.bonus?'　·　含漂移奖励 ¥150':'')+'　·　余额 '+money(wallet(save))+'</p>')+
 (!result.fail?book.progress():'')+
 (!result.fail&&t.index===0&&save.rainStory!=='unlocked'?
   row(btn('resume','回到街头'),btn('visit-npc','下一站 · '+candidate.title),btn('invitation','雨前最后一单',true)):
   row(btn('resume','回到街头'),btn('garage','车库'),btn('visit-npc',result.fail?'再次挑战':'下一站 · '+candidate.title,true))))
}
function carArt(i){
 const path=['M6 38L8 26 44 22 74 9 105 9 129 20 152 26 158 37 154 42H8Z','M9 40V15L18 6H89L115 24 145 28 152 37 149 43H13Z','M4 38V17L13 5H94L118 20 151 23 156 39 151 43H10Z'][i]
 const windows=['M51 22L76 11H103L119 21Z','M18 11H86L106 24H18Z','M15 9H92L110 21H15Z'][i]
 return '<svg viewBox="0 0 162 60" style="stroke:none"><path fill="#'+fleet[i].color.toString(16)+'" d="'+path+'"/><path fill="#0a2133" d="'+windows+'"/><path stroke="#fbffff" stroke-width="3" d="M134 29h14"/><path stroke="#0e2134" stroke-width="4" d="M66 9v15"/>'+[36,121].map(x=>'<circle cx="'+x+'" cy="41" r="13" fill="#0c111f"/><circle cx="'+x+'" cy="41" r="7" fill="#9aafc4"/>').join('')+'</svg>'
}
function chooseCar(i,confirm=false){
 if(street.ride.vehicle)return garage()
 const v=fleet[i]
 if(!v)return
 if((job!==null&&started)||errand){notify('挑战结束后可换车');resume();return}
 if(!switchVehicle(save,i,confirm)){
   const lack=v.cost-wallet(save)
   open('purchase',header('BAY MOTORS  /  '+money(wallet(save)),v.name+' · '+v.type)+
   '<p>'+v.detail+'。切换车型时恢复原厂色，已解锁的涂装都能继续使用。</p><div class="money">'+money(v.cost)+'</div>'+
   (lack>0?'<p>还差 '+money(lack)+'。完成委托或去鹏城便利做兼职赚取奖金。</p>':'<p>使用游戏余额购入并立即换车？</p>')+
   row(btn('garage','返回车库'),i===1&&job===null&&!model.room?btn('trial-info','免费试驾'):'',lack>0?(model.room?btn('leave','回到街头',true):btn('visit-shop','去便利店',true)):btn('buy-'+i,'确认购入',true)))
   return
 }
 applyCar();store();updateQuest();feedback('chime');garage()
}
function command(act){
 if(mode==='kiosk')return
 if(running||trial.active){
   if(act==='end-activity'){
     if(trial.active)return endTrial()
     pace.cancel();running=pacing=false;updateQuest();resume();notify('已结束跟跑');return
   }
   if(!['menu','view','title','audio','resume'].includes(act))return
 }
 if(street?.ride.busy||street?.duel.active){
   if(act==='stop-street'){
    street.ride.cancel();street.duel.leave()
    release();alignCam(player.heading);resume();notify('已回到街头');return
   }
   if(!['menu','resume','audio','title'].includes(act)&&!(act==='view'&&street.duel.active))return
 }
 if(model.guest?.phase==='thanks'&&!mode&&act==='interact'){run.motion=null;pass();return}
 if(model.outing){
   if(act==='bird-shoot')return birdShoot()
   if(['skip','interact','menu'].includes(act))endStop()
   return
 }
 if(act.startsWith('bird-light-')&&mode==='wings')return quickBird(act.slice(11))
 if(act.startsWith('trail-')||act.startsWith('near-'))return routeStop(+act.split('-')[1],act.startsWith('near-'))
 if(mode==='album'){
   const [action,idx]=act.split('-'),i=Number(idx)
   if(action==='show'||action==='delete')return photoView(i,action==='delete')
   if(action==='cover'||action==='remove'){
     if(action==='remove')album.remove(i)
     else album.cover(i)
     return gallery()
   }
 }
 if(model.handover){
   if(['skip','interact','menu'].includes(act))finishStreet(errand,model.handover.result)
   return
 }
 if(act.startsWith('sky-')||act==='climate'){
   const w=act==='climate'?weatherOrder[(weatherOrder.indexOf(save.weather)+1)%4]:act.slice(4)
   setWeather(w);store()
   if(mode==='home')rest()
   else if(!mode)notify(w==='rain'?'雨夜 · 路面湿滑，提前减速':weatherNames[w],1.6)
   return
 }
 if(act==='leave')return leaveRoom()
 if(model.room&&['view','recover','map','jobs','explore'].includes(act))return
 if(act.startsWith('auto-'))return chooseCar(+act.slice(5))
 if(act.startsWith('buy-'))return chooseCar(+act.slice(4),true)
 if(act.startsWith('visit-'))return visit(act.slice(6))
 if(act.startsWith('jump-'))return travel(act.slice(5),true)
 if(act.startsWith('go-'))return travel(act.slice(3),false)
 if(act.startsWith('trip-')&&mode==='trip'){
   chooseRoute(run,act.slice(5));resume();pass();return
 }
 if(mode==='trip'||(run?.motion&&!['audio','menu','resume','retry','free'].includes(act)))return
 if(act.startsWith('kit-')){
   if(errand||job!==null&&started){resume();notify('挑战结束后可更改调校');return}
   const i=+act.slice(4)
   if(kitReady(save,i)){save.kit=car.kit=i;store();garage()}
   return
 }
 if(act.startsWith('job-'))return startJob(+act.slice(4))
 if(act.startsWith('paint-')){
   const n=+act.slice(6)
   if(!paintLock(save,n)){save.paint=n;store();applyCar();garage()}
   return
 }
 switch(act){
  case 'title':title();break
  case 'roam':free();break
  case 'journal':journal();break
  case 'bird-start':quickBird();break
  case 'bird-keep':
    if(mode==='wings'&&birdPhoto&&!birdPhoto.kept){
      album.add({title:birdPhoto.title,src:birdPhoto.src});birdPhoto.kept=true;showBird()
    }
    break
  case 'pace-info':paceInfo();break
  case 'pace-start':startPace();break
  case 'pace-rush':startPace(true);break
  case 'trial-info':trialInfo();break
  case 'trial-start':startTrial();break
  case 'streets':streets();break
  case 'try-duel':tryStreet('duel');break
  case 'try-car':tryStreet('car');break
  case 'return-garage':returnCar();garage();break
  case 'seaside':
    if(!['title','journal','stamp','run-end','streetresult'].includes(mode))return
    candidate=encounter(0)
    travel('npc',true)
    interact()
    break
  case 'explore':explore();break
  case 'invitation':invitation();break
  case 'walk-shop':case 'help-shop':
    save.rainStory='helping';store()
    travel('shop',act==='help-shop')
    notify('进入鹏城便利，去收银台帮忙配一单货',3)
    break
  case 'bay-rain':{
    free();setWeather('rain');store()
    const point=findFootPoint({x:31.7,z:-125,heading:.86},car,blocked)
    if(!point){notify('海滨步道被挡住，请稍后再试');break}
    Object.assign(player,point,{heading:.86,speed:0,driving:false,firstPerson:true})
    alignCam(player.heading);model.pitch=-.12;controlHints()
    notify('拖动画面取景 · 在暂停菜单拍明信片',4)
    break
  }
  case 'vinyl':{
    const tip=vinylTip(save,building('shop'))
    if(tip){free({...tip.point,vinyl:true,kind:'waypoint'});notify('找唱片 · 走近拾取  +¥200')}
    else resume()
    break
  }
  case 'stroll':stroll();break
  case 'keep':
    if(mode==='postcard')album.add({src:captured,title:district(player)+' · '+weatherNames[model.weather]})
    // fall through
  case 'album':{const page=mode;album.ready.then(()=>{if(page===mode)gallery()});break}
  case 'postcard':postcard();break
  case 'take':takeErrand();break
  case 'interact':interact();break
  case 'audio':changeSound(true);break
  case 'view':
    if(model.framing){cancelPhoto();break}
    player.firstPerson=!player.firstPerson
    if(player.driving)firstDrive=player.firstPerson
    else firstWalk=player.firstPerson
    alignCam(player.heading);notify(player.firstPerson?'第一人称':'第三人称',1.4);break
  case 'swap':swap();break
  case 'horn':if(player.driving)audio.play('horn');break
  case 'jobs':listJobs();break
  case 'map':atlas();break
  case 'help':help();break
  case 'menu':menu();break
  case 'garage':garage();break
  case 'resume':resume();break
  case 'free':free();break
  case 'recover':recover();break
  case 'retry':if(job!==null)startJob(job);else if(errand){candidate=encounter(errand.index);travel('npc',true);takeErrand()}break
  case 'shoot':shoot();break
  case 'accept':
    if(mode!=='picture')break
    album.add(run.pictures[stage]);resume();pass();break
 }
}
const keymap={KeyN:'audio',KeyF:'swap',KeyV:'view',KeyH:'horn',KeyM:'map',KeyJ:'jobs',KeyR:'recover',KeyE:'interact',Escape:'menu',KeyP:'menu'}
const keys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight']
function bind(){
 window.addEventListener('keydown',e=>{
   if(mode==='kiosk')return
   if(model.handover||model.outing){
     if(['KeyE','Space','Escape','Enter'].includes(e.code)&&!e.repeat){e.preventDefault();command(model.outing?.id==='gulls'&&e.code!=='Escape'?'bird-shoot':'skip')}
     return
   }
   if(mode==='title'&&e.code==='Enter'&&!e.target.closest('button')){e.preventDefault();audio.unlock();free();return}
   if(e.altKey||e.metaKey||e.ctrlKey)return
   if(!mode&&outside()){
    const action=({KeyJ:'punch',Space:'dodge',KeyQ:'leave',KeyK:'guard'})[e.code]
    if(street.duel.active&&action){
     e.preventDefault()
     if(!e.repeat){
      audio.unlock()
      if(action==='guard')input.add(e.code)
      else streetPulse(action)
     }
     return
    }
    if(['KeyF','KeyG'].includes(e.code)&&!e.repeat&&streetInput(true,e.code==='KeyF'?'car':'duel')){
     e.preventDefault();audio.unlock();return
    }
   }
   if(!keys.includes(e.code)&&!keymap[e.code])return
   e.preventDefault()
   if(e.repeat)return
   audio.unlock()
   if(mode==='title'){
     if(keys.includes(e.code))free()
     else if(['KeyM','KeyJ'].includes(e.code)){command(keymap[e.code]);return}
     else return
   }
   if(mode){
     if(mode==='trip')return
     if(['Escape','KeyP'].includes(e.code)||keymap[e.code]===mode)resume()
     return
   }
   if(keymap[e.code])command(keymap[e.code])
   else input.add(e.code)
 })
 window.addEventListener('keyup',e=>{
  input.delete(e.code)
  if(e.code==='KeyF'||e.code==='KeyG')streetInput(false)
 })
 document.addEventListener('click',e=>{
   const b=e.target.closest('[data-act]')
   if(b&&!b.disabled){b.blur();command(b.dataset.act)}
 })
 document.addEventListener('pointerdown',e=>{
   audio.unlock()
   if(mode||run?.motion||model.handover||model.outing||street.ride.busy)return
   const b=e.target.closest('[data-key]')
   if(b){
     e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('held')
     held.set(e.pointerId,b.dataset.key)
   }else if(e.target===$('screen')){
     e.target.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY}
   }
 })
 const lift=e=>{
   const k=held.get(e.pointerId)
   if(k){held.delete(e.pointerId);document.querySelector('[data-key="'+k+'"]')?.classList.remove('held')}
   if(drag?.id===e.pointerId){drag=null;resetLook=time+1.3}
 }
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(evt,lift)
 window.addEventListener('pointermove',e=>{
    if(held.has(e.pointerId)&&e.pointerType==='touch'&&!mode){
      const next=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-key]')
      const old=held.get(e.pointerId)
      if(next&&old!==next.dataset.key&&next.parentElement===document.querySelector('[data-key="'+old+'"]')?.parentElement){
        held.set(e.pointerId,next.dataset.key);next.classList.add('held')
        document.querySelector('[data-key="'+old+'"]')?.classList.remove('held')
      }
    }
    if(!drag||drag.id!==e.pointerId||mode||street.ride.busy||street.duel.active)return
    const dx=(e.clientX-drag.x)*3.25/innerWidth,dy=(e.clientY-drag.y)*1.85/innerHeight
    drag.x=e.clientX;drag.y=e.clientY
    if(model.framing){adjustPhoto(dx*.47,-dy*.47);return}
    if(player.driving)steerLook=clamp(steerLook+dx,-Math.PI,Math.PI)
    else {player.heading+=dx;model.angle=player.heading}
    model.pitch=clamp(model.pitch-dy,-.57,player.firstPerson?1.35:.55)
 })
 window.addEventListener('blur',release)
 document.addEventListener('visibilitychange',()=>{prevTime=performance.now();if(document.hidden&&!mode&&!model.handover&&!model.outing)menu()})
 window.addEventListener('resize',()=>{dirty=true;radarTime=0})
 document.addEventListener('contextmenu',e=>{if(!mode)e.preventDefault()})
}
function blocked(x,z,r){
 return world.scenery(x,z,r)||world.vehicles.some(v=>!v.claimed&&overlaps(x,z,r,v))
}
function walk(dt,ctrl){
 player.heading+=ctrl.turn*dt*2.18
 const stick=!model.room&&streetUI.stick
 const forward=stick?stick.y:Number(ctrl.gas)-Number(ctrl.brake),side=stick?stick.x:0
 const s=Math.sin(player.heading),c=Math.cos(player.heading),stride=dt*(ctrl.boost?8:4.2)
 const dx=(s*forward+c*side)*stride,dz=(-c*forward+s*side)*stride
 // Keep people tangible without trapping the player in a crowd. Allow
 // movement away from existing overlaps caused by spawn or a passing walker.
 const close=outside()?world.people.filter(p=>Math.abs(p.x-player.x)<1&&Math.abs(p.z-player.z)<1):[]
 const can=(x,z)=>model.room?!hitsSolid(x,z,.33,model.room.solids):canStand(x,z,car,blocked)&&
   !close.some(p=>Math.hypot(p.x-x,p.z-z)<Math.min(.65,dist(p,player)))
 const x=player.x,z=player.z
 if(can(x+dx,z))player.x+=dx
 if(can(player.x,z+dz))player.z+=dz
 player.speed=Math.hypot(player.x-x,player.z-z)/dt
 model.angle=player.heading
}
function mission(dt,raceTime=dt){
 const target=model.goal,j=jobs[job]
 if(started&&j){
   elapsed+=raceTime
   if(j.time&&elapsed>=j.time){endJob(false,'已超时 · 在直路加速，进弯前提早松油门。');return}
   if(job===0||job===4){
     recordFrame(run,car,elapsed)
     model.ghost=ghostFrame(save.traces[job],elapsed)
   }
 }
 if(!target)return
 const gap=dist(player,target)
 if(target.kind==='waypoint'){
   if(target.vinyl?gap<=(player.driving?2.65:1.7):gap<(target.id&&!player.driving?4.5:8)){model.goal=null;if(!target.vinyl){notify(target.action?(player.driving?'停稳下车，沿步道靠近':'步行靠近 · '+target.action):'已抵达目的地');feedback('checkpoint')};updateQuest()}
   return
 }
 if(target.kind==='photo'){
   if(!player.driving&&gap<3.5){
      if(!model.framing){framePhoto();release()}
   }else if(model.framing)exitFrame()
   return
 }
 if(target.kind==='walk'){
   const g=model.guest
   if(g&&!player.driving){
     // Wait for the player at the pavement, then walk together to the show.
     const x=clamp(player.x-1.75,-21,-13)
     const dx=x-g.x
     g.speed=Math.min(Math.abs(dx)/dt,4.6)
     if(g.speed>.01)g.heading=dx<0?-Math.PI/2:Math.PI/2
     g.x+=Math.sign(dx)*g.speed*dt;g.z=-120+clamp((-13-g.x)*.55,0,1.85)
   }
   if(!player.driving&&gap<3.15&&(!g||dist(g,target)<3.5)){
     feedback('crowd')
     if(!g){pass();return}
     release()
     run.motion={duration:2.05,age:0,heading:g.heading}
     Object.assign(g,{phase:'thanks',speed:0,progress:0})
   }
   return
 }
 if(!player.driving||!started)return
 if(target.kind==='stop'){
   if(gap<6.5&&Math.abs(car.speed)<1.5){
     run.park+=dt
     if(run.park>=.6){
       if(job===3)walkGuest(stage===0?'boarding':'leaving')
       else pass()
     }
   }else run.park=0
 }else if(gap<10.5)pass()
}
function step(dt,ctrl,raceTime=dt){
 time+=dt
 if(model.outing){
   model.outing.age+=dt
   if(model.outing.age>4.5)endStop()
   return
 }
 if(model.handover){
   const cut=model.handover
   cut.progress=Math.min(1,cut.progress+dt/2.1)
   if(cut.progress>=1)finishStreet(errand,cut.result)
   return
 }
 if(model.room){walk(dt,ctrl);return}
 if(running){paceTick(dt,ctrl);return}
 if(trial.active&&trial.tick(dt,ctrl)){endTrial();return}
 if(job===null&&!errand)pace.step(dt,player)
 if(outside()){
   const stick=streetUI.stick
   const result=street.step(dt,{x:stick?.x??ctrl.turn,y:stick?.y??(Number(ctrl.gas)-Number(ctrl.brake)),sprint:ctrl.boost,guard:streetUI.guarding||down('KeyK')})
   if(result){
     if(result==='seated'){
       release();player.firstPerson=firstDrive;syncPlayer();alignCam(car.heading);controlHints();updateQuest()
     }else if(result==='ended'){release();alignCam(player.heading)}
     else if(result==='duel'){model.angle=player.heading;model.pitch=0}
     else if(result==='hold')player.speed=0
     return
   }
 }
 let eventCrash=0
 if(run?.motion){advanceGuest(dt);return}
 if(ctrl.gas||ctrl.brake)started=true
 if(model.framing){
   adjustPhoto(ctrl.turn*dt*.42,(Number(ctrl.gas)-Number(ctrl.brake))*dt*.35)
   return
 }
 if(player.driving){
   const holding=model.goal?.kind==='stop'&&dist(model.goal,car)<6.5&&Math.abs(car.speed)<1.5&&!ctrl.gas
   const impact=holding?0:drive(car,ctrl,dt,blocked)
   if(holding)Object.assign(car,{speed:0,steer:0,boost:false,drift:false,slip:0,reverseHold:0})
   model.braking=ctrl.brake||ctrl.hand||holding
   const crash=impact>4&&time-lastHit>.85
   if(run){
     const before=run.comfort
     stress(run,car,ctrl,dt,crash?impact:0,model.guest?.phase==='riding')
     if(job===3&&run.comfort>before)notify('小夏  ·  这样好多了，谢谢。  好感 +'+Math.ceil(run.comfort-before),2)
     if(run.comfort<before&&(crash||Math.ceil(before/20)>Math.ceil(run.comfort/20))){
       if(job===1)feedback('spill')
       notify(job===1?'咖啡洒了 · 入弯前先松油门':'小夏  ·  开慢点，我有点晕。',1.9)
     }
     if(run.comfort<=0){endJob(false,job===1?'咖啡洒光了。提前减速，避免急转和碰撞。':'小夏提前下车了。试试更平稳的开法。');return}
   }
   if(crash){
     feedback('crash');lastHit=time;eventCrash=impact
     if(job!==1&&!(job===3&&stage>0))notify('发生碰撞 · 松油门再转向',1.4)
   }
   syncPlayer()
   if(!drag&&time>resetLook){
     steerLook*=Math.exp(-dt*4.8);model.pitch*=Math.exp(-dt*4)
   }
   const yaw=car.heading+steerLook+car.slip*.42
   model.angle+=delta(yaw,model.angle)*(1-Math.exp(-dt*(player.firstPerson?36:10)))
 }else walk(dt,ctrl)
 if(trial.active)return
 tokens.forEach((p,i)=>{
   if(save.collected.includes(i)||dist(player,p)>(player.driving?2.65:1.7))return
   save.collected.push(i);save.credits+=200;store();updateQuest()
   feedback('pickup');notify('拾获'+p.name+' · +¥200'+(model.goal?.vinyl?'　余额足够购买薄荷 S':' · '+save.collected.length+' / 6'),2.25)
 })
 if(errand)tickStreet(dt,eventCrash,raceTime)
 else mission(dt,raceTime)
}
const turnNames={left:'左转',right:'右转',straight:'直行',finish:'终点',stop:'停车'}
function objective(){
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
 document.body.classList.toggle('inside',player.driving&&player.firstPerson)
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
       const {dx,dy,score,ok,zone,name,hint}=accuracy()
       $('lens').style.setProperty('--zone',zone*100+'%')
       $('lens').classList.toggle('ready',ok)
       $('lens').style.setProperty('--dx',clamp(dx,-innerWidth*.4,innerWidth*.4)+'px')
       $('lens').style.setProperty('--dy',clamp(dy,-innerHeight*.36,innerHeight*.36)+'px')
       txt('focusText',ok?name+'  ·  '+score+' 分':hint)
       prompt='';$('snap').classList.toggle('ready',ok)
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
 $('objective').hidden=!goal||model.framing||filming||model.searching
 if($('objective').hidden)return
 const pos=world.screenspace(goal,Math.min(3.4,gap*.15))
 const diff=delta(Math.atan2(goal.x-player.x,player.z-goal.z),model.angle)
 const w=innerWidth,h=innerHeight
 const outside=!pos.visible||pos.x<50||pos.x>w-50
 const padX=touch&&w>h?Math.min(147,w*.21):52
 const x=outside?(diff>0?w-padX:padX):clamp(pos.x,padX,w-padX)
 $('objective').classList.toggle('edge',x>w-padX-100)
 const y=outside?h*.54:clamp(pos.y+4,h*.33,h*.64)
 $('objective').style.left=x+'px';$('objective').style.top=y+'px'
 const name=turnNames[model.turn]||''
 txt('meters',(name&&!outside?name+'  ·  ':'')+Math.round(gap)+' m')
 document.querySelector('#diamond svg').style.transform='rotate('+((outside?(diff>0?0:180):model.turn==='left'?180:model.turn==='right'?0:90)-45)+'deg)'
}
function hud(){
 if(model.outing?.id==='gulls')birdHUD(model.outing)
 if(model.handover||model.outing)return
 if(time>noteEnd)txt('notice','')
 if(!model.room&&radarTime<=time){
   radarTime=time+.062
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
 objective();activityHUD()
 const walk=!player.driving&&!model.room&&!model.framing&&!run?.motion&&!model.outing&&!model.handover
 const {ride,duel}=street
 const target=walk&&outside()?street.targetHUD():null
 streetUI.update({walk,active:duel.active,busy:ride.busy,duel,target,
    progress:street.progress,temporary:trafficNames[car.tempStyle],intro:street.intro})
}
let avg=16,count=0,nextCover=0,chatTime=0,nextChat=0
function frame(now){
 const seconds=Math.max(0,(now-prevTime)/1000)
 const dt=Math.min(seconds,.1)
 prevTime=now
 if(model.showcase){
   if(mode==='title')clock.frame(seconds,d=>{time+=d},d=>world.tick(d,time))
   if(dirty||mode==='title'&&time>=nextCover){
     world.render(dt,time,mode!=='title');dirty=false;nextCover=time+.05
   }
   requestAnimationFrame(frame);return
 }
 // Keep the dialogue shot alive without advancing traffic or charging the player time.
 if(mode==='chat'){
   chatTime+=dt
   if(dirty||chatTime>=nextChat){
     world.render(0,chatTime,true);dirty=false;nextChat=chatTime+.05
   }
   requestAnimationFrame(frame);return
 }
 if(mode&&!dirty){requestAnimationFrame(frame);return}
 const boost=down('ShiftLeft','ShiftRight')
 const ctrl={gas:down('KeyW','ArrowUp')||heldHas('ShiftLeft'),brake:down('KeyS','ArrowDown'),turn:Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft')),hand:down('Space'),boost}
 if(!mode){
   clock.frame(seconds,(d,wall)=>{
     step(d,ctrl,wall)
     return !mode
   },d=>world.tick(d,time))
   if(++count>18){
     avg+=.05*(dt*1000-avg)
     if(count%100===0)world.adjustQuality(avg>38?.72:avg<21?1:.88)
   }
 }
 model.path=model.searching?[]:navigation(player,model.goal,run?.points[stage+1]||errand?.points[errand.step+1])
 const crowd=clamp(1-Math.hypot(player.x+22,player.z+120)/105,0,1)
 audio.update({speed:player.speed,gas:ctrl.gas,driving:player.driving,boost:car.boost,drift:car.drift,crowd,weather:model.weather,room:model.room?.id||null,vehicle:car.vehicle,paused:!!mode})
 model.pacer=job===null&&!errand&&!model.room?pace.runner:null
 model.streetWalk=(outside()||running)&&!player.driving&&!player.firstPerson&&!street.ride.busy&&!street.duel.active
 world.render(mode?0:dt,time,!!mode);hud();dirty=false
 requestAnimationFrame(frame)
}
const heldHas=k=>[...held.values()].includes(k)
function boot(){
 try{
   world=makeWorld($('screen'),model)
   street=streetSession({player,car,world,blocked,play:feedback,notify})
   model.street=street.ride;model.duel=street.duel
   streetUI=createStreetUI({hud:$('hud'),player,onHold:streetInput,onPulse:streetPulse})
   applyCar();setWeather(save.weather)
   changeSound();bind();title()
   model.path=[];world.render(0,0,false);$('loading').hidden=true
   prevTime=performance.now();requestAnimationFrame(frame)
 }catch(e){
   console.error(e)
   txt('loadmsg','游戏启动失败，请重新加载。若持续出现，请保留存档并反馈启动错误。')
 }
}
requestAnimationFrame(boot)
