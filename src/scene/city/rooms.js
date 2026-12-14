import * as T from 'three'
import {makeFleet} from '../vehicles/fleet.js'
import {figure} from '../actors/life.js'

const {PI,sin,cos}=Math,TAU=PI*2,white=0xffffff,cream=0xfff1d2,ink=0x1c2336,mint=0x5affde,pink=0xff477e
const font='Arial, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
const paint=(w,h)=>{
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d')
}
function texture(ctx){
  const map=new T.CanvasTexture(ctx.canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
function title(p,str,x,y,size,fill,width){
  p.textBaseline='middle';p.textAlign='center';p.fillStyle=fill
  p.font='bold '+size+'px '+font
  p.fillText(str,x,y,width)
}
function fade(p,x,y,w,h,a,b){
  const g=p.createLinearGradient(x,y,x,y+h)
  g.addColorStop(0,a);g.addColorStop(1,b);p.fillStyle=g;p.fillRect(x,y,w,h)
}
function vignette(p,x,y,w,h,color){
  p.save();p.translate(x,y);p.scale(w,h)
  const gradient=p.createRadialGradient(0,0,0,0,0,1)
  gradient.addColorStop(0,color);gradient.addColorStop(1,color.slice(0,7)+'00')
  p.fillStyle=gradient;p.fillRect(-1,-1,2,2);p.restore()
}
const css=hex=>'#'+hex.toString(16).padStart(6,'0')
const normal=new T.Vector3(),vector=new T.Vector3(),tint=new T.Color()
const unitBox=new T.BoxGeometry(),orb=new T.SphereGeometry(.5,10,7),tube=new T.CylinderGeometry(.5,.5,1,12)
const rotation=new T.Euler(),quaternion=new T.Quaternion(),matrix=new T.Matrix4()
const yAxis=new T.Vector3(0,1,0)

// Compact static batches with baked face lighting. This also keeps the warm
// and cool material palette consistent on devices with a software rasterizer.
class Batch {
  xyz=[];colors=[];uv=[];indices=[]
  object(geo,col,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0,light=false){
    const base=this.xyz.length/3
    const q=rx?.isQuaternion?rx:quaternion.setFromEuler(rotation.set(rx,ry,rz,'YXZ'))
    matrix.makeRotationFromQuaternion(q)
    const {position,normal:n,color}=geo.attributes
    for(let i=0;i<position.count;i++){
      vector.fromBufferAttribute(position,i)
      vector.set(vector.x*w,vector.y*h,vector.z*d).applyMatrix4(matrix)
      this.xyz.push(vector.x+x,vector.y+y,vector.z+z)
      normal.fromBufferAttribute(n,i).transformDirection(matrix)
      if(color)tint.fromBufferAttribute(color,i)
      else tint.setHex(col)
      const s=light?1:.74+.23*normal.y+.12*normal.z-.115*normal.x
      this.colors.push(tint.r*s,tint.g*s,tint.b*s)
    }
    if(geo.index)for(const i of geo.index.array)this.indices.push(base+i)
    else for(let i=0;i<position.count;i++)this.indices.push(base+i)
  }
  quad(a,b,c,d,col,uv=[0,0,1,1]){
    const n=this.xyz.length/3
    this.xyz.push(...a,...b,...c,...d)
    tint.setHex(col)
    for(let i=0;i<4;i++)this.colors.push(tint.r,tint.g,tint.b)
    this.indices.push(n,n+1,n+2,n,n+2,n+3)
    const [l,bottom,r,top]=uv
    this.uv.push(l,bottom,r,bottom,r,top,l,top)
  }
  emit(scene,name,map,extra={}){
    if(!this.xyz.length)return
    const geo=new T.BufferGeometry()
    geo.setIndex(this.indices)
    geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    if(map)geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:map||null,...extra})
    const mesh=new T.Mesh(geo,mat);mesh.name=name;scene.add(mesh)
    return mesh
  }
}
function plaque(batch,x,y,z,w,h,yaw,uv,col=white){
  const dx=cos(yaw)*w/2,dz=-sin(yaw)*w/2
  batch.quad([x-dx,y-h/2,z-dz],[x+dx,y-h/2,z+dz],[x+dx,y+h/2,z+dz],[x-dx,y+h/2,z-dz],col,uv)
}
// Place one wordmark per atlas cell, reusing it on each matching product.
function typography(){
  const ctx=paint(1536,1024),labels=new Batch(),cells=new Map()
  let x=0,y=0,row=0
  function decal(key,w,h,draw){
    if(cells.has(key))return cells.get(key)
    if(x+w>1536){x=0;y+=row;row=0}
    if(y+h>1024)throw new Error('Interior sign sheet overflow')
    ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();draw(ctx,w,h);ctx.restore()
    const uv=[(x+1)/1536,1-(y+h-1)/1024,(x+w-1)/1536,1-(y+1)/1024]
    x+=w;row=Math.max(h,row);cells.set(key,uv)
    return uv
  }
  function text(x,y,z,w,h,str,bg,fg=white,yaw=0,sub=''){
    const px=w>2?512:w>.42?256:128,py=Math.min(px,Math.max(40,Math.ceil(px*h/w/8)*8))
    const uv=decal(str+bg+fg,px,py,(p,a,b)=>{
      p.fillStyle=css(bg);p.fillRect(0,0,a,b)
      title(p,str,a*.5,b*(sub?.38:.51),b*(sub?.55:.73),css(fg),a*.89)
      if(sub)title(p,sub,a*.5,b*.795,b*.21,css(fg),a*.88)
    })
    plaque(labels,x,y,z,w,h,yaw,uv)
  }
  return {decal,text,labels,finish:scene=>labels.emit(scene,'Lettering',texture(ctx))}
}

