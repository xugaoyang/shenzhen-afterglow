import {snap,dist,clamp,overlaps,jobs,hitsSolid} from '../domain/game.js'
import {fleet} from '../domain/neighborhood.js'
import {canStand} from '../domain/placement.js'

// Dynamic traffic and scenery expose the same collision predicate to all modes.
export function collisionQuery(world){
  return (x,z,r)=>world.scenery(x,z,r)||world.vehicles.some(v=>!v.claimed&&overlaps(x,z,r,v))
}

export function createMovement({session,world,street,streetUI,input,ui,actions}){
  const {model}=session
  const {car,player,save}=model
  const {notify,feedback}=ui
  const {applyCar,controlHints,exitFrame,leaveRoom,cancelPhoto,outside,blocked,resume}=actions
  function alignCam(yaw){
    model.angle=yaw
    model.pitch=0
    input.resetCamera()
  }
  function changeView(){
    if(model.framing)return cancelPhoto()
    player.firstPerson=!player.firstPerson
    if(player.driving)session.firstDrive=player.firstPerson
    else session.firstWalk=player.firstPerson
    alignCam(player.heading)
    notify(player.firstPerson?'第一人称':'第三人称',1.4)
  }
  function returnCar(){
   if(!street?.reset())return
   car.vehicle=save.vehicle;car.kit=save.kit
   world.reserveSpawn(car)
   applyCar()
   if(player.driving){syncPlayer();alignCam(car.heading)}
  }
  function teleport(pos,showHints=true){
   returnCar()
   Object.assign(car,pos,{reverseHold:0,speed:0,steer:0,slip:0,energy:100,boost:false,drift:false,exhausted:false})
   player.driving=true;player.firstPerson=session.firstDrive
   syncPlayer();exitFrame();alignCam(car.heading)
   if(showHints)controlHints()
  }
  function syncPlayer(){
   player.x=car.x;player.z=car.z;player.heading=car.heading;player.speed=car.speed
  }
  function swap(){
   const {errand,job,stage,firstWalk,firstDrive}=session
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
   const {errand,run,job,started}=session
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
     if(jobs[job].time)session.elapsed+=5
   }
   resume()
   notify(errand?'已返回道路 · 脱困 +5 秒':run&&started?(jobs[job].time?'脱困 +5 秒 · 本局不计纪录':'已召车 · 本局扣 12 分'):'已回到最近的道路')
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

  return {alignCam,returnCar,teleport,syncPlayer,walk,swap,recover,changeView}
}
