import {fleet,switchVehicle} from '../domain/neighborhood.js'
import {paints} from '../domain/game.js'
import {kitReady,kits,paintLock} from '../domain/career.js'
import {createGaragePanels} from '../ui/garagePanels.js'

export function createGarage({session,world,ui,street,actions}){
  const {save,car}=session.model
  const {notify,txt,feedback}=ui
  const {store,resume,returnCar,updateQuest}=actions
  const {garage,purchase}=createGaragePanels({session,street,ui})

  function applyCar(){
   car.vehicle=save.vehicle
   world.paint(save.paint?paints[save.paint][1]:undefined)
   txt('carLabel',fleet[save.vehicle].name)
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
    const match=/^(buy|auto|kit|paint)-(\d+)$/.exec(act)
    if(!match)return false
    if(street.ride.vehicle){garage();return true}
    const [,name,id]=match,i=Number(id)
    if(name==='kit'){
      if(locked()){resume();notify('挑战结束后可更改调校')}
      else if(kits[i]&&kitReady(save,i)){save.kit=car.kit=i;store();garage()}
    }else if(name==='paint'){
      if(paints[i]&&!paintLock(save,i)){save.paint=i;store();applyCar();garage()}
    }else chooseCar(i,name==='buy')
    return true
  }
  return {command,applyCar,garage}
}
