import * as THREE from 'three'

// Districts batch the skyline and curbside details separately. Shared
// material and atlases keep the draw count independent of the shop count.
const STONE=0, GLASS=1, LIGHT=2, SIGN=3, SHOP=4
const TAU=Math.PI*2
const shopNames = [
  ['滨 海 里','B A Y   L A N E','#dc573d'], ['深湾咖啡','S H E N   W A N   C O F F E E','#154857'],
  ['鲜果冰室','F R E S H    I C E','#01897e'], ['南方书局','S O U T H   B O O K S','#303856'],
  ['南海日用','M I N I    M A R T','#128b85'], ['阿婆肠粉','S I N C E   1 9 8 9','#b82d32'],
  ['日落唱片','S U N S E T   R E C O R D S','#77386b'], ['深湾影城','B A Y   C I N E M A','#1b324c'],
  ['云端数码','D I G I T A L','#144682'], ['漫 游 社','R O A M I N G   C L U B','#cb5b39'],
  ['深港茶楼','T E A   H O U S E','#7e3535'], ['海风烘焙','B A K E R Y','#b47746'],
  ['光 合 里','S O L A R   M A L L','#235976'], ['湾 区 里','B A Y   P L A Z A','#473867'],
  ['春笋广场','S P R I N G   P L A Z A','#244061'], ['湾区科技','B A Y   T E C H','#125586'],
  ['深圳湾','S H E N Z H E N   B A Y','#126a77'], ['南山中心','N A N S H A N    C E N T E R','#263a63'],
  ['科 创 园','I N N O V A T I O N   P A R K','#343a60'], ['市民中心','C I V I C   C E N T E R','#a03e32'],
  ['深湾酒店','B A Y   H O T E L','#635048'], ['南山美术馆','A R T   M U S E U M','#622c4e'],
  ['海湾商厦','O C E A N   M A L L','#214664'], ['荔枝巷','L Y C H E E   L A N E','#aa363f'],
  ['椰子鸡','C O C O N U T   K I T C H E N','#b45331'], ['海上花店','S E A   F L O R I S T','#007b70'],
  ['粤式烧腊','C A N T O N   R O A S T','#c84425'], ['鲸鱼玩具','W H A L E   T O Y S','#3559a7'],
  ['后海乐器','M U S I C   S T U D I O','#77315e'], ['巷口面馆','N O O D L E S','#885238'],
  ['湾区超市','B A Y   M A R K E T','#307954'], ['鹏城照相馆','S T U D I O   8 0','#334777']
]

function atlas(w,h,draw,signs=false){
  const canvas=document.createElement('canvas')
  canvas.width=w; canvas.height=h
  draw(canvas.getContext('2d'))
  const t=new THREE.CanvasTexture(canvas)
  if(signs) t.colorSpace=THREE.SRGBColorSpace
  else t.wrapS=t.wrapT=THREE.RepeatWrapping
  t.anisotropy=2
  return t
}

// Rear wall of each recessed display. The frames, glazed doors, eaves,
// handrails, counters and lights in front of this layer are real geometry.
function displayWindows(){
  return atlas(1024,1024,c=>{
    let seed=4218
    const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
    const oval=(x,y,w,h,col,angle=0)=>{
      c.beginPath();c.ellipse(x,y,w,h,angle,0,TAU);c.fillStyle=col;c.fill()
    }
    function falloff(x,y,size,col){
      const h=c.createRadialGradient(x,y,0,x,y,size)
      h.addColorStop(0,col);h.addColorStop(1,'#ffba4f00')
      rect(x-size,y-size,2*size,2*size,h)
    }
    const labels=['每日鲜制','手冲咖啡','新鲜上市','今日上新','鲜食便当','自由生长','本周新碟','票房热映']
    const paints=['#cb6f55','#e5aa5b','#73a195','#ded6bf','#a65d54','#cda166','#6890aa']
    const boards=['#58352a','#352b2d','#236855','#54433e','#345260','#344e49','#42344a','#393550']
    for(let i=0;i<8;i++){
      c.save()
      c.translate(i%2*512,Math.floor(i/2)*256)
      c.beginPath();c.rect(0,0,512,256);c.clip()
      const bg=c.createLinearGradient(0,0,0,256)
      bg.addColorStop(0,'#111b28')
      bg.addColorStop(.27,boards[i])
      bg.addColorStop(.86,'#30232a')
      bg.addColorStop(.87,'#8d7153')
      bg.addColorStop(1,'#363038')
      rect(0,0,512,256,bg)
      for(let x=3;x<512;x+=7)rect(x,47,2,175,'#140d2180')
      for(const sx of [14,300]){
        const lit='#ffe8bd'
        rect(sx,44,198,148,'#120f19b0')
        if(i<=1){
          for(let j=0;j<3;j++){
            const x=sx+5+64*j
            rect(x,48,60,65,'#cca775')
            rect(x+1,49,58,63,'#202933')
            c.fillStyle=lit;c.textAlign='center';c.font='bold 11px sans-serif'
            c.fillText(j===0?labels[i]:j===1?'热卖推荐':'本店特选',x+30,64)
            for(let q=0;q<5;q++){
              rect(x+6,70+8*q,20+r()*13,2,'#c2aa8d')
              rect(x+46,70+8*q,8,2,'#d78d60')
            }
          }
          for(let j=0;j<8;j++){
            const x=sx+15+j*24, y=136+r()*7
            rect(x-5,y-10,10,11,j%2?'#c4844d':'#985a42')
            oval(x,y,10,3,'#ceac7e')
            oval(x-1,y-3,9,3,'#fff5cc')
          }
          rect(sx,146,198,50,'#6b4332')
          for(let x=0;x<195;x+=4)rect(sx+x,150,1,43,'#20151db0')
          rect(sx,145,198,5,'#c8a376')
          rect(sx+1,150,196,2,lit)
        }else if(i===5){
          for(let j=0;j<8;j++){
            const x=sx+12+j*24,h=22+58*r()
            rect(x-9,167,18,26,j%2?'#b78257':'#d99c68')
            for(let q=0;q<18;q++)oval(x+r()*32-16,165-r()*h,6,13,q%2?'#517660':'#81a477',r()*2.8)
          }
        }else if(i>=6){
          for(let j=0;j<4;j++)for(let k=0;k<2;k++){
            const x=sx+6+j*47,y=53+k*64
            rect(x,y,42,56,paints[(i+j+2*k)%7])
            rect(x+4,y+4,31,3,lit);rect(x+4,y+9,21,1,lit)
            if(i===6){
              oval(x+21,y+34,10,19,'#232335');oval(x+21,y+34,3,6,lit)
            }else{
              oval(x+21,y+30,8,13,'#fae1b3')
              for(let s=0;s<12;s++)rect(x+s*3.5,y+52,4,-6-r()*18,'#313144')
            }
          }
        }else{
          for(let q=0;q<4;q++){
            const y=79+q*36
            rect(sx+2,y,194,4,'#876243');rect(sx+3,y,192,1,lit)
            for(let j=0;j<21;j++){
              const x=sx+6+j*9,h=13+r()*15
              if(i===2){
                oval(x+4,y-7-r()*4,3.5,7,['#dc6642','#87a042','#e9a13e'][q%3])
                oval(x+5,y-8,2,2,'#ffdb9288')
              }else{
                rect(x,y-h,8,h,paints[Math.floor(r()*7)])
                rect(x+1,y-h+3,6,i===3?2:8,lit)
                rect(x,y-h,2,h,'#12112e44')
              }
            }
          }
        }
        rect(sx,200,197,18,'#261e22')
        falloff(sx+103,77,128,'#ffc15838')
      }
      rect(215,51,82,168,'#161722');rect(223,56,66,159,'#735349')
      rect(233,65,46,138,'#181f28');rect(242,88,28,115,'#ac7a50')
      rect(0,32,512,9,'#14131a')
      rect(0,40,512,2,'#efad67')
      for(let j=0;j<7;j++){
        const x=30+j*75,y=19+r()*8
        rect(x-12,y,24,2,'#fff8db');falloff(x,y,51,'#ffe7a5b5')
        rect(x-8,229,16,8,'#ffd38922')
      }
      for(const x of [66,165,350,449]){
        const y=44+Math.floor(i%3)*8
        rect(x-1,0,2,y,'#171319')
        falloff(x,y,57,'#ffd18d94')
        oval(x,y,13,9,'#251f24')
        rect(x-14,y-1,28,4,'#2c2024')
        oval(x,y+4,13,3,'#fff9cb')
      }
      const shade=c.createLinearGradient(0,0,512,0)
      for(const [t,a] of [[0,.47],[.13,.12],[.4,.06],[.52,.11],[.9,.05],[1,.58]])shade.addColorStop(t,'rgba(14,22,35,'+a+')')
      rect(0,0,512,256,shade)
      c.restore()
    }
  },true)
}

