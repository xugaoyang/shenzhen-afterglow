import {awardDrive} from '../domain/garage.js'
import {addGrace} from '../domain/deliveryClock.js'
import {greeting} from '../domain/encore.js'
import {jobs,paints,clamp,dist,delta} from '../domain/game.js'
import {kits,kitReady,paintLock,begin,chooseRoute,stress,settle,recordFrame,ghostFrame,direction} from '../domain/career.js'
import {composition,subjects} from '../domain/coast.js'
import {weatherNames} from '../domain/neighborhood.js'
import {findFootPoint} from '../domain/placement.js'
import {createMissionPanels} from '../ui/missionPanels.js'

// The session owns the active run. Never capture that run at construction:
// retries and other activities replace it while keeping this controller alive.
export function createMissions({session,world,album,ui,actions}){
  const {model}=session
  const {car,player,save}=model
  const {txt,notify,feedback}=ui
  const panels=createMissionPanels(ui)
  const {clearActivity,teleport,alignCam,syncPlayer,updateQuest,resume,store,exitFrame,release,blocked}=actions

  function setTarget(){
    const {run,stage,job}=session
    model.goal=run?.points[stage]||null
    const prev=stage===0?jobs[job]?.start:run?.points[stage-1]
    model.turn=model.goal&&prev?direction(prev,model.goal,run.points[stage+1]):null
    session.radarTime=0
  }

  function startJob(index,intro=true){
    if(!Number.isInteger(index)||!jobs[index])return
    clearActivity()
    session.job=index
    session.run=begin(index)
    const j=jobs[index]
    model.ghost=null
    model.guest=index===3?{phase:'waiting',x:-251.8,z:206,heading:Math.PI/2,progress:0,speed:0}:null
    world.reserveSpawn(j.start)
    setTarget()
    teleport(j.start)
    if(index===0||index===4)recordFrame(session.run,car,0)
    txt('notice','')
    updateQuest()
    resume()
    if(intro)notify(index===3?'小夏  ·  '+(save.encore?.endings.length?greeting(save):'我在路边挥灯，别开过啦！'):j.brief,3.5)
  }

  function endJob(success,reason=''){
    const {run,elapsed}=session
    if(!run)return
    Object.assign(car,{speed:0,boost:false,drift:false,steer:0,slip:0})
    if(player.driving)syncPlayer()
    exitFrame()
    let reward=null,unlocks=[]
    if(success){
      const oldKits=kits.map((_,i)=>kitReady(save,i))
      const oldPaints=paints.map((_,i)=>!paintLock(save,i))
      reward=settle(save,run,elapsed)
      unlocks=[...kits.filter((_,i)=>!oldKits[i]&&kitReady(save,i)).map(k=>k[0]+'调校'),
        ...paints.filter((_,i)=>!oldPaints[i]&&!paintLock(save,i)).map(p=>p[0]+'车漆')]
      const prize=awardDrive(save,run,model.weather)
      if(prize)unlocks.push(prize)
      store()
    }
    feedback(success?'win':'fail')
    session.job=session.run=null
    model.goal=model.ghost=model.guest=model.turn=null
    updateQuest()
    panels.result(run,elapsed,reward,unlocks,reason)
  }

  function pass(){
    const {run,job}=session
    if(!run)return
    const turn=model.turn
    if(++session.stage>=run.points.length){endJob(true);return}
    run.park=0
    setTarget()
    exitFrame()
    updateQuest()
    feedback('checkpoint')
    if(turn==='left'||turn==='right'){
      const goal=model.goal
      run.bend={heading:Math.atan2(goal.x-player.x,player.z-goal.z),until:session.time+2.8,turn}
    }
    if(job===3&&session.stage===1)notify(run.choice==='coast'?'小夏  ·  沿海走吧，还能看会儿日落。':'小夏  ·  谢谢你陪我进场！',3)
    else if(job===2)notify('沿海滨步道向北走，可长按加速奔跑',3)
  }

  // Riding, leaving, escorting and saying goodbye share the same checkpoint
  // sequence. A parked car and its rider stay synchronized during door shots.
  function walkGuest(phase){
    const g=model.guest
    const side=Math.cos(car.heading)>0?-1:1
    const door={x:car.x+side*Math.cos(car.heading)*1.45,z:car.z+side*Math.sin(car.heading)*1.45}
    const entering=phase==='boarding'
    const from=entering?{x:g.x,z:g.z}:door,to=entering?door:{x:-13,z:-120}
    session.run.motion={from,to,age:0,duration:clamp(dist(from,to)/3.8+.42,1.6,3.8)}
    Object.assign(g,from,{heading:Math.atan2(to.x-from.x,from.z-to.z),phase,progress:0,speed:0})
    release()
    car.speed=car.steer=car.slip=0
    syncPlayer()
    txt('notice','')
    feedback('door')
  }

  function advanceGuest(dt){
    const {run}=session
    const m=run?.motion,g=model.guest
    if(!m||!g)return
    m.age+=dt
    g.progress=clamp(m.age/m.duration,0,1)
    if(g.phase==='thanks'){
      g.heading=m.heading+delta(1.94,m.heading)*Math.min(1,g.progress*3)
      if(g.progress>=1){run.motion=null;pass()}
      return
    }
    const f=clamp((g.progress-.08)/.8,0,1)
    g.x=m.from.x+(m.to.x-m.from.x)*f
    g.z=m.from.z+(m.to.z-m.from.z)*f
    g.speed=f>0&&f<1?dist(m.from,m.to)/(.8*m.duration):0
    if(g.progress<1)return
    release()
    run.motion=null
    if(g.phase==='boarding'){
      g.phase='riding'
      if(run.replay){chooseRoute(run,run.replay);pass()}
      else panels.chooseTrip(save,session.elapsed,run.grace)
    }else{
      feedback('crowd')
      if(run.choice==='live'){
        g.phase='escort';g.heading=-Math.PI/2;g.speed=0
        pass()
        notify('小夏  ·  一起走到灯牌下面吧！',3)
      }else endJob(true)
    }
  }

  function escortGuest(dt,target,gap){
    if(player.driving)return
    const g=model.guest
    if(g){
      const dx=clamp(player.x-1.75,-21,-13)-g.x
      g.speed=Math.min(Math.abs(dx)/dt,4.6)
      if(g.speed>.01)g.heading=dx<0?-Math.PI/2:Math.PI/2
      g.x+=Math.sign(dx)*g.speed*dt
      g.z=-120+clamp((-13-g.x)*.55,0,1.85)
    }
    if(gap>=3.15||(g&&dist(g,target)>=3.5))return
    feedback('crowd')
    if(!g){pass();return}
    release()
    session.run.motion={duration:2.05,age:0,heading:g.heading}
    Object.assign(g,{phase:'thanks',speed:0,progress:0})
  }

  function accuracy(){
    const aim=model.goal.aim,{low,high}=subjects[session.stage]
    const {width,height}=panels.viewport()
    return composition([aim.y,high,low].map(y=>world.screenspace(aim,y)),width,height)
  }

  function shoot(){
    if(!model.framing||session.mode)return
    const {run,stage}=session
    model.postcard=true
    try{
      world.render(0,session.time,true)
      const aim=accuracy(),subject=subjects[stage]
      if(!aim.ok){notify(aim.hint);return}
      if(world.obstructed(model.goal.aim,subject.high,subject.low)){
        notify('地标被挡住了 · 退出取景，换个位置试试');return
      }
      const light=weatherNames[model.weather]
      const src=panels.capture(subject.name,light)
      feedback('camera')
      run.shots[stage]=aim.score
      run.pictures??=[]
      run.pictures[stage]={src,title:subject.name+' · '+light}
      panels.picture(stage,aim,src)
    }finally{model.postcard=false}
  }

  function framePhoto(){
    const aim=model.goal.aim
    const {width,height}=panels.viewport()
    player.firstPerson=true
    player.speed=0
    const yaw=Math.atan2(aim.x-player.x,player.z-aim.z)
    const pitch=Math.atan2(aim.y-1.64,dist(player,aim))
    session.run.aim={yaw,pitch}
    player.heading=yaw+(session.stage?-1:1)*Math.min(.31,.38*width/height)
    alignCam(player.heading)
    model.pitch=pitch-.10
    model.framing=true
    panels.showFrame()
  }

  function adjustPhoto(dx,dy){
    const {yaw,pitch}=session.run.aim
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
    player.firstPerson=session.firstWalk
    alignCam(player.heading)
    release()
    notify('已退出取景 · 走回光圈可重拍')
  }

  // Impact is zero during the collision cooldown. Process steering and drift
  // every driving tick and signal the caller to stop if this ended the job.
  function drivingImpact(ctrl,dt,impact){
    const {run,job}=session
    if(!run)return false
    const before=run.comfort
    stress(run,car,ctrl,dt,impact,model.guest?.phase==='riding')
    if(job===3&&run.comfort>before)notify('小夏  ·  这样好多了，谢谢。  好感 +'+Math.ceil(run.comfort-before),2)
    if(run.comfort<before&&(impact>4||Math.ceil(before/20)>Math.ceil(run.comfort/20))){
      if(job===1)feedback('spill')
      notify(job===1?'咖啡洒了 · 入弯前先松油门':'小夏  ·  开慢点，我有点晕。',1.9)
    }
    if(run.comfort>0)return false
    endJob(false,job===1?'咖啡洒光了。提前减速，避免急转和碰撞。':'小夏提前下车了。试试更平稳的开法。')
    return true
  }

  function arrive(target,gap){
    const radius=player.driving?2.65:1.7
    if(target.vinyl?gap>radius:gap>=(target.id&&!player.driving?4.5:8))return
    model.goal=null
    if(!target.vinyl){
      notify(target.action?(player.driving?'停稳下车，沿步道靠近':'步行靠近 · '+target.action):'已抵达目的地')
      feedback('checkpoint')
    }
    updateQuest()
  }

  // raceTime carries wall time lost to a slow frame. Only simulation time
  // earns parking progress, with limited deadline relief for passenger and delivery jobs.
  function mission(dt,raceTime=dt){
    const {job,run,started}=session
    const target=model.goal,j=jobs[job]
    if(started&&j){
      session.elapsed+=raceTime
      addGrace(run,dt,raceTime)
      if(j.time&&session.elapsed>=j.time+(run.grace||0)){endJob(false,'已超时 · 在直路加速，进弯前提早松油门。');return}
      if(job===0||job===4){
        recordFrame(run,car,session.elapsed)
        model.ghost=ghostFrame(save.traces[job],session.elapsed)
      }
    }
    if(!target)return
    const gap=dist(player,target)
    if(target.kind==='waypoint')return arrive(target,gap)
    if(target.kind==='photo'){
      if(!player.driving&&gap<3.5){
        if(!model.framing){framePhoto();release()}
      }else if(model.framing)exitFrame()
      return
    }
    if(target.kind==='walk')return escortGuest(dt,target,gap)
    if(!player.driving||!started)return
    if(target.kind==='stop'){
      if(gap<6.5&&Math.abs(car.speed)<1.5){
        run.park+=dt
        if(run.park>=.6){
          if(job===3)walkGuest(session.stage===0?'boarding':'leaving')
          else pass()
        }
      }else run.park=0
    }else if(gap<10.5)pass()
  }

  function command(act){
    const {mode,run,stage}=session
    if(mode==='result'&&(act==='replay-coast'||act==='replay-live')){
      startJob(3)
      session.run.replay=act.slice(7)
      return true
    }
    if(act==='interact'&&model.guest?.phase==='thanks'&&!mode){
      run.motion=null
      pass()
    }else if(act.startsWith('trip-')&&mode==='trip'){
      const route=act.slice(5)
      if(!['live','coast'].includes(route))return false
      chooseRoute(run,route)
      resume()
      pass()
    }else if(/^job-\d+$/.test(act))startJob(Number(act.slice(4)))
    else if(act==='shoot')shoot()
    else if(act==='accept'){
      if(mode==='picture'&&run?.pictures?.[stage]){
        album.add(run.pictures[stage])
        resume()
        pass()
      }
    }else return false
    return true
  }

  return {startJob,mission,accuracy,adjustPhoto,cancelPhoto,advanceGuest,shoot,command,drivingImpact}
}
