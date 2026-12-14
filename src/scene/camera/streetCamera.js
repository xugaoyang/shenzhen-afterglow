// Camera-only presentation. Neither a cut nor a wall can move an actor.
import {clamp,dist} from '../../domain/game.js'
const {cos,sin,min,max}=Math
export function frameStreet(camera,model,ratio,architecture){
 const {street,duel,player}=model
 if(!street||(!street.busy&&!duel.active))return
 function track(a,y,heading,left,back,height,zoom){
  const c=cos(heading),s=sin(heading),dx=-c*left-s*back,dz=-s*left+c*back
  const len=Math.hypot(dx,dz)
  let fraction=1
  for(let i=.4;i<len;i+=.15){
   if(architecture(a.x+i*dx/len,a.z+i*dz/len,.13)){fraction=Math.max(.1,(i-.22)/len);break}
  }
  camera.position.set(a.x+dx*fraction,height+(1-fraction)*.9,a.z+dz*fraction)
  camera.lookAt(a.x,y,a.z)
  camera.fov=min(91,zoom+(1-fraction)*28);camera.updateProjectionMatrix()
 }
 if(street.busy){
  const v=street.subject,u=street.progress
  const aim={x:v.x-1.04*cos(v.heading),z:v.z-1.04*sin(v.heading)}
  track(aim,.93,v.heading,4.12+.42*sin(Math.PI*u),3.4-1.95*u,2.02+.26*u,ratio<1?78:45)
  return
 }
 if(player.firstPerson){
  // Keep the other player's face in view at arm's length.
  camera.rotation.x=(duel.foe?.action==="down"?-.51:-.225)+clamp(model.pitch,-.42,.26)
  if(player.action==='down'||player.action==='rise'){
   const u=player.action==='down'?player.progress:1-player.progress
   camera.position.y-=1.03*u;camera.rotation.z=.31*u
  }
  return
 }
 const b=duel.foe,gap=dist(player,b)
 const aim={x:(player.x+b.x)/2,z:(player.z+b.z)/2}
 const narrow=ratio<1,zoom=narrow?1.36:1
 const back=(2.68+gap*.43)*zoom
 const left=(narrow?1.2:2.65)+min(gap,3)*.28
 const h=player.heading
 const ok=(sign)=>!architecture(aim.x-cos(h)*left*sign-sin(h)*back,aim.z-sin(h)*left*sign+cos(h)*back,.28)
 const sign=ok(1)||!ok(-1)?1:-1
 track(aim,.93,h,sign*left,back,max(1.98,2.13+gap*.18),narrow?62:49)
}