// A small environment card suffices for the saturated glazing. A distant
// skyline of steel mullions, high clouds and a line of nearer plane trees
// move over the office windows as the camera passes. No second scene pass.
function streetReflection(){
  return atlas(1024,256,c=>{
    let seed=927
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
    const sky=c.createLinearGradient(0,0,0,256)
    sky.addColorStop(0,'#81b0e2');sky.addColorStop(.67,'#daedf7')
    sky.addColorStop(.78,'#fff5e5');sky.addColorStop(.86,'#687076');sky.addColorStop(1,'#3e4653')
    rect(0,0,1024,256,sky)
    for(let i=0;i<70;i++){
      const x=rand()*1024,y=rand()*169
      c.save();c.translate(x,y);c.scale(5,1)
      const size=rand()*12+6,cloud=c.createRadialGradient(0,0,1,0,0,size)
      cloud.addColorStop(0,'#ffffff85');cloud.addColorStop(1,'#ffffff00')
      rect(-size,-size,2*size,2*size,cloud);c.restore()
    }
    for(let row=0;row<2;row++){
      for(let x=-25;x<1024;){
        const y=197-(row===0?rand()*90+10:rand()*42+12),w=12+Math.floor(rand()*51)
        rect(x,y,w,208-y,row===0?'#778ba4':'#3d5068')
        rect(x,y,w*.22,208-y,'#0a1a282e')
        for(let i=2;i<w-1;i+=4)rect(x+i,y,.9,207-y,'#1e263850')
        for(let h=y+1;h<207;h+=5)rect(x,h,w,1.2,'#efeff733')
        x+=w+rand()*(row===0?19:54)
      }
    }
    for(let i=0;i<33;i++){
      const x=i*32,h=174+rand()*19
      rect(x,h,1.4,214-h,'#253448')
      for(let j=0;j<36;j++)rect(x+rand()*31-16,h+rand()*13-8,2+rand()*8,2+rand()*6,'#16243194')
    }
    rect(0,210,1024,6,'#212333')
    rect(0,218,1024,2,'#cecebe')
  },true)
}

