import {streetTaxi} from '../domain/traffic.js'
import {dist,snap} from '../domain/game.js'
import {places} from '../domain/places.js'
import {direction} from '../domain/career.js'
import {locator,stops,vinylTip} from '../domain/coast.js'
import {encounter} from '../domain/neighborhood.js'
import {findFootPoint} from '../domain/placement.js'
import {enterInterior,exitInterior,planEncounter,startOnFoot,advanceEncounter,planHandover} from '../domain/visits.js'
import {createExplorationPanels,placeDetails} from '../ui/explorationPanels.js'

const building=id=>places.find(p=>p.id===id)

export function createExploration({session,world,bay,ui,actions,kiosk}){
  const {model}=session
  const {player,car,save}=model
  const {txt,notify,feedback,money}=ui
  const panels=createExplorationPanels(ui,kiosk)
  const roaming=()=>session.job===null&&!session.errand
  const destination=id=>id==='npc'?{...session.candidate.npc,id}:building(id)
  const locations=()=>roaming()?[...places,destination('npc')]:places

  function visit(id){
    const p=destination(id)
    if(p)panels.visit(p,session.candidate,dist(player,p),roaming())
  }

  function walkTo(p){
    const heading=Math.atan2(p.x-car.x,car.z-p.z)
    const x=p.x-2.4*Math.sin(heading),z=p.z+2.4*Math.cos(heading)
    const point=findFootPoint({x,z,heading},car,actions.blocked)
    if(!point)return
    startOnFoot(model,{...point,heading})
    actions.alignCam(heading)
    actions.controlHints()
  }

  function travel(id,jump){
    const p=destination(id)
    if(!p)return
    if(!jump){
      actions.free({...p,kind:'waypoint'})
      notify('导航至'+p.name+' · 靠近后停稳互动')
      return
    }
    actions.free()
    const road=snap(p)
    const spot={x:road.x+Math.sign(p.x-road.x)*5.5,z:p.z,heading:id==='npc'&&session.candidate.index!==0?Math.PI:0}
    world.reserveSpawn(spot)
    actions.teleport(spot)
    walkTo(p)
    actions.updateQuest()
    txt('notice','')
  }

  function enterRoom(id){
    if(enterInterior(model,id,world.room(id)))actions.store()
    actions.alignCam(0)
    actions.updateQuest()
    actions.controlHints()
    actions.resume()
    feedback('chime')
    txt('notice','')
  }

  function leaveRoom(){
    if(!model.room)return
    const onFoot=exitInterior(model,building(model.room.id),actions.blocked,session.firstWalk,session.firstDrive)
    actions.alignCam(player.heading)
    actions.updateQuest()
    actions.controlHints()
    actions.resume()
    feedback('door')
    txt('notice','')
    if(!onFoot)notify('门口被挡住，已回到车内')
  }

  function rest(){
    panels.rest(save,actions.weatherButtons())
  }

  // Interactions use the same proximity rules for the HUD and the action button.
  function nearby(){
    if(model.encore)return actions.storySpot()
    if(bay.active||!roaming()||model.framing)return null
    if(model.room){
      const r=model.room
      if(dist(player,r.action)<2.15)return {id:'action',title:placeDetails[r.id][2],icon:r.id}
      if(dist(player,r.exit)<1.18)return {id:'leave',title:'回到街头',icon:'walk'}
      return null
    }
    if(!player.driving){
      if(dist(player,streetTaxi)<3.45&&world.vehicles?.some(v=>v.rank&&!v.claimed)){
        return {id:'encore',title:'司机来信 · 散场以后',icon:'talk'}
      }
      const site=stops.find(s=>dist(player,s)<4.65)
      if(bay.near(player)&&(!site||dist(player,bay.runner)<dist(player,site)))return {id:'pace',title:'加入沿海跟跑',icon:'walk'}
      if(site)return {id:'stop',site,title:site.action,icon:site.id==='scope'?'view':'loc'}
    }
    const p=locations().find(p=>dist(player,p)<(player.driving?13.8:5.4))
    if(!p)return null
    return {id:p.id,title:p.id==='npc'?'和'+p.name+'聊聊':'进入'+p.name,icon:p.id==='npc'?'talk':p.id}
  }

  function cashOut(amount){
    const earned=amount>0&&save.rainStory==='helping'
    if(earned)save.rainStory='unlocked'
    save.credits+=amount
    actions.store()
    actions.updateQuest()
    actions.resume()
    if(!amount)return
    feedback('pickup')
    if(earned)panels.rewardCard(amount,vinylTip(save,building('shop')))
    else notify('兼职收入  +'+money(amount))
  }

  function interact(){
    if(model.framing)return actions.shoot()
    const spot=nearby()
    if(!spot||session.mode)return
    if(player.driving&&Math.abs(car.speed)>2.5)return notify('先刹车停稳',1)
    switch(spot.id){
      case 'encore':return actions.encore()
      case 'pace':return bay.paceInfo()
      case 'stop':return bay.beginStop(spot.site)
      case 'leave':return leaveRoom()
      case 'action':
        if(model.room.id==='garage')return actions.garage()
        if(model.room.id==='home')return rest()
        return panels.shop(cashOut)
      case 'npc':
        feedback('event')
        return panels.chat(session.candidate)
      default:return enterRoom(spot.id)
    }
  }

  function streetTarget(){
    const t=session.errand
    model.searching=t.index===0&&t.step===0
    model.eventNpc=t.index===0?t.npc:null
    model.goal=t.points[t.step]
    model.turn=direction(t.points[t.step-1]||player,model.goal,t.points[t.step+1])
    session.radarTime=0
    actions.updateQuest()
  }

  function takeErrand(){
    actions.returnCar()
    const t=session.candidate
    const plan=planEncounter(t,car,actions.blocked)
    if(!plan){
      actions.resume()
      notify('步道被挡住，请挪车后再试')
      return
    }
    session.errand=t
    session.lastHit=-10
    session.signal=locator()
    model.pulse=0
    if(plan.driving){
      world.reserveSpawn(plan.spot)
      actions.teleport(plan.spot)
    }else{
      startOnFoot(model,plan.spot)
      actions.controlHints()
      actions.alignCam(player.heading)
    }
    streetTarget()
    actions.resume()
    feedback('event')
    notify(t.index?t.guide:'跟着信号走 · 越近闪得越快',2.2)
  }

  function tickStreet(dt,impact,wallTime=dt){
    const {errand:t,signal}=session
    if(t.index===1&&impact>8&&!t.damage)notify('相机有磕碰 · 再重撞一次就会损坏')
    if(model.searching){
      if(signal.tick(dt,dist(player,model.goal)))feedback('locator')
      model.pulse=signal.intensity
    }
    const result=advanceEncounter(t,model,dt,impact,wallTime)
    if(!result)return
    if(result.advance){
      streetTarget()
      feedback('checkpoint')
      if(t.index===0)notify('已拾取耳机 · 沿箭头送回给阿泽')
      return
    }
    if(!result.fail)actions.store()
    session.candidate=encounter(result.fail?t.index:save.nextResident)
    // Settle before the animation so skipping it and waiting both show the same receipt.
    if(!result.fail&&t.index===0){
      actions.release()
      const npc=t.npc
      Object.assign(player,planHandover(player,car,npc,actions.blocked))
      actions.alignCam(player.heading)
      model.eventNpc=npc
      model.goal=null
      model.path=[]
      model.handover={npc,progress:0,result}
      panels.handover()
      feedback('chime')
      return
    }
    finishStreet(t,result)
  }

  function finishStreet(t,result){
    feedback(result.fail?'fail':'win')
    Object.assign(car,{speed:0,slip:0,boost:false,drift:false})
    if(player.driving)actions.syncPlayer()
    actions.clearActivity()
    actions.updateQuest()
    panels.result(save,t,result,session.candidate,result.fail?'':bay.progress())
  }

  function rainyBay(){
    actions.free()
    actions.setWeather('rain')
    actions.store()
    const point=findFootPoint({x:31.7,z:-125,heading:.86},car,actions.blocked)
    if(!point)return notify('海滨步道被挡住，请稍后再试')
    Object.assign(player,point,{heading:.86,speed:0,driving:false,firstPerson:true})
    actions.alignCam(player.heading)
    model.pitch=-.12
    actions.controlHints()
    notify('拖动画面取景 · 在暂停菜单拍明信片',4)
  }

  function command(act){
    if(act.startsWith('visit-'))visit(act.slice(6))
    else if(act.startsWith('jump-'))travel(act.slice(5),true)
    else if(act.startsWith('go-'))travel(act.slice(3),false)
    else switch(act){
      case 'leave':leaveRoom();break
      case 'seaside':
        if(['title','journal','stamp','run-end','streetresult'].includes(session.mode)){
          session.candidate=encounter(0)
          travel('npc',true)
          interact()
        }
        break
      case 'explore':panels.explore(save,session.candidate,roaming());break
      case 'invitation':panels.invitation();break
      case 'walk-shop':case 'help-shop':
        save.rainStory='helping'
        actions.store()
        travel('shop',act==='help-shop')
        notify('进入鹏城便利，去收银台帮忙配一单货',3)
        break
      case 'bay-rain':rainyBay();break
      case 'vinyl':{
        const tip=vinylTip(save,building('shop'))
        if(tip){
          actions.free({...tip.point,vinyl:true,kind:'waypoint'})
          notify('找唱片 · 走近拾取  +¥200')
        }else actions.resume()
        break
      }
      case 'take':takeErrand();break
      case 'interact':interact();break
      case 'retry':
        if(session.job!==null||!session.errand)return false
        session.candidate=encounter(session.errand.index)
        travel('npc',true)
        takeErrand()
        break
      default:return false
    }
    return true
  }

  return {placeDetails,building,locations,visit,travel,leaveRoom,rest,nearby,interact,takeErrand,tickStreet,finishStreet,command}
}
