import * as T from 'three'
import {figure} from './life.js'

// Door markers are on the public side of the threshold. The local +Z of
// each storefront faces the street (+X in the district's map coordinates).
const east=Math.PI/2
export const places=[
  {id:'shop',name:'鹏城便利',x:-13.8,z:103,heading:east},
  {id:'garage',name:'湾区车坊',x:-134.8,z:-120,heading:east},
  {id:'home',name:'深圳湾公寓',x:-14,z:228.8,heading:east}
]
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
  function miniMart(side){
    const colors=['#e8584a','#fff1c6','#ee9151','#61b386','#4a9cc3','#efba42']
    rect(0,0,768,384,gradient('#ffecc1','#8e6263',384))
    for(let i=0;i<6;i++)rect(i*142-8,24,91,9,'#ffffda')
    rect(0,86,768,241,'#362531')
    for(let row=0;row<4;row++){
      for(let col=0;col<39;col++){
        const h=26+(row*3+col*5)%15,y=139+row*55-h,x=4+19.6*col
        rect(x,y,16,h,colors[(row*3+Math.floor(col/3)+side)%6])
        if((row+col)%3===0)rect(x+4,y-6,8,6,'#ffe6c9')
        rect(x+2,y+h*.28,12,4,'#fff8d7')
        rect(x+2,y+h*.5,6,3,'#622938')
        rect(x,140+row*55,19.6,8,'#fff1db')
        rect(x,142+row*55,10,4,'#fc8040')
      }
    }
    rect(0,322,768,62,'#35555e')
    for(const x of [90,367,662]){
      halo(x,34,130,'#ffffa8a6')
      rect(x-46,50,92,34,'#00645d')
      label(x===367?'热食':x===90?'鲜食':'饮品',x,66,23,76)
    }
    const x=side?514:62
    rect(x,73,193,206,'#fcf4cc')
    rect(x+6,79,181,194,side?'#006959':'#d34930')
    label(side?'冰咖啡':'早餐搭档',x+97,113,39,160)
    if(side){
      rect(x+58,156,78,79,'#f5c586');rect(x+60,153,74,43,'#613335')
      rect(x+52,149,90,12,'#fff5dc');rect(x+102,130,6,23,'#ffb04b')
      disk(x+97,196,16,'#168776')
    }else{
      disk(x+97,195,56,'#ffdf82');disk(x+97,190,48,'#fffadd')
      disk(x+95,184,23,'#ffb323')
    }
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
    c.shadowColor=lit;c.shadowBlur=14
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
      ;[miniMart,workshop,lobby][i](side)
      rect(0,0,768,384,'#15284e38')
      for(const x of [42,368])line([[x,404],[x+216,-20]],65,'#b6edff20')
      for(const x of [73,398])line([[x,404],[x+216,-20]],12,'#cdf2ff27')
      c.restore()
    }
    rect(1554,168,494,384,'#183849')
    for(let j=0;j<7;j++){
      rect(1554+j*77,168,21,384,'#476371')
      rect(1554+j*77,327,21,225,'#243d4e')
    }
    for(const x of [1658,1938]){
      rect(x-77,206,154,13,'#ffeeb6');halo(x,220,123,'#fff6cd8a')
    }
    rect(1554,363,494,39,ink);rect(1554,358,494,5,lit)
    for(const x of [1658,1938])label(['欢迎光临','接待中心','住户入口'][i],x,382,22,169)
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
function storefront(scene,solids,signs,index){
  const place=places[index], style=designs[index]
  const {wall,width,depth,color,edge,trim}=style
  const home=index===2,garage=index===1
  const entry=place.x-wall, half=width/2
  const front=new T.Group()
  front.name=place.name;front.rotation.y=east;front.position.set(wall,0,place.z)
  scene.add(front)
  const solid=(x,z,w,d)=>solids.push({x:wall+z,z:place.z-x,w:d,d:w})
  const shell=new Batch(), lamps=new Batch(), art=new Batch(), glow=new Batch()
  const tile=(x,y,w,h)=>[x,y+664*index,w,h]
  const panel=(x,y,z,w,h,uv)=>{
    art.face([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],0xffffff,uv)
  }
  const canopy=home?1.19:1.38
  const brass=home?0xd8af74:0xbbc9d5
  shell.box(0,2.79,-depth/2,width,5.46,depth,color)
  solid(0,-depth/2,width,depth+.22)
  shell.box(0,.211,.058,width,.28,.18,dark)
  shell.box(0,4.51,.211,width,1.92,.465,dark)
  panel(0,3.605,.453,width-.14,1.81,tile(2,2,1531,149))
  shell.box(0,3.414,canopy/2,width,.283,canopy,color)
  shell.box(0,5.492,.274,width+.05,.085,.74,dark)
  lamps.box(0,3.516,canopy+.01,width,.037,.04,edge)
  lamps.box(0,3.348,canopy+.01,width,.081,.04,trim)
  for(let i=-half+1;i<half;i+=1.96)lamps.box(i,3.268,.797,.57,.043,.093,white)
  // A hanging, double-sided blade sign reads from either direction of travel.
  const anchor=home?-3.41:-4.38
  shell.box(anchor,4.69,1.57,.199,1.226,2.77,dark)
  for(const side of [-1,1]){
    const sx=anchor-.11*side,p=(u,y)=>[sx,y,1.57+u*side*1.346]
    art.face(p(-1,4.12),p(1,4.12),p(1,5.259),p(-1,5.259),0xffffff,tile(1556,2,489,151))
  }
  lamps.box(anchor,4.69,2.97,.171,1.16,.029,edge)
  // Recessed entrance doors, illuminated jambs and metal pull handles.
  panel(0,.13,.037,2.53,3.09,tile(1556,171,489,378))
  shell.box(0,1.68,.092,.063,3.19,.108,brass)
  for(const s of [-1,1]){
    shell.box(s*1.37,1.683,.119,.237,3.19,.281,home?0x342332:dark)
    lamps.box(s*1.32,1.66,.266,.05,3.122,.025,edge)
    shell.box(s*.156,1.28,.183,.041,.927,.054,brass)
    for(const y of [.852,1.692])shell.box(s*.156,y,.122,.037,.036,.11,brass)
    shell.box(s*(half-.203),1.7,.132,.42,3.24,.325,color)
    lamps.box(s*(half-.326),1.65,.3,.062,3.06,.03,trim)
    const span=half-1.88, center=s*(1.483+span*.5)
    panel(center,.34,.02,span,2.91,tile(s===-1?3:770,171,762,378))
    if(!home){
      for(const d of [-1,0,1]){
        const x=center+d*span/4
        shell.box(x,1.785,.057,.073,2.925,.118,dark)
      }
    }else{
      // Door-side bronze slats, twin lanterns and stylised boxwood planters.
      for(let n=0;n<9;n++)shell.box(s*(4.51+n*.095),1.67,.168,.051,3.2,.146,brass)
      for(let n=0;n<2;n++){
        const x=s*(2.36+1.213*n)
        shell.box(x,2.86,.37,.026,.735,.026,brass)
        lamps.box(x,2.432,.37,.231,.287,.224,0xffe6a4)
        shell.box(x,2.268,.37,.247,.04,.248,brass)
      }
      shell.box(3.79*s,.4,.52,2.35,.648,.817,0x6f5842)
      lamps.box(3.79*s,.681,.52,2.36,.035,.843,0xffb86f)
      solid(3.79*s,.52,2.35,.826)
      for(let n=0;n<13;n++){
        const x=s*(2.766+n*.167)
        shell.box(x,.894,.55,.355,.422+.19*Math.cos(n*2.64),.494,n%2?0x268571:0x156b54,n*.1-.63)
      }
    }
    if(garage){
      for(let i=0;i<12;i++){
        const x=s*(1.649+i*.691)
        shell.box(x,.223,.163,.311,.204,.037,trim,-.55)
      }
      for(let n=0;n<3;n++){
        const x=s*(half-1.27),y=.215+n*.293
        shell.box(x,y,.72,.994,.266,.933,0x121523)
        shell.box(x,y+.013,.72,1.02,.126,.956,0x323441)
        shell.box(x,y+.013,1.211,.103,.123,.02,trim)
      }
      solid(s*(half-1.27),.72,1.02,.96)
      for(const y of [.58,2.81,4.69]){
        for(let k=0;k<7;k++)shell.box(s*(half+.042),y+k*.063-.18,-2.72,.088,.04,4.55,dark)
      }
      lamps.box(s*(half+.01),3.36,-2.36,.06,.068,4.69,edge)
    }
  }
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
    front.visible=Math.hypot(viewer.x-place.x,viewer.z-place.z)<213
    pulse.material.opacity=.73+.25*Math.sin(3*t)
  }
}

