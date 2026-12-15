import {canHold} from '../domain/curb.js'
import {tokens,dist,drive,delta} from '../domain/game.js'

// A fixed 1/90 s game step. A pause, a handover, or a failed mission may
// end it early. raceTime retains the wall time on overloaded machines.
export function createStep({session,movement,input,ui,street,streetUI,bay,encore,missions,exploration,actions}){
  const {model}=session
  const {player,car,save}=model
  const {notify,feedback}=ui
  const {outside,store,controlHints,updateQuest,blocked}=actions
  const {release,down}=input
  const {syncPlayer,alignCam,walk}=movement

  function advanceStreet(dt,ctrl){
    const stick=streetUI.stick
    const result=street.step(dt,{
      x:stick?.x??ctrl.turn,y:stick?.y??(Number(ctrl.gas)-Number(ctrl.brake)),
      sprint:ctrl.boost,guard:streetUI.guarding||down('KeyK')
    })
    if(result==='seated'){
      release()
      player.firstPerson=session.firstDrive
      syncPlayer();alignCam(car.heading);controlHints();updateQuest()
    }else if(result==='ended'){release();alignCam(player.heading)}
    else if(result==='duel'){model.angle=player.heading;model.pitch=0}
    else if(result==='hold')player.speed=0
    return !!result
  }

  function advanceCar(dt,ctrl){
    const {job,stage,time}=session
    const holding=canHold(car,model.goal)&&!ctrl.gas
    const impact=holding?0:model.encore?encore.drive(ctrl,dt):drive(car,ctrl,dt,blocked)
    if(holding)Object.assign(car,{speed:0,steer:0,boost:false,drift:false,slip:0,reverseHold:0})
    model.braking=ctrl.brake||ctrl.hand||holding
    const crash=impact>4&&time-session.lastHit>.85
    if(missions.drivingImpact(ctrl,dt,crash?impact:0))return null
    if(crash){
      feedback('crash');session.lastHit=time
      if(job!==1&&!(job===3&&stage>0))notify('发生碰撞 · 松油门再转向',1.4)
    }
    syncPlayer()
    if(!input.dragging&&time>session.resetLook){
      session.steerLook*=Math.exp(-dt*4.8)
      model.pitch*=Math.exp(-dt*4)
    }
    const yaw=car.heading+session.steerLook+car.slip*.42
    model.angle+=delta(yaw,model.angle)*(1-Math.exp(-dt*(player.firstPerson?36:10)))
    return crash?impact:0
  }

  function pickups(){
    tokens.forEach((p,i)=>{
      if(save.collected.includes(i)||dist(player,p)>(player.driving?2.65:1.7))return
      save.collected.push(i)
      save.credits+=200
      store();updateQuest();feedback('pickup')
      notify('拾获'+p.name+' · +¥200'+(model.goal?.vinyl?'　车款已够 · 去车库试驾薄荷 S':' · '+save.collected.length+' / 6'),2.25)
    })
  }

  return function step(dt,ctrl,raceTime=dt){
    session.time+=dt
    if(model.handover){
      const cut=model.handover
      cut.progress=Math.min(1,cut.progress+dt/2.1)
      if(cut.progress>=1)exploration.finishStreet(session.errand,cut.result)
      return
    }
    if(model.room)return walk(dt,ctrl)
    if(bay.advance(dt,ctrl))return
    if(outside()&&advanceStreet(dt,ctrl))return
    if(encore?.animate(dt,ctrl))return
    if(session.run?.motion)return missions.advanceGuest(dt)
    if(ctrl.gas||ctrl.brake)session.started=true
    if(model.framing){
      missions.adjustPhoto(ctrl.turn*dt*.42,(Number(ctrl.gas)-Number(ctrl.brake))*dt*.35)
      return
    }
    let impact=0
    if(player.driving)impact=advanceCar(dt,ctrl)
    else walk(dt,ctrl)
    if(impact===null||bay.trying)return
    if(model.encore)return encore.tick(dt,impact)
    pickups()
    if(session.errand)exploration.tickStreet(dt,impact,raceTime)
    else missions.mission(dt,raceTime)
  }
}
