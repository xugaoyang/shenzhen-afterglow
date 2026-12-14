// Permanent rewards live in the career save. Album slots can be replaced or
// deleted without taking progress or an equipped paint away from the player.
import {fleet,wallet,weatherOrder,weatherNames} from './neighborhood.js'
import {gullFrame} from './gull.js'

export function nextCar(save){
 const vehicle=fleet[1]
 if(save.owned.includes(1))return null
 const balance=wallet(save)
 return {balance,cost:vehicle.cost,short:Math.max(0,vehicle.cost-balance),
   fraction:Math.min(1,balance/vehicle.cost)}
}
export function settlePace(save,result,advanced=false){
 const key=advanced?'paceRush':'paceBest'
 const previous=save[key]||0
 if((advanced&&!save.paceBest)||!result?.ok||!Number.isInteger(result.score)||result.score<60||result.score>100||result.score<=previous)return {bonus:0,record:false,paint:false}
 const paint=Math.max(save.paceBest,save.paceRush||0)<85&&result.score>=85
 const bonus=!advanced&&previous===0?120:0
 save[key]=result.score
 save.credits+=bonus
 return {bonus,record:true,paint}
}
export function snapWings(save,age,light){
 const quality=gullFrame(age).quality
 const fresh=quality==='perfect'&&weatherOrder.includes(light)&&!save.wingLights.includes(light)
 if(fresh)save.wingLights.push(light)
 return {quality,fresh,paint:fresh?({2:'海盐白',4:'晚霞紫'}[save.wingLights.length]||''):''}
}

export function wingTitle(light,quality){
 return '海鸥 · '+weatherNames[light]+' · '+({early:'初动',perfect:'展翅',late:'远飞'})[quality]
}
// The two panels only compare photos that the player has chosen to keep.
export function pairs(photos){
 return weatherOrder.map(w=>photos.findIndex(p=>p.title===wingTitle(w,'perfect'))).filter(i=>i>=0)
}

export function createTrial(car){
 let seconds=0,original=null,moving=false
 return {
  get active(){return !!original},
  get time(){return Math.max(0,seconds)},
  get moving(){return moving},
  start(){
   if(original)return false
   original={vehicle:car.vehicle,kit:car.kit,energy:car.energy,exhausted:car.exhausted}
   Object.assign(car,{vehicle:1,kit:0,energy:100,exhausted:false})
   seconds=45;moving=false
   return true
  },
  tick(dt,ctrl){
   if(!original)return false
   if(ctrl.gas||ctrl.brake)moving=true
   if(moving)seconds-=dt
   return seconds<=0
  },
  stop(){
   if(!original)return false
   Object.assign(car,original,{speed:0,drift:false,boost:false,steer:0,slip:0,reverseHold:0})
   original=null;moving=false;seconds=0
   return true
  }
 }
}
