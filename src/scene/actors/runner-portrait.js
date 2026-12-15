// The close-up scalp, cheek, nose and jaw share one continuous surface.
// Everything is coloured in linear space so the software path needs no shaders.
import {Part,portrait} from './citizens.js'

const {sin,cos,abs,exp,pow,max,min,sqrt,PI}=Math
const tan=0xf4af7c,hair=0x251e25,cap=0x19314a,piping=0xff7434
const clamp=x=>max(0,min(1,x))
const bell=x=>exp(-x*x)
const spot=(x,y,u,v,w,h)=>bell((x-u)/w)*bell((y-v)/h)
const mix=(a,b,t)=>a+(b-a)*t

// Horizontal sections, in millimetres. Half-width, half-depth, centre.
const profile=[
 [0,3,4,-55],[3,18,20,-48],[7,28,29,-45],[11,36,39,-40],
 [16,44,48,-35],[22,53,56,-29],[29,60,62,-23],[35,65,67,-19],
 [43,69,72,-14],[50,71,76,-11],[56,73,79,-9],[60,74,81,-7],
 [65,75,83,-5],[71,77,85,-3],[77,79,87,-1],[81,80,88,0],
 [85,81,89,1],[88,82,90,2],[91,83,91,3],[94,84,92,3],
 [97,85,93,4],[101,86,94,4],[106,87,95,4],[112,87,96,4],
 [118,87,97,4],[123,87,98,5],[128,87,98,5],[133,87,98,5],
 [138,87,99,6],[143,87,100,6],[149,87,100,6],[155,88,101,7],
 [162,89,101,7],[172,89,101,7],[187,88,99,8],[208,82,92,9],
 [223,70,82,11],[237,52,61,12],[245,30,37,12],[250,1,1,11]
]
function section(y){
  let k=1
  while(k<profile.length-1&&profile[k][0]<y)k++
  const a=profile[k-1],b=profile[k],t=clamp((y-a[0])/(b[0]-a[0]))
  return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t)]
}

function sculpt(x,y){
  const u=abs(x)
  // The bridge flows into the brow. The nostril wings turn in under the tip.
  return 14.5*spot(x,y,0,110,10.2,27)+18*spot(x,y,0,94,12,9)
    +6*spot(u,y,10,90,6,6)-2*spot(u,y,7,85,3,3)
    +2.5*spot(u,y,34,143,30,8)-4.7*spot(u,y,33,124,21,10)
    +5*spot(u,y,49,101,24,14)-1.7*spot(u,y,59,70,15,20)
    +4.4*spot(u,y,4,65,25,12)+5*spot(u,y,0,27,31,12)
    -1.8*spot(u,y,0,44,17,4)+1.5*spot(u,y,3,76,2.5,6)
}
function depth(x,y){
  const [w,d,z]=section(y)
  return z-d*pow(max(0,1-pow(abs(x)/w,2.34)),1/2.34)-sculpt(x,y)
}

function complexion(h){
  h.surface(72,profile.length,(i,a)=>{
    const [y,w,d,z]=profile[i],u=sin(a),v=cos(a)
    const x=w*Math.sign(u)*pow(abs(u),.855),s=abs(x),front=clamp(v*3)
    const face=z-d*Math.sign(v)*pow(abs(v),.855)-sculpt(x,y)*front
    const cheek=spot(s,y,51,99,24,19)
    const under=spot(s,y,34,116,25,8)
    const nostril=spot(s,y,8,86,5,3)
    const chin=clamp((65-y+.31*s)/36)*clamp((107-y)/33)
    const brow=clamp((y-131)/45)*.53
    const lip=spot(s,y,4,57,21,7)
    const k=(1-.32*clamp((14-y)/14))*(1-.315*chin)
    const shade=k*(1-front*(brow+.16*under+.55*nostril+.14*lip)+.12*cheek)
    h.vertex(x*.001,y*.001,face*.001,tan,shade)
    const j=h.rgb.length-3
    // Warm blood at the bridge and cheeks, faint cool stubble on the jaw.
    const warmth=front*(cheek*.16+spot(s,y,0,94,12,9)*.19+under*.12)
    h.rgb[j+1]*=1-warmth+.09*chin
    h.rgb[j+2]*=1-.7*warmth+.24*chin
  })
}
const point=(x,y,lift=0,r=1)=>[x*.001,y*.001,(depth(x,y)-lift)*.001,r]

