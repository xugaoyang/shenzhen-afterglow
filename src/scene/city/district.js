import * as T from 'three'
import {cafeSeats} from './cafe.js'
import {martBackdrop,fitMart} from './shop-window.js'
import {figure} from '../actors/life.js'
import {runnerLook} from '../actors/runner-look.js'
import {animatePortrait} from '../actors/citizens.js'

import {places} from '../../domain/places.js'

const east=Math.PI/2
const designs=[
  {wall:-16.15,width:24,depth:.62,color:0x087c75,edge:0x39ffde,trim:0xffb038,
    brand:'PENGCHENG   MART',blade:'便利',label:'进 店',ink:'#035752',lit:'#43ffdc'},
  {wall:-137.12,width:20,depth:5.55,color:0x173555,edge:0xff743c,trim:0xffd85c,
    brand:'BAY   MOTORS',blade:'车坊',label:'进 店',ink:'#16243b',lit:'#ff6c33'},
  {wall:-16.63,width:11.38,depth:.62,color:0x47322c,edge:0xffdb99,trim:0xffc578,
    brand:'SHENZHEN   BAY   RESIDENCES',blade:'公寓',label:'回 家',ink:'#30252b',lit:'#ffd696'}
]
const pi=Math.PI, tau=2*pi, dark=0x152132,white=0xfff4d8
const font='"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'

