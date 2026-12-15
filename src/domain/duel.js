// Short, non-persistent street encounters. All timings use the game clock.
// Positions, headings, poses and walk phases live on the same actors that the
// renderer already displays. Street routes pause while an actor participates.
import {clamp,dist,delta} from './game.js'

const {abs,sin,cos,atan2,hypot,max,min,ceil}=Math
const impactAt=.55, downTime=1.35, riseTime=.8
const face=(a,b)=>atan2(b.x-a.x,a.z-b.z)
const mobile=a=>a.action==='stance'||a.action==='guard'
const guarding=a=>a?.action==='guard'||a?.action==='block'
const fighter=body=>({body,hp:100,energy:100,rest:0,side:1,combo:0,guardTime:0,action:'stance',age:0,duration:1})

function pose(a,action,duration=1){
  a.action=action;a.age=0;a.duration=duration
  Object.assign(a.body,{action,side:a.side,progress:0,contact:''})
}

// Keep the sampled point on a walker's route. When released, traffic consumes
// the small displacement continuously, rather than snapping back to the path.
function hold(p){
  const home={x:p.x-(p.resumeOffset?.x||0),z:p.z-(p.resumeOffset?.z||0)}
  p.engaged=true;p.waiting=false;p.stride=0;p.watch=0;p.recovery=0
  return home
}
function release(p,home){
  p.engaged=false;p.action='';p.contact='';p.progress=0;p.stride=0;p.recovery=0
  p.resumeOffset={x:p.x-home.x,z:p.z-home.z}
}

