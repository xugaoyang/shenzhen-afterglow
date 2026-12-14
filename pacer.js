// A separate runner keeps the public pedestrian routes and encounter pool
// untouched. The two centre lanes lie between the two streams of walkers.
import {clamp,dist,delta} from './game.js'
import {stops} from './coast.js'

const startZ=116, x=28.55, gulls=stops.find(p=>p.id==='gulls')
const spawn=Object.freeze({x:27.56,z:119,heading:0})
const finish=Object.freeze({x:28.1,z:gulls.z})
const course=startZ-finish.z
const speeds=[4.5,3.78,4.42],intervals=[6.15,2.55,6.25]

export function createPacer(){
 const runner={x,z:startZ,heading:Math.PI,style:0,pacer:true,runner:true,
    height:1.02,width:.95,stride:0,speed:0,phase:0,watch:0}
 let state,elapsed,credit,hint,rest,turnFrom,rush
 const phase=()=>clamp((startZ-runner.z)/course,0,1)
 const segment=()=>Math.min(3,1+Math.floor(phase()*3))
 const score=()=>Math.round(100*credit/course)
 function reset(){
   rush=false;state='ready';elapsed=credit=rest=0;hint='靠近领跑员'
   Object.assign(runner,{x,z:startZ,heading:Math.PI,stride:0,speed:0,watch:0})
 }
 reset()
 function near(p){
   return state==='ready'&&!p.driving&&dist(p,runner)<=4.5
 }
 function start(p,advanced=false){
   if(!near(p))return false
   rush=advanced;state='run';elapsed=credit=0;hint='跟住前方领跑员'
   turnFrom=runner.heading
   runner.watch=0
   return true
 }
 function cancel(){
   if(state!=='run')return
   state='return';rest=0;turnFrom=runner.heading
   runner.speed=runner.stride=0
 }
 function end(ok,reason){
   cancel()
   hint=reason
   return {ok,score:score(),reason}
 }
 function move(dz,dt){
   runner.z+=dz
   runner.speed=runner.stride=Math.abs(dz)/dt
   runner.phase+=Math.abs(dz)*4.27
 }
 function step(dt,p){
   if(!(dt>0))return null
   // Yield half a lane rather than crossing through a player who stops or
   // overtakes. Stay inside the two clear lanes reserved by traffic.js.
   const offset=p.x-x
   const shift=Math.abs(p.z-runner.z)<2.4&&Math.abs(offset)<.75
     ?(offset>0?-.85:.85):0
   runner.x+=clamp(x+shift-runner.x,-dt*2.4,dt*2.4)
   if(state==='return'){
     // Slow turn and jog back to the meeting point, even on a failed run.
     rest+=dt
     runner.heading=turnFrom+delta(Math.PI,turnFrom)*Math.min(rest/.72,1)
     const dz=Math.min(startZ-runner.z,dt*3.42*clamp((rest-.56)*3,0,1))
     move(dz,dt)
     if(rest>.72&&runner.z>=startZ)reset()
     return null
   }
   if(state==='ready'){
     const face=near(p)?Math.atan2(p.x-runner.x,startZ-p.z):Math.PI
     runner.heading+=clamp(delta(face,runner.heading),-3*dt,3*dt)
     runner.phase+=dt*8
     runner.stride=.61+.19*Math.sin(runner.phase*.38)
     return null
   }
   elapsed=Math.min(30,elapsed+dt)
   runner.heading=turnFrom+delta(0,turnFrom)*Math.min(elapsed/.38,1)
   if(p.driving||dist(p,runner)>14)return end(false,'离开了跟跑路线')
   const gap=p.z-runner.z,side=Math.abs(p.x-x)
   const inStep=gap>=1&&gap<=5&&side<=2.5
   const leg=segment()
   const pace=rush?intervals[leg-1]:speeds[leg-1]+clamp((3-gap)*.4,-1.22,1.55)
   const advance=Math.min(runner.z-finish.z+2.4,pace*dt*clamp((elapsed-.2)*4,0,1))
   // Only new distance to the destination earns credit. Stopping by the
   // finish line, waiting for the leader or retracing steps cannot farm it.
   if(inStep)credit+=Math.min(advance,Math.max(0,runner.z-finish.z))
   move(-advance,dt)
   const atFinish=phase()>=1
   if(atFinish&&dist(p,finish)<=2.6&&dist(p,gulls)<4.65){
     return score()>=60?end(true,'抵达海鸥栈道'):end(false,'同步不足 60 分')
   }
   if(elapsed>=30-1e-8){elapsed=30;return end(false,'跟跑时间到')}
   hint=atFinish?'靠近海鸥栈道':side>2.5?'靠近领跑员的跑道':
     gap<1?'跑快了 · 放慢脚步':gap>5?'有些远 · 加速追上':
     ['同步中 · 跟住','同步中 · 缓一缓','同步中 · 最后一段'][leg-1]
   if(rush&&!atFinish&&side<=2.5){
     const cue=gap<1?'跑过了 · 等一下':gap>5?'落后了 · 加速':
       leg===2?(gap<3?'放慢脚步':'轻推跟上'):(gap>3?'冲刺跟上':'保持节奏')
     hint=cue+'　'+(gap<0?'领先':'落后')+Math.abs(gap).toFixed(1)+' 米'
   }
   return null
 }
 return {runner,spawn,finish,start,step,cancel,reset,near,
   get advanced(){return rush},
   get active(){return state==='run'},
   get remaining(){return Math.max(0,30-elapsed)},
   get progress(){return phase()},
   get segment(){return segment()},
   get score(){return score()},
   get hint(){return hint}}
}