function eye(h,side,iris){
  const start=h.pos.length
  const line=[],lower=[],fold=[]
  const columns=23,rows=9
  for(let j=0;j<columns;j++){
    const q=j/(columns-1)*2-1,x=side*(33+18.5*q)
    const curve=pow(max(0,1-q*q),.82)
    const center=125.5+1.7*q
    const top=center+6.9*curve,base=center-5.4*curve
    line.push(point(x,top,1.7,curve*.73+.2))
    lower.push(point(x,base,1.6,curve*.56+.13))
    fold.push(point(x,top+3.2,.61,curve))
    for(let i=0;i<rows;i++){
      const y=mix(base,top,i/(rows-1)),z=depth(x,y)-1.2-3.1*curve*sin(PI*i/(rows-1))
      const index=h.pos.length/3
      h.vertex(x*.001,y*.001,z*.001,0xf1dfd0)
      iris.push([index*3,side,x,y,i])
      if(j&&i){
        const a=index-rows-1
        if(side===1)h.idx.push(a,a+1,index,index,index-1,a)
        else h.idx.push(a,index,a+1,index,a,index-1)
      }
    }
  }
  h.cord(0x9d5d49,.0012,lower,6)
  h.cord(0x271d24,.00183,[...line,point(side*55,129,.9,.08)],7)
  h.cord(0xad604b,.0009,fold)
  const end=h.pos.length
  // Thick inside end and a slightly raised outer arch give expression.
  const arch=side>0?1:-.75
  h.cord(hair,.00395,[[13,143,.49],[20,144,1.04],[31,146,1.1],[41,147,.98],[48,147,.83],[57,144,.48],[61,142,.03]].map(([x,y,r])=>point(side*x,y+arch,1.5,r)),8)
  h.cord(0x493035,.0012,[[17,141,.08],[24,142,.79],[38,145,.84],[53,145,.1]].map(([x,y,r])=>point(side*x,y+arch,.7,r)))
  const brow=h.pos.length
  h.cord(0xc78060,.00087,[[22,116,.02],[31,114,.82],[43,114,.55],[50,117,.08]].map(([x,y,r])=>point(side*x,y,.8,r)))
  h.oval(0x9f5142,side*.008,.086,(depth(8,86)-.6)*.001,.003,.0016,.0018,side*.19,0,0,8)
  return [start,end,brow]
}
function smile(h){
  const upper=[],lower=[],crease=[]
  for(let i=0;i<=16;i++){
    const q=(i-8)/8,x=q*25.5
    const y=60+4.1*q*q-1.7*q
    const t=1-q*q
    upper.push(point(x,y+t*(2.1+bell((abs(q)-.25)*6)),1.9,.13+t*.77))
    lower.push(point(x,y-2.6*t,2.5,.075+t*.93))
    crease.push(point(x,y,3.6,.13+.81*sqrt(t)))
  }
  h.cord(0xb05d49,.0026,upper,7)
  const lip=h.pos.length
  h.cord(0xd28161,.0032,lower,7)
  const line=h.pos.length
  h.cord(0x663833,.00165,crease,6)
  const creaseCount=h.pos.length-line
  h.cord(0xf7b883,.00068,[point(-8,57,4,.03),point(-1,56,4.8),point(8,56,4,.09)])
  return {lip,line,creaseCount}
}

