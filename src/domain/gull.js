// The shutter, flock and camera use the same outing clock, including replays.
const liftOff=.47
const spread=liftOff+.73
const offShore=3
export function gullFrame(age){
 if(age<spread)return {quality:'early',hint:'等海鸥展开翅膀'}
 if(age<=offShore)return {quality:'perfect',hint:'展翅了 · 现在拍'}
 return {quality:'late',hint:'飞远了 · 可重拍'}
}
export const gullLaunch=i=>liftOff+(3-i)*.17

// East is +X. A small outward turn lets the four take-offs read against
// different sections of the bridge instead of merging into a single bird.
export function flight(a,i=1.5){
 const x=.96*a+.64*a*a
 return {x,y:1.64*a-.21*a*a+Math.min(1,a*2)*(.18*Math.sin(i*2.14)+.14*Math.sin(3.9*a)),
  z:-x*.65+(i-1.5)*.18*a}
}