function kit(id){
  const home=id==='home',garage=id==='garage'
  const [X,Z,H]=home?[4.35,5.1,3.28]:garage?[6.65,6.7,5.16]:[4.9,5.65,3.62]
  const scene=new T.Scene(),solids=[],parts=new Batch(),floor=new Batch(),signs=typography()
  const background=garage?0x121729:home?0xffb386:0xb8d9de
  scene.background=new T.Color(background)
  const sun=new T.DirectionalLight(home?0xffbf88:0xfff1e6,2.1)
  sun.position.set(2,5,2)
  scene.add(sun,new T.HemisphereLight(garage?0x9cdcff:0xfff3dc,0x70689c,1.76))
  let seed=88345
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const box=(...a)=>parts.object(unitBox,...a)
  const bulb=(...a)=>parts.object(orb,...a)
  const cylinder=(...a)=>parts.object(tube,...a)
  const rod=(col,a,b,r,layer=parts)=>{
    const dir=new T.Vector3(...b).sub(new T.Vector3(...a)),len=dir.length()
    const q=new T.Quaternion().setFromUnitVectors(yAxis,dir.normalize())
    layer.object(tube,col,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r*2,len,r*2,q)
  }
  // Bevel the corners of upholstery and rounded woodwork.
  function soft(col,x,y,z,w,h,d,r,rx=0,ry=0,rz=0){
    const g=new T.BoxGeometry(w,h,d,3,3,3),pos=g.attributes.position
    for(let i=0;i<pos.count;i++){
      vector.fromBufferAttribute(pos,i)
      normal.set(Math.sign(vector.x)*(w/2-r),Math.sign(vector.y)*(h/2-r),Math.sign(vector.z)*(d/2-r))
      vector.set(Math.abs(vector.x)>w/3?Math.sign(vector.x)*r:0,Math.abs(vector.y)>h/3?Math.sign(vector.y)*r:0,Math.abs(vector.z)>d/3?Math.sign(vector.z)*r:0)
      vector.normalize().multiplyScalar(r).add(normal)
      pos.setXYZ(i,vector.x,vector.y,vector.z)
    }
    g.computeVertexNormals();parts.object(g,col,x,y,z,1,1,1,rx,ry,rz);g.dispose()
  }
  const solid=(x,z,w,d)=>solids.push({x,z,w,d})
  const tiles=paint(1024,1024),sx=512/X,sz=512/Z
  tiles.translate(512,512);tiles.scale(sx,sz)
  tiles.fillStyle=garage?'#293647':home?'#99634a':'#9caeb1'
  tiles.fillRect(-X,-Z,X*2,Z*2)
  const step=home?.215:garage?1.55:.64
  for(let j=-Z;j<Z;j+=step)for(let i=-X-rand()*(home?2:0);i<X;i+=home?2.4:step){
    const width=home?2.4:step
    tiles.fillStyle=home?['#b97c58','#c38a63','#c18b68','#cd9269'][(rand()*4)|0]:garage?'#1d2639':'#d5d8d3'
    tiles.fillRect(i,j,width-.013,step-.013)
    if(home)for(let k=0;k<5;k++){
      tiles.fillStyle='#74362b1b';tiles.fillRect(i+.2*rand(),j+step*rand(),2*rand(),.009)
    }
  }
  const glow=(x,z,w,d,c)=>vignette(tiles,x,z,w,d,c)
  function footprint(x,z,w,d){
    solid(x,z,w,d)
    glow(x,z,w*.79+.3,d*.78+.29,'#061024c4')
    tiles.fillStyle='#130d251f';tiles.fillRect(x-w/2-.07,z-d/2-.07,w+.14,d+.14)
  }
  const wall=garage?0x253045:home?0xf3d9b6:0xe2e9e5,metal=garage?0x111827:home?0x835038:0x226663
  for(const side of [-1,1]){
    solid(side*(X+.12),0,.24,2*Z+.5)
    solid(0,side*(Z+.12),2*X+.5,.24)
    box(wall,side*(X+.1),H*.5,0,.2,H,2*Z)
    if(side>0||!home)box(wall,0,H*.5,side*(Z+.1),X*2,H,.2)
    box(metal,side*(X-.02),.085,0,.04,.17,Z*2)
    box(metal,0,.085,side*(Z-.02),X*2,.17,.04)
    box(metal,side*(X-.046),H-.116,0,.092,.23,Z*2)
    box(metal,0,H-.116,side*(Z-.046),X*2,.23,.092)
    box(home?0xffd188:garage?mint:0xffffed,side*(X-.108),H-.135,0,.036,.037,Z*2)
  }
  box(garage?0x141a2a:home?0xffdeb7:0xf1f6ec,0,H+.11,0,X*2,.22,Z*2)
  // A door at the south end of every room. Its locator is inside the wall.
  const leaf=home?0x8b4d38:garage?0x35445b:0x36617a
  box(metal,0,1.19,Z-.042,1.96,2.38,.11)
  for(const s of [-1,1]){
    box(leaf,s*.447,1.15,Z-.106,.875,2.28,.058)
    if(!home){
      box(0x152537,.99*s*.47,1.44,Z-.144,.7,1.14,.025)
      box(0x568197,.99*s*.47,1.44,Z-.163,.61,1.05,.017)
      box(garage?mint:0xf4b853,.99*s*.47,1.14,Z-.185,.64,.13,.019)
    }
    box(home?0xd39142:0xb1c5c9,s*.125,1.09,Z-.23,.056,.53,.09)
  }
  box(ink,0,2.633,Z-.1,1.69,.427,.12)
  signs.text(0,2.633,Z-.166,1.6,.36,'出口   EXIT',0x007d66,0xf0fff0,PI)
  tiles.fillStyle=garage?'#131b30':home?'#795643':'#2b656a'
  tiles.fillRect(-1.13,Z-1.4,2.26,1.4)
  const exit={x:0,z:Z-.75},start={x:0,z:Z-2.78}
  function finish(action,showCar,view){
    floor.quad([-X,0,Z],[X,0,Z],[X,0,-Z],[-X,0,-Z],white)
    const ground=floor.emit(scene,'Floor finish',texture(tiles))
    const interior=parts.emit(scene,'Interior fittings')
    signs.finish(scene)
    let last=''
    function setWeather(weather){
      const mode=Object.hasOwn(profiles,weather)?weather:'sunset'
      if(mode!==last){
        last=mode
        const period=profiles[mode].period,dark=period>=2
        scene.userData.weather=mode;scene.userData.period=period
        scene.background.setHex(dark?0x182538:background)
        const shade=home?[0xffffff,0xf0f8ff,0xdac8c3,0xccc2cb]:garage?[0xffffff,0xf6faff,0xdceaff,0xcde2ff]:[0xffffff,0xf4fcff,0xdeeaff,0xd8edff]
        interior.material.color.setHex(shade[period])
        ground.material.color.setHex(home&&dark?0xa79da9:shade[period])
        sun.color.setHex(dark?0x7ea3fc:home?0xffbf88:0xfff1e6)
        view?.change(mode,ground)
      }
      if(mode==='rain')view?.rain()
    }
    setWeather('sunset')
    return {scene,solids,start,action,exit,showCar,setWeather}
  }
  return {scene,box,cylinder,bulb,rod,soft,footprint,solid,parts,rand,signs,tiles,glow,X,Z,H,finish}
}

