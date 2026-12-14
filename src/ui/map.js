import { X, Z, tokens } from '../domain/game.js'

const TAU = 2*Math.PI
const gold = '#ffe34d', ink = '#0a1525', aqua = '#58ffe6'
const font = 'Arial, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
const cache = { x:-530, z:-470, w:730, h:940, image:null }

function circle(c,x,y,r,color) {
  c.beginPath(); c.arc(x,y,r,0,TAU); c.fillStyle=color; c.fill()
}
function stroke(c,color,width) {
  c.lineWidth=width; c.strokeStyle=color; c.stroke()
}
function label(c,text,x,z,size,color='#f3fbff',halo=ink) {
  c.font='bold '+size+'px '+font
  c.textAlign='center'; c.textBaseline='middle'
  if (halo) {
    c.strokeStyle=halo; c.lineWidth=size*.27; c.strokeText(text,x,z)
  }
  c.fillStyle=color; c.fillText(text,x,z)
}

// Paint immutable geography once. Both maps sample this layer in world metres.
function geography() {
  if (cache.image) return cache.image
  const sheet=document.createElement('canvas')
  sheet.width=cache.w*2; sheet.height=cache.h*2
  const c=sheet.getContext('2d')
  c.scale(2,2); c.translate(-cache.x,-cache.z)
  const rect=(x,z,w,d,color)=>{c.fillStyle=color;c.fillRect(x,z,w,d)}
  const strip=(x,w,color)=>rect(x,cache.z,w,cache.h,color)
  strip(cache.x,cache.w,'#19283b')
  const water=c.createLinearGradient(34,0,160,0)
  water.addColorStop(0,'#247f96'); water.addColorStop(.45,'#17647e'); water.addColorStop(1,'#124269')
  strip(34,166,water)
  for(let i=0;i<7;i++) {
    c.beginPath()
    for(let z=cache.z;z<470;z+=5) {
      c.lineTo(38+16*i+Math.sin(z*.056+i*.78)*(1+i*.55),z)
    }
    stroke(c,'#96e0f339',1)
  }
  strip(8,26,'#2f6363'); strip(28,3,'#6eaeaa'); strip(33,1.2,'#97e3e2')
  for(let z=-460;z<470;z+=14) {
    circle(c,20,z,5,'#397773')
    circle(c,24,z+4,3,'#498e81')
  }
  const site=(x,z,w,d,h=0)=>{
    rect(x-w*.5-1,z-d*.5+2,w,d,'#0f1e30')
    rect(x-w*.5,z-d*.5,w,d,h?'#354a60':'#31445b')
    rect(x-w*.5,z-d*.5,w,1.6,'#536c80')
    if(w>26&&d>24) {
      rect(x-w*.31,z-d*.33,w*.62,d*.61,h?'#455970':'#3d5269')
      rect(x-w*.31,z-d*.33,w*.62,1.5,'#61798a')
    }
  }
  for(let x=-420;x<0;x+=120)for(let z=-360;z<=360;z+=120) {
    c.beginPath();c.rect(x-45,z-45,90,90)
    stroke(c,'#41566b',1.5)
    if(x===-60&&z===-120) {
      c.beginPath(); c.ellipse(x,z,31,41,0,0,TAU)
      c.fillStyle='#516f85';c.fill(); stroke(c,'#98becd',2)
      c.beginPath(); c.ellipse(x,z,17,24,0,0,TAU)
      c.fillStyle='#1d354a';c.fill(); stroke(c,'#7498ab',2)
    } else if(x===-60&&z===0) {
      site(-85,1,31,76); site(-42,-33,48,16); site(-53,34,38,13)
      site(-52,0,28,30);circle(c,-52,0,10,'#7697ab')
    } else if(x===-60&&z===120) {
      site(-34,143,35,41); site(-33,97,33,36); site(-81,127,39,71,1)
    } else if(x===-300&&z===-240) {
      site(x,z,84,44);site(x+16,z,14,18,1); site(x-16,z,14,18,1)
    } else if(x===-180&&z===-120) {
      site(x,z,75,60); site(-202,z,25,38,1); site(-158,z,25,38,1)
    } else {
      for(const u of [-1,1]) for(const v of [-1,1]) {
        const seed=(x-18*u+z-v*11)
        site(x+u*22.5,z+v*22.5,37+3*Math.sin(seed),36+4*Math.cos(seed),seed%3)
      }
    }
  }
  c.lineCap='round'
  c.beginPath()
  for(const x of X){c.moveTo(x,-300);c.lineTo(x,300)}
  for(const z of Z){c.moveTo(-360,z);c.lineTo(0,z)}
  stroke(c,'#111e31',21);stroke(c,'#607489',17);stroke(c,'#94a8b9',13)
  stroke(c,'#718699',1.4)
  for(const x of X) for(const z of Z) {
    rect(x-5,z-5,10,10,'#94a8b9')
  }
  // Only the street grid and promenade are playable.
  for(const [x,z,w,h] of [[-530,-470,159,940],[-371,-470,405,159],[-371,311,405,159]]) {
    rect(x,z,w,h,'#07122170')
  }
  cache.image=sheet
  return sheet
}