function resident(scene){
  const root=new T.Group()
  root.visible=false;root.name='Street commissions';scene.add(root)
  const actor=new T.Group();root.add(actor)
  const mesh=(parent,geo,x,y,z)=>{
    const m=new T.Mesh(geo,lit)
    m.position.set(x,y,z);parent.add(m);return m
  }
  // The runner, photographer and mechanic have distinct outfits and props.
  const outfits=[1,4,2].map((style,i)=>{
    const [body,leg,arm]=figure(style)
    const outfit=new T.Group();actor.add(outfit)
    const torso=mesh(outfit,body,0,.869,0)
    const left=mesh(torso,arm,-.241,.434,-.014)
    const right=mesh(torso,arm,.241,.434,-.014)
    const props=new Batch()
    for(const side of [-1,1]){
      const foot=mesh(outfit,leg,side*.10,.869,0)
      foot.rotation.z=side*.041
      if(i===0){
        props.box(side*.11,.311,-.166,.029,.34,.019,0xe9fea0,.14*side)
        props.box(side*.126,.701,.001,.041,.063,.05,0x97ffff)
      }else if(i===1){
        props.box(side*.091,.35,-.173,.024,.333,.018,0x172735,.136*side)
        props.box(side*.131,.199,-.21,.055,.13,.089,0x3d4956)
      }else{
        props.box(side*.132,.286,-.145,.092,.456,.037,0xb67b32,.105*side)
        props.box(side*.094,.677,-.103,.094,.052,.022,0x384351)
        props.box(side*.123,.741,.001,.028,.067,.124,0x9f9b95)
      }
    }
    if(i===0){
      props.box(0,.124,-.164,.366,.091,.055,0x192138)
      props.box(.041,.112,-.191,.231,.126,.093,0x394e68)
      props.box(.041,.137,-.242,.213,.014,.014,0x3ffbdf)
    }else if(i===1){
      props.box(0,.208,-.211,.264,.16,.084,0x182437)
      props.box(0,.245,-.233,.193,.047,.062,0xcbd7e8)
      props.box(0,.191,-.277,.122,.125,.104,0x29354a)
      props.box(0,.191,-.334,.083,.083,.028,0x548688)
    }else{
      props.box(0,.2,-.172,.34,.273,.052,0x986334)
      props.box(0,.202,-.201,.217,.119,.024,0xb78449)
      props.box(0,.69,-.119,.123,.016,.015,dark)
      props.box(0,.646,-.119,.087,.019,.014,0x746660)
    }
    props.build(torso,lit,'Personal effects')
    return {outfit,torso,left,right}
  })
  const badge=new Batch(),mint=0x45ffe6
  badge.box(0,0,0,.724,.724,.06,dark,pi/4)
  for(const x of [-1,1])for(const y of [-1,1])
    badge.box(.251*x,.251*y,0,.733,.055,.069,mint,-x*y*pi/4)
  for(const side of [-1,1]){
    badge.box(0,.088,side*.043,.108,.345,.025,mint)
    badge.box(0,-.186,side*.043,.111,.098,.025,white)
  }
  const icon=badge.build(root,neon,'Street request')
  const floor=new Batch();floor.ring(0,.029,0,.692,.043,mint)
  floor.build(root,neon,'Meet here')
  const shadow=new T.Mesh(new T.CircleGeometry(.341,14).rotateX(-east),
    new T.MeshBasicMaterial({color:0x091123,transparent:true,opacity:.36,depthWrite:false}))
  shadow.position.set(-.07,.024,.097);root.add(shadow)
  return function animate(npc,viewer,t){
    root.visible=!!npc && Math.hypot(viewer.x-npc.x,viewer.z-npc.z)<123
    if(!root.visible)return
    const dx=viewer.x-npc.x,dz=viewer.z-npc.z,distance=Math.hypot(dx,dz)
    const index=npc.x>0?0:npc.x<-180?2:1
    root.position.set(npc.x,.074,npc.z)
    actor.rotation.y=distance<11?-Math.atan2(dx,-dz):-(npc.heading||0)
    outfits.forEach(({outfit},i)=>outfit.visible=i===index)
    const {torso,left,right}=outfits[index]
    const wave=.5+.5*Math.sin(1.84*t)
    torso.position.y=.866+.009*Math.sin(t*3.12)
    torso.rotation.y=.097*Math.sin(2*t)
    torso.rotation.z=.035*Math.cos(t*2.2)
    left.rotation.set(.17+.08*Math.sin(t*3.6),0,-.156)
    right.rotation.set(.21,0,1.94+.535*wave+.36*Math.sin(7*t))
    icon.position.y=2.706+.085*Math.sin(3*t)
    icon.rotation.y=Math.atan2(dx,dz)
    icon.scale.setScalar((.84+.05*Math.sin(t*3))*Math.min(2.16,1+Math.max(0,distance-11)*.041))
  }
}

