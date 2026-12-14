// Street interactions are session-only. No vehicle, health bar, or moving NPC
// from here should ever become a property of the career save.
import {clamp,delta,dist,overlaps} from './game.js'
import {createTakeover,doorHandle} from './takeover.js'
import {createDuel} from './duel.js'
import {streetTaxi} from './traffic.js'

export const trafficNames={taxi:'出租车',suv:'SUV',car:'轿车'}
const face=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z)
const same=(a,b)=>a?.ref===b?.ref
const required=.6
const canReach=(a,b,blocked)=>{
 const n=Math.ceil(dist(a,b)/.32)
 for(let i=1;i<n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,.16))return false
 return true
}

export function walkerTarget(player,people,blocked){
 let best=null,score=Infinity
 for(const p of people){
  if(p.engaged||p.duelCooldown>0||Math.abs(p.x-player.x)>3.25||Math.abs(p.z-player.z)>3.25)continue
  const gap=dist(player,p)
  if(gap>3.25||gap<.44)continue
  const angle=Math.abs(delta(face(player,p),player.heading))
  const value=angle*2+gap*.34-(p.bold?.23:0)
  if(angle<.94&&value<score&&canReach(player,p,blocked)){
   score=value;best=p
  }
 }
 return best
}

// A selectable, real promenade pedestrian is used for the first encounter.
// Choose a clear position from their current route so neither actor is warped
// back to another part of town on release.
export function sparringSpot(people,blocked){
 const bay=people.filter(p=>p.x>26&&p.x<31&&Math.abs(p.z)<252&&!p.engaged&&!(p.duelCooldown>0))
 const quality=p=>Math.abs(p.z-86)+(p.x<29?32:0)+(p.runner?18:0)
 for(const partner of bay.sort((a,b)=>quality(a)-quality(b))){
  if([119,54,-114].some(z=>Math.abs(partner.z-z)<8))continue
  if(blocked(partner.x,partner.z,.38))continue
  for(const heading of [.94,1.38,2.15,-.24]){
   const pos={x:partner.x-Math.sin(heading)*1.88,z:partner.z+Math.cos(heading)*1.88,heading}
   if(blocked(pos.x,pos.z,.44)||!canReach(pos,partner,blocked))continue
   if(people.some(p=>p!==partner&&(dist(pos,p)<1.1||dist(partner,p)<1.4)))continue
   return {partner,pos}
  }
 }
 return null
}

export function streetSession({player,car,world,blocked,notify,play}){
 const {people,vehicles,scenery}=world
 const occupied=(x,z,r)=>blocked(x,z,r)||overlaps(x,z,r,car)
 const duel=createDuel({player,people,blocked:occupied,play,notify})
 // Project the torso with a generous margin before retiring a distant actor.
 const visible=p=>{
  if(!world.screenspace||typeof innerWidth==='undefined')return true
  const q=world.screenspace(p,.93)
  return q.visible&&q.x>-80&&q.x<innerWidth+80&&q.y>-100&&q.y<innerHeight+100
 }
 const ride=createTakeover({player,car,vehicles,people,visible,scenery,notify,play,react:(x,z)=>duel.react(x,z)})
 let locked=null,age=0,partner=null,intro=false,commands={}
 function stopWaiting(p){
  if(!p)return
  p.waiting=false;delete p.waitingHeading
 }
 function releasePartner(){
  if(partner){stopWaiting(partner);delete partner.bold;partner=null}
  intro=false
 }
 function resetInput(){
  if(locked?.kind==='duel'&&locked.ref!==partner)stopWaiting(locked.ref)
  age=0;locked=null;commands={}
 }
 function reset(){
  resetInput();releasePartner();duel.cancel()
  const hadCar=!!ride.vehicle
  ride.reset()
  return hadCar
 }
 function begin(place){
  if(place==='car'){
   const taxi=vehicles.find(v=>v.rank&&!v.claimed)
   if(!taxi)return null
   const pos={x:streetTaxi.x-2.32,z:streetTaxi.z+.70,heading:1.24}
   if(occupied(pos.x,pos.z,.35))return null
   intro=true
   return pos
  }
  const spot=sparringSpot(people,occupied)
  if(!spot)return null
  partner=spot.partner
  partner.bold=partner.waiting=true
  partner.heading=partner.waitingHeading=face(partner,spot.pos)
  partner.stride=0
  intro=true
  return spot.pos
 }
 function selection(){
  if(duel.active||ride.busy||player.driving)return null
  const v=ride.target
  if(v)return {kind:'car',ref:v,label:'抢车 · '+trafficNames[v.style]}
  const p=walkerTarget(player,people,occupied)
  return p?{kind:'duel',ref:p,label:'对峙'}:null
 }
 function hold(pressed,kind){
  if(!pressed){resetInput();return false}
  if(locked)return false
  const t=selection()
  if(!t||kind&&kind!==t.kind)return false
  locked=t;age=0
  if(t.kind==='duel'){
   t.ref.waiting=true
   t.ref.waitingHeading=face(t.ref,player)
  }
  return true
 }
 function pulse(name){
  if(!duel.active||duel.ending)return
  if(name==='leave'){duel.leave();resetInput();notify('已脱离对峙 · 继续漫游',1.45)}
  else commands[name]=true
 }
 function step(dt,controls){
  if(partner&&dist(partner,player)>5.5)releasePartner()
  if(intro&&!partner&&dist(player,streetTaxi)>6)intro=false
  if(locked){
   if(!same(selection(),locked))resetInput()
   else if((age+=dt)+1e-8>=required){
    const t=locked
    resetInput()
    if(t.kind==='duel'){
     stopWaiting(t.ref)
     duel.start(t.ref)
    }else ride.start(t.ref)
    releasePartner()
   }
  }
  const boarding=ride.busy, fighting=duel.active
  ride.step(dt)
  duel.step(dt,{...controls,...commands})
  commands={}
  if(boarding&&!ride.busy)return 'seated'
  if(boarding||ride.busy)return 'boarding'
  if(fighting||duel.active)return duel.active?'duel':'ended'
  return locked?'hold':''
 }
 function targetHUD(){
  const t=selection()
  if(!t)return null
  const car=t.kind==='car'
  const h=car?doorHandle(t.ref):null
  const p=car?world.screenspace(h,h.y):world.screenspace(t.ref,1.97*(t.ref.height||1))
  return {...t,...p}
 }
 return {ride,duel,selection,targetHUD,hold,resetInput,reset,begin,step,pulse,releasePartner,
  get intro(){return intro},get progress(){return clamp(age/required,0,1)},get holding(){return !!locked}}
}
