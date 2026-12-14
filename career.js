// All times in seconds, distances in metres. Keep reward rules deterministic
// so restart, refresh and reloading old saves never pay the same bonus twice.
import {Z,jobs,taxiRoutes,paints,dist,clamp,delta,route} from './game.js'

export const ranks=['C','B','A','S']
export const kits=[
 ['街道','均衡的原厂调校'],
 ['抓地','转向灵敏，制动更强'],
 ['疾速','提速更快，加速上限更高']
]
export function loadCareer(old={}){
 const save={credits:0,records:{},paint:0,collected:[],sound:1,kit:0,grades:{},traces:{},...old}
 if(save.season!==2){
   save.legacyPaints=paints.slice(0,6).flatMap((p,i)=>save.credits>=p[2]?[i]:[])
   save.previousRecords=save.records
   save.records={};save.grades={};save.season=2
 }
 return save
}
export const completed=save=>Object.keys(save.grades).length
export const stars=save=>Object.values(save.grades).filter(n=>n>=2).length
export const kitReady=(save,i)=>i===0||i===1&&completed(save)>=1||i===2&&stars(save)>=2
export function paintLock(save,i){
 if(i===6)return save.wingLights?.length>=2?'':'展翅 2 种天气'
 if(i===7)return save.wingLights?.length>=4?'':'展翅 4 种天气'
 if(i===8)return Math.max(save.paceBest||0,save.paceRush||0)>=85?'':'跟跑 85 分'
 if(save.legacyPaints?.includes(i))return ''
 const goals=[]
 if(save.credits<paints[i][2])goals.push('¥'+paints[i][2])
 if(i===4&&completed(save)<3)goals.push('通关 3 项')
 if(i===5){
   if(completed(save)<5)goals.push('通关全部')
   if(save.collected.length<4)goals.push('4 张唱片')
 }
 return goals.join(' · ')
}
export function begin(id){
 const j=jobs[id]
 return {id,points:j.points,par:j.par,choice:'',comfort:100,steady:0,restored:0,tilt:0,drift:0,shots:[],crashes:0,rescues:0,
  park:0,trace:[],motion:null}
}
export function chooseRoute(run,kind){
 if(run.id!==3||!['coast','live'].includes(kind))throw Error('Invalid route')
 run.choice=kind
 run.points=[jobs[3].points[0],...taxiRoutes[kind]]
 run.par=kind==='coast'?43:65
}
export function stress(run,car,ctrl,dt,impact,aboard){
 const speed=Math.abs(car.speed)
 if(impact>4)run.crashes++
 if(car.drift&&speed>7)run.drift+=speed*dt
 if(run.id!==1&&!(run.id===3&&aboard))return
 // A fast turn spills more than a slow one; straight cruising is safe.
 const lateral=clamp((speed*Math.abs(car.steer)-11)/20,0,1)
 const braking=ctrl.brake?clamp((speed-13)/18,0,1):0
 const loss=(impact>4?clamp(impact*1.5,6,36):0)+dt*(12*lateral+13*braking+(car.drift?12:0))
 run.comfort=clamp(run.comfort-loss*(run.id===1?1:.85),0,100)
 if(run.id===1){
   const force=clamp(-car.speed*car.steer/14,-1,1)
   run.tilt+=(force-run.tilt)*(1-Math.exp(-dt*7))
 }else{
   const calm=loss===0&&!ctrl.brake&&speed>=6&&speed<=23&&Math.abs(car.steer)<.18
   run.steady=calm&&run.comfort<100?run.steady+dt:0
   if(run.steady>=4&&run.restored<12){
     const gift=Math.min(4,12-run.restored,100-run.comfort)
     run.restored+=gift;run.comfort+=gift;run.steady=0
   }
 }
}
export function score(run,seconds){
 const time=100-1.45*Math.max(0,seconds-run.par)
 let points=time
 if(run.id===1||run.id===3)points=run.comfort*.66+time*.34
 if(run.id===2)points=run.shots.reduce((a,b)=>a+b,0)/2
 if(run.id===4)points=time*.72+28*Math.min(1,run.drift/45)
 points=clamp(Math.round(points-(run.id===0||run.id===4?run.crashes*10:0)-run.rescues*12),0,100)
 const eligible=seconds<=run.par&&(run.id!==4||run.drift>=45)
 const grade=points>=92&&(!jobs[run.id].time||eligible)?3:points>=78?2:points>=56?1:0
 return {points,grade}
}
export function settle(save,run,seconds){
 const id=run.id,j=jobs[id],{points,grade}=score(run,seconds)
 const k=id===3?'3-'+run.choice:String(id)
 const best=save.records[k],first=save.grades[id]===undefined
 const newRecord=!!j.time&&!run.rescues&&(!best||Math.round(seconds*10)<Math.round(best*10))
 const upgrade=grade>(save.grades[id]??-1)
 const awards=[]
 if(first)awards.push(['首次完成',j.reward])
 if(upgrade&&grade>0)awards.push(['评级提升',150*(grade-(save.grades[id]||0))])
 if(newRecord&&best&&!run.rescues)awards.push(['刷新纪录',120])
 if(id===3&&run.choice==='live'&&!save.escort){awards.push(['首次护送',400]);save.escort=true}
 const change=awards.reduce((s,item)=>s+item[1],0)
 save.credits+=change
 if(newRecord){
   save.records[k]=seconds
   if(id===0||id===4)save.traces[id]=run.trace
 }
 save.grades[id]=Math.max(grade,save.grades[id]||0)
 return {grade,points,change,awards,first,best,newRecord}
}
export const TRACE_STEP=.125
export function recordFrame(run,car,elapsed){
 while(run.trace.length<=Math.floor(elapsed/TRACE_STEP)){
   run.trace.push([Math.round(car.x*100),Math.round(car.z*100),Math.round(car.heading*1000),Math.round(car.speed*10)])
 }
}
export function ghostFrame(trace,elapsed){
 if(!trace?.length)return null
 const f=elapsed/TRACE_STEP,i=Math.floor(f),a=trace[i],b=trace[i+1]
 if(!a||!b)return null
 const mix=(j,d)=>(a[j]+(b[j]-a[j])*(f-i))/d
 return {x:mix(0,100),z:mix(1,100),heading:a[2]/1000+delta(b[2]/1000,a[2]/1000)*(f-i),speed:mix(3,10)}
}
export function direction(prev,p,next){
 if(p.kind==='stop')return 'stop'
 if(p.kind!=='gate')return null
 if(!next)return 'finish'
 const angle=delta(Math.atan2(next.x-p.x,p.z-next.z),Math.atan2(p.x-prev.x,prev.z-p.z))
 return Math.abs(angle)<.7?'straight':angle>0?'right':'left'
}
export function navigation(player,goal,next){
 if(!goal)return []
 // The east ends of cross streets are closed with short railings.
 if((player.x<10.04)!==(goal.x<10.04)){
   const east=goal.x>=10.04?goal:player,west=east===goal?player:goal
   const block=Z.find(z=>Math.abs(z-east.z)<13)
   if(block!==undefined){
     const sign=block===300?-1:block===-300?1:west.z>=block?1:-1
     const z=block+sign*16
     const curb={x:6,z}
     const join=west.x>=-8?[west,curb]:route(west,curb)
     const path=[...join,{x:19,z},east]
     return east===goal?path:path.reverse()
   }
 }
 if(!player.driving){
   if(player.x>9.5&&goal.x>15&&Math.abs(goal.z-player.z)>46)
     return [player,{x:27,z:player.z},{x:27,z:goal.z},goal]
   if(goal.kind==='walk'||goal.kind==='photo'||dist(player,goal)<40)return [player,goal]
 }
 const direct=Math.abs(goal.x-player.x)<10.3||Math.abs(goal.z-player.z)<10.3
 const points=direct?[player,goal]:route(player,goal)
 if(next&&goal.kind==='gate')points.push(next)
 return points
}