// An open charging case, with the two earpieces floating just above their
// sockets. Baked bevel colours also read clearly in the software renderer.
function missingEarbuds(scene){
  const root=new T.Group(),item=new T.Group(),body=new Batch(),halo=new Batch()
  root.name='Lost earphones';root.visible=false;scene.add(root);root.add(item)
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
  body.build(item,neon,'Wireless earbuds and charging case')
  halo.ring(0,.031,0,.63,.041,mint)
  halo.ring(0,.031,0,.539,.012,pearl)
  const pulse=halo.build(root,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,forceSinglePass:true}),'Search pulse')
  const shadow=new T.Mesh(new T.CircleGeometry(.305,16).rotateX(-east),
    new T.MeshBasicMaterial({color:0x0c243e,opacity:.25,transparent:true,depthWrite:false}))
  shadow.position.y=.022;root.add(shadow)
  return function animate(model,t){
    const {goal,player,searching}=model
    root.visible=!!(searching&&goal&&Math.hypot(player.x-goal.x,player.z-goal.z)<15)
    if(!root.visible)return
    root.position.set(goal.x,.074,goal.z)
    const breath=.5+.5*Math.sin(t*3.32)
    item.position.y=.884+.105*breath
    item.rotation.set(.13,Math.atan2(player.x-goal.x,player.z-goal.z)+.25*Math.sin(t*1.83),0,'YXZ')
    pulse.scale.setScalar(.88+.21*breath)
    pulse.material.opacity=.41+.35*breath
  }
}

export function buildDistrict(scene,solids){
  const panels=new T.MeshBasicMaterial({map:artwork(),side:T.DoubleSide})
  const fronts=places.map((p,i)=>storefront(scene,solids,panels,i))
  const citizen=resident(scene),earbuds=missingEarbuds(scene)
  return function update(model,t){
    const viewer=model.player
    for(const front of fronts)front(viewer,t)
    citizen(model.eventNpc,viewer,t)
    earbuds(model,t)
  }
}