// One atlas for all three places, including the view through the windows.
// Its unlit panels keep their detail in the evening and in software mode.
function artwork(){
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=2048
  const c=canvas.getContext('2d')
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  const disk=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
  const line=(points,width,col)=>{
    c.beginPath()
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
    c.lineWidth=width;c.strokeStyle=col;c.stroke()
  }
  const label=(text,x,y,sz,max,col='#fff8e7',weight=900)=>{
    c.fillStyle=col;c.font=weight+' '+sz+'px '+font
    c.textAlign='center';c.textBaseline='middle';c.fillText(text,x,y,max)
  }
  function halo(x,y,r,col){
    const grad=c.createRadialGradient(x,y,0,x,y,r)
    grad.addColorStop(0,col);grad.addColorStop(1,'rgba(255,174,80,0)')
    rect(x-r,y-r,2*r,2*r,grad)
  }
  const gradient=(a,b,h)=>{
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,a);g.addColorStop(1,b);return g
  }
  function workshop(side){
    rect(0,0,768,384,gradient('#19345b','#486384',384))
    if(side){
      for(let y=0;y<320;y+=17)rect(0,y,768,4,'#182739')
      for(let i=-1;i<13;i++)line([[60*i,324],[60*i+34,284]],17,'#fb9132')
      rect(0,321,768,63,'#1c2737')
      for(const x of [148,602]){
        disk(x,245,38,'#0c1d31');disk(x,245,31,'#79efff');disk(x,245,25,'#162e4c')
        for(let j=0;j<5;j++)line([[x,245],[x+24*Math.cos(j*tau/5),245+24*Math.sin(j*tau/5)]],4,'#79efff')
      }
      c.shadowColor='#76e8ff';c.shadowBlur=16
      line([[110,247],[37,244],[61,203],[208,165],[303,115],[425,115],[532,164],[704,185],[720,232],[642,245]],7,'#93f6ff')
      line([[187,245],[561,245]],6,'#93f6ff')
      line([[243,166],[507,166]],6,'#93f6ff')
      c.shadowBlur=0
      label('02    /    性能调校',384,58,35,469,'#e2f9ff')
    }else{
      rect(37,42,694,238,'#0f253e')
      for(let col=0;col<13;col++){
        const x=70+col*51
        rect(x,119,8,50+(col%3)*15,'#b3cddc');disk(x+4,115,13,'#bbcfd5')
        disk(x+4,115,7,'#102337')
        rect(x-4,169+(col%3)*15,16,27,col%2?'#fb7233':'#33939b')
      }
      label('01    /    车身工坊',385,68,37,466)
      rect(19,239,730,14,'#ffddad')
      rect(19,253,730,131,'#962f2a')
      for(let x=34;x<710;x+=176) for(let y=264;y<370;y+=34){
        rect(x,y,163,29,'#d34332');rect(x+13,y+4,135,6,'#a2bac3')
      }
    }
  }
  function lobby(side){
    rect(0,0,768,384,gradient('#ffcd8a','#624147',384))
    for(let x=0;x<768;x+=24)rect(x,0,6,384,'#91613e')
    rect(56,42,656,196,'#483232')
    rect(69,50,630,175,gradient('#2f565b','#159187',230))
    disk(292,120,37,'#f9ca79')
    for(let i=0;i<7;i++){
      const points=[]
      for(let j=0;j<=36;j++)points.push([69+17.5*j,166+i*7+14*Math.sin(i*.19+j*.32)])
      line(points,4,'#e4ce95')
    }
    rect(0,275,768,109,'#834e36')
    rect(0,271,768,12,'#f8d8aa')
    if(side){
      rect(289,212,160,47,'#2d2430');rect(355,259,30,12,'#4a3837')
      label('前   台',139,316,36,185)
    }else{
      rect(101,234,531,87,'#936e5b')
      rect(85,281,569,77,'#ce9259')
      for(const x of [138,220,465,528])rect(x,242,71,57,x===220?'#195865':'#ffe1a8')
    }
    for(const x of [100,590,655]){
      const y=x===590?62:98
      rect(x,0,5,y,'#321e2a');halo(x,y,128,'#ffeabeae');disk(x,y,24,'#ffeab6')
    }
  }
  designs.forEach(({lit,ink,brand,blade,label:action},i)=>{
    c.save();c.translate(0,i*664)
    rect(0,0,2048,663,ink)
    c.shadowColor=lit;c.shadowBlur=6
    label(places[i].name,768,59,109,i===2?840:650)
    label(brand,768,129,25,735,lit,700)
    c.shadowBlur=0
    if(i===0){
      for(const x of [235,1300]){
        disk(x,75,61,'#ffb548');disk(x,75,53,'#023f46');label('24 H',x,75,38,91)
      }
    }else if(i===1){
      for(const x of [178,1156]) for(let j=0;j<4;j++)line([[x+52*j,114],[x+54+52*j,36]],27,j===3?'#ffebe1':lit)
    }else{
      for(const x of [190,1346]){
        disk(x,78,45,lit);rect(x-48,79,96,47,ink)
        for(let j=0;j<3;j++)rect(x-58,81+j*12,116,4,lit)
      }
    }
    rect(0,3,1536,5,lit);rect(0,148,1536,4,lit)
    rect(1554,0,494,158,lit);rect(1561,7,480,144,ink)
    label(blade,1801,76,113,409,'#fff6d4')
    for(let side=0;side<2;side++){
      c.save();c.translate(side*768,168);c.beginPath();c.rect(0,0,768,384);c.clip()
      if(i===0)martBackdrop(c,side)
      else if(i===1)workshop(side)
      else lobby(side)
      rect(0,0,768,384,i===0?'#171a2b4d':'#19233733')
      c.restore()
    }
    // The door is backed by a sight line down the aisle. The foreground
    // joinery, signage and goods are in 3D in front of this back wall.
    c.save();c.translate(1554,168);c.beginPath();c.rect(0,0,494,384);c.clip()
    const poly=(p,col)=>{
      c.beginPath();p.forEach(([x,y],j)=>j?c.lineTo(x,y):c.moveTo(x,y))
      c.closePath();c.fillStyle=col;c.fill()
    }
    rect(0,0,494,384,i===0?'#ddd9bf':i===1?'#344c65':'#efcca2')
    const van=[247,189], along=(x,y,f)=>[247+(x-247)*f,189+(y-189)*f]
    for(let j=0;j<6;j++){
      const f=1-j*.12
      line([along(179,-10,f),along(179,-10,f-.08)],7*f,'#fffde4')
      line([along(315,-10,f),along(315,-10,f-.08)],7*f,'#fffde4')
    }
    poly([[0,324],van,[494,324],[494,384],[0,384]],['#b6bdb0','#425165','#a38168'][i])
    for(let k=-6;k<=6;k++)line([[247+k*138,384],van],1,'#343d4833')
    for(let k=0;k<=7;k++)line([along(-115,384,1-k*.1),along(609,384,1-k*.1)],1,'#343d4844')
    for(const x of [0,494]){
      for(let y=79;y<=328;y+=20){
        const col=i===2?'#a38056':i===1?'#213146':['#5b6c68','#edc976','#997855','#c7ba8f'][y%7%4]
        poly([[x,y],[x,y+20],van],col)
        line([[x,y],van],2,'#eee6d3')
      }
    }
    rect(142,106,210,142,i===0?'#eadfb8':i===1?'#182a3d':'#ac7345')
    rect(142,111,210,36,ink)
    label(places[i].name,247,130,20,182)
    rect(153,197,188,51,ink);rect(149,190,196,7,'#fff3d5')
    rect(212,174,39,16,'#192f39')
    label(['收银台','接待中心','住户入口'][i],247,220,15,144)
    if(!i){
      for(const x of [0,494]){
        const at=(y,p)=>along(x,y,p)
        for(let j=0;j<4;j++){
          const a=185+j*43
          for(let k=0;k<14;k++){
            const f=1-k*.04,col=['#c68355','#a3ad66','#8b6a47','#ac7e81','#dcbb79'][Math.floor(k/4+j+1)%5]
            poly([at(a,f),at(a+40,f),at(a+40,f-.04),at(a,f-.04)],col)
            line([at(a+10,f-.01),at(a+10,f-.032)],5*f,'#f5ddab')
          }
          line([at(a+41,1),at(a+41,.44)],5,'#ffb54c')
        }
      }
    }
    if(i===0)rect(0,0,494,384,'#34202635')
    c.restore()
    const shelfNames=['鲜食便当','饮品','果茶','咖啡','今日烘焙','人气零食']
    for(let k=0;k<6;k++){
      const x=510+k*255
      rect(x,562,248,40,ink)
      label(i===0?shelfNames[k]:i===1?['轮胎','耗材','零件','机油','保养','调校'][k]:'深圳湾公寓',x+124,581,29,235)
    }
    // Two small service blades occupy the unused strip under the price tags.
    if(i===0)for(const side of [-1,1]){
      const x=side<0?512:768,fg=side<0?'#ffefb8':ink
      rect(x,610,246,46,side<0?ink:'#ffcc61')
      label(side<0?'便 民 雨 伞':'外 卖 取 餐',x+141,634,32,176,fg)
      if(side<0){
        c.beginPath();c.arc(x+25,631,16,pi,tau);c.fillStyle=fg;c.fill()
        line([[x+25,631],[x+25,647],[x+19,647],[x+17,642]],3,fg)
      }else{
        line([[x+18,626],[x+18,618],[x+31,618],[x+31,626]],3,fg)
        rect(x+10,626,29,20,fg)
      }
    }
    rect(10,565,483,94,lit);rect(15,570,473,84,ink)
    label(action,270,611,62,326)
    line([[58,630],[89,595],[120,630]],11,lit)
    line([[380,630],[411,595],[442,630]],11,lit)
    c.restore()
  })
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  return texture
}