function shop(k){
  const {box,cylinder,soft,footprint,parts,signs:{text},glow,X,H,Z,finish}=k
  const teal=0x08776e,tangerine=0xff9033,cold=0xe8ffff
  const flavors=[0xbc4736,0x467889,0xef9339,0x698f3b,0xe37c7c,0x72537b]
  const product=new Batch(),pack=paint(6*180,246)
  const brand=['山楂','海盐','香橙','青梅','蜜桃','葡萄']
  for(let j=0;j<6;j++){
    const bg=css(flavors[j]),paper='#f9edca'
    pack.save();pack.translate(j*180,0)
    fade(pack,0,0,180,246,bg,'#3e3232')
    pack.fillStyle=bg;pack.fillRect(4,0,171,229)
    const disc=(x,y,r,col)=>{
      pack.fillStyle=col;pack.beginPath();pack.arc(x,y,r,0,TAU);pack.fill()
    }
    if(j%3===0){
      pack.fillStyle=paper;pack.fillRect(0,21,180,197)
      disc(90,148,44,bg);disc(92,143,34,'#f4c357')
      title(pack,brand[j]+'干',90,68,38,bg,154)
      title(pack,'FRUIT / 60 g',90,205,13,bg,119)
    }else if(j%3===1){
      pack.fillStyle=paper;pack.fillRect(10,0,42,216)
      title(pack,brand[j][0],31,54,32,bg,38)
      title(pack,brand[j][1],31,92,32,bg,38)
      for(let k=0;k<3;k++){
        const x=106+9*k
        disc(x,119-19*k,33,'#804932');disc(x,116-19*k,32,'#dfa856')
        for(let m=0;m<7;m++)disc(x+19*sin(6*m),116-19*k+18*cos(5*m),3,'#69371f')
      }
      title(pack,'曲奇',111,176,33,paper,89)
    }else{
      pack.fillStyle=paper;pack.fillRect(13,21,154,52)
      title(pack,brand[j]+'汁',90,46,37,bg,139)
      disc(89,148,45,paper);disc(89,148,38,bg)
      for(let k=0;k<8;k++){
        pack.beginPath();pack.moveTo(89,148);pack.lineTo(89+39*cos(k*PI/4),148+39*sin(k*PI/4))
        pack.lineWidth=2;pack.strokeStyle=paper;pack.stroke()
      }
    }
    title(pack,'PENGCHENG',90,232,13,paper,145)
    const high=pack.createLinearGradient(0,0,180,0)
    for(const [u,col] of [[0,'#170e184d'],[.14,'#fffadb43'],[.39,'#fff4ef04'],[.88,'#43221920'],[1,'#16071661']])high.addColorStop(u,col)
    pack.fillStyle=high;pack.fillRect(0,0,180,246)
    pack.restore()
  }
  // Ceiling grid, recessed battens and pools of reflected light.
  for(let j=-4;j<=4;j++){
    box(0xc6ced2,j*1.17,H-.01,0,.021,.02,2*Z)
    box(0xc6ced2,0,H-.017,j*1.17,X*2,.02,.021)
  }
  for(const x of [-3.4,0,3.4])for(const z of [-3.2,.04,3.23]){
    box(0xaab6bf,x,H-.05,z,.48,.07,2.39)
    box(0xfffffb,x,H-.103,z,.391,.051,2.29,0,0,0,true)
    glow(x,z,1.52,2.4,'#fffce9a3')
  }
  // Sawn wood soffit strips and linear lights give the central aisle depth.
  for(const s of [-1,1]){
    for(let j=0;j<8;j++)box(j%3?0x8c5742:0x986247,s*(1.55+j*.135),H-.08,0,.094,.142,2*Z)
    box(0xffe8b7,s*1.513,H-.163,0,.068,.032,2*Z,0,0,0,true)
    box(0x29484a,s*2.584,H-.082,0,.077,.158,2*Z)
    for(const z of [-3.37,-1.67,1.67,3.37]){
      cylinder(0x305358,s*1.94,H-.219,z,.224,.154,.224)
      cylinder(0xffedbd,s*1.94,H-.309,z,.191,.035,.191)
    }
  }
  // Two facing chillers with glass-door dividers and stocked shelves.
  for(const s of [-1,1]){
    const x=s*4.47
    footprint(x,-.57,.84,7.54)
    box(ink,x,1.31,-.57,.83,2.62,7.54)
    box(0x6ea7ae,s*4.02,1.22,-.57,.1,2.04,7.35)
    box(teal,s*4,2.42,-.57,.11,.37,7.35)
    for(let j=0;j<4;j++){
      const z=-3.3+1.82*j
      text(s*3.936,2.42,z,1.73,.29,['低温鲜奶','冰镇饮料','鲜食便当','冷藏甜点'][j],teal,white,-s*PI/2)
    }
    for(let j=0;j<=6;j++){
      box(0x325462,s*3.755,1.23,-4.22+j*1.21,.053,2.04,.05)
      box(cold,s*3.718,1.265,-4.22+j*1.21,.021,1.95,.026,0,0,0,true)
    }
    for(let row=0;row<5;row++){
      const y=.235+.393*row
      box(white,s*3.869,y,-.57,.326,.041,7.29)
      for(let j=0;j<32;j++){
        const z=-4.071+j*.224,paint=flavors[(Math.floor(j/4)+row*2)%6]
        box(paint,s*3.86,y+.16,z,.153,.28,.167)
        box(cream,s*3.77,y+.168,z,.04,.074,.157)
        if(j<16)box(cold,s*3.86,y+.322,z,.076,.053,.083)
      }
    }
    footprint(s*3.888,-.56,.34,7.33)
    // Endcaps: the central route remains a clear, straight aisle.
    const a=s*2.02
    footprint(a,.333,1.03,3.61)
    box(teal,a,.125,.333,1.06,.25,3.64)
    box(0x98aaa6,a,.77,.333,.073,1.17,3.56)
    for(let row=0;row<4;row++){
      const y=.28+.322*row
      box(cream,a,y,.33,1.042,.057,3.58)
      for(const side of [-1,1]){
        box(tangerine,a+side*.512,y,.33,.039,.074,3.57)
        for(let j=0;j<15;j++){
          const z=-1.303+.23*j
          const idx=(Math.floor(j/3)+row+(s>0?1:3)+(row===3?2:0))%6
          const px=a+side*(.308-.016*Math.sin(j*2+row)),h=[.191,.234,.197,.21,.22,.213][idx]*(1-.06*((j+row)%3))
          // Deliberate gaps break up the long grid of packages.
          if((j+7*row+(s>0?13:4))%11===0)continue
          const level=y+.03+h/2,d=.219+.033*((row+j)%3)
          box(flavors[idx],px,level,z,d,h,.199)
          plaque(product,px+(d/2+.002)*side,level,z,.194,h,side*PI/2,[(idx+.01)/6,.01,(idx+.99)/6,.99])
          if(idx%3===2){
            box(0xf6e5c4,px,y+h+.049,z,.083,.041,.085)
            box(0x334839,px,y+h+.067,z,.093,.017,.092)
          }
          if(j%3===1){
            box(0xfff8d2,a+side*.535,y,z,.012,.047,.17)
            box(0x29414b,a+side*.543,y,z,.005,.012,.082)
          }
        }
      }
      for(let j=0;j<4;j++){
        const px=a-.373+j*.25,col=flavors[(row+Math.floor(j/2)+(s>0?1:0))%6]
        box(col,px,y+.146,2.034,.211,.246,.19)
        text(px,y+.16,2.135,.18,.119,['果茶','薯片','饼干','椰奶'][row],col,white)
      }
    }
    text(a,.753,2.146,1.027,.212,s===1?'人气零食':'今日特惠',teal,white)
    text(a,.127,2.165,1.018,.195,'PENGCHENG   /   24H',teal,white)
    box(teal,a,2.59,-.61,1.58,.37,.078)
    for(const t of [-1,1])box(ink,a+t*.57,3.14,-.61,.019,.91,.019)
    text(a,2.59,-.561,1.559,.33,s>0?'02    轻食零嘴':'01    茶饮咖啡',teal)
    box(teal,s*2.98,1.48,Z-.058,3.58,.29,.043)
  }

  product.emit(k.scene,'Snack labels',texture(pack))
  for(const side of [-1,1]){
    const a=side*2.997
    footprint(a,Z-.54,2.597,.96)
    box(0xbc8552,a,.899,Z-.367,2.57,.083,.696)
    for(const s of [-1,1]){
      box(ink,a+1.081*s,.429,Z-.345,.067,.859,.399)
      cylinder(ink,a+s*.565,.261,Z-.875,.083,.528,.083)
      cylinder(tangerine,a+s*.565,.548,Z-.875,.453,.117,.453)
    }
    // These match the pendant lamps, cups and counter seen from outside.
    for(const dir of [-1,1]){
      const x=a+dir*.597
      cylinder(ink,x,3.037,Z-.358,.022,1.157,.022)
      cylinder(teal,x,2.451,Z-.358,.434,.221,.434)
      cylinder(0xfff1b6,x,2.331,Z-.358,.386,.037,.386)
      cylinder(cream,x,1.049,Z-.516,.154,.208,.154)
      cylinder(0x40352f,x,1.153,Z-.516,.173,.021,.173)
    }
    text(a,2.118,Z-.091,1.726,.553,side>0?'鲜食 · 好时光':'咖啡 · 慢一点',teal,white,PI)
  }
  // Checkout, coffee bar and a backlit sign above the clerk.
  box(teal,0,2.48,-5.55,9.8,.99,.15)
  box(tangerine,0,1.93,-5.55,9.8,.11,.17)
  box(cold,0,3.045,-5.55,9.8,.1,.16,0,0,0,true)
  text(0,2.48,-5.46,4.46,.886,'鹏城便利   24H',teal,white,0,'PENGCHENG    •    MINI MART')
  box(0xb9875c,0,.85,-5.47,8.7,1.71,.23)
  for(let j=-34;j<=34;j++)box(0xe4b886,j*.125,.86,-5.331,.094,1.68,.07)
  footprint(0,-3.4,4.67,1.84)
  box(teal,0,.455,-3.013,4.63,.91,.82)
  soft(0xf9f4de,0,.945,-3.012,4.75,.108,.916,.04)
  box(tangerine,0,.762,-2.586,4.61,.078,.044)
  text(0,.481,-2.579,1.42,.365,'收 银 台',teal)
  for(let j=0;j<3;j++){
    const x=-1.81+j*.443
    box(0x263040,x,1.29,-3.155,.389,.577,.45)
    box(0x8da1ab,x,1.332,-2.919,.32,.312,.033)
    text(x,1.482,-2.884,.309,.104,['热美式','拿铁','冰美式'][j],0x55302b,cream)
    // Recessed dispenser, drip tray, paper sleeve and raised cup lid.
    box(ink,x,1.395,-2.854,.234,.061,.176)
    cylinder(0x98b5bb,x,1.327,-2.835,.061,.075,.061)
    box(0x4f626a,x,1.015,-2.812,.343,.032,.246)
    for(let i=-4;i<=4;i++)box(ink,x+.032*i,1.034,-2.812,.011,.009,.191)
    cylinder(cream,x,1.126,-2.8,.14,.178,.14)
    cylinder(j===1?tangerine:teal,x,1.131,-2.8,.143,.087,.143)
    cylinder(0x422e27,x,1.216,-2.8,.155,.014,.155)
    cylinder(0x5a3c2a,x,1.229,-2.8,.142,.016,.142)
    cylinder(cream,x,1.233,-2.8,.113,.012,.113)
    cylinder(ink,x,1.24,-2.753,.019,.004,.017)
  }
  soft(0x354253,.55,1.014,-2.941,.407,.028,.281,.013)
  box(ink,.55,1.093,-2.927,.131,.20,.18)
  soft(ink,.033,1.013,-2.87,.391,.027,.283,.011)
  soft(0x263438,.033,1.069,-2.87,.159,.098,.216,.021,.13)
  box(0x53ccc7,.033,1.117,-2.87,.132,.008,.173,.13)
  box(0xffffff,.033,1.125,-2.87,.083,.005,.093,.13)
  soft(ink,.55,1.305,-2.931,.535,.345,.065,.03)
  text(.55,1.305,-2.891,.486,.264,'欢迎光临',0x155768,mint)
  for(const side of [-1,1])box(ink,1.61+side*.514,1.28,-3.114,.058,.56,.47)
  for(let j=0;j<3;j++){
    box(0x784831,1.61,1.047+j*.201,-3.113,1.051,.042,.5)
    for(let i=0;i<4;i++)soft(j%2?0xc27742:0xf1ac5c,1.228+i*.252,1.119+j*.201,-3.1,.216,.115,.311,.045)
  }
  text(1.61,1.608,-2.847,1.107,.226,'今日烘焙',0x9c4e32,cream)
  const [body,legs,arms]=figure(4)
  parts.object(body,white,-.063,.866,-3.743,1,1,1,0,PI)
  for(const s of [-1,1]){
    parts.object(legs,white,-.063+.094*s,.866,-3.743,1,1,1,0,PI)
    parts.object(arms,white,-.063+.209*s,1.299,-3.704,1,1,1,.549,PI)
  }
  soft(teal,-.063,1.162,-3.59,.316,.364,.045,.021)
  for(const s of [-1,1])box(teal,-.063+s*.125,1.309,-3.621,.049,.193,.037,0,0,-s*.132)
  text(-.06,1.248,-3.563,.164,.074,'24H',teal)
  return finish({x:0,z:-1.69})
}