export function createDuel({player,people=[],blocked=()=>false,play=()=>{},notify=()=>{}}){
  const witnesses=new Map(),cooling=new Set(),partners=new WeakSet()
  let hero,rival,home,elapsed,aiWait,retreat,lostSight,queued,endingTime
  let result='',message='',messageTime=0

  function cooldown(p,t){
    p.duelCooldown=t
    cooling.add(p)
  }
  function say(text,seconds=.6){message=text;messageTime=seconds}
  function clearLine(a,b){
    const n=ceil(dist(a,b)/.22)
    for(let i=1;i<n;i++){
      const f=i/n
      if(blocked(a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f,.11))return false
    }
    return true
  }
  function move(p,angle,length,dt){
    const x=p.x,z=p.z
    if(length){
      // Slides along curbs, but cannot pass through another participant or
      // bystander. If already crowded, always allow a step away.
      const free=(u,v)=>{
        if(blocked(u,v,.33))return false
        const closer=q=>q!==p&&abs(q.x-u)<.69&&abs(q.z-v)<.69&&
          hypot(q.x-u,q.z-v)<min(.69,hypot(q.x-p.x,q.z-p.z))
        return !(p!==player&&closer(player))&&!people.some(closer)
      }
      const u=x+sin(angle)*length,v=z-cos(angle)*length
      if(free(u,p.z))p.x=u
      if(free(p.x,v))p.z=v
    }
    const d=hypot(p.x-x,p.z-z)
    if(p===player)p.speed=d/dt
    else{p.stride=d/dt;p.phase=(p.phase||0)+4.27*d}
  }
  function react(x,z){
    const centre={x,z}
    const nearby=people.filter(p=>!p.engaged&&!p.waiting&&!p.bold&&!p.duelCooldown&&dist(p,centre)<13)
      .sort((a,b)=>dist(a,centre)-dist(b,centre))
    for(const p of nearby){
      if(witnesses.size>=3)break
      // The origin of a vehicle event is inside the moving vehicle's hull.
      if(hero&&!clearLine(p,centre)&&dist(p,centre)>6)continue
      const kind=p.style===2||p.runner?'flee':p.style===1?'phone':p.style===3?'protest':'watch'
      const linger=hero&&(kind==='watch'||kind==='phone')
      witnesses.set(p,{centre,home:hold(p),kind,age:0,linger,duration:3.1+witnesses.size*.65})
    }
  }
  function crowd(dt){
    for(const p of cooling){
      p.duelCooldown=max(0,p.duelCooldown-dt)
      if(!p.duelCooldown)cooling.delete(p)
    }
    for(const [p,w] of witnesses){
      w.age+=dt
      if(w.linger&&rival){
        w.centre.x=(player.x+rival.body.x)/2;w.centre.z=(player.z+rival.body.z)/2
        if(dist(p,w.centre)<12)w.duration=max(w.duration,w.age+.65)
      }
      const left=w.duration-w.age
      if(left<=0){
        release(p,w.home);cooldown(p,.6);witnesses.delete(p)
        continue
      }
      const source=hero&&dist(player,p)<1.6?player:rival&&dist(rival.body,p)<1.6?rival.body:w.centre
      const flee=(w.kind==='flee'&&w.age<1.4)||dist(source,p)<1.6
      const desired=face(p,source)+(flee?Math.PI:0)
      // Follow the action without instant turns. A startled runner always
      // steps away from the source, even midway through turning around.
      p.heading=Number.isFinite(p.heading)?p.heading+clamp(delta(desired,p.heading),-8*dt,8*dt):desired
      p.progress=w.age%1;p.side=1
      p.recovery=clamp(max(1-w.age/.28,1-left/.5),0,1)
      move(p,desired,flee?2.55*dt:0,dt)
      p.action=flee&&p.stride>.3?'flee':w.kind==='flee'?'watch':w.kind
    }
  }

  function start(p){
    if(hero||player.driving||!p||p===player||p.engaged||p.duelCooldown>0||!(dist(player,p)<=3.5)||!clearLine(player,p))return false
    // The intro flag is temporary, but this particular person can still
    // accept a rematch after their route and the cooldown resume.
    if(p.bold)partners.add(p)
    if(!partners.has(p)&&(p.style===2||p.bold===false)){
      witnesses.set(p,{centre:{x:player.x,z:player.z},home:hold(p),kind:'flee',age:0,duration:2.2})
      notify('对方让开了',1.5)
      return false
    }
    home=hold(p)
    hero=fighter(player);rival=fighter(p)
    rival.bold=partners.has(p)
    delete player.stride
    pose(hero,'stance');pose(rival,'stance')
    player.speed=0;player.heading=face(player,p);p.heading=player.heading+Math.PI
    elapsed=retreat=lostSight=queued=endingTime=messageTime=0
    result='';aiWait=rival.bold?.72:1
    react((player.x+p.x)/2,(player.z+p.z)/2)
    play('alert')
    return true
  }
  function finish(){
    // Let witnesses lower their arms and put phones away at slightly
    // different times. Scene changes use cancel() for immediate cleanup.
    let wait=.5
    for(const w of witnesses.values()){
      w.duration=min(w.duration,w.age+wait)
      wait+=.13
    }
    release(rival.body,home);cooldown(rival.body,2.5)
    player.action='';player.contact='';player.progress=0;player.speed=0
    hero=rival=home=null
  }
  function leave(){
    if(hero)finish()
    result=''
  }
  function cancel(){
    leave()
    for(const [p,w] of witnesses)release(p,w.home)
    witnesses.clear()
    for(const p of cooling)p.duelCooldown=0
    cooling.clear()
  }
  function end(reason){
    result=reason
    if(reason==='escaped'||reason==='draw'){
      notify(reason==='escaped'?'已离开对峙':'双方收手',1.4);finish()
      return
    }
    const loser=reason==='won'?rival:hero
    pose(loser,'down',downTime)
    pose(loser===hero?rival:hero,'stance')
    player.speed=rival.body.stride=0
    play('down')
    notify(reason==='won'?'对方认输':'稍歇一下',1.8)
  }
  function recover(dt){
    endingTime+=dt
    const loser=result==='won'?rival:hero
    if(endingTime>=downTime+riseTime){finish();return}
    if(endingTime>=downTime&&loser.action!=='rise')pose(loser,'rise',riseTime)
    loser.body.progress=loser.action==='down'?endingTime/downTime:(endingTime-downTime)/riseTime
  }

  function spend(a,cost){a.energy=max(0,a.energy-cost);a.rest=.48}
  function attack(a){
    const second=a.combo>0
    a.side=-a.side
    a.combo=second?0:.8
    a.power=second?29:22
    if(a===hero)spend(a,second?18:14)
    pose(a,'punch',a===hero?(second?.49:.42):.8)
  }
  function impact(a,b){
    const gap=dist(a.body,b.body)
    if(gap>1.16||!clearLine(a.body,b.body)||(b.action==='dodge'&&b.body.progress<.86)){
      a.body.contact='miss'
      play('swing')
      if(a===hero)say('挥空 · 靠近一点')
      else if(b.action==='dodge')say('闪开了')
      return
    }
    if(guarding(b)&&b.energy>=16){
      if(b===hero)spend(b,16)
      a.body.contact='block'
      pose(b,'block',.22);play('block')
      say(b===hero?'挡住了':'对方格挡')
      return
    }
    a.body.contact='hit'
    b.hp=max(0,b.hp-(b===hero?17:a.power))
    b.combo=0
    play('hit')
    if(!b.hp){end(b===hero?'lost':'won');return}
    b.side=-a.side;pose(b,'hit',.27)
    if(b===rival){
      // Give the rival a readable response after a pair of blows.
      if(a.power===29){b.guardTime=.7;aiWait=.78}
      else aiWait=max(aiWait,.36)
    }else{queued=0;say('按住格挡')}
  }
  function tickPose(a,b,dt){
    a.rest=max(0,a.rest-dt);a.combo=max(0,a.combo-dt);a.guardTime=max(0,a.guardTime-dt)
    if(!a.rest&&a.action==='stance')a.energy=min(100,a.energy+dt*25)
    const previous=a.age
    a.age+=dt
    if(mobile(a)){a.body.progress=a.action==='guard'?min(1,a.age):a.age%1;return}
    a.body.progress=min(1,a.age/a.duration)
    if(a.action==='punch'&&previous<a.duration*impactAt&&a.age>=a.duration*impactAt)impact(a,b)
    if(!result&&a.age>=a.duration)pose(a,'stance')
  }
  function choose(a,guard){
    const desired=guard?'guard':'stance'
    if(a.action!==desired)pose(a,desired)
  }
  function input(c,dt){
    const x=clamp(c.x||0,-1,1),y=clamp(c.y||0,-1,1)
    const axis=hypot(x,y)
    if(c.punch&&(mobile(hero)||hero.action==='punch'))queued=.25
    if(mobile(hero)){
      if(c.dodge&&hero.energy>=24){
        queued=0;hero.combo=0;spend(hero,24)
        hero.side=x<0?-1:1
        hero.evade=player.heading+(axis>.2?atan2(x,y):Math.PI/2)
        pose(hero,'dodge',.42);play('dodge')
      }else if(queued&&hero.energy>=(hero.combo>0?18:14)){
        queued=0;attack(hero)
      }else choose(hero,c.guard&&hero.energy>=(guarding(hero)?16:22))
    }
    queued=max(0,queued-dt)
    if(!mobile(hero))return
    const speed=guarding(hero)?1.15:y<-.3?3.4:c.sprint?3:2.2
    move(player,player.heading+atan2(x,y),min(1,axis)*dt*speed,dt)
  }
  function opponent(gap,dt){
    aiWait=max(0,aiWait-dt)
    if(!mobile(rival))return
    choose(rival,rival.guardTime>0)
    if(!aiWait&&gap<1.14&&!guarding(rival)){
      attack(rival);aiWait=rival.bold?1.65:1.95
      return
    }
    const speed=gap>1.02?min(1.52,(gap-1)*6):gap<.8?-.65:0
    move(rival.body,rival.body.heading,speed*dt,dt)
  }
  function actionMotion(a,b,dt){
    if(mobile(a))return
    let speed=0,heading=a.body.heading
    if(a.action==='punch'&&a.body.progress<impactAt){
      speed=clamp((dist(a.body,b.body)-.88)*9,0,1.55)
    }else if(a.action==='dodge'){
      speed=3.8*sin(Math.PI*a.body.progress)
      heading=a.evade
    }else if(a.action==='hit')speed=-1.45*(1-a.body.progress)
    move(a.body,heading,dt*speed,dt)
  }
  function step(dt,c={}){
    if(!(dt>0&&Number.isFinite(dt)))return
    if(!hero&&!witnesses.size&&!cooling.size)return
    if(dt>.02){
      const n=ceil(dt*60)
      for(let i=0;i<n;i++)step(dt/n,i?{...c,punch:false,dodge:false}:c)
      return
    }
    crowd(dt)
    if(!hero)return
    if(result){recover(dt);return}
    elapsed+=dt;messageTime-=dt
    const p=rival.body
    player.heading=face(player,p);p.heading=player.heading+Math.PI
    input(c,dt);opponent(dist(player,p),dt)
    actionMotion(hero,rival,dt);actionMotion(rival,hero,dt)
    player.heading=face(player,p);p.heading=player.heading+Math.PI
    retreat=c.y<-.6?retreat+dt:0
    lostSight=clearLine(player,p)?0:lostSight+dt
    if(dist(player,p)>4.25||retreat>1.2||lostSight>1.1){end('escaped');return}
    if(elapsed>=45){end('draw');return}
    tickPose(hero,rival,dt)
    if(!result)tickPose(rival,hero,dt)
  }
  return {start,step,cancel,leave,react,
    get active(){return !!hero},
    get foe(){return rival?.body||null},
    get hp(){return hero?.hp??100},
    get stamina(){return hero?.energy??100},
    get rivalHP(){return rival?.hp??100},
    get guard(){return guarding(hero)},
    get ending(){return !!hero&&!!result},
    get outcome(){return result},
    get hint(){
      if(!hero)return ''
      if(result)return result==='won'?'对方认输':'起身中'
      if(rival.action==='punch'&&rival.body.progress<impactAt)return '注意格挡'
      if(messageTime>0)return message
      if(hero.energy<16)return '体力恢复中'
      if(guarding(hero))return '格挡中'
      return '后退可脱离'
    }
  }
}