function atlasLabels(c,locations) {
  const has=id=>locations.some(p=>p.id===id)
  for (const [x,z,name] of [
    [-300,-240,'市民中心'],[-60,-240,'深圳湾口岸'],[-180,has('garage')?-151:-120,'科技园'],
    [-60,-120,'春茧'],[-52,0,'春笋'],[-60,has('shop')?143:120,'滨海里'],[-60,has('home')?264:240,'海岸城']
  ]) label(c,name,x,z,name.length>4?17:19)
  for(const [x,z,name] of [[-240,0,'南山大道'],[-120,118,'后海大道'],[0,-228,'滨海大道'],[57,0,'深圳湾公园']]) {
    const park=x>0
    for(let i=0;i<name.length;i++) label(c,name[i],x,z+(i-(name.length-1)/2)*(park?25:17),
      park?19:15,park?'#adf6ef':'#ecf7ff',park?'#11546a':'#354962')
  }
  label(c,'南 山 西 街',-300,60,15,'#ecf7ff','#354962')
  label(c,'N',-405,-318,18)
  c.beginPath(); c.moveTo(-405,-307);c.lineTo(-416,-277);c.lineTo(-405,-284);c.lineTo(-394,-277);c.closePath()
  c.fillStyle='#f3fafb';c.fill()
  c.fillStyle='#ff8068';c.beginPath();c.moveTo(-405,-307);c.lineTo(-416,-277);c.lineTo(-405,-284);c.fill()
  c.beginPath(); c.moveTo(-418,325); c.lineTo(-418,333); c.lineTo(-318,333); c.lineTo(-318,325)
  stroke(c,'#c5d6e3',2)
  label(c,'100 m',-368,322,14,'#d6e7f2')
}

// Keep the street colours on the atlas. The radar uses the same symbols
// without text so that they remain recognisable on small touch screens.
const locationTypes={
  shop:['便利店','#77f4ad'],
  garage:['车坊','#ff9361'],
  home:['公寓','#ffdfa9'],
  npc:['委托',aqua]
}
function drawLocation(c,id,x,y,r,selected){
  const color=locationTypes[id][1]
  c.save();c.translate(x,y);c.scale(r,r)
  c.beginPath()
  if(id==='npc'){
    c.moveTo(0,-1.14);c.lineTo(1.14,0);c.lineTo(0,1.14);c.lineTo(-1.14,0);c.closePath()
  }else{
    c.roundRect(-.95,-.95,1.9,1.9,.44)
  }
  if(selected)stroke(c,gold,.59)
  stroke(c,ink,.28);c.fillStyle=color;c.fill()
  c.fillStyle=ink
  if(id==='shop'){
    c.fillRect(-.55,-.06,1.1,.63)
    c.beginPath()
    c.moveTo(-.5,-.58);c.lineTo(.5,-.58);c.lineTo(.68,-.15)
    c.lineTo(-.68,-.15);c.closePath();c.fill()
    c.fillStyle=color;c.fillRect(-.39,.08,.35,.25);c.fillRect(.13,.08,.23,.49)
  }else if(id==='home'){
    c.beginPath()
    c.moveTo(-.72,-.08);c.lineTo(0,-.66);c.lineTo(.72,-.08);c.lineTo(.53,-.08)
    c.lineTo(.53,.57);c.lineTo(-.53,.57);c.lineTo(-.53,-.08);c.closePath();c.fill()
    c.fillStyle=color;c.fillRect(-.15,.05,.3,.54)
  }else if(id==='garage'){
    c.rotate(Math.PI*.25)
    circle(c,0,-.34,.408,ink);circle(c,0,.52,.218,ink)
    c.fillRect(-.163,-.27,.326,.79)
    c.fillStyle=color;c.fillRect(-.167,-.78,.334,.492)
    circle(c,0,.532,.095,color)
  }else{
    c.fillRect(-.129,-.625,.258,.742);circle(c,0,.432,.146,ink)
  }
  c.restore()
}