function earsAndHair(h){
  for(const s of [-1,1]){
    h.oval(tan,s*.086,.103,.004,.013,.025,.015,-s*.205)
    h.oval(0xd37b5b,s*.09,.106,-.006,.007,.016,.009,-s*.22)
    h.cord(0xf7b482,.0025,[[s*.096,.105,-.013,.4],[s*.096,.117,-.01],[s*.092,.121,-.012],[s*.088,.119,-.014,.22]])
  }
  h.loft(hair,[[.109,.176,.186,.006,.66],[.132,.194,.212,.008],[.17,.195,.216,.008],[.195,.181,.204,.007],[.223,.126,.178,.013],[.242,.02,.027,.02]],36,.89,(v,a,i)=>{
    const f=[1,.7,.18,0,0,0][i]
    v[1]+=f*(.073*cos(a)+.005*sin(a*3))
    v[2]+=f*.018*(1-cos(a))
  })
  for(const s of [-1,1])for(let j=0;j<5;j++){
    const u=.068+.005*j,y=.143-.012*j
    h.cord(j===2?0x463136:hair,.0068,[[s*(u-.01),.181,-.072,.52],[s*u,.162,-.069+.008*j],[s*(u+.005),.148-.006*j,-.061+.008*j],[s*(u+.004),y,-.061+.008*j,.09]],7)
  }
}

function hat(h){
  h.loft(cap,[[.155,.194,.218,.011,.54],[.162,.201,.229,.011,.94],[.179,.203,.229,.011,1.07],[.214,.184,.209,.011],[.242,.141,.164,.011],[.255,.081,.091,.012],[.259,.009,.01,.012]],40,.9,(p,a,i)=>p[1]+=.015*cos(a)*(1-i/6))
  // A curved peak drops at the temples to shade the eyes.
  const visor=[]
  const start=h.pos.length/3
  for(let i=0;i<=28;i++){
    const q=i/14-1,x=q*.099,y=.176-.012*q*q,z=-.09-.089*sqrt(max(0,1-q*q))
    visor.push([x,y,z])
    for(const [dz,dy,tone] of [[-.062,.002,cap],[z,.003,cap],[z,-.001,piping],[z+.002,-.004,0x102034],[-.065,-.005,0x15203a]]){
      h.vertex(x,y+dy,dz,tone)
    }
  }
  for(let j=1;j<visor.length;j++)for(let k=1;k<5;k++){
    const i=start+5*j+k
    h.idx.push(i-6,i-5,i-1,i-1,i-5,i)
  }
  h.cord(piping,.0018,visor,6)
  for(const s of [-1,1]){
    h.cord(0x34536a,.0018,[[s*.063,.174,-.087],[s*.057,.218,-.079],[s*.039,.243,-.058],[0,.259,.012]])
    h.cord(0xbfe3db,.0018,[[s*.088,.182,-.056],[s*.1,.177,-.015],[s*.101,.173,.012,.25]])
    h.cord(0xfff6db,.0043,[[s*.008-.009,.199,-.105],[s*.008+.004,.215,-.099],[s*.008+.006,.217,-.098,.15]])
  }
  h.oval(piping,0,.259,.012,.009,.004,.008)
}

