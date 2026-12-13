import * as THREE from 'three'

// A district is a single indexed mesh. Stone, glass, luminous trims and signs
// share a shader so the street can stay busy without a draw call per shop.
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

// Shop windows are tiny stage sets baked into the storefront atlas. The
// reflection layer moves as the viewer walks or drives past the displays.
function displayWindows(){
  return atlas(1024,1024,c=>{
    for(let i=0;i<8;i++){
      c.save()
      c.translate(i%2*512,Math.floor(i/2)*256)
      const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
      const pastel=['#ef7778','#fbc773','#71c6c0','#eef2e4','#f8aa5c']
      const bg=c.createLinearGradient(0,0,0,256)
      bg.addColorStop(0,'#10243d')
      bg.addColorStop(.32,i%2?'#9b5a46':'#437282')
      bg.addColorStop(.85,'#19263d')
      bg.addColorStop(1,'#687083')
      rect(0,0,512,256,bg)
      for(const sx of [0,310]){
        if(i===6||i===7){
          rect(sx+22,46,158,131,'#27283a')
          for(let j=0;j<3;j++)for(let k=0;k<2;k++){
            const x=sx+29+j*50,y=56+k*59
            rect(x,y,44,48,pastel[(i+j+2*k)%5])
            c.fillStyle='#1f2537'
            c.beginPath();c.arc(x+22,y+24,18,0,TAU);c.fill()
            c.fillStyle='#f6d791'
            c.beginPath();c.arc(x+22,y+24,5,0,TAU);c.fill()
          }
        } else if(i===3||i===4||i===5&&sx===0){
          rect(sx+22,46,158,131,'#27283a')
          for(let row=0;row<4;row++){
            const y=72+row*29
            rect(sx+20,y,162,4,'#b67b60')
            for(let j=0;j<16;j++) {
              const h=7+(j*7+i*11+row*3)%16
              rect(sx+26+j*9,y-h,7,h,pastel[(j+i*row)%5])
            }
          }
        }else{
          rect(sx+23,46,158,64,'#182534')
          for(let j=0;j<6;j++)for(const x of [31,106])
            rect(sx+x,54+8*j,28+(j*13)%42,3,j?'#ddbea2':'#fcc460')
          rect(sx+8,153,183,55,'#984e32')
          rect(sx+4,149,190,7,'#ffcf83')
          rect(sx+35,129,31,20,'#222639')
        }
      }
      for(const x of [67,161,349,444]){
        const y=40+(i*x)%30
        rect(x,0,2,y,'#122236')
        const halo=c.createRadialGradient(x,y,2,x,y,51)
        halo.addColorStop(0,'#ffe694e0');halo.addColorStop(1,'#ffb86900')
        rect(x-51,y-50,102,102,halo)
        rect(x-16,y-12,34,12,'#312a34')
        rect(x-16,y,34,7,'#fff1af')
      }
      for(const x of [32,134,376,480]){
        rect(x-2,196,4,32,'#192737')
        rect(x-20,194,40,7,'#322e35')
        rect(x-11,226,22,3,'#192737')
      }
      for(let j=0;j<=5;j++)rect(j*102,0,4,256,'#293e58')
      rect(0,0,512,17,'#18203a')
      rect(0,240,512,16,'#1b2739')
      c.restore()
    }
  },true)
}