// Vertex-colour batches avoid a mesh per shelf, light or mullion.
class Batch {
  pos=[];rgb=[];uv=[];index=[]
  face(a,b,d,e,col,uv){
    const n=this.pos.length/3
    this.pos.push(...a,...b,...d,...e)
    const color=new T.Color(col)
    for(let i=0;i<4;i++)this.rgb.push(color.r,color.g,color.b)
    this.index.push(n,n+1,n+2,n,n+2,n+3)
    if(uv){
      const [x,y,w,h]=uv, u=x/2048,v=1-y/2048,r=(x+w)/2048,s=1-(y+h)/2048
      this.uv.push(u,s,r,s,r,v,u,v)
    }
  }
  box(x,y,z,w,h,d,col,angle=0){
    const p=(a,b,c)=>[x+a*w*.5*Math.cos(angle)-b*h*.5*Math.sin(angle),
      y+b*h*.5*Math.cos(angle)+a*w*.5*Math.sin(angle),z+c*d*.5]
    const a=p(-1,-1,1),b=p(1,-1,1),c=p(1,1,1),d0=p(-1,1,1)
    const e=p(-1,-1,-1),f=p(1,-1,-1),g=p(1,1,-1),k=p(-1,1,-1)
    this.face(a,b,c,d0,col);this.face(f,e,k,g,col)
    this.face(e,a,d0,k,col);this.face(b,f,g,c,col)
    this.face(d0,c,g,k,col);this.face(e,f,b,a,col)
  }
  // A revolved profile, used for merchandise, tyre walls and furnishings.
  round(x,y,z,r,h,col,n=12,axis='y',rTop=r){
    const p=(j,s)=>{
      const a=j*tau/n,rad=s>0?rTop:r,u=rad*Math.cos(a),v=rad*Math.sin(a)
      return axis==='y'?[x+u,y+h*s,z-v]:[x+u,y+v,z+h*s]
    }
    const origin=axis==='y'?[x,y+h*.5,z]:[x,y,z+h*.5]
    for(let j=0;j<n;j++){
      const a=p(j,-.5),b=p(j+1,-.5),c=p(j+1,.5),d=p(j,.5)
      this.face(a,b,c,d,col)
      if(rTop>0)this.face(d,c,origin,origin,col)
    }
  }
  ring(x,y,z,r,w,color,n=40){
    const p=(i,d)=>[x+Math.sin(tau*i/n)*d,y,z+Math.cos(tau*i/n)*d]
    for(let i=0;i<n;i++)this.face(p(i,r-w),p(i,r),p(i+1,r),p(i+1,r-w),color)
  }
  build(parent,material,name){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    if(this.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    geo.setIndex(this.index)
    if(material.isMeshLambertMaterial)geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,material);mesh.name=name;parent.add(mesh)
    return mesh
  }
}
const lit=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const neon=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
// A reflection strip is shared by all windows. Reproject its UVs as the
// observer moves to keep the reflected skyline behind the window surface.
function reflections(){
  if(typeof document==='undefined')return null
  const sheet=document.createElement('canvas')
  sheet.width=1024;sheet.height=256
  const c=sheet.getContext('2d')
  const sky=c.createLinearGradient(0,0,0,256)
  ;['#729fc8','#aacee2','#fee6bb','#607585','#353d4a'].forEach((col,i)=>sky.addColorStop([0,.31,.55,.57,1][i],col))
  c.fillStyle=sky;c.fillRect(0,0,1024,256)
  for(let j=0;j<31;j++){
    const top=77+33*Math.sin(5*j)+18*Math.sin(j*.9)
    c.fillStyle='#597287';c.fillRect(j*33,top,29,152-top)
    c.fillStyle='#a9c5cd'
    for(let h=top+5;h<144;h+=6)c.fillRect(j*33+2,h,25,2)
  }
  c.fillStyle='#d9cdaf';c.fillRect(0,192,1024,2)
  for(let x=30;x<1024;x+=156){
    c.fillStyle='#394a49';c.fillRect(x,60,5,115)
    for(let i=0;i<13;i++){
      c.save();c.translate(x,60);c.rotate(i*2.4);c.scale(1,.55)
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(12,13,39+i,5)
      c.quadraticCurveTo(16,3,0,0);c.fill();c.restore()
    }
  }
  const tex=new T.CanvasTexture(sheet);tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=T.RepeatWrapping
  return tex
}
function addGlass(front,half,map,mart){
  const g=new Batch()
  for(const [a,b,z] of [[-half+.34,-1.48,.43],[-1.25,1.25,.095],[1.48,half-.34,.43]]){
    // Sample curved reflected sight lines along the longer runs of glazing.
    const count=mart?(z>.1?10:2):1
    for(let j=0;j<count;j++){
      const left=a+(b-a)*j/count,right=a+(b-a)*(j+1)/count
      g.face([left,.34,z],[right,.34,z],[right,3.25,z],[left,3.25,z],0xffffff,[0,0,2048,2048])
    }
  }
  const pane=g.build(front,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true}),'Reflected street')
  const {uv,position}=pane.geometry.attributes
  return (viewer,weather)=>{
    const x=front.position.z-viewer.z,z=Math.max(.4,viewer.x-front.position.x)
    const night=weather==='night'||weather==='rain'
    const mat=pane.material
    mat.color.setHex(night?0x91b7e5:weather==='day'?0xcdedff:0xffecde)
    mat.opacity=(night?.114:mart?.257:.207)+(mart?.214:.25)*Math.min(1,Math.abs(x/z)*.52)
    for(let j=0;j<position.count;j++){
      const u=position.getX(j),y=position.getY(j)
      if(mart){
        const dx=u-x,dz=Math.max(.28,z-position.getZ(j))
        const look=Math.atan2(dx,dz)
        uv.setXY(j,.54+u*.018+.297*look,.47+(.156+.068/(1+.18*Math.hypot(dx,dz)))*(y-1.63))
      }else uv.setXY(j,.5+u*.03+.27*Math.atan2(u-x,z),.479+.149*(y-1.63))
    }
    uv.needsUpdate=true
  }
}

