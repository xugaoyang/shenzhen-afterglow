import {makeCockpit} from './cockpit.js'
import {loadCareer,completed,stars,kits,kitReady,ranks,paintLock,begin,chooseRoute,stress,settle,recordFrame,ghostFrame,direction,navigation} from './career.js'
import {makeWorld} from './world.js'
import {makeAudio} from './audio.js'
import {jobs,paints,tokens,spawn,clamp,dist,delta,overlaps,hitsSolid,drive,district,snap} from './game.js'
import {drawMap,atlasPoint} from './map.js'

const $=id=>document.getElementById(id)
const icon=name=>'<svg><use href="#'+name+'"/></svg>'
const txt=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
const pad=n=>String(n).padStart(2,'0')
const isTouch=()=>getComputedStyle($('touch')).display!=='none'
const money=n=>'¥ '+n.toLocaleString('en-US')
const saveKey='afterglow-v1'
let saved
try{saved=JSON.parse(localStorage.getItem(saveKey)||'{}')}catch{}
const save=loadCareer(saved)
const cockpit=makeCockpit()
let run=null
const store=()=>{try{localStorage.setItem(saveKey,JSON.stringify(save))}catch{}}
const car={...spawn,kit:save.kit,width:2.04,length:4.68,speed:0,slip:0,steer:0,energy:100}
const player={...spawn,driving:true,firstPerson:false,speed:0}
const model={car,player,save,angle:0,pitch:0,goal:null,framing:false,braking:false}
const audio=makeAudio()
let world,job=null,stage=0,elapsed=0,started=false,lastHit=-10,mode='',time=0
let noteEnd=0,steerLook=0,resetLook=0,drag=null,prevTime=0,radarTime=0,dirty=true
let firstDrive=false,firstWalk=true,captured='',speedText='',lastArea='',missionPrompt=''
let input=new Set(),held=new Map()
const down=(...keys)=>keys.some(k=>input.has(k)||[...held.values()].includes(k))
function release(){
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
 const j=jobs[job]
 txt('qtype',j?j.type+'   '+pad(stage+1)+' / '+pad(run.points.length):model.goal?'路线导航':'深圳湾')
 txt('qtitle',j?.title||'自由漫游')
 $('steps').innerHTML=j?run.points.map((_,i)=>'<i class="'+(i<=stage?'done':'')+'"></i>').join(''):''
 $('steps').hidden=!j
 $('timer').hidden=!j?.time
 txt('wallet',save.credits.toLocaleString('en-US'))
 $('quest').querySelector('use').setAttribute('href',j?(job===2?'#view':'#flag'):'#map')
}
function controlHints(){
 $('telemetry').hidden=!player.driving
 $('swap').innerHTML=icon(player.driving?'walk':'wheel')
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
function teleport(pos){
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
 job=index;stage=elapsed=0;started=false;lastHit=-10
 const j=jobs[job]
 run=begin(index)
 model.ghost=null;model.guest=job===3?{phase:'waiting',x:-251.8,z:206,heading:Math.PI/2,progress:0,speed:0}:null
 world.reserveSpawn(j.start)
 setTarget();teleport(j.start)
 if(job===0||job===4)recordFrame(run,car,0)
 txt('notice','');updateQuest();resume()
 if(intro)notify(job===3?'小夏  ·  我在路边挥灯，别开过啦！':j.brief,3.5)
}
function free(target=null){
 run=null;model.ghost=model.guest=model.turn=null
 job=null;stage=elapsed=0;started=false;model.goal=target
 exitFrame();updateQuest();resume()
 notify(target?'已设置导航点':'自由漫游 · 在地图上选择目的地')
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
 if(model.framing){cancelPhoto();return}
 if(job===3&&stage>0&&model.goal.kind!=='walk'){notify('先送小夏到春茧东门');return}
 if(player.driving){
  if(Math.abs(car.speed)>2.65){notify('车速过快，请先刹车');return}
  const s=Math.sin(car.heading),c=Math.cos(car.heading)
  const doors=[[1.8,0],[-1.8,0],[0,3.1],[0,-3.1]]
  if(model.goal?.kind==='walk'&&c>0)[doors[0],doors[1]]=[doors[1],doors[0]]
  const point=doors.map(([l,d])=>({x:car.x+l*c+d*s,z:car.z+l*s-d*c})).find(p=>!blocked(p.x,p.z,.38))
  if(!point){notify('车门被挡住，换个位置停车');return}
  Object.assign(car,{speed:0,steer:0,boost:false,drift:false})
  Object.assign(player,point,{driving:false,speed:0,heading:car.heading,firstPerson:firstWalk})
  const escort=model.goal?.kind==='walk'
  if(escort)player.heading=Math.atan2(model.goal.x-player.x,player.z-model.goal.z)
  alignCam(player.heading)
  notify(escort?'小夏  ·  看，门口就是演唱会！':firstWalk?'拖动画面环顾四周 · 可切换视角':'已下车')
 }else{
  if(dist(player,car)>4.8){notify('靠近跑车上车 · 菜单可以召车');return}
  exitFrame();player.driving=true;player.firstPerson=firstDrive;alignCam(car.heading);syncPlayer()
  notify('已上车')
 }
 controlHints();feedback('door')
}
function recover(){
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
 if(run&&started){
   Object.assign(car,{energy,exhausted});run.rescues++;run.park=0
   if(jobs[job].time)elapsed+=5
 }
 resume()
 notify(run&&started?(jobs[job].time?'脱困 +5 秒 · 本局不计纪录':'已召车 · 本局扣 12 分'):'已回到最近的道路')
}
const header=(tag,title)=>'<header><div><small>'+tag+'</small><h1>'+title+'</h1></div><button class="round" data-act="resume" aria-label="关闭">'+icon('cross')+'</button></header>'
const btn=(action,title,main=false)=>'<button data-act="'+action+'" class="'+(main?'primary':'')+'">'+title+'</button>'
const row=(...items)=>'<div class="buttons">'+items.join('')+'</div>'
function open(name,html){
 mode=name;release();dirty=true
 $('overlay').hidden=false;$('panel').innerHTML=html;$('panel').scrollTop=0
 audio.update({paused:true,driving:player.driving,speed:0})
}
function resume(){
 mode='';release();dirty=true;$('overlay').hidden=true;prevTime=performance.now();radarTime=0
}
function menu(){
 if(run?.motion){
   open('menu',header('海风 LIVE','今晚的安可')+row(btn('resume','继续',true),btn('retry','重新挑战'),btn('free','自由漫游')))
   return
 }
 const active=jobs[job]
 open('menu',header('SHENZHEN   /   AFTERGLOW　·　0.2','鹏城余晖')+
 '<p class="hint">'+(active?'<strong>'+active.title+'</strong>　'+active.brief:'自由漫游 · 沿途寻找六张遗落的黑胶唱片，或在地图上选择目的地。')+'</p>'+
 row(btn('resume',icon('play')+'继续',true),btn('jobs',icon('flag')+'任务'),btn('map',icon('map')+'地图'),btn('garage','车库'))+
 row(active?btn('retry','重新挑战'):'',active?btn('free','自由漫游'):'',btn('recover',player.driving?'车辆脱困':'召车并上车'),btn('help','操作指南'))+
 '<p style="margin-top:18px">已完成 '+completed(save)+' / 5　·　唱片 '+save.collected.length+' / 6　·　'+money(save.credits)+'</p>')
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
 open('garage',header('GARAGE   /   '+money(save.credits),'海湾车库')+
 '<p>已完成 '+completed(save)+' 项　·　A 级及以上 '+stars(save)+' 项　·　唱片 '+save.collected.length+' / 6</p>'+
 '<h2>驾驶调校</h2><div class="tuning">'+kits.map(([name,desc],i)=>{
 const lock=!kitReady(save,i)
 return '<button class="'+(save.kit===i?'selected':'')+'" data-act="kit-'+i+'" '+(lock?'disabled':'')+'>'+name+'<small>'+(lock?(i===1?'完成任意委托':'两项达到 A 级'):desc)+'</small></button>'
 }).join('')+'</div><h2>车身涂装</h2><div class="paints">'+paints.map(([name,color],i)=>{
 const lock=paintLock(save,i)
 return '<button class="'+(save.paint===i?'selected':'')+'" data-act="paint-'+i+'" '+(lock?'disabled':'')+'><i class="swatch" style="background:#'+color.toString(16).padStart(6,'0')+'"></i>'+name+(lock?'<small>'+lock+'</small>':'')+'</button>'
 }).join('')+'</div>'+row(btn('menu','返回菜单'),btn('resume','返回街头',true)))
}
function help(){
 open('help',header('CONTROLS','操作指南')+
 '<p>电脑使用 WASD 或方向键移动。按住 S 刹车，停稳后继续按可倒车。空格手刹过弯，Shift 加速或奔跑，H 鸣笛。<br><br>按 F 上下车，V 切换第一或第三人称，拖动画面看向四周。按 M 查看地图，J 选任务，N 切换电台与音效，R 脱困或召车，Esc 暂停。<br><br>手机建议横屏。左手转向，右手控制油门与刹车，按住闪电加速。点小地图设置导航，点任务栏切换路线。<br><br>摄影委托需要下车并走进光圈。拖动对准青色标记，点拍摄或按 E。按 V 退出取景。<br><br>停车需在黄圈内停稳 0.6 秒。计时中脱困加 5 秒，不记录最快成绩。竞速和环线完成后可挑战自己的车影。</p>'+row(btn('menu','返回菜单'),btn('resume','继续',true)))
}
function mapState(){
 return {player,car,angle:model.angle,collected:save.collected,target:model.goal,path:navigation(player,model.goal,run?.points[stage+1]),vehicles:world.vehicles}
}
function atlas(){
 open('map',header('SHENZHEN BAY','深圳湾地图')+'<canvas width="1040" height="1400" id="atlas"></canvas><p>点击地图选路，进入自由漫游。粉色圆点为唱片，黄色菱形为目的地。</p>'+row(btn('menu','返回菜单'),btn('resume','继续',true)))
 const el=$('atlas')
 drawMap(el,mapState(),true)
 el.onclick=e=>{
   const p=atlasPoint(el,e.clientX,e.clientY)
   if(p.x< -387||p.x>40||Math.abs(p.z)>320)return
   let q=snap(p)
   if(p.x>10)q={x:26,z:clamp(p.z,-300,300)}
   const record=tokens.find((o,i)=>!save.collected.includes(i)&&dist(p,o)<16)
   if(record)q={x:record.x,z:record.z}
   const go=()=>free({...q,kind:'waypoint',name:district(q)})
   if(job!==null&&started){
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
   const metrics=['碰撞 '+run.crashes+' 次','咖啡剩余 '+Math.ceil(run.comfort)+'%','取景准确度 '+r.points+'%',
     (run.choice==='live'?'全程护送':'滨海直达')+' · 好感 '+Math.ceil(run.comfort)+'%','漂移 '+Math.floor(run.drift)+' 米']
   const target=['少碰撞，切弯前先减速','入弯前松油门，保留更多咖啡','把地标准星移到取景框中心',
     run.choice==='coast'?'试试绕行护送，陪小夏走到东门':'尽量平稳地完成护送','手刹过弯，累计漂移 45 米']
   const tip=r.grade===3?(index===0||index===4?'再跑一次，挑战自己的最佳车影。':'已获最高评级，去探索下一段旅程。'):
     (j.time?'S 级目标 '+run.par+' 秒内 · ':'S 级目标 92 分 · ')+target[index]
   const mark=run.rescues?'使用脱困，本局不计纪录':r.newRecord?'个人最佳':r.best?'最佳 '+r.best.toFixed(1)+' 秒':''
   result='<div class="report"><b>'+ranks[r.grade]+'</b><div><strong>'+j.title+' · '+r.points+' 分</strong><p>'+(j.time?elapsed.toFixed(1)+' 秒　':'')+metrics[index]+'</p><small>'+mark+'</small></div><span>+'+money(r.change)+'</span></div>'+
    '<p class="fine">'+(r.awards.map(([label,n])=>label+' +'+n).join('　')||'刷新纪录或提高评级可再获奖金。')+'</p>'+
    (unlocks.length?'<p class="new">解锁了 '+unlocks.join(' · ')+'</p>':'')+'<p>'+tip+'</p>'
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
 const aim=model.goal.aim,p=world.screenspace(aim,aim.y)
 const dx=p.x-innerWidth/2,dy=p.y-innerHeight/2,unit=Math.min(innerWidth,innerHeight)
 const miss=Math.hypot(dx,dy)/unit
 return {dx,dy,miss,ok:p.visible&&miss<.115,score:Math.round(clamp(100-miss*305,0,100))}
}
function shoot(){
 if(!model.framing||mode)return
 const aim=accuracy()
 if(!aim.ok){notify('拖动画面，把青色标记移入取景框');return}
 world.render(0,time,true)
 captured=$('screen').toDataURL('image/jpeg',.94)
 $('flash').classList.add('on');setTimeout(()=>$('flash').classList.remove('on'),420)
 feedback('camera')
 const name=stage?'深圳湾大桥':'春笋'
 run.shots[stage]=aim.score
 open('picture',header('POSTCARD   /   '+pad(stage+1),name+'  ·  '+aim.score+' 分')+'<img class="shot" alt="'+name+' 游戏实拍" src="'+captured+'"><a href="'+captured+'" download="深圳湾-'+name+'.jpg">保存明信片</a>'+row(btn('resume','重拍'),btn('accept','确认照片',true)))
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
 model.angle=player.heading=yaw+clamp(delta(player.heading+dx,yaw),-.46,.46)
 model.pitch=pitch+clamp(model.pitch+dy-pitch,-.35,.35)
}

function cancelPhoto(){
 exitFrame()
 if(model.goal){player.x=model.goal.x-4.15;player.z=model.goal.z}
 player.firstPerson=firstWalk;alignCam(player.heading);release()
 notify('已退出取景 · 走回光圈可重拍')
}
function command(act){
 if(act.startsWith('trip-')&&mode==='trip'){
   chooseRoute(run,act.slice(5));resume();pass();return
 }
 if(mode==='trip'||(run?.motion&&!['audio','menu','resume','retry','free'].includes(act)))return
 if(act.startsWith('kit-')){
   const i=+act.slice(4)
   if(kitReady(save,i)){save.kit=car.kit=i;store();garage()}
   return
 }
 if(act.startsWith('job-'))return startJob(+act.slice(4))
 if(act.startsWith('paint-')){
   const n=+act.slice(6)
   if(!paintLock(save,n)){save.paint=n;store();world.paint(paints[n][1]);garage()}
   return
 }
 switch(act){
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
  case 'retry':if(job!==null)startJob(job);break
  case 'shoot':shoot();break
  case 'accept':resume();pass();break
 }
}
const keymap={KeyN:'audio',KeyF:'swap',KeyV:'view',KeyH:'horn',KeyM:'map',KeyJ:'jobs',KeyR:'recover',KeyE:'shoot',Escape:'menu',KeyP:'menu'}
const keys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight']
function bind(){
 window.addEventListener('keydown',e=>{
   if(e.altKey||e.metaKey||e.ctrlKey||(!keys.includes(e.code)&&!keymap[e.code]))return
   e.preventDefault()
   if(e.repeat)return
   audio.unlock()
   if(mode){
     if(mode==='trip')return
     if(['Escape','KeyP'].includes(e.code)||keymap[e.code]===mode)resume()
     return
   }
   if(keymap[e.code])command(keymap[e.code])
   else input.add(e.code)
 })
 window.addEventListener('keyup',e=>input.delete(e.code))
 document.addEventListener('click',e=>{
   const b=e.target.closest('[data-act]')
   if(b&&!b.disabled){b.blur();command(b.dataset.act)}
 })
 document.addEventListener('pointerdown',e=>{
   audio.unlock()
   if(mode||run?.motion)return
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
    if(!drag||drag.id!==e.pointerId||mode)return
    const dx=(e.clientX-drag.x)*3.25/innerWidth,dy=(e.clientY-drag.y)*1.85/innerHeight
    drag.x=e.clientX;drag.y=e.clientY
    if(model.framing){adjustPhoto(dx*.47,-dy*.47);return}
    if(player.driving)steerLook=clamp(steerLook+dx,-Math.PI,Math.PI)
    else {player.heading+=dx;model.angle=player.heading}
    model.pitch=clamp(model.pitch-dy,-.57,player.firstPerson?1.35:.55)
 })
 window.addEventListener('blur',release)
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!mode)menu()})
 window.addEventListener('resize',()=>{dirty=true;radarTime=0})
 document.addEventListener('contextmenu',e=>{if(!mode)e.preventDefault()})
}
function blocked(x,z,r){
 return hitsSolid(x,z,r,world.solids)||world.vehicles.some(v=>overlaps(x,z,r,v))
}
function walk(dt,ctrl){
 player.heading+=ctrl.turn*dt*2.18
 const speed=((ctrl.gas?1:0)-(ctrl.brake?1:0))*(ctrl.boost?8:4.2)
 const dx=Math.sin(player.heading)*dt*speed,dz=-Math.cos(player.heading)*dt*speed
 const can=(x,z)=>!blocked(x,z,.33)&&!overlaps(x,z,.29,car)
 const x=player.x,z=player.z
 if(can(x+dx,z))player.x+=dx
 if(can(player.x,z+dz))player.z+=dz
 player.speed=Math.hypot(player.x-x,player.z-z)/dt
 model.angle=player.heading
}
function mission(dt){
 const target=model.goal,j=jobs[job]
 if(started&&j){
   elapsed+=dt
   if(j.time&&elapsed>=j.time){endJob(false,'已超时 · 在直路加速，进弯前提早松油门。');return}
   if(job===0||job===4){
     recordFrame(run,car,elapsed)
     model.ghost=ghostFrame(save.traces[job],elapsed)
   }
 }
 if(!target)return
 const gap=dist(player,target)
 if(target.kind==='waypoint'){
   if(gap<8){model.goal=null;notify('已抵达目的地');feedback('checkpoint');updateQuest()}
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
   if(!player.driving&&gap<3.15&&(!g||dist(g,target)<3.5)){feedback('crowd');pass()}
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
function step(dt,ctrl){
 time+=dt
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
     if(run.comfort<before&&(crash||Math.ceil(before/20)>Math.ceil(run.comfort/20))){
       if(job===1)feedback('spill')
       notify(job===1?'咖啡洒了 · 入弯前先松油门':'小夏  ·  开慢点，我有点晕。',1.9)
     }
     if(run.comfort<=0){endJob(false,job===1?'咖啡洒光了。提前减速，避免急转和碰撞。':'小夏提前下车了。试试更平稳的开法。');return}
   }
   if(crash){
     feedback('crash');lastHit=time
     if(job!==1&&!(job===3&&stage>0))notify('发生碰撞 · 松油门再转向',1.4)
   }
   syncPlayer()
   if(!drag&&time>resetLook){
     steerLook*=Math.exp(-dt*4.8);model.pitch*=Math.exp(-dt*4)
   }
   const yaw=car.heading+steerLook+car.slip*.42
   model.angle+=delta(yaw,model.angle)*(1-Math.exp(-dt*(player.firstPerson?36:10)))
 }else walk(dt,ctrl)
 tokens.forEach((p,i)=>{
   if(save.collected.includes(i)||dist(player,p)>(player.driving?2.65:1.7))return
   save.collected.push(i);save.credits+=200;store();updateQuest()
   feedback('pickup');notify('拾获'+p.name+' · '+save.collected.length+' / 6　+¥200',1.45)
 })
 mission(dt)
}
const turnNames={left:'左转',right:'右转',straight:'直行',finish:'终点',stop:'停车'}
function objective(){
 const goal=model.goal,touch=isTouch(),onFoot=!player.driving
 const gap=goal?dist(player,goal):0
 let prompt=''
 const filming=!!run?.motion
 $('ticket').hidden=job!==0||started||onFoot||player.firstPerson
 $('keys').hidden=player.driving&&player.firstPerson||filming||model.framing
 $('telemetry').hidden=onFoot||player.firstPerson||filming
 $('touch').classList.toggle('inactive',filming)
 document.body.classList.toggle('inside',player.driving&&player.firstPerson)
 const progress=$('progress')
 progress.hidden=![1,3,4].includes(job)||filming
 if(!progress.hidden){
   const amount=job===4?Math.min(100,run.drift/45*100):run.comfort
   txt('statusName',job===4?'漂移距离':job===1?'咖啡余量':'乘客好感')
   txt('quality',job===4?Math.floor(run.drift)+' / 45 m':Math.ceil(amount)+'%')
   $('fill').style.width=amount+'%'
   progress.classList.toggle('danger',job!==4&&amount<40)
 }
 if(onFoot&&dist(player,car)<4.8)prompt=touch?'点方向盘上车':'按 F 上车'
 if(goal){
   if(goal.kind==='photo'){
     if(model.framing){
       const {dx,dy,score,ok}=accuracy()
       if(ok&&$('notice').textContent.includes('拖动画面，把'))txt('notice','')
       $('lens').classList.toggle('ready',ok)
       $('lens').style.setProperty('--dx',clamp(dx,-innerWidth*.4,innerWidth*.4)+'px')
       $('lens').style.setProperty('--dy',clamp(dy,-innerHeight*.36,innerHeight*.36)+'px')
       txt('focusText',ok?'构图 '+score+' 分':touch?'拖动对准青色标记':'拖动画面或用方向键构图')
       prompt='';$('snap').classList.toggle('ready',ok)
     }else prompt=player.driving&&gap<45?(touch?'停稳后点左侧下车':'停稳后按 F 下车'):goal.name
   }else if(goal.kind==='walk')prompt=player.driving?(touch?'点左侧下车，步行到东门':'按 F 下车，步行到东门'):'走到东门灯牌下'
   else if(filming)prompt=model.guest.phase==='boarding'?'小夏正在上车':'小夏  ·  谢谢，赶上开场了！'
   else if(onFoot&&job!==null&&dist(player,car)>=4.8)prompt='上车继续当前挑战'
   else if(model.turn==='stop'&&gap<75)prompt=run.park>0?'保持停车…':gap<30?'在黄圈内刹车停稳':goal.name
   else if(['left','right'].includes(model.turn)&&gap<95)prompt=gap<45&&Math.abs(car.speed)>21?'减速 · '+goal.name.slice(0,2):goal.name
   else if(!started&&job===0&&!onFoot&&player.firstPerson)prompt=touch?'按住油门出发':'按 W 出发，沿箭头过弯'
   else if(job===4&&gap<100&&model.turn==='straight')prompt=goal.name
 }
 if(run?.bend&&player.driving&&!filming&&!model.framing){
   const b=run.bend
   if(time>b.until||Math.abs(delta(b.heading,player.heading))<.42)run.bend=null
   else prompt=b.turn==='left'?'←  在这里左转':'在这里右转  →'
 }
 if(missionPrompt!==prompt){missionPrompt=prompt;txt('prompt',prompt)}
 $('objective').hidden=!goal||model.framing||filming
 if(!goal||model.framing||filming)return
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
 if(time>noteEnd)txt('notice','')
 if(radarTime<=time){
   radarTime=time+.062
   drawMap($('mini'),mapState())
   const area=district(player)
   if(lastArea!==area){lastArea=area;txt('area',area)}
 }
 const j=jobs[job]
 if(j?.time){
   const remain=Math.max(0,Math.ceil(j.time-elapsed))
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
}
let avg=16,count=0
function frame(now){
 const dt=clamp((now-prevTime)/1000,.001,.1)
 prevTime=now
 if(mode&&!dirty){requestAnimationFrame(frame);return}
 const boost=down('ShiftLeft','ShiftRight')
 const ctrl={gas:down('KeyW','ArrowUp')||heldHas('ShiftLeft'),brake:down('KeyS','ArrowDown'),turn:Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft')),hand:down('Space'),boost}
 if(!mode){
   const n=Math.ceil(dt*90)
   for(let i=0;i<n&&!mode;i++)step(dt/n,ctrl)
   if(++count>18){
     avg+=.05*(dt*1000-avg)
     if(count%100===0)world.adjustQuality(avg>38?.72:avg<21?1:.88)
   }
 }
 model.path=navigation(player,model.goal,run?.points[stage+1])
 const crowd=clamp(1-Math.hypot(player.x+22,player.z+120)/105,0,1)
 audio.update({speed:player.speed,gas:ctrl.gas,driving:player.driving,boost:car.boost,drift:car.drift,crowd,paused:!!mode})
 world.render(mode?0:dt,time,!!mode);hud();dirty=false
 requestAnimationFrame(frame)
}
const heldHas=k=>[...held.values()].includes(k)
function boot(){
 try{
   world=makeWorld($('screen'),model)
   world.paint(paints[save.paint]?.[1]||paints[0][1])
   changeSound();bind();startJob(0,false)
   model.path=navigation(player,model.goal,run?.points[1]);world.render(0,0,false);hud();$('loading').hidden=true
   prevTime=performance.now();requestAnimationFrame(frame)
 }catch(e){
   console.error(e)
   txt('loadmsg','未能启动 3D 场景，请在启用 WebGL 2 的浏览器中打开。')
 }
}
requestAnimationFrame(boot)