function localMarkers(c,locations,xy,large,unit,radius,occupied,target){
  const pins=[]
  for(const point of locations){
    const {id,name}=point
    if(!locationTypes[id])continue
    const selected=target&&Math.hypot(point.x-target.x,point.z-target.z)<3
    const [ax,ay]=xy(point)
    const r=unit*(large?1.13:1.26)
    let x=ax,y=ay
    if(large){
      // Separate the shop from the record on the opposite kerb. Its door
      // is still under the icon, including when the player stands beside it.
      if(id==='shop')x-=unit*.36
    }else{
      if(Math.hypot(ax,ay)>radius+.4*r)continue
      // Avoid the heading arrow, parked car and nearby records. Prefer a
      // short leader to completely hiding a door under the player marker.
      let score=Infinity
      for(const d of [0,.7,1.35,2.1,2.6,3.2]){
        for(let i=0;i<(d?12:1);i++){
          const a=i*TAU/12,u=ax+Math.cos(a)*d*r,v=ay+Math.sin(a)*d*r
          if(Math.hypot(u,v)>radius-r*1.08)continue
          let cost=d
          for(const [ox,oy,or] of occupied){
            cost+=Math.max(0,1.07+(or-Math.hypot(u-ox,v-oy))/r)*8
          }
          if(cost<score){x=u;y=v;score=cost}
        }
        if(score<=d)break
      }
      if(Math.hypot(x-ax,y-ay)>1.4*r){
        c.beginPath();c.moveTo(ax,ay);c.lineTo(x,y)
        stroke(c,ink,r*.21);stroke(c,locationTypes[id][1],r*.095)
      }
      occupied.push([x,y,r*1.06])
    }
    pins.push({id,name,x,y,r,selected})
  }
  for(const {id,name,x,y,r,selected} of pins){
    drawLocation(c,id,x,y,r,selected)
    if(!large)continue
    const [short,color]=locationTypes[id]
    const title=id==='npc'&&name&&name.length<=3?name:short
    const seaSide=id==='npc'&&x>unit*12
    const offset=(1.67+.835*title.length)*unit
    const ly=id==='npc'&&y<-unit*15 ? y+.7*unit : y
    label(c,title,seaSide?Math.min(x+offset,radius-unit*(.82*title.length+.25)):x-offset,ly,1.65*unit,color)
  }
}

function record(c,x,y,r) {
  c.save(); c.translate(x,y); c.scale(r,r)
  circle(c,0,0,1.14,ink);circle(c,0,0,1,aqua);circle(c,0,0,.85,'#28182c')
  circle(c,0,0,.44,'#ff5085');circle(c,0,0,.14,ink)
  for(const a of [-.26,.74]){
    c.beginPath();c.arc(0,0,.6,a*Math.PI,(a+.29)*Math.PI);stroke(c,'#ffd0e4',.12)
  }
  c.restore()
}
function parked(c,x,y,r) {
  c.save();c.translate(x,y);c.scale(r,r)
  circle(c,0,0,1.12,ink);circle(c,0,0,1,'#94d5ff')
  c.beginPath();c.moveTo(-.69,-.04);c.lineTo(-.46,-.51);c.lineTo(.46,-.51);c.lineTo(.69,-.04);c.lineTo(.69,.33);c.lineTo(-.69,.33);c.closePath()
  c.fillStyle=ink;c.fill();c.fillRect(-.61,.24,.22,.31);c.fillRect(.39,.24,.22,.31)
  c.fillStyle='#94d5ff';c.fillRect(-.38,-.35,.76,.26)
  for(const x of [-.48,.48])circle(c,x,.13,.105,'#94d5ff')
  c.restore()
}
function destination(c,x,y,r) {
  c.save();c.translate(x,y);c.scale(r,r)
  c.beginPath(); c.moveTo(0,-1);c.lineTo(1,0);c.lineTo(0,1);c.lineTo(-1,0);c.closePath()
  stroke(c,ink,.32);c.fillStyle=gold;c.fill()
  circle(c,0,0,.38,ink);circle(c,0,0,.17,gold)
  c.restore()
}
function arrow(c,x,y,angle,r) {
  c.save(); c.translate(x,y); c.rotate(angle); c.scale(r,r)
  c.beginPath();c.moveTo(0,-1.17);c.lineTo(.79,.83);c.lineTo(0,.48);c.lineTo(-.79,.83);c.closePath()
  stroke(c,ink,.48); stroke(c,'#fff',.26)
  c.fillStyle=aqua;c.fill();c.restore()
}