function storefront(scene,solids,signs,index,reflectionsMap){
  const place=places[index], style=designs[index]
  const {wall,width,depth,color,edge,trim}=style
  const home=index===2,garage=index===1
  const entry=place.x-wall, half=width/2
  const front=new T.Group()
  front.name=place.name;front.rotation.y=east;front.position.set(wall,0,place.z)
  scene.add(front)
  const solid=(x,z,w,d,blocksCamera=false)=>solids.push({x:wall+z,z:place.z-x,w:d,d:w,blocksCamera})
  const shell=new Batch(), lamps=new Batch(), art=new Batch(), glow=new Batch()
  const tile=(x,y,w,h)=>[x,y+664*index,w,h]
  const panel=(x,y,z,w,h,uv)=>{
    art.face([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],0xffffff,uv)
  }
  const canopy=home?1.35:1.72
  const brass=home?0xd8af74:0xafbcc2
  const timber=garage?0x496276:home?0x824829:0x985633
  const rear=-1.49,glass=.43
  const goods=new Batch(),labels=new Batch()
  const tag=(x,y,z,w,h,i)=>{
    const u=tile(512+i*255,564,244,36)
    labels.face([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],white,u)
  }
  // The recessed shell leaves a 1.9 m display between street and back wall.
  shell.box(0,2.79,rear-.1,width,5.46,.156,color)
  solid(0,-depth/2+.22,width,depth+.49,true)
  shell.box(0,.219,-.53,width,.26,2.07,dark)
  shell.box(0,.341,-.51,width-.12,.025,1.96,brass)
  shell.box(0,4.446,-.541,width,2.01,2.042,dark)
  for(const side of [-1,1])shell.box((half-.195)*side,2.81,-.53,.39,5.45,2.04,color)
  panel(0,3.695,.501,width-.18,1.634,tile(2,2,1531,149))
  shell.box(0,3.427,.074,width,.28,3.31,timber)
  shell.box(0,3.32,.025,width,.055,3.267,home?0x4f3424:0x263d45)
  for(let j=0;j<10;j++){
    shell.box(0,3.275,.511+.119*j,width,.065,.081,timber)
  }
  shell.box(0,3.427,canopy,width,.249,.11,color)
  shell.box(0,5.462,.303,width+.05,.122,.74,dark)
  lamps.box(0,3.516,canopy+.064,width,.032,.023,edge)
  lamps.box(0,3.346,canopy+.064,width,.04,.023,trim)
  for(let i=-half+1;i<half;i+=1.96){
    lamps.box(i,3.232,1.107,.38,.032,.103,white)
    lamps.box(i,3.231,-.83,.14,.053,1.114,white)
  }
  // A hanging, double-sided blade sign reads from either direction of travel.
  const anchor=home?-3.41:-4.38
  shell.box(anchor,4.54,1.76,.18,1.02,2.484,dark)
  for(const side of [-1,1]){
    const sx=anchor-.101*side,p=(u,y)=>[sx,y,1.76+u*side*1.19]
    art.face(p(-1,4.071),p(1,4.071),p(1,5.014),p(-1,5.014),0xffffff,tile(1556,2,489,151))
  }
  lamps.box(anchor,4.541,3.014,.175,1.007,.031,edge)
  // Twin sliding doors with a metal track and safety markings.
  panel(0,.183,rear,2.801,3.108,tile(1556,171,489,378))
  shell.box(0,1.68,.103,.05,3.197,.08,brass)
  shell.box(0,3.104,.207,2.78,.238,.29,dark)
  lamps.box(0,3.088,.359,.22,.031,.01,edge)
  shell.box(0,.186,.031,2.69,.118,.294,brass)
  for(const s of [-1,1]){
    shell.box(s*1.37,1.683,-.51,.237,3.194,2.063,home?0x342332:dark)
    lamps.box(s*1.32,1.66,.536,.039,3.122,.025,edge)
    shell.box(s*.156,1.28,.209,.041,.927,.054,brass)
    for(const y of [.852,1.692])shell.box(s*.156,y,.158,.037,.036,.11,brass)
    shell.box(s*.637,1.411,.106,1.208,.123,.02,color)
    lamps.box(s*.637,1.511,.106,1.208,.019,.02,trim)
    for(let j=0;j<4;j++){
      const x=s*(.433+.213*j)
      lamps.box(x,1.414,.124,.124,.024,.01,white)
    }
    lamps.box(s*(half-.326),1.72,.523,.051,3.065,.031,trim)
    const span=half-1.88,center=s*(1.483+span*.5)
    panel(center,.34,rear,span,2.91,tile(s===-1?3:770,171,762,378))
    const windowCount=home?2:garage?3:5
    for(let j=1;j<windowCount;j++){
      const x=center+span*(j/windowCount-.5)
      shell.box(x,1.783,glass,.067,2.928,.108,dark)
      shell.box(x-.024,1.783,glass+.061,.014,2.928,.015,brass)
    }
    shell.box(center,2.881,glass,span,.066,.088,dark)
    shell.box(center,.354,glass,span,.088,.095,dark)
    if(home){
      for(let n=0;n<8;n++)shell.box(s*(4.57+n*.102),1.67,.568,.057,3.2,.162,brass)
      for(let n=0;n<2;n++){
        const x=s*(2.31+1.217*n)
        goods.round(x,2.968,-.33,.018,.58,brass)
        goods.round(x,2.503,-.33,.182,.366,0xffe1a0,14,'y',.106)
        goods.round(x,2.31,-.33,.18,.033,brass)
      }
      // Reception desk and lounge beneath the hanging lamps.
      goods.box(3.193*s,.625,-.633,2.598,.564,.716,0x88583c)
      goods.box(3.193*s,.941,-.633,2.633,.071,.77,0xf5dbab)
      if(s===1){
        goods.box(3.82,1.337,-.633,.748,.456,.061,0x35252a)
        goods.box(3.82,1.109,-.633,.131,.267,.094,brass)
      }else{
        for(let j=0;j<4;j++)goods.box(-2.25-.626*j,1.134,-.929,.605,.43,.197,[0xde995f,0xffdca9,0xc2b29c,0x528887][j],j%2?.04:-.04)
      }
      for(const x of [s*2.86,s*4.66]){
        goods.round(x,.413,.952,.248,.659,0x655041,16,'y',.341)
        goods.round(x,.74,.952,.378,.069,0xbfa484,16)
        for(let j=0;j<18;j++){
          const a=j*2.4,y=1.05+.236*Math.sin(j*3.85)
          const leaf=(w,h,r)=>[x+Math.cos(a)*r-Math.sin(a)*w,h,.952+Math.sin(a)*r+Math.cos(a)*w]
          goods.face(leaf(0,.761,0),leaf(-.087,y,.223),leaf(0,y+.074,.42),leaf(.087,y,.222),[0x478055,0x296652,0x87a362][j%3])
        }
        solid(x,.952,.704,.704)
      }
    }else if(garage){
      // Roller doors, bench and an alloy-wheel display behind the glazing.
      for(let j=0;j<4;j++)goods.box(center,2.524+.21*j,.28,span,.205,.132,j%2?0x435967:0x364751)
      for(let i=0;i<12;i++)lamps.box(s*(1.649+i*.691),.213,.527,.311,.204,.037,trim,-.55)
      for(let n=0;n<3;n++){
        const x=s*(half-1.27),y=.215+n*.293
        goods.round(x,y,1.04,.473,.277,0x171b26,20)
        for(const dy of [-.074,0,.074])goods.round(x,y+dy,1.04,.48,.025,0x282d39,20)
        goods.box(x,y+.013,1.524,.088,.117,.018,trim)
      }
      solid(s*(half-1.27),1.04,1.02,.96)
      for(let j=0;j<3;j++){
        const x=s*(2.986+j*2.583)
        if(s>0){
          goods.box(x,1.134,-.629,2.469,1.565,.614,0x1d2b36)
          for(const k of [-1,1]){
            const a=x+k*.566
            goods.round(a,1.219,-.248,.49,.207,0x121927,16,'z')
            goods.round(a,1.219,-.122,.366,.071,0xdfe6f1,16,'z')
            goods.round(a,1.219,-.071,.324,.035,0x121927,16,'z')
            for(let d=0;d<4+j;d++)
              goods.box(a,1.219,-.043,.638,.055,.023,j===1?0xf0a451:0xbfd0db,d*pi/(4+j))
          }
        }else{
          goods.box(x,.858,-.668,2.44,.98,.861,0xb34229)
          for(let r=0;r<3;r++){
            goods.box(x,.534+r*.301,-.214,2.316,.284,.084,0xd94b35)
            goods.box(x,.61+r*.301,-.16,1.657,.056,.033,0x39434a)
          }
          goods.box(x,1.365,-.668,2.46,.069,.89,0xc1ccd1)
          for(let n=0;n<5;n++){
            const b=x-.81+.414*n
            goods.box(b,1.666,-.591,.313,.513,.28,n%2?0x155883:0xd69833)
            goods.box(b+.051,1.944,-.59,.12,.067,.15,0x243347)
          }
        }
        tag(x,2.195,-.101,1.212,.234,j+(s>0?3:0))
      }
      for(const y of [.58,2.81,4.69]){
        for(let k=0;k<7;k++)shell.box(s*(half+.042),y+k*.063-.18,-2.72,.088,.04,4.55,dark)
      }
      lamps.box(s*(half+.01),3.36,-2.36,.06,.068,4.69,edge)
    }
  }
  const detail=new T.Group()
  front.add(detail)
  if(index===0){
    fitMart({Batch,detail,shell,goods,lamps,tag})
    // Short striped valance over the entrance. Keep the glass and the
    // illuminated lintel visible from eye level, even at the doorstep.
    for(let i=-8;i<=8;i++){
      const x=i*.36,front=canopy+.21
      const color=i%2?0x126b65:0xffedc4
      shell.face([x-.18,3.15,front],[x+.18,3.15,front],
        [x+.18,3.32,canopy],[x-.18,3.32,canopy],color)
      shell.face([x-.168,3.085,front],[x+.168,3.085,front],
        [x+.18,3.15,front],[x-.18,3.15,front],color)
    }
    for(const s of [-1,1]){
      const x=s*2.16
      for(const dx of [-.54,.54])shell.box(x+dx,2.971,1.32,.021,.55,.023,dark)
      shell.box(x,2.56,1.32,1.53,.318,.069,dark)
      panel(x,2.423,1.357,1.492,.274,tile(s<0?513:769,611,244,44))
      lamps.box(x,2.4,1.341,1.45,.016,.027,trim)
    }
  }
  goods.build(detail,neon,'Window merchandise')
  labels.build(detail,signs,'Shelf labels')
  const customers=index===0?cafeSeats(detail):null
  const reflect=addGlass(front,half,reflectionsMap,index===0)
  // Merge into the city's night-time light and wet pavement reflection pass.
  const lights=scene.userData.shopLights
  if(lights){
    for(let i=lights.length-1;i>=0;i--){
      const b=lights[i]
      if(b.nx===1&&Math.abs(b.z-place.z)<half&&Math.abs(b.x-wall)<depth+.5)lights.splice(i,1)
    }
    for(let x=-half+3;x<half;x+=6)lights.push({x:wall+canopy,z:place.z+x,nx:1,nz:0,neon:edge})
  }
  const floor=(x,z)=>[x,.106,z]
  const end=entry* .44
  art.face(floor(-1.22,end+.237),floor(1.22,end+.237),floor(1.22,end-.237),
    floor(-1.22,end-.237),0xffffff,tile(12,566,479,91))
  lamps.ring(0,.101,entry,.964,.044,edge)
  for(const dx of [-1,1]){
    const p=(x,z)=>[x*dx,.107,entry+z]
    for(const dz of [-.125,.18]){
      glow.face(p(0,dz-.23),p(.491,dz+.05),p(.491,dz+.169),p(0,dz-.111),edge)
    }
  }
  glow.ring(0,.103,entry,.841,.043,white)
  shell.build(front,lit,'Storefront')
  art.build(front,signs,'Window displays')
  lamps.build(front,neon,'Architectural LEDs')
  const pulse=glow.build(front,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,
    transparent:true,depthWrite:false,forceSinglePass:true}),'Threshold')
  return (viewer,t)=>{
    const d=Math.hypot(viewer.x-place.x,viewer.z-place.z)
    front.visible=d<213
    if(!front.visible)return
    detail.visible=d<(scene.userData.software?28:62)
    if(detail.visible&&customers)customers(t,d,scene.userData.software)
    reflect(viewer,scene.userData.weather)
    pulse.material.opacity=.73+.25*Math.sin(3*t)
  }
}