function facades(random){
  // RGB stores glass transmission, occupied rooms and metalwork respectively.
  const panes=atlas(1024,1024,c=>{
    for(let x=0;x<1024;x+=64)for(let y=0;y<1024;y+=64){
      // Occupancy runs in suites rather than a uniform checkerboard. Derive
      // a stable lamp temperature and intensity without changing the city seed.
      const suite=((x>>7)*7+(y>>6)*11+((y>>6)%3)*3)%17
      const lit=random()<(suite<3?.52:suite>12?.06:.15), b=135+Math.floor(random()*85)
      const lamp=lit?64+(suite*17)%65:0
      const rect=(i,j,w,h,r,g=0,a=0)=>{
        c.fillStyle='rgb('+r+','+g+','+a+')'
        c.fillRect(x+i,y+j,w,h)
      }
      rect(0,0,64,64,b,lamp)
      rect(0,0,64,10,60,0,42)
      rect(0,9,64,2,32,0,150)
      if(random()<.45){
        const height=random()*23
        rect(0,11,64,height,166,lit?54:0)
        for(let a=0;a<height;a+=3)rect(0,11+a,64,1,142,lit?49:0)
      }
      if(lit){
        // Different desks, high transoms and single pendant lights.
        if(suite%3===0){
          rect(0,19,64,3,150,190)
          rect(37,24,16,19,95,Math.floor(lamp*.45))
        }else if(suite%3===1){
          rect(16,11,1,14,45)
          rect(11,24,11,4,166,209)
          rect(42,33,12,7,135,182)
        }else{
          rect(5,15,19,3,180,218)
          rect(37,15,18,3,180,218)
        }
        rect(0,48,64,2,112,44)
      }
      for(let i=0;i<3;i++){
        const u=random()*45,h=3+random()*12
        rect(u,52-h,12,h,b*.68,lit?26:0)
        rect(u-1,52,14,1,b*.54,lit?26:0)
      }
      rect(0,56,64,4,101,lit?38:0)
      rect(0,11,64,1,62,0,101)
      rect(0,0,2,64,55,0,132)
      rect(31,0,1,64,62,0,120)
      rect(0,61,64,3,55,0,70)
    }
  })
  const signs=atlas(2048,1024,c=>{
    shopNames.forEach(([name,en,col],i)=>{
      const x=i%4*512,y=Math.floor(i/4)*128
      c.save();c.translate(x,y)
      const style=i%5
      c.fillStyle=style===0?'#f8e7cb':style===3?'#243035':col
      c.fillRect(0,0,512,128)
      if(style===3||style===1){
        c.fillStyle='#0b0c1a27'
        for(let u=0;u<512;u+=7)c.fillRect(u,0,4,128)
      }
      const grad=c.createLinearGradient(0,0,0,128)
      grad.addColorStop(0,'#0a132e58');grad.addColorStop(.28,'#fff2de0b')
      grad.addColorStop(.7,'#fdc78a19');grad.addColorStop(1,'#140e233d')
      c.fillStyle=grad;c.fillRect(0,0,512,128)
      c.fillStyle=style===0?col:style===3?'#ffd894':'#fff1d5'
      c.textAlign='center'
      c.shadowColor=style===0?'#e6dfce':'#ffda8c';c.shadowBlur=style===0?0:4
      const font=style===3||style===0?'"Noto Serif CJK SC",serif':'"PingFang SC","Microsoft Yahei",sans-serif'
      c.font='bold 58px '+font
      c.fillText(name,style===2?303:256,style===1?83:74,style===2?373:440)
      c.shadowBlur=0
      if(style!==1){
        c.font='bold 19px Arial,sans-serif';c.fillText(en,style===2?303:256,107,345)
      }
      if(style===0||style===3){
        c.strokeStyle=c.fillStyle;c.lineWidth=2
        c.strokeRect(9,9,494,110)
        for(const u of [24,488])c.fillRect(u,59,7,7)
      }else if(style===2){
        c.strokeStyle=c.fillStyle;c.lineWidth=3
        c.beginPath();c.arc(69,64,39,0,TAU);c.stroke()
        c.font='bold 42px "Noto Serif CJK SC",serif';c.fillText(name[0],69,79)
      }else{
        for(const u of [24,448]){
          c.fillRect(u,61,40,3)
          if(style===1)c.fillRect(u+5,68,30,2)
        }
      }
      c.restore()
    })
  },true)

  return new THREE.ShaderMaterial({
    fog:true,vertexColors:true,
    uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      environmentCard:{value:streetReflection()}, panes:{value:panes}, signs:{value:signs}, displays:{value:displayWindows()}, climate:{value:0}},
    vertexShader:`
      #include <fog_pars_vertex>
      attribute float kind;
      varying vec3 p,n,tint;
      varying vec2 tex;
      varying float surface;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * mvPosition;
        p = position; n = normal; tint = color; tex = uv; surface = kind;
        #include <fog_vertex>
      }
    `,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec3 p,n,tint;
      varying vec2 tex;
      varying float surface;
      uniform sampler2D panes,signs,displays,environmentCard;
      uniform float climate; uniform vec3 keyDirection;
      vec3 reflectedStreet(vec3 r){
        float longitude=atan(r.z,r.x)*.15915494+.5;
        vec2 dir=vec2(longitude,clamp(.197+r.y*.876,.005,.995));
        vec3 env=texture2D(environmentCard,dir).rgb;
        if(climate==0.)env*=mix(vec3(1.2,.63,.45),vec3(.9,.92,1.),smoothstep(0.,.74,r.y));
        return env;
      }
      void main() {
        bool day=climate==1.0, dark=climate>1.5, rain=climate>2.5;
        vec3 sun=keyDirection;
        float up=smoothstep(0.,25.,p.y);
        float direct=max(0.,dot(n,sun));
        vec3 col=tint;
        if(surface>3.5) {
          vec3 ray=normalize(p-cameraPosition);
          float shine=.155+.43*pow(max(0.,1.-abs(dot(n,ray))),3.);
          vec3 exterior=reflectedStreet(reflect(ray,n));
          // Light from the strip above, with a contact band below the lintel.
          vec2 coord=fract(tex*vec2(2.,4.));
          float shade=.62+.38*smoothstep(.0,.12,min(coord.y,1.-coord.y));
          vec3 interior=texture2D(displays,tex).rgb*shade*(dark?1.92:1.04);
          col=mix(interior,dark?exterior*vec3(.1,.15,.24):exterior,shine);
        } else if(surface>2.5) {
          vec3 signTex=texture2D(signs,tex).rgb;
          col=signTex*(dark?1.17:.95);
        } else if(surface<.5) {
          col*=vec3(.51,.57,.76)*(.77+.28*up)+direct*vec3(.76,.51,.31);
          col+=max(n.y,0.)*.05;
          // Fine precast seams without tessellating every wall.
          float seam=abs(fract((p.y-.25)/3.42+.5)-.5);
          float alias=max(fwidth(p.y)*.35,.002);
          col*=1.-.12*(1.-smoothstep(0.,.007+alias,seam))*(1.-smoothstep(.01,.04,alias));
          if(dark)col*=rain?vec3(.042,.094,.16):vec3(.082,.085,.21);
          if(day)col*=vec3(1.08,1.18,1.2);
        } else if(surface<1.5) {
          vec3 pane=texture2D(panes,tex).rgb;
          if(dark) {
            vec3 sky=rain?vec3(.01,.036,.067):vec3(.019,.025,.086);
            col=(sky+tint*.054)*pane.r+pane.b*vec3(.012,.024,.034);
            // Occupied offices glow amber. Scattered cooler workspaces
            // and bright vertical reveals give the towers distinct rhythms.
            float office=smoothstep(.784,.806,pane.r)*(1.-step(.05,pane.g));
            // Scale the warm/cool mix by suite, not by individual pixels.
            vec2 room=floor(tex*vec2(8.,16.));
            float cool=step(.76,fract(dot(room,vec2(.31,.53))+tint.b));
            col+=pane.g*mix(vec3(1.78,1.01,.44),vec3(.63,1.13,1.61),cool);
            col+=office*(rain?vec3(.05,.16,.27):vec3(.106,.195,.35));
            col+=sky*direct*(.4+up);
          } else {
            vec3 ray=normalize(p-cameraPosition);
            vec3 refl=reflect(ray,n);
            float light=pow(max(0.,dot(refl,sun)),36.);
            vec3 env=reflectedStreet(refl)+light*vec3(1.05,.67,.3);
            float fresnel=pow(max(0.,1.-abs(dot(ray,n))),3.);
            vec3 glass=tint*vec3(.58,.68,.85);
            col=(glass+env*vec3(.73,.92,1.)*(.34+.27*direct+.29*fresnel))*(.79+.27*up)*pane.r;
            col=mix(col,vec3(.095,.166,.22)+direct*vec3(.18,.105,.065),pane.b);
            col+=pane.g*vec3(1.,.55,.21)*(day?.13:.87);
          }
        } else if(dark) {
          col*=tint.b>tint.r?vec3(.27,1.,1.5):vec3(1.28,.65,.7);
        }
        #ifdef BLOCK_OCCLUSION
          if(surface<1.5)col*=skylightShade(p,surface<.5?.86:.54,.00172);
        #endif
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `
  })
}

const glass=['#397589','#4f728e','#315271','#417e85','#535f82','#58718e','#5c6982']
const stone=['#ddc6b7','#f3c68e','#e9d9bf','#d9d6d7','#c6d2d9','#82849d']
const ink='#283c55', trim='#d1dfeb', aqua='#74f1ff', warm='#ffce86'
const displayType=[7,1,2,3,4,0,6,7,3,4,1,2,4,2,4,3,3,4,5,4,1,7,4,5,0,5,2,4,6,1,4,7]
const colorCache=new Map()
function rgb(c){
  if(!colorCache.has(c)) colorCache.set(c,new THREE.Color(c))
  return colorCache.get(c)
}

// Construct right-handed wall quads. Faces in a loop run from the southwest
// corner towards the southeast, then north around the building.
class Block {
  constructor(){
    this.pos=[];this.norm=[];this.tint=[];this.uv=[];this.kind=[];this.tris=[]
  }
  face(a,b,c,d,color,k=STONE,u=1,v=1){
    const i=this.pos.length/3
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const ex=d[0]-a[0],ey=d[1]-a[1],ez=d[2]-a[2]
    const x=dy*ez-dz*ey,y=dz*ex-dx*ez,z=dx*ey-dy*ex
    const len=Math.hypot(x,y,z)||1
    const col=rgb(color)
    this.pos.push(...a,...b,...c,...d)
    for(let j=0;j<4;j++){
      this.norm.push(x/len,y/len,z/len)
      this.tint.push(col.r,col.g,col.b); this.kind.push(k)
    }
    if(k===SIGN){
      const s=(u%4)/4,t=1-Math.floor(u/4)/8
      this.uv.push(s+.003,t-.12,s+.247,t-.12,s+.247,t-.005,s+.003,t-.005)
    } else if(k===SHOP){
      const s=(u%2)/2,t=1-Math.floor(u/2)/4
      this.uv.push(s+.002,t-.249,s+.498,t-.249,s+.498,t-.001,s+.002,t-.001)
    } else {
      const s=Math.round(a[0]+a[2])%16/16,t=Math.round(a[1]+a[0])%16/16
      this.uv.push(s,t,s+u/16,t,s+u/16,t+v/16,s,t+v/16)
    }
    this.tris.push(i,i+1,i+2,i,i+2,i+3)
  }
  wall(a,b,lo,hi,color,k=STONE,span=2.85,level=3.15){
    const w=Math.hypot(a[0]-b[0],a[1]-b[1])
    const cols=k===SIGN||k===SHOP?span:Math.max(1,Math.round(w/span))
    this.face([a[0],lo,a[1]],[b[0],lo,b[1]],[b[0],hi,b[1]],[a[0],hi,a[1]],
      color,k,cols,Math.max(1,Math.round((hi-lo)/level)))
  }
  box(x,z,w,d,y,h,col,k=STONE,span=2.85,level=3.15){
    const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,t=y+h
    if(h>0){
      const p=[[a,r],[b,r],[b,l],[a,l]]
      for(let j=0;j<4;j++) this.wall(p[j],p[(j+1)%4],y,t,col,k,span,level)
    }
    this.face([a,t,r],[b,t,r],[b,t,l],[a,t,l],k===GLASS?ink:col,k===GLASS?STONE:k)
    if(y>.1&&h>0)this.face([a,y,l],[b,y,l],[b,y,r],[a,y,r],ink)
  }
  finish(scene,material,name){
    const g=new THREE.BufferGeometry()
    for(const [key,data,size] of [['position',this.pos,3],['normal',this.norm,3],
      ['color',this.tint,3],['uv',this.uv,2],['kind',this.kind,1]])
      g.setAttribute(key,new THREE.Float32BufferAttribute(data,size))
    g.setIndex(this.tris)
    const mesh=new THREE.Mesh(g,material)
    mesh.name=name
    mesh.receiveShadow=false
    scene.add(mesh)
    return mesh
  }
}

// Feather a narrow contact shadow outwards from each foundation. No
// depth render pass is required on phones.
function footShadows(scene,footprints){
  const pos=[],rgba=[],index=[]
  for(const {x,z,w,d} of footprints){
    if(w<3)continue
    const begin=pos.length/3
    for(const [i,j] of [[-1,1],[1,1],[1,-1],[-1,-1]]){
      pos.push(x+i*w/2,.08,z+j*d/2,x+i*(w/2+1.45)-.36,.08,z+j*(d/2+1.65)+.73)
      rgba.push(.01,.013,.035,.53,.01,.013,.035,0)
    }
    for(let i=0;i<8;i+=2){
      const a=begin+i,b=begin+(i+2)%8
      index.push(a,a+1,b+1,a,b+1,b)
    }
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4))
  g.setIndex(index)
  const shade=new THREE.Mesh(g,new THREE.MeshBasicMaterial({
    transparent:true,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }))
  shade.name='楼宇阴影'
  scene.add(shade)
}

export function buildCity(scene,solids,atlasSun,sky){
  let seed=19800826
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const roll=n=>Math.floor(rand()*n), pick=list=>list[roll(list.length)]
  const material=facades(rand)
  material.uniforms.keyDirection=sky?.material.uniforms.sun||{value:new THREE.Vector3(.47,.145,-.88).normalize()}
  atlasSun?.facade(material)
  const shopLights=scene.userData.shopLights=[]
  const firstFootprint=solids.length
  let b
  const box=(...args)=>b.box(...args)
  const solid=(x,z,w,d,blocksCamera=false)=>solids.push({x,z,w,d,blocksCamera})

  // Closed core with deep shop bays. Use the same corner-to-corner lot
  // boundaries and seed sequence as the navigation / traffic simulation.
  const nearDetails=[]
  let near
  function frontage(x,z,w,d,side,name){
    const dx=[1,0,-1,0][side],dz=[0,-1,0,1][side]
    const width=dx?w:d,depth=dx?d:w
    const orient=(s,t)=>[x+s*dx-(t+depth/2)*dz,z+s*dz+(t+depth/2)*dx]
    const pos=(s,t,h)=>{
      const [px,pz]=orient(s,t)
      return [px,h,pz]
    }
    const out=(s,t,y,len,h,c,k=STONE,id,layer=b)=>{
      layer.wall(orient(s-len/2,t),orient(s+len/2,t),y,y+h,c,k,id)
    }
    // Three visible faces only on thin protruding frames. The side
    // reveals cast a darker band into the window as the camera passes.
    function rail(s,t,y,len,h,depth,c,layer=b){
      const a=s-len/2,f=s+len/2
      out(s,t,y,len,h,c,STONE,1,layer)
      near.wall(orient(a,t-depth),orient(a,t),y,y+h,ink)
      near.wall(orient(f,t),orient(f,t-depth),y,y+h,ink)
    }
    const shops=Math.max(1,Math.round(width/12)),len=width/shops
    const used=new Set()
    for(let j=0;j<shops;j++){
      const s=-width/2+(j+.5)*len
      let id=(j===0&&name!==undefined)?name:roll(20)
      while(used.has(id))id=(id+3)%20
      used.add(id)
      if(id>=12&&id<20&&name!==id)id+=12
      const glassTint=pick(glass),[sx,sz]=orient(s,.59)
      // The three walk-in locations supply their own art and interiors.
      if(side===1&&(
        (x===-33&&z===97&&sz>91)||
        (x===-37.5&&z===217.5&&sz>223)||
        (x===-180&&z===-120&&Math.abs(sz+120)<6)
      ))continue
      const style=id===0?3:(id+j+Math.abs(Math.round(x+z)))%5
      const finish=['#c9bdb0','#425365','#906652','#253443','#c3b6a4'][style]
      const metal=style===0||style===2?'#b59270':'#56616e'
      const a=s-len/2, f=s+len/2
      // The boundary pier belongs to both spaces; the back wall sits
      // behind a display plinth, furniture and the outer door frame.
      out(s,-1.74,.22,len-.17,3.15,glassTint,SHOP,displayType[id])
      for(const sign of [-1,1]){
        const edge=s+sign*(len*.5-.23)
        b.wall(orient(edge,sign>0?.08:-1.78),orient(edge,sign>0?-1.78:.08),.235,3.45,'#4c4742')
        out(edge+sign*.115,.08,.23,.23,3.24,finish)
      }
      b.face(pos(a,.08,3.36),pos(a,-1.8,3.36),pos(f,-1.8,3.36),pos(f,.08,3.36),ink)
      out(s,.018,.25,len-.35,.12,metal,STONE,1,near)
      const entry=s+(style===1?len*.18:style===4?-len*.18:0)
      out(entry,-.38,.25,2.26,2.8,'#174956',GLASS,1.2,near)
      for(const u of [-1.14,1.14])rail(entry+u,.064,.25,.095,3.11,.645,metal,near)
      out(entry,-.33,.25,.06,2.79,metal,STONE,1,near)
      out(entry,-.32,1.21,2.25,.066,'#ccb88b',STONE,1,near)
      for(const m of [-1,1]){
        const left=m<0?a+.23:entry+1.14,right=m<0?entry-1.14:f-.23
        const size=right-left,center=(left+right)/2
        const frames=Math.ceil(size/2.55)
        for(let n=1;n<frames;n++)out(left+n*size/frames,.022,.31,.072,3.05,'#303843',STONE,1,near)
        out(center,.038,.39,size,.045,'#948b7d',STONE,1,near)
        // Additional thin detail is camera-local and batched by block.
        out(entry+m*.16,-.25,1,.055,.71,'#ebceb0',STONE,1,near)
        out(center,-.8,.25,size-.26,.44,(id%2?'#604431':'#303542'),STONE,1,near)
        out(center,-.79,.69,size-.22,.06,'#d5bd96',STONE,1,near)
        if(size>2){
          const span=Math.min(size*.72,2.6)
          const lamp=(u,v,w,h,c,k)=>out(center+u,-.92,v,w,h,c,k,1,near)
          for(const q of [-1,1]){
            lamp(q*span*.31,2.66,.021,.71,'#38312d',STONE)
            lamp(q*span*.31,2.57,.45,.13,'#72412d',STONE)
            lamp(q*span*.31,2.5,.38,.07,'#ffd391',LIGHT)
          }
          if(id%2){
            lamp(0,.75,span,.54,'#493b36',STONE)
            lamp(0,1.28,span+.1,.06,'#efcf93',STONE)
            lamp(-span*.25,1.34,.42,.25,'#112130',STONE)
          }else{
            for(const q of [-1,0,1]){
              lamp(q*span*.28,.75,.46,.56+.17*q,q===0?'#b27a56':'#677265',STONE)
              lamp(q*span*.28,1.12+.17*q,.4,.09,'#efd6b1',STONE)
            }
          }
        }
      }
      const signW=style===2?.64:style===4?.75:.88
      out(s,.09,3.34,len,2.18,finish)
      for(const q of [-1,1]){
        out(s+q*(len*.5-.1),.124,3.35,.045,2.12,ink,STONE,1,near)
        if(signW<.85){
          const width=(1-signW)*len*.5-.35
          const left=s+q*((.25+.25*signW)*len)
          for(let t=-2;t<=2;t++)out(left+t*width*.19,.122,3.47,.04,1.81,metal,STONE,1,near)
        }
      }
      rail(s,.205,3.47,len*signW,1.86,.14,ink,near)
      out(s,.22,3.52,len*signW-.12,1.76,'white',SIGN,id)
      // Alternating retractable canvas and sheet metal canopies.
      const extension=[.72,1.42,1.04,1.68,.55][style]
      const fall=style===1||style===3?.45:.035
      const cloth=style===1?'#33555a':style===3?'#993c35':finish
      // Leave the canopy's leading edge in the long-range batch. Switch
      // the stripes, returns, underside and hardware off with the railings.
      out(s,extension,3.218-fall,len-.26,.155,cloth)
      const strips=style===3?11:1
      for(let k=0;k<strips;k++){
        const l=a+.13+k*(len-.26)/strips,r=a+.13+(k+1)*(len-.26)/strips
        const h=3.37-fall, color=k%2?'#e9dabe':cloth
        const fl=pos(l,extension,h),fr=pos(r,extension,h),bl=pos(l,.06,3.4),br=pos(r,.06,3.4)
        near.face(fl,fr,br,bl,color)
        near.face(bl,br,fr,fl,color)
        if(k%2)out((l+r)/2,extension+.011,h-.152,r-l,.155,color,STONE,1,near)
      }
      out(s,extension+.019,3.195-fall,len-.26,.036,id%3?warm:aqua,LIGHT,1,near)
      for(const m of [-1,1]){
        const edge=s+(len/2-.129)*m
        const p=[pos(edge,.06,3.168-fall),pos(edge,extension,3.168-fall),
          pos(edge,extension,3.37-fall),pos(edge,.06,3.4)]
        near.face(...(m<0?p:p.reverse()),cloth)
      }
      if(style===2||style===4){
        // A blade sign facing along the footpath, below the roofline.
        for(const m of [-1,1]){
          const u=a+.87+m*.056,v=pos(u,.1,4.28)
          const q=[v,pos(u,1.94,4.28),pos(u,1.94,4.98),pos(u,.1,4.98)]
          near.face(...(m<0?q:[q[1],q[0],q[3],q[2]]),'white',SIGN,id)
        }
        out(a+.87,1.945,4.27,.119,.72,ink,STONE,1,near)
      }
      const light=rgb(shopNames[id][2])
      const neon=light.r>light.g*1.3&&light.r>light.b ? 0xff734c :
        light.g>light.b ? 0x5fe8c9 : light.b>light.r*1.5 ? 0x75b7ff : 0xff9789
      shopLights.push({x:sx,z:sz,nx:-dz,nz:dx,neon})
    }
  }

  function podium(x,z,w,d,sides=[],name,levels=0){
    const y=5.54+levels*3.5
    solid(x,z,w+.24,d+.24,true)
    box(x,z,w+.65,d+.65,.08,.17,ink)
    const [south,east,north,west]=[0,1,2,3].map(i=>sides.includes(i)?2.1:0)
    box(x+(west-east)/2,z+(north-south)/2,w-east-west,d-south-north,.11,5.4,'#43516a',GLASS)
    for(let i=0;i<sides.length;i++)frontage(x,z,w,d,sides[i],i?undefined:name)
    if(sides.length){
      // Close the exposed core at the end of a retail frontage. The
      // edge behind each corner return is inset to keep the displays deep.
      const walls=[[x-w/2,z+d/2],[x+w/2,z+d/2],[x+w/2,z-d/2],[x-w/2,z-d/2]]
      for(const i of [0,1,2,3])if(!sides.includes(i)){
        const a=walls[i],f=walls[(i+1)%4]
        const dx=Math.sign(f[0]-a[0]),dz=Math.sign(f[1]-a[1])
        if(sides.includes((i+3)%4))b.wall(a,[a[0]+2.11*dx,a[1]+2.11*dz],.24,5.52,'#536171')
        if(sides.includes((i+1)%4))b.wall([f[0]-2.11*dx,f[1]-2.11*dz],f,.24,5.52,'#536171')
      }
    }
    if(levels>0){
      box(x,z,w-.2,d-.2,5.5,levels*3.5,pick(glass),GLASS)
      box(x,z,w+.44,d+.44,5.48,.24,ink)
      if(sides.length){
        for(const side of sides){
          const span=side%2?d:w, sign=side===0||side===1?1:-1
          const fins=Math.max(2,Math.ceil(span/5.75))
          for(let f=0;f<=fins;f++){
            const s=(f/fins-.5)*(span-.55)
            const offset=sign*((side%2?w:d)*.5+.12)
            if(side%2)near.box(x+offset,z+s,.47,.14,5.7,y-5.7,'#bfb5a8')
            else near.box(x+s,z+offset,.14,.47,5.7,y-5.7,'#bfb5a8')
          }
        }
      }
    }else box(x,z,w,d,5.47,.12,ink)
    box(x,z,w+.9,d+.9,y,.48,pick(stone))
    box(x,z,w+.75,d+.75,y+.5,.09,pick([warm,trim,aqua]),LIGHT)
    box(x,z,w+.4,d+.4,y+.6,.24,ink)
    return y+.84
  }

  // Chamfered curtain walls made up of contiguous glass strips, with
  // offset crowns and mechanical floors breaking up the skyline.
  function clipped(x,z,w,d,y,h,chamfer,c,k,span,level){
    const r=Math.min(chamfer,w*.35,d*.35),a=w/2,half=d/2
    const loop=[[-a+r,half],[a-r,half],[a,half-r],[a,-half+r],[a-r,-half],[-a+r,-half],[-a,-half+r],[-a,half-r]]
    for(let j=0;j<8;j++){
      const p=loop[j],q=loop[(j+1)%8]
      const u=[x+p[0],z+p[1]],v=[x+q[0],z+q[1]]
      if(h>0)b.wall(u,v,y,y+h,c,k,span,level)
      const top=y+h
      b.face([u[0],top,u[1]],[v[0],top,v[1]],[x,top,z],[x,top,z],ink)
    }
  }

  function tower(x,z,w,d,y,h,style,col){
    const top=y+h, frame=pick(stone)
    const span=1.85+rand()*.93,level=2.5+rand()*.65
    const crown=rand()<.6?warm:aqua
    const cut=Math.min(w,d)*.165
    const sign=Math.sin(x*18+z*3)>0?1:-1
    const distant=x<-366||Math.abs(z)>310
    if(distant){
      // Lighter silhouettes at the edge of the playable grid.
      const hip=style===2?.79:.64
      box(x,z,w,d,y,h*hip,col,GLASS,span,level)
      box(x,z,w+.18,d+.18,y+h*hip,.27,frame)
      box(x+w*.09*sign,z,w*.79,d*.86,y+h*hip,h*(1-hip),col,GLASS,span,level)
      box(x+w*.09*sign,z,w*.8,d*.88,top,.27,frame)
      box(x+w*.09*sign,z,w*.81,d*.89,top+.27,.124,crown,LIGHT)
    }else if(style===0){
      // Recessed residential balconies. The railings, pale concrete
      // eyebrows and the room behind them sit at different depths.
      box(x,z,w-.8,d-.8,y,h,col,GLASS,span,level)
      const floors=Math.max(3,Math.floor(h/3.4)),rise=h/floors
      for(let j=1;j<floors;j++){
        const f=y+j*rise
        box(x,z,w+.54,d+.54,f,.235,frame)
        for(const s of [-1,1]){
          const ax=x+s*(w/2+.14),az=z+s*(d/2+.14)
          const light='#4d6d7e'
          near.wall([ax,z+s*(d*.48)],[ax,z-s*(d*.48)],f+.22,f+.96,light,GLASS,1.65)
          near.wall([x-s*(w*.48),az],[x+s*(w*.48),az],f+.22,f+.96,light,GLASS,1.65)
          near.wall([ax,z+s*(d*.48)],[ax,z-s*(d*.48)],f+.96,f+1.05,trim)
          near.wall([x-s*(w*.48),az],[x+s*(w*.48),az],f+.96,f+1.05,trim)
          if(j%2===1){
            near.box(ax,z-s*d*.31,.58,1.23,f+.49,.77,'#c9d3d4')
            near.wall([ax+s*.3,z-s*(d*.31-.48)],[ax+s*.3,z-s*(d*.31+.48)],f+.59,f+1.17,'#485566')
          }
        }
      }
      for(const s of [-1,1]){
        box(x+s*w*.285,z,.65,d+.41,y,h,frame)
        box(x,z+s*d*.18,w+.36,.21,y,h,ink)
      }
      box(x,z,w+.78,d+.78,top,.42,frame)
      box(x,z,w+.83,d+.83,top+.43,.084,crown,LIGHT)
    }else if(style===1){
      clipped(x,z,w,d,y,h,cut,col,GLASS,span,level)
      for(let j=-2;j<=2;j++){
        box(x+w*.147*j,z,.17,d+.31,y,h,frame)
        box(x,z+d*.147*j,w+.31,.17,y,h,frame)
      }
      clipped(x,z,w+.18,d+.18,top,.38,cut,frame)
      clipped(x,z,w+.24,d+.24,top+.38,.14,cut,crown,LIGHT)
    }else if(style===2){
      // Linked towers with contrasting cores and chamfered corners.
      clipped(x,z,w,d,y,h,cut*.58,col,GLASS,span,level)
      for(const s of [-1,1]){
        box(x+s*(w*.5-cut*.58),z,.143,d+.18,y,h,crown,LIGHT)
        box(x,z+s*(d*.5-cut*.58),w+.18,.14,y,h,aqua,LIGHT)
      }
      clipped(x,z,w+.22,d+.22,y+h*.64,.91,cut*.58,ink)
      clipped(x,z,w+.18,d+.18,top,.33,cut*.58,crown,LIGHT)
      box(x,z+sign*d*.12,w+.33,.41,y,h+1.55,frame)
    }else{
      const lower=y+h*.72
      box(x,z,w,d,y,h*.72,col,GLASS,span,level)
      box(x,z,w+.25,d+.25,lower,.41,frame)
      box(x-.11*w*sign,z,w*.74,d*.89,lower+.4,h*.28,col,GLASS,span,level)
      box(x-.11*w*sign,z,w*.75,d*.9,top+.42,.33,frame)
      box(x-.11*w*sign,z,w*.76,d*.91,top+.75,.117,crown,LIGHT)
      box(x+w*sign*.315,z,.08*w,d*1.017,y,h*.91,ink)
      box(x+w*sign*.315,z,.062*w,d*1.021,y,.91*h,frame)
      box(x-w*sign*.25,z,w*.094,d+.14,y,h,frame)
      box(x,z,w+.22,d+.24,y+h*.38,.48,ink)
    }
    box(x,z,w*.47,d*.54,top+.26,1.83,ink)
    box(x-w*.135,z+d*.11,w*.16,d*.18,top+2.09,1.15,frame)
    if(h>42){
      box(x,z,.16,.16,top+2,4,ink)
      box(x,z,.32,.32,top+6,.31,'#ff4537',LIGHT)
    }
  }

  // Vary the radius and height of each ring. The same profile builder handles
  // the flowing ribs of Spring Bamboo and the faceted setbacks of Ping An.
  function spire(x,z,rings,count,offset,tint){
    const point=(angle,[y,r],out=0)=>[
      x+(r+out)*Math.sin(angle),y,z+(r+out)*Math.cos(angle)]
    for(let i=0;i<count;i++){
      const t=offset+TAU*i/count,dt=TAU/count
      for(let j=1;j<rings.length;j++){
        const low=rings[j-1],high=rings[j]
        const strip=(l0,r0,l1,r1,out,col,mat)=>
          b.face(point(l0,low,out),point(r0,low,out),point(r1,high,out),point(l1,high,out),
            col,mat,Math.max(1,Math.round(low[1]*dt/2)),Math.max(1,Math.round((high[0]-low[0])/3)))
        strip(t,t+dt,t,t+dt,0,tint,GLASS)
        const width=count===8?.055:.065
        strip(t-dt*width,t+dt*width,t-dt*width,t+dt*width,.085,
          (i%4===0)?'#eff5fa':'#c9dbe3',i%8===0?LIGHT:STONE)
        if(count>8&&(j<=2||j>=rings.length-6)){
          const s=(j+i)%2===0?0:dt,e=dt-s
          strip(t+s-.012,t+s+.012,t+e-.012,t+e+.012,.15,trim,STONE)
        }
      }
    }
  }

  function bamboo(){
    const x=-52
    const y=podium(x,0,28,30,[0,1],14)
    spire(x,0,[[y,8.32],[10,7.77],[14,7.54],[20,7.49],[27,7.36],
      [33,7.03],[38,6.54],[42,6.02],[46,5.36],[50,4.54],[53,3.76],
      [55.4,3.05],[57.35,2.36],[59,1.62],[60.34,.91],[61.5,.07]],48,0,'#185378')
    for(const [height,radius] of [[9.87,7.88],[14,7.62],[32.82,7.1],[45.97,5.44],[55.35,3.15]]){
      for(let i=0;i<48;i++){
        const edge=i=>[x+radius*Math.sin(TAU*i/48),radius*Math.cos(TAU*i/48)]
        b.wall(edge(i),edge(i+1),height,height+.14,'#a2c0d8')
      }
    }
    box(x,0,.27,.27,61.5,.14,'#ea6653',LIGHT)
    // A low two-wing shopping arcade leaves the view down the boulevard open.
    podium(-85,1,32,76,[0,2,3],13,1)
    podium(-42,-33,48,16,[1,2],14,1)
    podium(-53,34,38,13,[0,1],7,0)
    for(let i=0;i<5;i++){
      box(-31,-21+i*9,.38,.38,.09,4.84,trim)
      solid(-31,-21+i*9,.38,.38)
    }
    box(-35,-3,10,42,4.9,.38,trim)
    box(-29.98,-3,.08,42,4.9,.165,warm,LIGHT)
  }

  function pingAn(){
    podium(-92,-365,39,39,[0,3],17,2)
    spire(-92,-365,[[10,19],[58,18],[99,16],[124,13.7],[139,11],[151,5.7],[163,.1]],8,Math.PI/8,'#285373')
    box(-92,-365,.46,.46,162,3,trim)
    box(-92,-365,.68,.68,165,.43,'#ff5146',LIGHT)
    const ht=podium(-44,-351,30,46,[0,1],20,1)
    tower(-44,-351,22,32,ht,54,1,'#20517a')
  }

  function techCenter(){
    const y=podium(-180,-120,75,60,[0,1,2,3],15,1)
    tower(-202,-120,25,38,y,54,2,'#315d81')
    tower(-158,-120,25,38,y,74,2,'#315d81')
    for(const h of [18,36,55]){
      box(-180,-120,20,24,h,5.6,'#7f5347',GLASS)
      for(const t of [h,h+5.5]){
        box(-180,-120,20,25,t,.35,'#ea9554')
        box(-180,-120,20,25.2,t+.36,.13,warm,LIGHT)
      }
    }
    for(const x of [-202,-158])for(let i=0;i<4;i++){
      box(x-9+i*6,-120,.48,38.46,10,x===-158?74:54,'#cd9b73')
    }
  }

  function civicCenter(){
    const x=-300,z=-240
    podium(x,z,72,39,[0,1,2,3],19,1)
    for(const i of [-1,1]){
      box(x+i*16,z,12,16,9,12,i===-1?'#db4833':'#ffc549')
      box(x+i*16,z,14,18,20,.6,trim)
      solid(x+i*38,z,2,28,true)
      box(x+i*38,z,2,28,0,14,trim)
    }
    // Low sweeping cantilever in the shape of an outstretched bird.
    const ridge=u=>[x+42*u,15+7*u*u+1.3*Math.cos(u*Math.PI*2)]
    for(let i of [-1,1]){
      const [edge,h]=ridge(i)
      b.wall([edge,z+22*i],[edge,z-22*i],h-1,h,trim)
    }
    for(let i=0;i<32;i++){
      const [l,a]=ridge(i/16-1),[r,c]=ridge((i+1)/16-1)
      b.face([l,a,z+22],[r,c,z+22],[r,c,z-22],[l,a,z-22],'#aebfc7')
      b.face([l,a-1,z-22],[r,c-1,z-22],[r,c-1,z+22],[l,a-1,z+22],ink)
      for(let j of [1,-1]){
        const edge=z+22*j
        const verts=[[l,a-1,edge],[r,c-1,edge],[r,c,edge],[l,a,edge]]
        b.face(...(j<0?verts.reverse():verts),trim)
      }
    }
  }

  function bayLane(){
    podium(-34,143,35,41,[1,0],0,1)
    podium(-33,97,33,36,[1,2],1,0)
    const h=podium(-81,127,39,71,[0,2,3],22,1)
    tower(-82,135,26,31,h,26,0,'#60839b')
    box(-36,143,22,28,9.88,3.18,'#174861',GLASS)
    box(-36,143,23,29,13.06,.5,'#ddcbc4')
    b.wall([-24.9,149],[-24.9,137],10,13,trim,SIGN,16)
    for(let i=0;i<4;i++)box(-38+i*2,97,1,28,6.4,.47,trim)
  }

  function generic(bx,bz,fringe){
    for(let ix of [-1,1])for(let iz of [-1,1]){
      const x=bx+ix*22.5,z=bz+iz*22.5
      const w=36+roll(6),d=34+roll(8)
      const sides=fringe?[]:[ix===1?1:3,iz===1?0:2]
      if(bx===-420)sides.push(1)
      if(Math.abs(bz)===360)sides.push(bz>0?2:0)
      const y=podium(x,z,w,d,sides,undefined,roll(3))
      const h=fringe?18+roll(47):10+roll(30)
      let height=h+(rand()<.23?24:0)
      if(bx===-60&&bz===-240)height=ix===1?20:28
      if(bx===-180&&bz===0&&ix===1)height+=36
      tower(x,z,w*(.53+.35*rand()),d*(.52+.4*rand()),y,
        height,fringe?2+roll(2):roll(4),pick(glass))
    }
  }

  for(const x of [-420,-300,-180,-60])for(let z=-360;z<=360;z+=120){
    if(x===-60&&z===-120)continue
    b=new Block();near=new Block()
    if(x===-60&&z===0)bamboo()
    else if(x===-60&&z===-360)pingAn()
    else if(x===-180&&z===-120)techCenter()
    else if(x===-300&&z===-240)civicCenter()
    else if(x===-60&&z===120)bayLane()
    else generic(x,z,x===-420||Math.abs(z)===360)
    if(near.pos.length){
      const mesh=near.finish(scene,material,'窗景 '+x+' / '+z)
      nearDetails.push({x,z,mesh})
    }
    const shell=b.finish(scene,material,'街区 '+x+' / '+z)
    if(x>=-180&&z<=240)atlasSun?.cast(shell)
  }
  footShadows(scene,solids.slice(firstFootprint))

  // Keep the distant skyline free from collision geometry and shop detail.
  for(let side=0;side<3;side++){
    b=new Block()
    for(let row=0;row<2;row++){
      for(let i=0;i<15;i++){
        const x=side===0?-490-row*73-roll(34):26-i*38-roll(10)
        const z=side===0?-415+i*58:(side===1?-1:1)*(468+row*86+roll(35))
        let h=20+roll(62)+row*24
        if(x<-150&&rand()<.3)h+=44
        if(x>-70&&z<0)h*=.56
        const w=18+roll(17),d=22+roll(18)
        box(x,z,w,d,-2,h,pick(glass),GLASS)
        box(x,z,w*.72,d*.68,h-2,6,ink)
        if(i%4===0)box(x,z,.55,.55,h+4,8,trim)
      }
    }
    b.finish(scene,material,'远景 '+side)
  }
  return function updateCity(camera){
    // Skip the whole near batch in both renderers, including its CPU
    // transformations and atlas preparation, until within range of a lot.
    const distance=scene.userData.software?49:76
    if(camera) for(const {x,z,mesh} of nearDetails){
      const dx=Math.max(0,Math.abs(camera.position.x-x)-49)
      const dz=Math.max(0,Math.abs(camera.position.z-z)-49)
      mesh.visible=dx*dx+dz*dz<distance*distance
    }
    const weather=scene.userData.weather
    material.uniforms.climate.value=weather==='rain'?3:weather==='night'?2:weather==='day'?1:0
  }
}