function garage(k){
  const {scene,box,cylinder,rod,footprint,signs:{text,decal,labels},tiles,glow,X,H,Z,finish}=k
  const steel=0x55677f,blue=0x0d344c,orange=0xff5926,red=0xd63337,sky=0x69dfff
  // Floating hexagonal light array over the paint station.
  function strip(x,y,z,dx,dz,width,col){
    box(col,x,y,z,Math.hypot(dx,dz),width,width,0,-Math.atan2(dz,dx),0,true)
  }
  for(let j=-2;j<=2;j++){
    box(0x313b50,0,H-.21,j*2.65,X*2,.42,.211)
    for(let i=-2;i<=2;i++){
      if((i+j)%2!==0)continue
      for(let n=0;n<6;n++){
        const a=n*PI/3,b=a+PI/3
        strip(i*2.49+.835*(cos(a)+cos(b)),4.39,j*1.445+.835*(sin(a)+sin(b)),1.67*(cos(b)-cos(a)),1.67*(sin(b)-sin(a)),.083,n%3?0xd4f6ff:sky)
      }
    }
  }
  for(const s of [-1,1]){
    cylinder(orange,s*5.61,4.55,0,.18,13.4,.18,PI/2)
    for(let j=-3;j<=3;j++){
      box(ink,s*6.48,2.47,j*2.1,.34,4.97,.24)
      box(s>0?orange:sky,s*6.274,2.5,j*2.1,.049,4.091,.095,0,0,0,true)
    }
    for(const y of [.56,3.62]){
      box(orange,s*6.351,y,0,.111,.175,2*Z)
      box(steel,s*6.379,y+.19,0,.103,.046,2*Z)
    }
    box(ink,s*3.411,1.722,Z-.07,4.241,3.45,.14)
    for(let j=0;j<21;j++)box(steel,s*3.41,.231+j*.148,Z-.161,4.05,.119,.036)
    text(s*3.41,3.703,Z-.066,1.7,.382,s>0?'工 位   02':'工 位   01',ink,cream,PI)
    glow(5.1*s,0,2.4,7,s>0?'#e7562e93':'#32d4ff69')
  }
  // Brushed service deck. The selected car faces the entrance at a diagonal.
  tiles.save();tiles.translate(-3.31,-.72)
  for(const [r,color] of [[2.91,'#101820'],[2.815,'#5ce6ff'],[2.745,'#334159'],[2.575,'#182234']]){
    tiles.fillStyle=color;tiles.beginPath();tiles.arc(0,0,r,0,TAU);tiles.fill()
  }
  for(let i=0;i<72;i++){
    tiles.fillStyle=i%6?'#9baeb8':'#ff703e'
    tiles.fillRect(2.61,-.02,i%6?.07:.16,.04);tiles.rotate(TAU/72)
  }
  tiles.restore()
  for(let i=0;i<9;i++){
    tiles.fillStyle='#ff733d';tiles.fillRect(.28,-2.1+i*.694,.08,.39)
  }
  glow(-3.64,-1.6,2.65,3.02,'#5adaff75');glow(1.84,-3.81,4.32,3.29,'#ff56275c')
  const showCar=makeFleet()
  showCar.position.set(-3.31,0,-.72);showCar.rotation.y=-2.49
  scene.add(showCar)
  k.solid(-3.31,-.72,4.62,5.17)

  // Rear wall, racing marks, and a diagnostic screen.
  box(0x11213d,0,2.34,-6.519,13.27,4.68,.232)
  for(let j=0;j<3;j++){
    for(const s of [-1,1]){
      const x=s*4.68+j*.479
      box(j===2?sky:orange,x-.46,2.279,-6.353,.306,4.842,.035,0,0,-.333)
    }
  }
  box(orange,0,3.291,-6.182,5.71,1.5,.178)
  text(0,3.291,-6.08,5.58,1.407,'湾区车坊',0x14223e,white,0,'B A Y   M O T O R S    /    S H E N Z H E N')
  for(const x of [-5.85,5.85])box(steel,x,2.1,-5.75,.26,4.2,.34)
  const wx=.57,wz=-3.89
  footprint(wx,wz,3.153,1.017)
  box(ink,wx,.493,wz,3.04,.99,.904)
  box(steel,wx,1.011,wz,3.133,.111,1.02)
  box(orange,wx,.894,wz+.459,3.04,.097,.032)
  text(wx,.521,wz+.463,1.946,.349,'改 装 工 位',ink,cream)
  box(steel,wx,1.246,wz-.08,.172,.446,.114)
  box(0x0b1320,wx,1.758,wz,1.979,.914,.126)
  const monitor=decal('station',512,224,(p,w,h)=>{
    fade(p,0,0,w,h,'#133449','#09172f')
    p.fillStyle='#52ddf81e'
    for(let n=0;n<w;n+=16)p.fillRect(n,0,1,h)
    for(let n=0;n<h;n+=16)p.fillRect(0,n,w,1)
    title(p,'VEHICLE    /    01',128,28,20,'#7ce5ff',211)
    title(p,'车辆调校',405,38,33,'#ffffff',170)
    p.beginPath();p.strokeStyle='#6ae2ff';p.lineWidth=3
    ;[[24,148],[37,102],[84,95],[134,70],[203,73],[234,98],[301,113],[312,150],[27,150]].forEach(([x,y])=>p.lineTo(x,y));p.stroke()
    for(const x of [83,254])for(const r of [24,12]){
      p.beginPath();p.arc(x,147,r,0,TAU);p.fillStyle='#122234';p.fill();p.stroke()
    }
    for(let i=0;i<4;i++){
      p.fillStyle='#304967';p.fillRect(333,82+29*i,147,12)
      p.fillStyle=i%2?'#ff774a':'#53f8da';p.fillRect(333,82+29*i,85+51*sin(1.13*i),12)
    }
    p.fillStyle='#ff6545';p.fillRect(27,198,456,4)
  })
  plaque(labels,wx,1.759,wz+.068,1.878,.823,0,monitor)
  box(0x0c1325,wx,1.081,wz+.318,.763,.042,.214)
  for(let j=0;j<19;j++)box(0x8995aa,wx-.302+.033*j,1.104,wz+.316,.023,.011,.155)
  for(let i=0;i<4;i++){
    cylinder([red,mint,sky,cream][i],wx+1.162,1.265,wz-.281+i*.185,.15,.389,.15)
    cylinder(ink,wx+1.162,1.479,wz-.281+i*.185,.129,.055,.129)
  }

  // Wheel catalogue and a line of lacquered tool chests.
  function rim(x,y,z,r,spokes){
    cylinder(0x101522,x,y,z,r*2,.313,r*2,PI/2)
    cylinder(steel,x,y,z+.17,r*1.61,.042,r*1.61,PI/2)
    cylinder(ink,x,y,z+.198,r*1.48,.039,r*1.48,PI/2)
    for(let j=0;j<spokes;j++){
      const a=j*TAU/spokes,b=a+.18
      rod(0xc5ccdd,[x+.058*cos(a),y+.058*sin(a),z+.226],[x+.724*r*cos(b),y+.724*r*sin(b),z+.226],.026)
    }
    cylinder(orange,x,y,z+.232,.129,.058,.129,PI/2)
  }
  for(const side of [-1,1]){
    const x=side*4.133
    footprint(x,-5.802,3.324,1.086)
    box(0x0a1324,x,1.693,-6.194,3.222,3.366,.221)
    text(x,3.047,-6.077,2.614,.323,side>0?'轮毂展示':'性能套件',blue,white)
    for(let j=0;j<3;j++)for(let i=0;i<2;i++)rim(x-1+j,1.49+i*.933,-5.887,.432,5+i+2*j)
    box(side===1?0xb92a42:0x225d84,x,.489,-5.71,3.21,.945,.896)
    for(let j=0;j<3;j++)for(let i=0;i<4;i++){
      box(ink,x-1.02+j*1.02,.219+i*.201,-5.251,.961,.035,.045)
      box(0xaeafba,x-1.02+j*1.02,.229+i*.201,-5.212,.746,.039,.055)
    }
  }
  for(const z of [-2.69,2.54]){
    footprint(5.48,z,1.113,2.35)
    for(let i=0;i<2;i++)for(let j=0;j<4;j++){
      cylinder(0x101214,5.48,.186+.343*j,z-.54+i*1.079,1.016,.321,1.016)
      cylinder(0x272b37,5.48,.186+.343*j,z-.54+i*1.079,1.031,.053,1.031)
      if(j===3)cylinder(steel,5.48,1.371,z-.54+i*1.079,.666,.016,.666)
    }
  }
  text(6.19,2.45,0,4,.823,'轮 胎    /    TYRES',ink,orange,-PI/2)
  return finish({x:0,z:-2.29},showCar)
}