export function drawMap(canvas,state,large=false) {
  const {player,car,target,path=[],collected=[],vehicles=[],angle=0}=state
  const locations=state.locations||[]
  const c=canvas.getContext('2d')
  const w=canvas.width, h=canvas.height, radius=Math.min(w,h)*.5
  const zoom=large?Math.min(w/520,h/700):radius/(player.driving?134:73)
  const bearing=large?0:angle, origin=large?{x:-180,z:0}:player
  const cos=Math.cos(bearing),sin=Math.sin(bearing)
  const xy=(p,limit=Infinity)=>{
    const dx=(p.x-origin.x)*zoom,dz=(p.z-origin.z)*zoom
    const scale=Math.min(1,limit/(Math.hypot(dx,dz)||1))
    return [(dx*cos+dz*sin)*scale,(dz*cos-dx*sin)*scale]
  }
  c.clearRect(0,0,w,h)
  c.save();c.translate(w/2,h/2)
  c.lineJoin=c.lineCap='round'
  if(!large){c.beginPath();c.arc(0,0,radius,0,TAU);c.clip()}
  c.save()
  c.rotate(-bearing);c.scale(zoom,zoom);c.translate(-origin.x,-origin.z)
  c.drawImage(geography(),cache.x,cache.z,cache.w,cache.h)
  if(large)atlasLabels(c,locations)
  for(const v of vehicles){
    if(v.claimed)continue
    if(!large&&Math.hypot(v.x-player.x,v.z-player.z)>radius/zoom+6)continue
    c.save();c.translate(v.x,v.z);c.rotate(v.heading||0)
    const length=Math.max(6,v.length||4)
    c.fillStyle='#33475d';c.fillRect(-1.85,-length/2,3.7,length)
    c.restore()
  }
  c.restore()
  const unit=large?zoom*12:radius*.1
  if(!large){
    const view=c.createRadialGradient(0,0,0,0,0,radius*.62)
    view.addColorStop(0,'#64ffef87');view.addColorStop(1,'#64ffef00')
    c.beginPath();c.moveTo(0,0);c.arc(0,0,radius*.62,-2.23,-.91);c.closePath()
    c.fillStyle=view;c.fill()
  }
  if(path.length>=2) {
    c.beginPath()
    path.forEach((p,i)=>i?c.lineTo(...xy(p)):c.moveTo(...xy(p)))
    stroke(c,'#182139b8',unit*.94);stroke(c,gold,unit*.57)
  }
  const [px,py]=xy(player)
  const occupied=[[px,py,unit*1.44]]
  for(let i=0;i<tokens.length;i++){
    if(collected.includes(i))continue
    const [tx,ty]=xy(tokens[i])
    const close=large&&locations.some(p=>Math.hypot(p.x-tokens[i].x,p.z-tokens[i].z)<22)
    const r=unit*(close ? .73 : .94)
    record(c,tx,ty,r)
    if(!large)occupied.push([tx,ty,r*1.1])
  }
  const markerLimit=p=>{
    const alignNorth=Math.abs(Math.atan2(p.x-player.x,player.z-p.z))<.24
    return large ? Infinity : radius*(alignNorth ? .68 : .84)
  }
  const targetPoint=target&&xy(target,markerLimit(target))
  const targetIsPin=target&&locations.some(p=>Math.hypot(p.x-target.x,p.z-target.z)<3)
  if(targetPoint&&(!targetIsPin||(!large&&Math.hypot(...xy(target))>radius))){
    destination(c,...targetPoint,unit*1.03)
    occupied.push([...targetPoint,unit*1.12])
  }
  if(!player.driving&&car){
    const [cx,cy]=xy(car,markerLimit(car))
    // Pin nearby cars beside the pointer so a fresh dismount keeps both visible.
    const gap=Math.hypot(cx-px,cy-py),r=unit*.94
    const k=gap>0 ? Math.max(1,r*2.35/gap) : 1
    const x=gap?px+(cx-px)*k:px+r*2.35,y=py+(cy-py)*k
    parked(c,x,y,r)
    occupied.push([x,y,r*1.12])
  }
  if(!large)occupied.push([-sin*radius*.88,-cos*radius*.88,unit*1.04])
  if(locations.length)localMarkers(c,locations,xy,large,unit,radius,occupied,target)
  if(!large) {
    const vignette=c.createRadialGradient(0,0,radius*.72,0,0,radius)
    vignette.addColorStop(0,'#08132500');vignette.addColorStop(1,'#07132176')
    circle(c,0,0,radius,vignette)
    const nx=-sin*radius*.88,ny=-cos*radius*.88
    circle(c,nx,ny,unit*1.02,ink)
    label(c,'N',nx,ny+1,unit*1.35,'#ffffff',null)
  }
  arrow(c,px,py,(player.heading||0)-bearing,unit*1.14)
  c.restore()
}

// Invert the centered object-fit:contain rectangle, including letterboxing.
export function atlasPoint(canvas,clientX,clientY){
  const rect=canvas.getBoundingClientRect()
  const zoom=Math.min(rect.width/520,rect.height/700)
  return {x:-180+(clientX-rect.left-rect.width/2)/zoom,z:(clientY-rect.top-rect.height/2)/zoom}
}