function resident(scene,atlasSun,earbuds){
  const root=new T.Group()
  root.visible=false;root.name='Street commissions';scene.add(root)
  const actor=new T.Group();root.add(actor)
  const cloth=lit.clone();cloth.userData.smoothCPU=true
  atlasSun?.receive(cloth,.94,.00098)
  const mesh=(parent,geo,x,y,z)=>{
    const m=new T.Mesh(geo,cloth)
    m.position.set(x,y,z);parent.add(m);return m
  }
  const outfits=[1,4,2].map((style,i)=>{
    const [body,face,leg,calf,arm,forearm]=figure(style,true)
    const outfit=new T.Group();actor.add(outfit)
    const torso=mesh(outfit,i===0?runnerLook.torso():body,0,.867,0)
    const head=mesh(torso,i===0?runnerLook.head():face,0,i===0?.541:.555,-.03)
    const limbs=[]
    const props=new Batch()
    for(const side of [-1,1]){
      if(i===0)limbs.push(runnerLook.limb(torso,side,mesh))
      else {
        const shoulder=mesh(torso,arm,side*.211,.434,-.014)
        const elbow=mesh(shoulder,(side>0&&forearm.userData.opposite)||forearm,0,-.274,0)
        limbs.push({shoulder,elbow})
      }
      const thigh=mesh(outfit,leg,side*.094,.867,0)
      const shin=mesh(thigh,calf,0,-.397,0)
      thigh.rotation.z=.048*side;thigh.rotation.x=.069+side*.056
      shin.rotation.x=-.103;shin.rotation.y=side*-.082
      if(i===1)props.box(side*.106,.333,-.154,.016,.274,.012,0x2c2728,-.18*side)
      if(i===2)props.box(side*.098,.322,-.146,.018,.318,.031,0xddad72,.226*side)
    }
    if(i===1){
      props.box(0,.219,-.191,.227,.122,.074,0x182437)
      props.box(0,.255,-.231,.209,.019,.01,0xcbd7e8)
      props.round(0,.21,-.251,.058,.06,0x202b34,12,'z')
      props.round(0,.21,-.291,.046,.024,0x487584,12,'z')
      props.round(0,.21,-.305,.033,.013,0x253747,12,'z')
    }else if(i===2){
      props.box(0,.185,-.157,.277,.276,.051,0x8e553c)
      props.box(0,.23,-.186,.23,.123,.013,0x86513c)
      props.box(0,.181,-.197,.032,.028,.011,0xdeb768)
    }
    if(i!==0)props.build(torso,lit,'Personal effects')
    return {outfit,torso,head,left:limbs[0],right:limbs[1]}
  })
  // Same shell, sockets, indicator and hinged lid as the find on the promenade.
  const caseMesh=earbuds.clone()
  caseMesh.name='Returned earbuds'
  outfits[0].right.hand.add(caseMesh)
  caseMesh.rotation.x=-pi/2
  caseMesh.position.set(.001,-.068,-.059)
  const badge=new Batch(),mint=0x45ffe6
  badge.box(0,0,0,.724,.724,.06,dark,pi/4)
  for(const x of [-1,1])for(const y of [-1,1])
    badge.box(.251*x,.251*y,0,.733,.055,.069,mint,-x*y*pi/4)
  for(const side of [-1,1]){
    badge.box(0,.088,side*.043,.108,.345,.025,mint)
    badge.box(0,-.186,side*.043,.111,.098,.025,white)
  }
  const hintMat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})
  const icon=badge.build(root,hintMat,'Street request')
  const floor=new Batch();floor.ring(0,.029,0,.642,.029,mint)
  const circle=floor.build(root,hintMat.clone(),'Meet here')
  circle.material.side=T.DoubleSide
  // Two soft occlusion patches attached to the shoes, and a directional
  // silhouette on the paving, suppressed in the absence of sunlight.
  function shadow(cast){
    let map=null
    if(typeof document!=='undefined'){
      const sheet=document.createElement('canvas')
      sheet.width=80;sheet.height=cast?224:80
      const c=sheet.getContext('2d')
      if(cast){
        c.strokeStyle=c.fillStyle='#fff'
        c.filter='blur(2px)';c.lineCap='round'
        const stroke=(w,...points)=>{
          c.lineWidth=w;c.beginPath();c.moveTo(...points[0])
          for(const p of points.slice(1))c.lineTo(...p)
          c.stroke()
        }
        stroke(36,[40,62],[40,113]);stroke(23,[40,32],[40,48])
        for(const s of [-1,1]){
          stroke(13,[40+s*9,112],[40+s*13,207])
          stroke(10,[40+s*16,58],[40+s*24,92],[40+s*23,119])
        }
      }else{
        const g=c.createRadialGradient(40,40,3,40,40,40)
        g.addColorStop(0,'white');g.addColorStop(.49,'#ffffffac');g.addColorStop(1,'#ffffff00')
        c.fillStyle=g;c.fillRect(0,0,80,80)
      }
      map=new T.CanvasTexture(sheet)
    }
    const geo=new T.PlaneGeometry(cast?.865:.292,cast?4.46:.508).rotateX(-east)
    return new T.Mesh(geo,new T.MeshBasicMaterial({map,color:0x0c1527,transparent:true,opacity:cast?.28:.66,depthWrite:false}))
  }
  const occlusion=shadow(false),cast=shadow(true)
  root.add(cast)
  for(const s of [-1,1]){
    const toe=s<0?occlusion:occlusion.clone()
    toe.position.set(s*.136,.027,-.065-s*.048);actor.add(toe)
  }
  const fade=T.MathUtils.smoothstep
  return function animate(npc,viewer,t,handover,postcard){
    root.visible=!!npc && Math.hypot(viewer.x-npc.x,viewer.z-npc.z)<123
    if(!root.visible)return
    const dx=viewer.x-npc.x,dz=viewer.z-npc.z,distance=Math.hypot(dx,dz)
    const index=npc.appearance==='runner'?0:npc.appearance==='driver'?2:1
    root.position.set(npc.x,.074,npc.z)
    const rest=-(npc.heading||0)
    const gaze=handover?Math.atan2(-2.25,-.85):-Math.atan2(dx,-dz)
    const offset=Math.atan2(Math.sin(gaze-rest),Math.cos(gaze-rest))
    const attention=1-fade(distance,7,15)
    actor.rotation.y=rest+offset*attention
    outfits.forEach(({outfit},i)=>outfit.visible=i===index)
    const {torso,head,left,right}=outfits[index]
    const p=handover?.progress||0,reach=fade(p,0,.36),fold=fade(p,.52,.82)
    const nod=Math.sin(pi*fade(p,.66,.96))
    // A runner checks an empty pouch, looks along the promenade, then waves.
    const cycle=(t+1.85)%6.2
    const check=index===0&&!handover&&distance<12?fade(cycle,.4,1.15)*(1-fade(cycle,1.8,2.45)):0
    const scan=index===0&&!handover?fade(cycle,1.75,2.65)*(1-fade(cycle,3.18,4.05)):0
    const wave=handover?0:fade(distance,2.85,5.4)*(1-fade(distance,10,17))
    const idle=Math.sin(2*t)
    torso.position.y=.867+.0035*idle
    torso.rotation.set(-.128*(reach-fold),.091+.031*idle-.07*wave,.018*Math.sin(t*1.7)-.034*wave)
    head.rotation.set(.032*idle-.173*(reach-fold)-.194*nod,
      -.091+(1-attention)*(1-fade(distance,12,23))*T.MathUtils.clamp(offset,-.81,.81),.031*Math.cos(t*1.67))
    left.shoulder.rotation.set(-.184+.031*idle,.055,-.132)
    left.elbow.rotation.set(.496-.049*idle,.043,.077)
    right.shoulder.rotation.set(-.046+.034*idle+.337*wave+.999*reach-.923*fold,-.217*reach,.137+1.183*wave-.184*reach)
    right.elbow.rotation.set(.295+.007*wave+1.03*reach+.805*fold,-.29*wave,-.047+wave*(1.497+.33*Math.sin(8.7*t))-.283*fold)
    if(index===0){
      const look=fade(p,.22,.45)*(1-fade(p,.75,.96))
      torso.rotation.x-=.054+.014*Math.sin(t*3.7)
      torso.rotation.y+=.127-.092*reach
      torso.rotation.z+=.039-.066*reach
      torso.position.x=-.015+.011*idle
      head.rotation.x+=.064-.106*look
      head.rotation.y+=-.127+.092*reach-.14*look
      head.rotation.z-=.049
      torso.rotation.x-=.087*check
      torso.rotation.y+=.12*scan
      head.rotation.x-=.42*check
      head.rotation.y+=.23*check+.53*scan
      head.rotation.z+=.065*check
      runnerLook.animateHead(head,{t,distance,look:look+check*.86,nod,scan,check,progress:p})
      left.shoulder.rotation.x-=.19
      left.elbow.rotation.x+=.359
      left.hand.rotation.set(0,-1.09,0)
      right.hand.rotation.y=1.15*(1-Math.max(wave,reach))
      right.hand.rotation.x=-.107+(1.17-(torso.rotation.x+right.shoulder.rotation.x+right.elbow.rotation.x))*reach
      // Land the thumb on the running belt, keep it there while he
      // checks the zip, and ease the shoulder back on the way down.
      if(check){
        left.shoulder.rotation.x+=check*(-.158-left.shoulder.rotation.x)
        left.shoulder.rotation.y+=.128*check
        left.shoulder.rotation.z+=.269*check
        left.elbow.rotation.x+=check*(1.003-left.elbow.rotation.x)
        left.elbow.rotation.y+=.582*check
        left.elbow.rotation.z+=.525*check
        left.hand.rotation.set(-.596*check,-1.09+.219*check,(.624+.052*Math.sin(12*t))*check)
      }
      left.bend(check*.32);right.bend(fade(p,.29,.46))
    }else if(distance<9){
      // The courier taps her camera, the driver checks his satchel.
      // Both look back at the player before lowering the arm.
      const courier=index===1
      const beat=(t+index*1.56)%6.9
      const point=fade(beat,.37,1.29)*(1-fade(beat,2.5,3.37))*(1-wave)
      const down=fade(beat,.14,1)*(1-fade(beat,1.88,2.6))*(1-wave)
      const nod=Math.sin(pi*fade(beat,2.61,3.27))
      head.rotation.x-=.42*down+.128*nod
      head.rotation.y-=.17*down+.049*Math.sin(1.75*t)
      head.rotation.z+=.055*nod
      torso.rotation.x-=.08*down
      const mix=T.MathUtils.lerp
      const a=right.shoulder.rotation,b=right.elbow.rotation
      a.set(mix(a.x,courier?-.054:-.19,point),mix(a.y,-.197,point),mix(a.z,.278,point))
      b.set(mix(b.x,courier?1.474:1.328,point),mix(b.y,-.517,point),mix(b.z,-.842,point))
      animatePortrait(head,t,{seed:index,gaze:.74*down+.15*idle,smile:.27+.6*nod})
    }
    caseMesh.visible=p>.32&&index===0
    caseMesh.scale.setScalar(.16*fade(p,.32,.355))
    cast.visible=scene.userData.weather==='day'||scene.userData.weather==='sunset'
    const sun=scene.userData.weather==='day'?.69:1
    cast.position.set(-.943*sun,.023,1.752*sun)
    cast.rotation.y=pi-.492;cast.scale.z=sun
    icon.visible=!handover&&!postcard&&distance>3.34
    circle.visible=!handover&&!postcard&&distance>3.05
    icon.material.opacity=fade(distance,3.34,6.75)
    circle.material.opacity=.73*fade(distance,3.05,5.65)
    icon.position.y=2.329+.061*Math.sin(3*t)
    icon.rotation.y=Math.atan2(dx,dz)
    icon.scale.setScalar((.48+.023*Math.sin(t*3))*Math.min(3.4,1+Math.max(0,distance-7)*.095))
  }
}
// An open charging case, with the two earpieces floating just above their
// sockets. Baked bevel colours also read clearly in the software renderer.
function chargingCase(){
  const body=new Batch()
  const pearl=0xfffefa, frost=0xdceaf8, steel=0x93b1cf, mint=0x51ffe2
  function loft(rings,colors,point,exponent=.62,n=16){
    const curve=v=>Math.sign(v)*Math.pow(Math.abs(v),exponent)
    const layers=rings.map(([y,w,d])=>Array.from({length:n},(_,i)=>{
      const a=i*tau/n
      return point(w*curve(Math.sin(a)),y,d*curve(Math.cos(a)))
    }))
    for(let j=1;j<layers.length;j++)for(let i=0;i<n;i++){
      const a=layers[j-1],b=layers[j],k=(i+1)%n
      body.face(a[i],a[k],b[k],b[i],colors[j-1])
    }
  }
  // Blue-grey rim, inset well and the glassy indicator on the front.
  loft([[-.237,0,0],[-.237,.23,.131],[-.21,.303,.16],[-.164,.337,.18],
    [-.046,.343,.181],[-.023,.332,.172],[-.022,.304,.151],[-.03,.294,.146],[-.03,0,0]],
    [steel,steel,0xb7cfe6,pearl,frost,pearl,steel,0xa2c3d1],(x,y,z)=>[x,y,z])
  body.box(0,-.112,.183,.09,.033,.012,0x20314b)
  body.box(0,-.112,.192,.056,.018,.01,mint)
  // Tilt the lid back on a hinge so the ear tips stand out against it.
  body.box(0,-.021,-.162,.36,.043,.044,steel)
  loft([[0,0,0],[0,.266,.091],[.022,.321,.119],[.057,.337,.122],
    [.072,.323,.112],[.074,.293,.092],[.068,.274,.08],[.068,0,0]],
    [frost,steel,frost,pearl,pearl,steel,0xbad2e7],
    (x,y,z)=>[x,.089-z*.94+y*.34,-.228+y*.94+z*.34])
  for(const side of [-1,1]){
    loft([[0,.101,.093],[0,0,0]],[0x314966],(x,y,z)=>[side*.153+x,-.024+y,z+.048],1,12)
    const p=(x,y,z)=>[side*(.155+x+.188*y),y-.188*x,z+.094]
    loft([[.012,0,0],[.012,.035,.037],[.034,.046,.046],[.167,.053,.05],
      [.183,.045,.044],[.183,0,0]],[steel,0x607790,pearl,frost,frost],p,.86,10)
    const bud=(x,y,z)=>p(x+.012,y,z)
    loft([[.124,0,0],[.14,.074,.071],[.191,.108,.094],[.244,.091,.088],
      [.277,.059,.051],[.287,0,0]],[steel,frost,pearl,frost,pearl],bud,.96,14)
    loft([[.142,.012,.025],[.162,.03,.039],[.196,.034,.039],[.208,.017,.028]],
      [0x38485d,0x12263e,0x48576c],(x,y,z)=>p(x-.081,y,z+.042),1,10)
    body.box(side*.227,.221,.184,.06,.023,.021,dark,side*.27)
  }
  return body
}