// Keep the waterfront layout fixed across forecasts, including after
// switching back from a rainy night. Only the current panorama is retained.
const profiles={
  sunset:{period:0,sky:['#367fc7','#ffa49d','#ffdca3'],land:['#e08c9d','#ae809a','#826e8c'],sea:['#e69895','#235e7b'],city:0xffffff},
  day:{period:1,sky:['#206bdf','#67c4ff','#caefff'],land:['#a0cada','#8db9d3','#6093b5'],sea:['#65cbe1','#146793'],city:0xcdeaff},
  night:{period:2,sky:['#070e30','#242255','#984e94'],land:['#4b4379','#342557','#202043'],sea:['#394870','#080f29'],city:0x5066ac},
  rain:{period:3,sky:['#0a1527','#23334e','#496587'],land:['#364766','#293e57','#182841'],sea:['#2c435b','#0a1a2b'],city:0x495d8a}
}
function panorama(mode){
  let seed=2779
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const {sky,land,sea,period}=profiles[mode],dark=period>1,wet=period===3
  const p=paint(1792,600)
  fade(p,0,0,1792,254,sky[0],sky[1])
  fade(p,0,254,1792,95,sky[1],sky[2])
  if(mode==='sunset')vignette(p,1030,244,260,222,'#ffaf5cba')
  for(let i=0;i<53;i++){
    const x=rand()*1792,y=rand()*264
    vignette(p,x,y,56+rand()*105,1+rand()*(wet?32:7),wet?'#121f3699':dark?'#7774aa33':'#fff7e6a1')
  }
  if(mode==='night'){
    p.fillStyle='#ccedffcc'
    for(let i=0;i<925;i++)p.fillRect(rand()*1792,rand()*265,1.2,1.2)
    vignette(p,1014,239,70,70,'#748dffa3')
    p.fillStyle='#ebf7ff';p.beginPath();p.arc(1014,239,10,0,TAU);p.fill()
  }else if(mode==='sunset'){
    for(const r of [32,24,18]){
      p.fillStyle=r===18?'#fffbc0':'#ffef8d52'
      p.beginPath();p.arc(1030,232,r,0,TAU);p.fill()
    }
  }
  for(let j=0;j<3;j++){
    p.beginPath();p.moveTo(0,358)
    for(let x=0;x<=1792;x+=7){
      const y=304+j*16+14*sin(x/44+j*2)+6*sin(x/23+j)+2*sin(x*.494)
      p.lineTo(x,y)
    }
    p.lineTo(1792,361);p.fillStyle=land[j];p.fill()
  }
  fade(p,0,348,1792,252,sea[0],sea[1])
  for(let i=0;i<4400;i++){
    p.fillStyle=dark?(i%2?'#adc7e21b':'#060e2244'):(i%2?'#fff1d12f':'#42537663')
    p.fillRect(rand()*1792,348+rand()*252,4+rand()*37,.55+rand()*1.8)
  }
  if(dark){
    for(const x of [723,747,783,811,859,907,966,1026,1105]){
      const hue=['#7acbff','#ffbf81','#fb53a6','#89faf9'][Math.floor(rand()*4)]
      vignette(p,x,358,21,112,hue+'60')
      for(let j=0;j<62;j++){
        const t=rand()
        p.fillStyle=hue+(wet?'77':'a2')
        p.fillRect(x+rand()*20-10,348+113*t*t,3+rand()*9,.76+rand()*1.5)
      }
    }
  }else for(let i=0;i<590;i++){
    const t=rand()
    p.fillStyle=period===1?'#fffef6bd':i%2?'#fff0a797':'#ff884474'
    p.fillRect(1030+(rand()-.5)*(18+95*t)-9,348+252*t,2+rand()*24,.4+rand()*1.4)
  }
  return texture(p)
}

