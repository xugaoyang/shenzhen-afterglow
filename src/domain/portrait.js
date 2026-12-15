import {clamp} from './game.js'

// Time is in game seconds. A short response, a held smile and a release.
// The birds leave the rail after her eyes meet the camera.
export function callGuest(s){
  s.callTime=0
  s.flight={id:'gulls',age:0}
}
export function adjustPortrait(s,dx,dy){
  s.pan=clamp(s.pan+dx,-.33,.33)
  s.tilt=clamp(s.tilt+dy,-.19,.19)
}
export function posePortrait(s,g,dt){
  g.heading=Math.atan2(24.6-g.x,g.z-(s.wide?57.2:55.3))
  if(!s.flight)return
  s.callTime+=dt
  const t=s.callTime
  const u=clamp(Math.min(t/.52,(2.15-t)/.53),0,1)
  g.pose=u*u*(3-2*u)
  s.flight.age=Math.min(5,Math.max(0,t-.1))
  if(t>=5.25)s.flight=null
}
