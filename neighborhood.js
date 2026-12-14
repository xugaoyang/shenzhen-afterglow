// The wallet is cumulative income minus purchases. v0.2 paint thresholds
// continue to use lifetime earnings, so a purchase never removes a paint.
import {clamp,dist} from './game.js'

export const fleet=[
 {name:'烈橙 GT',color:0xff5425,cost:0,type:'运动跑车',detail:'直线加速快，适合环线漂移'},
 {name:'薄荷 S',color:0x18ceb0,cost:800,type:'双拼两厢',detail:'转向轻快，适合街区穿行'},
 {name:'远山 X',color:0xebb657,cost:2000,type:'城市越野',detail:'车身稳定，湿地抓地力强'}
]
export const weatherNames={day:'晴昼',sunset:'落日',night:'霓虹夜',rain:'雨夜'}
export const weatherOrder=Object.keys(weatherNames)
export const wallet=s=>Math.max(0,s.credits-s.spent)
export function restoreCity(s){
 s.owned=[0,...fleet.map((_,i)=>i).filter(i=>i&&Array.isArray(s.owned)&&s.owned.includes(i))]
 if(!s.owned.includes(s.vehicle)||!fleet[s.vehicle])s.vehicle=0
 if(!Number.isFinite(s.spent)||s.spent<0)s.spent=0
 if(!weatherOrder.includes(s.weather))s.weather='sunset'
 s.streetCount=s.streetCount||0
 if(!['helping','unlocked'].includes(s.rainStory))delete s.rainStory
 if(!Array.isArray(s.visits))s.visits=[]
 return s
}
export function switchVehicle(s,id,buy=false){
 const v=fleet[id]
 if(!v||!Number.isInteger(id))return false
 if(!s.owned.includes(id)){
   if(!buy||wallet(s)<v.cost)return false
   s.spent+=v.cost;s.owned.push(id)
 }
 if(s.vehicle!==id)s.paint=0
 s.vehicle=id
 return true
}
export const residents=[
 {x:13.38,z:132,heading:-2.79,area:'深圳湾公园',name:'阿泽',appearance:'runner',dialogueSide:-1},
 {x:-105.45,z:4,heading:-Math.PI/2,area:'后海大道',name:'小禾',appearance:'courier',dialogueSide:1},
 {x:-254.45,z:-219,heading:Math.PI/2,area:'市民中心',name:'老罗',appearance:'driver',dialogueSide:1}
]
export const errandNames=['海边寻音','后海急件','街角试车']
const gate=(x,z,name)=>({x,z,kind:'gate',name})
const walk=(x,z,name)=>({x,z,kind:'walk',name})
export function encounter(index,random=Math.random){
 const npc=residents[index]
 const alt=random()<.5
 const base={npc,index,title:errandNames[index],step:0,clock:0,damage:0,park:0}
 if(index===0){
   const hidden=walk(25.94,alt?91.02:156.02,'去长椅旁找耳机')
   return {...base,limit:80,reward:420,
     brief:'“刚才在步道的长椅边系鞋带，耳机盒不见了。能帮我找找吗？靠近它会响。”',
     guide:alt?'沿步道往北找，留意长椅边的闪光。':'沿步道往南找，留意长椅边的闪光。',
     points:[hidden,walk(npc.x,npc.z,'送还耳机')]}
 }
 if(index===1){
   const destination=alt?{x:-6,z:103,name:'鹏城便利'}:{x:-6,z:229,name:'深圳湾公寓'}
   return {...base,limit:90,reward:600,
     brief:'“客户等着用这台相机，麻烦你开车送到'+destination.name+'门口。里面的镜头可经不起两次重撞。”',
     guide:'在终点停稳，避开车流。',points:[{...destination,kind:'stop'}]}
 }
 const track=alt?[gate(-240,-60,'右转'),gate(-360,-60,'左转'),gate(-360,60,'终点')]:
 [gate(-240,-180,'左转'),gate(-120,-180,'右转'),gate(-120,60,'终点')]
 return {...base,limit:58,reward:550,
   brief:'“帮我试试新路线吧，按顺序穿过三个检查点。能漂移过弯的话，我再加一笔！”',
   guide:'漂移累计 12 米，额外 +¥150。',points:track,drift:0}
}
export function newResident(previous,random=Math.random){
 return (previous+1+Math.floor(clamp(random(),0,.9999)*2))%residents.length
}
export function updateErrand(task,player,car,dt,impact=0,wallTime=dt){
 if(task.finished)return null
 task.clock+=wallTime
 const p=task.points[task.step],gap=dist(player,p)
 if(impact>8)task.damage++
 if(task.index===2&&car.drift&&player.driving)task.drift+=Math.abs(car.speed)*dt
 const fail=task.clock>=task.limit?'没赶上约定时间':task.index===1&&task.damage>=2?'相机摔坏了':''
 let passed=false
 if(p.kind==='walk')passed=!player.driving&&gap<(task.index===0&&task.step===0?2.15:3.6)
 else if(p.kind==='stop'){
   task.park=player.driving&&gap<6.5&&Math.abs(car.speed)<1.5?task.park+dt:0
   passed=task.park>=.6
 }else passed=player.driving&&gap<10.5
 if(!fail&&!passed)return null
 if(!fail&&task.step+1<task.points.length){task.step++;return {advance:true}}
 task.finished=true
 const bonus=task.index===2&&task.drift>=12?150:0
 return {reward:fail?0:task.reward+bonus,fail,bonus:fail?0:bonus}
}
export const goods=['冻柠茶','饭团','牛奶','关东煮','肠粉','椰子水']
export function order(round,random=Math.random){
 const choices=goods.map((_,i)=>i)
 return Array.from({length:round+1},()=>choices.splice(Math.floor(random()*choices.length),1)[0])
}
export const wages=matches=>[0,80,190,360][matches]||0