// A miniature bay outside the window. Keep the skyline in its own batch
// so exterior weather does not overpower the warm apartment lights.
function bayView(k){
  const {scene,rand,X,Z,rod:makeRod}=k,parts=new Batch(),windows=new Batch(),drops=new Batch()
  const box=(...args)=>parts.object(unitBox,...args)
  const rod=(col,a,b,r)=>makeRod(col,a,b,r,parts)
  const view=new Batch()
  plaque(view,0,1.9,-27,88,28.8,0,[0,0,1,1])
  for(const side of [-1,1])plaque(view,side*43.9,1.9,-7,41,28.8,-side*PI/2,[0,0,.26,1])
  // Carry the bay below the sill and the blue overhead, even when looking
  // down or up from the gap between the sofa and the window.
  view.quad([-44,-1.54,-5.11],[44,-1.54,-5.11],[44,-1.54,-27],[-44,-1.54,-27],white,[.001,.002,.999,.381])
  view.quad([-44,15.87,-5.11],[44,15.87,-5.11],[44,15.87,-27],[-44,15.87,-27],white,[.001,.96,.999,.993])
  const horizon=view.emit(scene,'Sky over the bay',panorama('sunset'))
  for(let i=0;i<28;i++){
    const x=-19+i*.652,h=rand()*2.62+.41,depth=-22+rand()*2.4
    box([0x72718c,0x826c84,0x4a597b][i%3],x,-.59+h/2,depth,.589,h,.642)
    for(let n=.11;n<h;n+=.246){
      box(n%1<.29?0xffc78f:0x9d8c9c,x,n-.59,depth+.34,.522,.031,.043)
      for(let j=-1;j<=1;j++)if(rand()>.35)
        plaque(windows,x+.172*j,n-.53,depth+.379,.127,.071,0,undefined,rand()>.52?0xffce88:0x7ddaff)
    }
  }
  // Bamboo-shoot silhouette, vertical ribs and crown.
  const point=(i,j)=>{
    const t=j/16,r=.83*Math.sqrt(1-t*t)
    return [-4.56+r*cos(TAU*i/20),-.55+5.629*t,-18.4+r*sin(TAU*i/20)]
  }
  for(let i=0;i<20;i++)for(let j=0;j<16;j++){
    const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1)
    const col=i<4?0xf9af85:i<8?0x556f90:0x4c5d7a
    if(j<15&&i<10){
      const mix=(p,q,f)=>p.map((v,l)=>v+(q[l]-v)*f+(l===2?.019:0))
      windows.quad(mix(a,d,.1),mix(b,c,.1),mix(b,c,.24),mix(a,d,.24),j%4?0x75dfff:0xfd84cb)
    }
    parts.quad(a,b,c,d,col)
    parts.quad(a,b,b.map((n,k)=>n+(c[k]-n)*.114),a.map((n,k)=>n+(d[k]-n)*.114),0xe8c6b1)
    parts.quad(a,d,d.map((n,k)=>n+(c[k]-n)*.068),a.map((n,k)=>n+(b[k]-n)*.068),0xdfb8a0)
  }
  box(0x665971,9.32,-.61,-20,25,.41,1.05)
  box(0xb18882,8.45,.358,-15.18,19.2,.087,.194)
  for(let i=0;i<11;i++)box(0x826578,i*1.8,-.443,-15.18,.134,1.53,.152)
  plaque(windows,8.45,.36,-15.07,19.2,.055,0,undefined,mint)
  for(const x of [2.91,9.3]){
    for(let j=0;j<20;j++)plaque(windows,x,.45+j*.125,-15.081,.047,.079,0,undefined,j===19?pink:0x7acbff)
    for(const s of [-1,1]){
      rod(0xe9c5b7,[x+.266*s,.388,-15.18],[x,2.844,-15.18],.05)
      for(let i=1;i<=8;i++)rod(0xffdfc0,[x,2.83-i*.085,-15.17],[x+.38*i*s,.398,-15.17],.014)
    }
  }
  for(const x of [1.02,6.94,13.82]){
    box(cream,x,-.82,-13,.41,.066,.123)
    parts.quad([x-.12,-.774,-13],[x+.025,-.774,-13],[x+.025,-.471,-13],[x+.022,-.471,-13],cream)
  }
  const city=parts.emit(scene,'Window • skyline')
  const lights=windows.emit(scene,'Window • city lights')
  // Falling streaks sit outside the glass. The aperture itself masks them
  // when the camera moves around the room.
  for(let i=0;i<175;i++){
    const x=rand()*11-5.5,y=rand()*5,z=-5.55-rand()*.38,h=.06+rand()*.12
    drops.quad([x,y,z],[x+.009,y,z],[x+.033,y+h,z],[x+.024,y+h,z],0xbcd9ff)
  }
  const rainMesh=drops.emit(scene,'Rain on the bay',null,{transparent:true,opacity:.37,depthWrite:false,forceSinglePass:true})
  const streaks=rainMesh.geometry.attributes.position.setUsage(T.DynamicDrawUsage)
  const original=streaks.array.slice()
  rainMesh.frustumCulled=false
  let base,lit
  let last='sunset'
  return {
    change(mode,ground){
      const profile=profiles[mode],dark=profile.period>=2
      if(mode!==last){
        const old=horizon.material.map
        horizon.material.map=panorama(mode);old.dispose()
      }
      last=mode
      city.material.color.setHex(profile.city)
      lights.visible=dark
      rainMesh.visible=mode==='rain'
      if(!base){
        base=ground.material.map
        const day=paint(1024,1024)
        day.drawImage(base.image,0,0)
        day.translate(512,512);day.scale(512/X,512/Z)
        day.beginPath();day.rect(-X,-Z,X*2,Z*2);day.rect(-2.21,-3.26,4.65,3.84)
        day.clip('evenodd')
        day.fillStyle='#ffba6964'
        for(let j=0;j<5;j++){
          const x=-4.71+2.07*j
          day.beginPath();day.moveTo(x,-5);day.lineTo(x+1.95,-5)
          day.lineTo(x-.35,3.92);day.lineTo(x-2.48,3.92);day.fill()
        }
        lit=texture(day)
      }
      ground.material.map=dark?base:lit
    },
    rain(){
      // Wrap each drop while it is hidden above or below the window.
      const offset=5-performance.now()*.0034%5
      for(let i=1;i<original.length;i+=12){
        const y=original[i],dy=(y+offset)%5-1-y
        for(let j=0;j<12;j+=3)streaks.array[i+j]=original[i+j]+dy
      }
      streaks.needsUpdate=true
    }
  }
}