function missingEarbuds(scene,earbuds){
  const root=new T.Group(),item=new T.Group(),halo=new Batch()
  root.name='Lost earphones';root.visible=false;scene.add(root);root.add(item)
  const mint=0x51ffe2,pearl=0xfffefa
  item.add(earbuds)
  halo.ring(0,.031,0,.63,.041,mint)
  halo.ring(0,.031,0,.539,.012,pearl)
  const pulse=halo.build(root,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,forceSinglePass:true}),'Search pulse')
  // The prop is at the same scale as the case on the runner's palm.
  item.scale.setScalar(.16)
  item.position.y=.052
  item.rotation.y=-.72
  const glint=new Batch()
  for(const [dx,dy] of [[.009,.145],[.086,.01]]){
    glint.face([-dx,0,0],[0,dy,0],[dx,0,0],[0,-dy,0],0xfffbd9)
  }
  const star=glint.build(root,neon,'Locator reflection')
  const shadow=new T.Mesh(new T.CircleGeometry(.089,16).rotateX(-east),
    new T.MeshBasicMaterial({color:0x0c243e,opacity:.25,transparent:true,depthWrite:false}))
  shadow.position.y=.022;root.add(shadow)
  return function animate(model){
    const {goal,player,searching}=model
    const gap=searching&&goal?Math.hypot(player.x-goal.x,player.z-goal.z):Infinity
    root.visible=gap<17
    if(!root.visible)return
    root.position.set(goal.x,.074,goal.z)
    const beam=model.pulse||0
    star.position.y=.164+.051*beam
    star.rotation.y=Math.atan2(player.x-goal.x,player.z-goal.z)
    star.scale.setScalar((.54+.86*beam)*Math.min(2,gap/4))
    pulse.scale.setScalar(.61+.52*(1-beam))
    pulse.material.opacity=.38+.57*beam
  }
}

export function buildDistrict(scene,solids,atlasSun){
  const panels=new T.MeshBasicMaterial({map:artwork(),side:T.DoubleSide})
  const glass=reflections()
  const fronts=places.map((p,i)=>storefront(scene,solids,panels,i,glass))
  const prop=chargingCase().build(new T.Group(),neon,'Wireless earbuds and charging case')
  const citizen=resident(scene,atlasSun,prop),earbuds=missingEarbuds(scene,prop)
  return function update(model,t){
    const viewer=model.player
    for(const front of fronts)front(viewer,t)
    citizen(model.handover?.npc||model.eventNpc,viewer,t,model.handover,model.postcard)
    earbuds(model,t)
  }
}
