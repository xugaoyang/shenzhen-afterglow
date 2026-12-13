import {makeWorld} from './world.js'
import {makeAudio} from './audio.js'
import {jobs,paints,tokens,spawn,clamp,dist,delta,overlaps,hitsSolid,drive,route,district,snap} from './game.js'
import {drawMap,atlasPoint} from './map.js'

const $=id=>document.getElementById(id)
const icon=name=>'<svg><use href="#'+name+'"/></svg>'
const txt=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
const pad=n=>String(n).padStart(2,'0')
const isTouch=()=>getComputedStyle($('touch')).display!=='none'
const money=n=>'¥ '+n.toLocaleString('en-US')
const saveKey='afterglow-v1'
const save={credits:0,records:{},paint:0,collected:[],sound:1}
try{Object.assign(save,JSON.parse(localStorage.getItem(saveKey)||'{}'))}catch{}
const store=()=>{try{localStorage.setItem(saveKey,JSON.stringify(save))}catch{}}
const car={...spawn,width:2.04,length:4.68,speed:0,slip:0,steer:0,energy:100}
const player={...spawn,driving:true,firstPerson:false,speed:0}
const model={car,player,save,angle:0,pitch:0,goal:null,framing:false,braking:false}
const audio=makeAudio()
let world,job=null,stage=0,elapsed=0,started=false,damage=0,lastHit=-10,mode='',time=0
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
 txt('qtype',j?j.type+'   '+pad(stage+1)+' / '+pad(j.points.length):model.goal?'路线导航':'深圳湾')
 txt('qtitle',j?.title||'自由漫游')
 $('steps').innerHTML=j?j.points.map((_,i)=>'<i class="'+(i<=stage?'done':'')+'"></i>').join(''):''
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
 $('snap').hidden=true
}
function teleport(pos){
 Object.assign(car,pos,{speed:0,steer:0,slip:0,energy:100,boost:false,drift:false,exhausted:false})
 player.driving=true;player.firstPerson=firstDrive
 syncPlayer();exitFrame();alignCam(car.heading);controlHints()
}
function syncPlayer(){
 player.x=car.x;player.z=car.z;player.heading=car.heading;player.speed=car.speed
}
function startJob(index,intro=true){
 job=index;stage=elapsed=damage=0;started=false;lastHit=-10
 const j=jobs[job]
 model.goal=j.points[0];teleport(j.start)
 updateQuest();resume()
 if(intro)notify(j.brief,4.6)
}
function free(target=null){
 job=null;stage=elapsed=damage=0;started=false;model.goal=target
 exitFrame();updateQuest();resume()
 notify(target?'已设置导航点':'自由漫游 · 在地图上选择目的地')
}
function swap(){
 if(player.driving){
  if(Math.abs(car.speed)>2.65){notify('车速过快，请先刹车');return}
  const s=Math.sin(car.heading),c=Math.cos(car.heading)
  const point=[[1.8,0],[-1.8,0],[0,3.1],[0,-3.1]].map(([l,d])=>({x:car.x+l*c+d*s,z:car.z+l*s-d*c})).find(p=>!blocked(p.x,p.z,.38))
  if(!point){notify('车门被挡住，换个位置停车');return}
  Object.assign(car,{speed:0,steer:0,boost:false,drift:false})
  Object.assign(player,point,{driving:false,speed:0,heading:car.heading,firstPerson:firstWalk})
  alignCam(player.heading)
  notify(firstWalk?'拖动画面环顾四周 · 可切换视角':'已下车')
 }else{
  if(dist(player,car)>4.8){notify('靠近跑车上车 · 菜单可以召车');return}
  exitFrame();player.driving=true;player.firstPerson=firstDrive;alignCam(car.heading);syncPlayer()
  notify('已上车')
 }
 controlHints();feedback('door')
}
function recover(){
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
 teleport({...best,heading:card});resume();notify('已回到最近的道路')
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
 const active=jobs[job]
 open('menu',header('SHENZHEN   /   AFTERGLOW','鹏城余晖')+
 '<p class="hint">'+(active?'<strong>'+active.title+'</strong>　'+active.brief:'自由漫游 · 沿途寻找六张遗落的黑胶唱片，或在地图上选择目的地。')+'</p>'+
 row(btn('resume',icon('play')+'继续',true),btn('jobs',icon('flag')+'任务'),btn('map',icon('map')+'地图'),btn('garage','车库'))+
 row(active?btn('retry','重新挑战'):'',active?btn('free','自由漫游'):'',btn('recover',player.driving?'车辆脱困':'召车并上车'),btn('help','操作指南'))+
 '<p style="margin-top:18px">已完成 '+Object.keys(save.records).length+' / 5　·　唱片 '+save.collected.length+' / 6　·　'+money(save.credits)+'</p>')
}
function listJobs(){
 open('jobs',header('MISSIONS   /   05','城市委托')+'<p>选择任务会从该路线的起点出发。</p>'+jobs.map((j,i)=>{
 const best=save.records[i]
 return '<button data-act="job-'+i+'" class="job"><b>'+pad(i+1)+'</b><div>'+j.title+'　<small>'+j.type+(j.time?' · '+j.time+' 秒':'')+'</small><p>'+j.brief+'</p></div><span>'+(best?'✓ '+(j.time?best.toFixed(1)+' 秒':'已完成'):money(j.reward))+'</span></button>'
 }).join('')+row(btn('free','自由漫游'),btn('menu','返回菜单')))
}
function garage(){
 open('garage',header('GARAGE   /   '+money(save.credits),'车身涂装')+'<p>通过任务和唱片累积奖金，达到额度即可换色。</p>'+
 '<div class="buttons">'+paints.map(([name,color,price],i)=>'<button class="'+(save.paint===i?'selected':'')+'" data-act="paint-'+i+'" '+(price>save.credits?'disabled':'')+'><i class="swatch" style="background:#'+color.toString(16).padStart(6,'0')+'"></i>'+name+(price>save.credits?' · '+money(price):'')+'</button>').join('')+'</div>'+
 row(btn('menu','返回菜单'),btn('resume','返回街头',true)))
}
function help(){
 open('help',header('CONTROLS','操作指南')+
 '<p>电脑使用 WASD 或方向键移动。按住 S 刹车，停稳后继续按可倒车。空格手刹过弯，Shift 加速或奔跑，H 鸣笛。<br><br>按 F 上下车，V 切换第一或第三人称，拖动画面看向四周。按 M 查看地图，J 选任务，N 切换电台与音效，R 脱困或召车，Esc 暂停。<br><br>手机建议横屏。左手转向，右手控制油门与刹车，按住闪电加速。点小地图设置导航，点任务栏切换路线。<br><br>摄影委托需要下车并走进光圈。自动取景后可拖动微调，点拍摄或按 E 拍照。</p>'+row(btn('menu','返回菜单'),btn('resume','继续',true)))
}
function mapState(){
 return {player,car,angle:model.angle,collected:save.collected,target:model.goal,path:model.goal?route(player,model.goal):[],vehicles:world.vehicles}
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
 const j=jobs[job],old=save.records[job],index=job
 Object.assign(car,{speed:0,boost:false,drift:false,steer:0,slip:0})
 if(player.driving)syncPlayer()
 exitFrame()
 if(success){
   save.records[index]=old?Math.min(old,elapsed):Math.max(.01,elapsed);save.credits+=j.reward;store()
 }
 feedback(success?'win':'fail')
 job=null;model.goal=null;updateQuest()
 const result=success?j.title+'　·　'+(j.time?elapsed.toFixed(1)+' 秒　·　':'')+'奖金 +'+money(j.reward)+(j.time&&(!old||elapsed<old)?'　个人最佳':''):reason
 open('result',header(success?'MISSION COMPLETE':'TRY AGAIN',success?'任务完成':'挑战失败')+
 '<p>'+result+'</p>'+row(success&&index<jobs.length-1?btn('job-'+(index+1),'下一项 · '+jobs[index+1].title,true):'',btn('job-'+index,'再来一次',!success),btn('free','自由漫游'),btn('jobs','全部任务')))
}
function pass(){
 const j=jobs[job]
 if(++stage>=j.points.length){endJob(true);return}
 model.goal=j.points[stage];exitFrame();updateQuest();feedback('checkpoint')
 notify((job===3&&stage===1?'乘客已上车 · ':'')+model.goal.name)
}
function shoot(){
 if(!model.framing||mode)return
 const aim=model.goal.aim,p=world.screenspace(aim,aim.y)
 if(!p.visible||Math.abs(p.x-innerWidth/2)>innerWidth*.37||Math.abs(p.y-innerHeight/2)>innerHeight*.34){framePhoto();notify('地标已重新居中 · 再按一次拍摄');return}
 world.render(0,time,true)
 captured=$('screen').toDataURL('image/jpeg',.94)
 $('flash').classList.add('on');setTimeout(()=>$('flash').classList.remove('on'),420)
 feedback('camera')
 const name=stage?'深圳湾大桥':'春笋'
 open('picture',header('POSTCARD   /   '+pad(stage+1),name)+'<img class="shot" alt="'+name+' 游戏实拍" src="'+captured+'"><a href="'+captured+'" download="深圳湾-'+name+'.jpg">保存明信片</a>'+row(btn('resume','重拍'),btn('accept','确认照片',true)))
}
function framePhoto(){
 const aim=model.goal.aim
 player.firstPerson=true;player.speed=0
 player.heading=Math.atan2(aim.x-player.x,player.z-aim.z)
 alignCam(player.heading);model.pitch=Math.atan2(aim.y-1.7,dist(player,aim))
 model.framing=true;$('snap').hidden=false
}
function command(act){
 if(act.startsWith('job-'))return startJob(+act.slice(4))
 if(act.startsWith('paint-')){
   const n=+act.slice(6)
   if(save.credits>=paints[n][2]){save.paint=n;store();world.paint(paints[n][1]);garage()}
   return
 }
 switch(act){
  case 'audio':changeSound(true);break
  case 'view':
    if(model.framing){framePhoto();break}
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
   if(mode)return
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
    if(!drag||drag.id!==e.pointerId||mode)return
    const dx=(e.clientX-drag.x)*3.25/innerWidth,dy=(e.clientY-drag.y)*1.85/innerHeight
    drag.x=e.clientX;drag.y=e.clientY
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
   if(j.time&&elapsed>=j.time){endJob(false,'已超时 · 试试在直路上使用加速');return}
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
 if(!player.driving||!started)return
 if(target.kind==='stop'){
   if(gap<7&&Math.abs(car.speed)<1.5)pass()
 }else if(gap<10.8)pass()
}
function step(dt,ctrl){
 time+=dt
 if(ctrl.gas||ctrl.brake)started=true
 if(player.driving){
   const impact=drive(car,ctrl,dt,blocked)
   model.braking=ctrl.brake||ctrl.hand
   if(impact>4&&time-lastHit>.85){
     feedback('crash');lastHit=time
     if(job===1&&impact>8){
       damage++
       if(damage>=3){endJob(false,'咖啡洒了 · 提前减速，靠右行驶');return}
       notify('咖啡洒了一些 · 还可承受 '+(3-damage)+' 次重撞')
     }else notify('发生碰撞 · 可用菜单脱困',1.5)
   }
   syncPlayer()
   if(!drag&&time>resetLook){
     steerLook*=Math.exp(-dt*4.8);model.pitch*=Math.exp(-dt*4)
   }
   const yaw=car.heading+steerLook+car.slip*.42
   model.angle+=delta(yaw,model.angle)*(1-Math.exp(-dt*(player.firstPerson?36:10)))
 }else walk(dt,ctrl)
 tokens.forEach((p,i)=>{
   if(save.collected.includes(i)||dist(player,p)>(player.driving?3.6:1.7))return
   save.collected.push(i);save.credits+=200;store();updateQuest()
   feedback('pickup');notify('拾获'+p.name+' · '+save.collected.length+' / 6　+¥200')
 })
 mission(dt)
}
function objective(){
 const goal=model.goal
 const gap=goal?dist(player,goal):0
 let prompt=''
 if(!player.driving&&dist(player,car)<4.8)prompt=isTouch()?'点方向盘上车':'按 F 上车'
 if(goal){
   if(goal.kind==='photo')prompt=model.framing?'已取景 · 拖动微调':player.driving&&gap<32?'刹停后下车，步行进入光圈':goal.name
   else if(goal.kind==='stop'&&gap<40)prompt='在光圈内刹车停稳'
   else if(!player.driving&&job!==null&&dist(player,car)>=4.8)prompt='上车继续当前挑战'
   else if(gap<62&&job!==null&&job!==0)prompt=goal.name
 }
 if(missionPrompt!==prompt){missionPrompt=prompt;txt('prompt',prompt)}
 $('objective').hidden=!goal||model.framing
 if(!goal||model.framing)return
 const pos=world.screenspace(goal,Math.min(3.4,gap*.15))
 const diff=delta(Math.atan2(goal.x-player.x,player.z-goal.z),model.angle)
 const w=innerWidth,h=innerHeight
 const outside=!pos.visible||pos.x<50||pos.x>w-50
 const x=outside?(diff>0?w-50:50):pos.x
 $('objective').classList.toggle('edge',x>w-92)
 const y=outside?h*.54:clamp(pos.y-10,h*.305,h*.67)
 $('objective').style.left=x+'px';$('objective').style.top=y+'px'
 txt('meters',Math.round(gap)+' m')
 document.querySelector('#diamond svg').style.transform='rotate('+((outside?(diff>0?0:180):90)-45)+'deg)'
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
   const remain=Math.ceil(j.time-elapsed)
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
 audio.update({speed:player.speed,gas:ctrl.gas,driving:player.driving,boost:car.boost,drift:car.drift,paused:!!mode})
 world.render(mode?0:dt,time,!!mode);hud();dirty=false
 requestAnimationFrame(frame)
}
const heldHas=k=>[...held.values()].includes(k)
function boot(){
 try{
   world=makeWorld($('screen'),model)
   world.paint(paints[save.paint]?.[1]||paints[0][1])
   changeSound();bind();startJob(0,false)
   world.render(0,0,false);hud();$('loading').hidden=true
   prevTime=performance.now();requestAnimationFrame(frame)
 }catch(e){
   console.error(e)
   txt('loadmsg','未能启动 3D 场景，请在启用 WebGL 2 的浏览器中打开。')
 }
}
requestAnimationFrame(boot)