function home(k){
  const {box,soft,cylinder,rod,bulb,parts,footprint,signs:{text,decal,labels},tiles,glow,rand,X,H,Z,finish}=k
  const oak=0x985432,brass=0xe8a960,rust=0xbc613d,blue=0x284056,linen=0xffedcc
  const view=bayView(k)
  // Bay windows, linen drapes and ceiling reveal.
  box(oak,0,.201,-Z,2*X,.416,.151)
  box(ink,0,H-.14,-Z,2*X,.28,.16)
  for(const x of [-4.29,-2.28,.23,2.61,4.29]){
    box(ink,x,1.65,-Z,.071,2.98,.147)
    box(0xc7a48a,x+.041,1.65,-Z+.056,.012,2.94,.061)
  }
  box(ink,0,.421,-Z,2*X,.069,.174)
  box(oak,0,.373,-Z+.134,2*X,.085,.373)
  for(const s of [-1,1]){
    for(let i=0;i<10;i++){
      const x=s*(4.25-i*.095)
      soft(i%2?0xe7b994:0xffddaf,x,1.523,-4.868+.039*sin(2*i),.142,3.02,.169,.039)
    }
    box(0xffdd96,s*3.98,H-.14,0,.064,.037,2*Z,0,0,0,true)
    for(let j=0;j<3;j++)cylinder(0xffefc4,s*2.21,H-.027,-2.74+j*2.87,.243,.05,.243)
  }
  tiles.fillStyle='#cc956a';tiles.fillRect(-2.21,-3.26,4.65,3.84)
  tiles.strokeStyle='#efd4a7';tiles.lineWidth=.047;tiles.strokeRect(-2.08,-3.13,4.39,3.58)
  tiles.strokeStyle='#e7bf8f';tiles.lineWidth=.018
  for(let j=0;j<22;j++){
    const x=-1.97+j*.195
    tiles.beginPath();tiles.moveTo(x,-3.08);tiles.lineTo(x,.351);tiles.stroke()
  }
  // Three-seat lounge, tailored seams, timber plinth, cushions and throw.
  const z=-3.12
  footprint(0,z,3.23,1.123)
  for(const s of [-1,1])for(const d of [-1,1])cylinder(oak,s*1.38,.105,z+d*.378,.114,.21,.114)
  soft(oak,0,.21,z,3.20,.18,1.083,.063)
  soft(0xd1a378,0,.623,z-.471,3.21,.856,.233,.092,-.096)
  for(const s of [-1,1])soft(0xf4c69b,s*1.491,.476,z,.239,.60,1.09,.084)
  for(let j=-1;j<=1;j++){
    soft(0xffebbf,j*.916,.393,z+.109,.894,.258,.908,.092)
    soft(0xffdeb2,j*.916,.759,z-.269,.903,.591,.221,.091,-.151)
  }
  soft(0x266e69,-1.029,.82,z+.027,.549,.537,.224,.099,-.278,.31,-.213)
  soft(0xd55e39,.991,.813,z-.016,.559,.506,.214,.081,-.23,-.28,.229)
  soft(0xffcf72,.655,.683,z+.221,.533,.314,.179,.083,-.18,-.23,-.149)
  soft(0x497f87,-.742,.548,z+.208,.536,.053,.738,.019)
  soft(0x497f87,-.742,.376,z+.587,.536,.36,.042,.017)
  for(let i=0;i<9;i++)box(0xf2e1bb,-.969+i*.057,.186,z+.587,.017,.079,.017)
  // Side table and handmade ceramics, offset from the approach.
  footprint(-1.53,-1.21,1.062,1.06)
  cylinder(0x69402e,-1.53,.197,-1.21,.46,.39,.46)
  cylinder(oak,-1.53,.42,-1.21,1.024,.092,1.024)
  box(0x285262,-1.68,.486,-1.279,.342,.051,.427,0,.23)
  box(cream,-1.68,.519,-1.279,.321,.02,.399,0,.23)
  cylinder(0xecc99a,-1.316,.531,-1.14,.158,.143,.158)
  cylinder(0x623018,-1.316,.604,-1.14,.124,.012,.124)
  function pot(x,y,z,s){
    cylinder(0xb56942,x,y+.227*s,z,.531*s,.431*s,.531*s)
    cylinder(0x7a4936,x,y+.441*s,z,.55*s,.074*s,.55*s)
    for(let j=0;j<13;j++){
      const theta=j*2.4,d=(.18+rand()*.31)*s,h=(.94+rand()*.93)*s
      const a=x+cos(theta)*d,b=z+sin(theta)*d
      rod(0x496d49,[x,y+.443*s,z],[a,y+h,b],.011*s)
      bulb([0x427759,0x54804f,0x245949][j%3],a,y+h,b,.315*s,.669*s,.082*s,.81,PI/2-theta)
    }
  }
  footprint(2.87,-3.776,1.007,.994);pot(2.87,0,-3.776,1.166)
  // Brass floor lamp with a linen shade.
  footprint(-2.226,-3.213,.58,.58)
  cylinder(brass,-2.226,.048,-3.213,.479,.091,.479)
  cylinder(brass,-2.226,.889,-3.213,.051,1.71,.051)
  parts.object(new T.CylinderGeometry(.249,.426,.506,18),0xffdb95,-2.226,1.671,-3.213,1,1,1,0,0,0,true)
  glow(-2.226,-3.213,1.76,1.54,'#ffbb55b9')

  // Record collection and listening desk.
  footprint(3.803,-.24,1.02,4.12)
  box(oak,3.824,.464,-.24,.949,.888,4.08)
  box(0x64352c,3.332,.476,-.24,.06,.722,3.895)
  for(let i=0;i<45;i++){
    box([blue,cream,rust,0x287b77,0xc79d65][i%5],3.281,.407,-2.088+.082*i,.102,.451+.112*rand(),.066)
  }
  box(0xe9b77e,3.784,.953,-.24,1.043,.093,4.139)
  box(blue,3.701,1.047,-.22,.692,.104,.958)
  cylinder(ink,3.666,1.119,-.334,.571,.061,.571)
  cylinder(rust,3.666,1.157,-.334,.176,.028,.176)
  rod(brass,[3.966,1.186,.169],[3.590,1.187,-.171],.018)
  for(const q of [-1.414,.937]){
    box(0x513325,3.743,1.334,q,.554,.683,.481)
    for(const y of [1.213,1.523]){
      const r=y>1.5?.112:.296
      cylinder(ink,3.449,y,q,r,.045,r,0,0,PI/2)
      cylinder(0xc39258,3.419,y,q,r*.53,.026,r*.53,0,0,PI/2)
    }
  }
  const print=decal('record',320,320,(p,w,h)=>{
    fade(p,0,0,w,h,'#043e58','#43b1ac');p.fillStyle='#ff9956'
    p.beginPath();p.arc(166,172,92,0,TAU);p.fill()
    for(let i=0;i<13;i++){
      p.fillStyle='#132b41';p.fillRect(0,159+i*9,w,5)
    }
    title(p,'深圳湾',160,46,42,'#fff4e0',234)
    title(p,'B A Y    S I D E',160,287,18,'#fdf4d7',202)
  })
  box(ink,4.279,2.165,-.34,.082,1.273,1.273)
  plaque(labels,4.23,2.165,-.34,1.151,1.151,-PI/2,print)
  footprint(-3.426,1.879,1.792,2.371)
  soft(oak,-3.426,.171,1.879,1.789,.321,2.37,.082)
  soft(linen,-3.426,.448,1.879,1.759,.279,2.329,.106)
  soft(0xf1d4ac,-3.42,.641,1.539,1.804,.254,1.87,.101)
  for(const x of [-3.832,-3.012])soft(cream,x,.749,2.769,.722,.238,.474,.103)
  soft(blue,-3.426,.784,.93,1.82,.067,.529,.023)
  box(0x5c3b31,-3.436,.625,3.105,1.807,1.193,.095)
  footprint(-3.911,-1.91,.64,1.99)
  for(const s of [-1,1])box(oak,-3.96,1.361,-1.91+s*.965,.72,2.718,.091)
  for(let i=0;i<5;i++){
    box(0xbd8157,-3.971,.104+i*.59,-1.91,.728,.071,1.978)
    if(i===4)break
    for(let j=0;j<12;j++){
      const h=.315+.181*rand()
      box([blue,brass,rust,cream][(i+j)%4],-3.917,.134+i*.59+h*.5,-2.691+.138*j,.347,h,.117)
    }
  }
  pot(-3.93,2.492,-1.91,.343)
  footprint(2.63,4.768,2.282,.661)
  box(0x603922,2.63,.462,4.761,2.214,.91,.611)
  box(oak,2.63,.951,4.748,2.285,.086,.664)
  for(let i=0;i<3;i++){
    box(0xbd8157,1.907+.724*i,.49,4.44,.711,.793,.046)
    box(brass,1.907+.724*i,.729,4.4,.148,.037,.042)
  }
  pot(3.28,1.003,4.75,.434)
  cylinder(brass,2.117,1.057,4.658,.268,.123,.268)
  box(0x704332,2.62,2.027,5.006,1.263,1.263,.092)
  plaque(labels,2.62,2.027,4.948,1.164,1.164,PI,print)
  text(0,2.003,Z-.195,.66,.198,'深圳湾公寓',0x553830,cream,PI)
  return finish({x:0,z:-1.693},null,view)
}

export function buildRoom(id){
  const build={shop,garage,home}[id]
  if(!build)throw new RangeError('Unknown room '+id)
  return build(kit(id))
}
