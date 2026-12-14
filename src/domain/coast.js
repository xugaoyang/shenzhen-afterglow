// Pure rules for locating a sound, photographing the bay and following the promenade.
import {clamp,dist,tokens} from './game.js'
import {fleet,wallet} from './neighborhood.js'

export function locator(){
 let remaining=0,age=1
 return {
   tick(dt,gap){
     if(gap>=30){remaining=0;age=1;return false}
     age+=dt
     remaining-=dt
     if(remaining>0)return false
     // Carry fractional time across 90 Hz steps. Audio and both visual cues
     // take their edge from the same oscillator, even when sound is muted.
     remaining+=.155+.032*gap
     age=0
     return true
   },
   get intensity(){return Math.max(0,1-age/.21)**2}
 }
}

export const subjects=[
 {name:'春笋',low:22,high:61.5},
 {name:'深圳湾大桥',low:15,high:77}
]
export function composition(points,width,height){
 const [mid,top,base]=points
 const dx=mid.x-width/2,dy=mid.y-height/2
 const zones=[.5,1/3,2/3]
 const zone=zones.reduce((a,b)=>Math.abs(dx+width*(.5-b))<Math.abs(dx+width*(.5-a))?b:a)
 const name=zone===.5?'居中':zone<.5?'左三分':'右三分'
 const error=Math.hypot((mid.x/width-zone)*1.35,dy/height)
 const inside=p=>p.visible&&p.x>width*.035&&p.x<width*.965&&p.y>height*.035&&p.y<height*.965
 const hint=!inside(mid)?'把地标移回画面':!inside(top)?'向上抬，保留顶部':!inside(base)?'向下移，保留主体':''
 return {dx,dy,zone,name,hint,ok:!hint,score:hint?0:Math.round(clamp(100-Math.max(0,error-.024)*161,50,100))}
}

// Each stop is a real location in the district. Route order is optional.
export const stops=[
 {id:'chimes',x:31.6,z:119,name:'听风廊',action:'拨动风铃',hint:'海滨长椅对面，听七枚铜管合奏。',color:'#ffd081'},
 {id:'gulls',x:31.6,z:54,name:'海鸥栈道',action:'看海鸥起飞',hint:'靠近栏杆，看看等候海风的鸟群。',color:'#74e7ce'},
 {id:'scope',x:31.6,z:-114,name:'大桥眺望台',action:'使用望远镜',hint:'透过镜筒，远眺桥塔和过海的船。',color:'#ffac96'}
]
export function stamp(save,id){
 if(!stops.some(s=>s.id===id)||save.stamps.includes(id))return 0
 save.stamps.push(id)
 const award=save.stamps.length===stops.length?220:80
 save.credits+=award
 return award
}
export function vinylTip(save,origin){
 const short=fleet[1].cost-wallet(save)
 if(save.owned.includes(1)||short<1||short>200)return
 const point=tokens.filter((p,i)=>!save.collected.includes(i)&&dist(p,origin)<80)
    .sort((a,b)=>dist(a,origin)-dist(b,origin))[0]
 if(point)return {short,point}
}
