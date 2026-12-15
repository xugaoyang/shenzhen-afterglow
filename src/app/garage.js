import {fleet,switchVehicle} from '../domain/neighborhood.js'
import {paints} from '../domain/game.js'
import {kitReady,kits,paintLock} from '../domain/career.js'
import {driveGoals,driveProgress,equipFinish} from '../domain/garage.js'
import {createGaragePanels} from '../ui/garagePanels.js'

export function createGarage({session,world,ui,street,actions}){
  const {save,car}=session.model
  const {notify,txt,feedback}=ui
  const {store,resume,returnCar,updateQuest,startJob,setWeather}=actions
  const {garage,purchase}=createGaragePanels({session,street,ui})

  function applyCar(){
   car.vehicle=save.vehicle
   const finish=driveProgress(save).equipped?driveGoals[save.vehicle]:null
   world.paint(finish?finish.color:save.paint?paints[save.paint][1]:undefined)
   txt('carLabel',fleet[save.vehicle].name+(finish?' · '+finish.name:''))
   session.dirty=true
  }

  function locked(){
    return session.errand||session.job!==null&&session.started
  }
  function chooseCar(i,confirm){
    if(!fleet[i])return
    if(locked()){notify('挑战结束后可换车');resume();return}
    if(!switchVehicle(save,i,confirm)){purchase(i);return}
    applyCar();store();updateQuest();feedback('chime');garage()
  }
  function command(act){
    if(act==='garage'||act==='return-garage'){
      if(act==='return-garage')returnCar()
      garage()
      return true
    }
    if(act==='drive-challenge'||act==='drive-coat'){
      if(session.mode!=='garage'||street.ride.vehicle)return true
      if(act==='drive-coat'){
        if(equipFinish(save,!driveProgress(save).equipped)){
          store();applyCar();feedback('chime');garage()
        }
      }else if(session.job===null&&!session.errand&&!session.model.room){
        if(save.vehicle===2){setWeather('rain');store()}
        startJob(driveGoals[save.vehicle].job)
      }
      return true
    }
    const match=/^(buy|auto|kit|paint)-(\d+)$/.exec(act)
    if(!match)return false
    if(street.ride.vehicle){garage();return true}
    const [,name,id]=match,i=Number(id)
    if(name==='kit'){
      if(locked()){resume();notify('挑战结束后可更改调校')}
      else if(kits[i]&&kitReady(save,i)){save.kit=car.kit=i;store();garage()}
    }else if(name==='paint'){
      if(paints[i]&&!paintLock(save,i)){equipFinish(save,false);save.paint=i;store();applyCar();garage()}
    }else chooseCar(i,name==='buy')
    return true
  }
  return {command,applyCar,garage}
}