function closeHead(){
  const h=new Part(true),iris=[]
  complexion(h)
  const eyelids=[eye(h,-1,iris),eye(h,1,iris)]
  const lips=h.pos.length
  const {lip,line,creaseCount}=smile(h)
  const end=h.pos.length
  // A narrow occlusion stroke marks the nose wing without a separate mesh.
  for(const s of [-1,1]){
    h.cord(0xb56952,.00072,[point(s*12,84,.8,.15),point(s*15,88,1,.78),point(s*15,92,1,.45),point(s*13,96,.8,.08)])
    h.cord(0xc78260,.00083,[point(s*24,61,.8,.16),point(s*27,64,.81,.72),point(s*26,68,.82,.09)])
  }
  earsAndHair(h);hat(h)
  const geo=h.finish(),pos=geo.attributes.position,rgb=geo.attributes.color
  const base=pos.array.slice()
  let previous=-1,focusX,focusY,expression,raise,open
  function animate(blink,horizontal=0,vertical=0,smirk=0,brows=0,part=0){
    if(raise!==brows){
      for(const [,from,to] of eyelids)for(let j=from;j<to;j+=3){
        const weight=clamp((.063-abs(base[j]))/.049)
        pos.array[j+1]=base[j+1]+brows*weight*(base[j]<0?.0047:.0062)
      }
      raise=brows;pos.needsUpdate=true
    }
    if(blink!==previous){
      for(const [from,to] of eyelids)for(let j=from;j<to;j+=3){
        const q=(abs(base[j])-.033)/.0185
        pos.array[j+1]=mix(base[j+1],.124+.0017*q+.002*q*q,blink*.92)
      }
      previous=blink;pos.needsUpdate=true
    }
    if(horizontal!==focusX||vertical!==focusY){
      for(const [j,s,x,y,row] of iris){
        const dx=x-s*32.25-horizontal,dy=y-126.5-vertical
        const r=sqrt(dx*dx+dy*dy),disc=clamp((7.5-r)*1.55),pupil=clamp((4.9-r)*1.4)
        const warm=clamp(-dy*.19),shine=bell((dx+1.98)/1.28)*bell((dy-2.15)/1.25)
        const shade=.51+.45*min(1,(8-row)*.42)
        rgb.array[j]=mix(.88*shade,.044+.139*warm,disc)*(1-.88*pupil)+shine*1.52
        rgb.array[j+1]=mix(.818*shade,.02+.056*warm,disc)*(1-.79*pupil)+shine*1.52
        rgb.array[j+2]=mix(.76*shade,.019+.031*warm,disc)*(1-.66*pupil)+shine*1.49
      }
      focusX=horizontal;focusY=vertical;rgb.needsUpdate=true
    }
    if(expression!==smirk||part!==open){
      for(let j=lips;j<end;j+=3){
        const x=base[j]/.026
        const weight=max(0,1-x*x)
        const inside=j>=line&&j<line+creaseCount
        const seam=.060+.0041*x*x-.0017*x
        const move=inside?clamp(.5+(seam-base[j+1])/.0029):j>=lip?1:0
        pos.array[j+1]=base[j+1]+smirk*.0035*x*x-part*.004*weight*move
        pos.array[j+2]=base[j+2]-.0008*part*weight
      }
      open=part;expression=smirk;pos.needsUpdate=true
    }
  }
  animate(0)
  geo.userData.blink=animate
  return geo
}

const heads=new WeakMap()
export function head(){
  const geo=closeHead()
  const low=new Part(false)
  portrait(low,1,[tan,hair,piping],false)
  const far=low.finish()
  geo.userData.distant=far
  // The near eye/skin buffers are owned by this character, never shared
  // across actors. Switching detail preserves animation state and position.
  const levels={near:geo,far,animate:geo.userData.blink}
  heads.set(geo,levels);heads.set(far,levels)
  return geo
}

export function animateHead(head,{t,distance,look,nod,scan=0,check=0,progress=0}){
  const {near,far,animate}=heads.get(head.geometry)
  const useFar=distance>(head.geometry===far?9:11)
  head.geometry=useFar?far:near
  if(useFar)return
  // Quick eye motion leads the head turn. During the handover, glance
  // down at the case, make eye contact again, then nod and smile.
  const wave=(n,w)=>bell((progress-n)/w)
  const eyeTime=abs(t%4.07-2.71)
  const close=progress?wave(.715,.027):clamp((.109-eyeTime)/.087)
  const glance=.46*Math.tanh(4*sin(t*1.17))+.31*Math.tanh(5*cos(2.2*t))
  const inspect=progress?wave(.45,.19):0
  const relief=progress?clamp((progress-.53)/.26):0
  const focus=progress?inspect*3.6:-check*2.8-scan*3.9
  const syllable=progress?wave(.794,.038)+wave(.904,.04):0
  animate(close*close*(3-2*close),glance+focus,-3.1*look-.8*inspect,
    .11*sin(t*1.95)+.94*relief+.37*nod-.77*check,
    .74*scan-.35*check+.99*inspect+.42*relief,syllable)
}