function facades(random){
  // RGB stores glass transmission, occupied rooms and metalwork respectively.
  const panes=atlas(1024,1024,c=>{
    for(let x=0;x<1024;x+=64)for(let y=0;y<1024;y+=64){
      const lit=random()<.19, b=135+Math.floor(random()*85)
      const rect=(i,j,w,h,r,g=0,a=0)=>{
        c.fillStyle='rgb('+r+','+g+','+a+')'
        c.fillRect(x+i,y+j,w,h)
      }
      rect(0,0,64,64,b,lit?110:0)
      rect(0,0,64,10,60,0,42)
      rect(0,9,64,2,32,0,150)
      if(random()<.45) rect(0,11,64,random()*26,174,lit?45:0)
      if(lit)rect(8,14,48,4,180,236)
      for(let i=0;i<3;i++)rect(random()*45,41+random()*15,19,8,b*.77,lit?61:0)
      rect(0,0,2,64,55,0,132)
      rect(31,0,1,64,62,0,120)
      rect(0,61,64,3,55,0,70)
    }
  })
  const signs=atlas(2048,1024,c=>{
    shopNames.forEach(([name,en,col],i)=>{
      const x=i%4*512,y=Math.floor(i/4)*128
      c.fillStyle=col
      c.fillRect(x,y,512,128)
      const grad=c.createLinearGradient(0,y,0,y+128)
      grad.addColorStop(0,'#ffffff22');grad.addColorStop(1,'#05082244')
      c.fillStyle=grad;c.fillRect(x,y,512,128)
      c.fillStyle='#ffefe0';c.textAlign='center'
      c.shadowColor='#ffda8c';c.shadowBlur=7
      c.font='bold 68px "PingFang SC","Microsoft Yahei",sans-serif'
      c.fillText(name,x+256,y+77,474)
      c.shadowBlur=0;c.font='bold 19px sans-serif'
      c.fillText(en,x+256,y+108,474)
      c.fillRect(x+8,y+17,4,94)
      c.fillRect(x+500,y+17,4,94)
    })
  },true)
  return new THREE.ShaderMaterial({
    fog:true,vertexColors:true,
    uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      panes:{value:panes}, signs:{value:signs}, displays:{value:displayWindows()}, climate:{value:0}},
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
      uniform sampler2D panes,signs,displays;
      uniform float climate;
      void main() {
        bool day=climate==1.0, dark=climate>1.5, rain=climate>2.5;
        vec3 sun=day?vec3(.449,.306,-.84):vec3(.47,.145,-.87);
        float up=smoothstep(0.,25.,p.y);
        float direct=max(0.,dot(n,sun));
        vec3 col=tint;
        if(surface>3.5) {
          vec3 ray=normalize(p-cameraPosition);
          float shine=.07+.46*pow(1.-abs(dot(n,ray)),3.);
          col=mix(texture2D(displays,tex).rgb*(dark?1.65:1.),dark?vec3(.06,.09,.21):vec3(.34,.41,.52),shine);
        } else if(surface>2.5) {
          col=texture2D(signs,tex).rgb*(dark?1.74:1.19);
        } else if(surface<.5) {
          col*=vec3(.51,.57,.76)*(.77+.28*up)+direct*vec3(.76,.51,.31);
          col+=max(n.y,0.)*.05;
          if(dark)col*=rain?vec3(.042,.094,.16):vec3(.082,.085,.21);
          if(day)col*=vec3(1.08,1.18,1.2);
        } else if(surface<1.5) {
          vec3 pane=texture2D(panes,tex).rgb;
          if(dark) {
            vec3 sky=rain?vec3(.01,.036,.067):vec3(.019,.025,.086);
            col=(sky+tint*.054)*pane.r+pane.b*vec3(.012,.024,.034);
            // Occupied offices glow amber. Scattered cooler workspaces
            // and bright vertical reveals give the towers distinct rhythms.
            float office=smoothstep(.754,.79,pane.r)*(1.-step(.05,pane.g));
            col+=pane.g*vec3(1.85,1.01,.42);
            col+=office*(rain?vec3(.08,.32,.5):vec3(.18,.31,.64));
            col+=sky*direct*(.4+up);
          } else {
          vec3 refl=reflect(normalize(p-cameraPosition),n);
          float facing=dot(refl,sun);
          float sky=smoothstep(-.08,.42,refl.y);
          float silhouette=.05+.07*sin(19.*refl.z+13.*refl.x)+.08*sin(44.*refl.x-26.*refl.z);
          float visible=smoothstep(silhouette-.015,silhouette+.03,refl.y);
          vec3 env=mix(vec3(.91,.49,.47),vec3(.25,.56,.81),sky);
          if(day)env=mix(vec3(.8,.94,1.),vec3(.11,.56,1.),sky);
          env+=pow(max(0.,facing),24.)*vec3(1.24,.54,.16);
          env=mix(vec3(.11,.18,.29),env,.23+.77*visible);
          col=(tint*.71+env*(.24+.3*direct))*(.6+.41*up)*pane.r;
          col=mix(col,vec3(.13,.2,.3)+direct*vec3(.27,.13,.09),pane.b);
          col+=pane.g*vec3(1.,.55,.21)*(day?.22:1.);
          }
        } else if(dark) {
          col*=tint.b>tint.r?vec3(.27,1.,1.5):vec3(1.28,.65,.7);
        }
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
const displayType=[6,1,2,3,4,0,6,7,3,5,1,2,4,2,4,5,3,4,5,4,1,7,4,5,0,5,2,4,7,1,5,7]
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

export function buildCity(scene,solids){
  let seed=19800826
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const roll=n=>Math.floor(rand()*n), pick=list=>list[roll(list.length)]
  const material=facades(rand)
  const shopLights=scene.userData.shopLights=[]
  const firstFootprint=solids.length
  let b
  const box=(...args)=>b.box(...args)
  const solid=(x,z,w,d)=>solids.push({x,z,w,d})

  // Orient a shop strip to any of the four street frontages.
  function frontage(x,z,w,d,side,name){
    const dx=[1,0,-1,0][side],dz=[0,-1,0,1][side]
    const width=dx?w:d,depth=dx?d:w
    const orient=(s,t)=>[x+s*dx-(t+depth/2)*dz,z+s*dz+(t+depth/2)*dx]
    const panel=(s,t,y,len,h,c,k=STONE,id)=>{
      b.wall(orient(s-len/2,t),orient(s+len/2,t),y,y+h,c,k,id)
    }
    const shops=Math.max(1,Math.round(width/12)),len=width/shops
    panel(0,.04,.12,width,5.4,ink)
    const used=new Set()
    for(let j=0;j<shops;j++){
      const s=-width/2+(j+.5)*len
      let id=(j===0&&name!==undefined)?name:roll(20)
      while(used.has(id))id=(id+3)%20
      used.add(id)
      if(id>=12&&id<20&&name!==id)id+=12
      panel(s,.1,.22,len-.46,3.05,pick(glass),SHOP,displayType[id])
      panel(s,.11,.25,2.35,2.88,'#10243a',GLASS,2.4)
      panel(s,.16,.24,.06,2.92,trim)
      panel(s,.15,1.22,2.2,.05,trim)
      panel(s,.2,3.32,len-.43,2.09,'white',SIGN,id)
      const [sx,sz]=orient(s,.59)
      const light=rgb(shopNames[id][2])
      const neon=light.r>light.g*1.3&&light.r>light.b ? 0xff457c :
        light.g>light.b ? 0x08ffdd : light.b>light.r*1.5 ? 0x37baff : 0xea6aff
      shopLights.push({x:sx,z:sz,nx:-dz,nz:dx,neon})
      panel(s,.2,3.22,len-.44,.07,id%3?warm:aqua,LIGHT)
      panel(s-len/2+.12,.15,.13,.41,5.38,trim)
    }
  }

  function podium(x,z,w,d,sides=[],name,levels=0){
    const y=5.54+levels*3.5
    solid(x,z,w+.24,d+.24)
    box(x,z,w+.65,d+.65,.08,.17,ink)
    box(x,z,w,d,.11,5.4,'#43516a',GLASS)
    for(let i=0;i<sides.length;i++)frontage(x,z,w,d,sides[i],i?undefined:name)
    if(levels>0){
      box(x,z,w-.2,d-.2,5.5,levels*3.5,pick(glass),GLASS)
      box(x,z,w+.44,d+.44,5.48,.24,ink)
    }
    box(x,z,w+.9,d+.9,y,.48,pick(stone))
    box(x,z,w+.75,d+.75,y+.5,.09,pick([warm,trim,aqua]),LIGHT)
    box(x,z,w+.4,d+.4,y+.6,.24,ink)
    return y+.84
  }

  function tower(x,z,w,d,y,h,style,col){
    const top=y+h, frame=pick(stone)
    box(x,z,w,d,y,h,col,GLASS,2.25+rand(),2.8+rand()*.7)
    if(style===0){ // apartment bands
      for(let f=y+3.2;f<top;f+=3.2)box(x,z,w+.58,d+.58,f,.46,frame)
      for(let s=-1;s<=1;s+=2)box(x+s*w*.28,z,1,d+.36,y,h,frame)
    } else if(style===1){ // vertical fins
      for(let s=-2;s<=2;s++){
        box(x+w*.243*s,z,.56,d+.32,y,h,frame)
        box(x,z+d*.243*s,w+.32,.56,y,h,frame)
      }
    } else if(style===2){ // illuminated corners
      for(const i of [-1,1])for(const j of [-1,1])
        box(x+i*w/2,z+j*d/2,.22,.22,y,h,aqua,LIGHT)
      box(x,z,w+.36,d+.36,y+h*.68,.5,ink)
    } else {
      box(x,z,w+.25,d*.12,y,h+1.4,frame)
      box(x,z,w*.11,d+.25,y,h+.55,ink)
      for(let j=1;j<3;j++)box(x,z,w+.45,d+.45,y+h*j/3,.68,frame)
    }
    box(x,z,w+.41,d+.41,top,.56,frame)
    box(x,z,w+.18,d+.18,top+.57,.13,rand()<.6?warm:aqua,LIGHT)
    box(x,z,w*.58,d*.68,top+.72,1.65,ink)
    box(x-w*.16,z+d*.12,w*.19,d*.22,top+2.4,1.1,frame)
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
        const width=count===8?.055:.12
        strip(t-dt*width,t+dt*width,t-dt*width,t+dt*width,.085,
          (i%4===0)?'#dae8ef':'#97bbd3',i%4===0?LIGHT:STONE)
        if(count>8&&(j<=2||j>=rings.length-3)){
          const s=(j+i)%2===0?0:dt,e=dt-s
          strip(t+s-.012,t+s+.012,t+e-.012,t+e+.012,.15,trim,STONE)
        }
      }
    }
  }

  function bamboo(){
    const x=-52
    const y=podium(x,0,28,30,[0,1],14)
    spire(x,0,[[y,8.6],[10,8.3],[14,8.12],[21,8.15],[31,7.86],[39,7.21],
      [46,6.31],[51,5.37],[54,4.47],[57,3.32],[59,2.01],[60.4,1.02],[61.5,0]],40,0,'#185378')
    box(x,0,.4,.4,61.5,.17,'#ff564a',LIGHT)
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
      solid(x+i*38,z,2,28)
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
    b=new Block()
    if(x===-60&&z===0)bamboo()
    else if(x===-60&&z===-360)pingAn()
    else if(x===-180&&z===-120)techCenter()
    else if(x===-300&&z===-240)civicCenter()
    else if(x===-60&&z===120)bayLane()
    else generic(x,z,x===-420||Math.abs(z)===360)
    b.finish(scene,material,'街区 '+x+' / '+z)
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
  return function updateCity(){
    const weather=scene.userData.weather
    material.uniforms.climate.value=weather==='rain'?3:weather==='night'?2:weather==='day'?1:0
  }
}
