// Joint-local model kits. A detailed figure has ten independently posed pieces.
// The mid-distance kit merges the neck, elbows and knees to keep crowds cheap.
import * as T from 'three'

const {PI,sin,cos,abs,max,min,pow}=Math
const TAU=2*PI, kits=new Map(), color=new T.Color()
const curve=(n,k)=>Math.sign(n)*pow(abs(n),k)
const white=0xfffaf1,sole=0xece5de,navy=0x172539,ink=0x11172a,teal=0x40e1cf
const styles=[
 // complexion, hair, shirt, pants, shoe accent
 [0xf7af80,0x242237,0x11a69f,0x303e54,0xfc6832],
 [0xffbf8b,0x2a2027,0xff6b22,0x213451,teal],
 [0xf5ae7e,0x4f5059,0xf3e6d4,0x51636e,0xb37242],
 [0xffc299,0x542e29,0xffbf36,0x654252,0xf19a46],
 [0xffcfad,0x211e32,0x456b95,0x28334b,0x87b2c5],
 [0xffc7a4,0x3e2233,0x00b6ac,0x394776,0xfa3673]
]

// Reserve the orange cap and racing kit for the runner. Each street outfit
// keeps a consistent palette as its geometry changes with viewing distance.
const sidewalk=[
 null,
 [0xf5b183,0x2b1f2a,0x419ca0,0xba9471,0x457e83],
 [0xf3b184,0x6a6462,0x94bcd5,0x354452,0x457aa5],
 [0xffc299,0x542e29,0xffbf36,0x654252,0xf19a46],
 [0xffccab,0x311d2b,0xb3546d,0x384863,0xdfae7a]
]
// Secondary silhouettes and palettes stay the same across all distances.
const other=[
 null,
 [0xefaa7e,0x322437,0x3d619b,0x454761,0xffac56],
 [0xedad7c,0x544748,0xf0bb78,0x38465d,0xa85e41],
 [0xe8a479,0x382036,0xd85757,0x392f4c,0x82e1ce],
 [0xffbf9d,0x4c2f28,0x61997c,0x38394d,0x82f4a9]
]
const race=[0xd9936b,0x191924,0xdafa32,0x103e54,0xff7e3e]
export const coats=sidewalk.map(p=>p?.[2])
export const alternateCoats=other.map(p=>p?.[2])

// Shared ring vertices preserve curved silhouettes with smooth interpolated
// normals. Bake occlusion at collars, cuffs, soles and overlap seams.
export class Part{
  pos=[]; rgb=[]; idx=[]
  constructor(near){this.near=near}
  vertex(x,y,z,tone,shade=1){
    this.pos.push(x,y,z)
    color.setHex(tone)
    this.rgb.push(color.r*shade,color.g*shade,color.b*shade)
  }
  surface(n,rows,fn){
    const start=this.pos.length/3
    for(let i=0;i<rows;i++){
      for(let j=0;j<n;j++){
        fn(i,j*TAU/n,j)
        if(!i)continue
        const a=start+(i-1)*n+j,b=start+(i-1)*n+(j+1)%n
        this.idx.push(a,a+n,b,b,a+n,b+n)
      }
    }
  }
  // rings [height, width, depth, center Z, occlusion, center X, colour]
  loft(tone,rings,n=this.near?16:8,k=1,warp=null){
    this.surface(n,rings.length,(i,a)=>{
      const [y,w,d,z=0,shade=1,x=0,col=tone]=rings[i]
      const xyz=[x+.5*w*curve(sin(a),k),y,z-.5*d*curve(cos(a),k)]
      if(warp)warp(xyz,a,i)
      this.vertex(...xyz,col,shade)
    })
  }
  oval(tone,x,y,z,rx,ry,rz,roll=0,tilt=0,yaw=0,n=this.near?10:6){
    const m=Math.ceil(n*.59),c=cos(roll),s=sin(roll),ct=cos(tilt),st=sin(tilt),cy=cos(yaw),sy=sin(yaw)
    this.surface(n,m+1,(i,a)=>{
      const phi=PI*(i/m-.5),k=cos(phi)
      const u=rx*sin(a)*k,v=ry*sin(phi),w=-rz*cos(a)*k
      const h=c*u-s*v,j=s*u+c*v,b=ct*w+st*j
      this.vertex(x+cy*h+sy*b,y+ct*j-st*w,z+cy*b-sy*h,tone,.9+.1*sin(phi))
    })
  }
  // A parallel-transport frame keeps trim and seams aligned around bends.
  cord(tone,width,points,n=5) {
    const dir=new T.Vector3(),up=new T.Vector3(),side=new T.Vector3()
    const path=points.map(p=>new T.Vector3(...p))
    this.surface(n,path.length,(i,a,j)=>{
      if(!j){
        dir.subVectors(path[min(path.length-1,i+1)],path[max(0,i-1)]).normalize()
        if(!i)side.set(abs(dir.x)>.95?0:1,abs(dir.x)>.95?1:0,0)
        up.crossVectors(dir,side).normalize();side.crossVectors(up,dir)
      }
      const p=path[i],r=width*(points[i][3]??1),u=r*cos(a),v=-r*sin(a)
      this.vertex(p.x+side.x*u+up.x*v,p.y+side.y*u+up.y*v,p.z+side.z*u+up.z*v,tone)
    })
  }
  append(part,dy,dz=0){
    const start=this.pos.length/3
    for(let i=0;i<part.pos.length;i+=3)this.pos.push(part.pos[i],part.pos[i+1]+dy,part.pos[i+2]+dz)
    for(const c of part.rgb)this.rgb.push(c)
    for(const i of part.idx)this.idx.push(start+i)
  }
  finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    g.setIndex(this.idx);g.computeVertexNormals()
    if(this.features)g.userData.features=this.features
    return g
  }
}

export function portrait(h,style,palette,street){
  const alt=palette===other[style]
  const [skin,hair,coat]=palette,female=style>=3,cap=style<=1&&(!street||alt),mature=style===2
  const neat=h.near,n=neat?32:14
  const features=neat?(h.features={eyes:[],brows:[]}):null
  const lip=female?0xc35a60:0xb56857,line=0x713b3a
  // One continuous cheek, nose, socket and jaw surface. Interpolate the
  // same section for the lashes and brow so the eyes sit within the face.
  const jaw=(female?.978:mature?1.06:1)*(alt?style%2?1.048:.946:1)
  const profile=[
    [1,8,10,-52],[5,21,28,-45],[12,36*jaw,41,-39],[21,49*jaw,53,-30],
    [36,63*jaw,67,-19],[47,69*jaw,74,-13],[61,73*jaw,81,-7],
    [72,78*jaw,85,-3],[81,81,89,.5],[87,83,91,2],[94,85,92,3],
    [99,86,93,4],[108,87,95,4],[118,88,96,4],[125,89,98,5],
    [131,89,98,5],[137,89,99,6],[145,90,100,6],[156,90,101,7],
    [171,90,101,7],[188,88,99,8],[211,81,92,9],[232,67,75,9],[248,49,54,10],[259,1,1,10]
  ]
  const ring=neat?profile:profile.filter((_,i)=>[0,2,4,6,8,10,12,14,17,20,22,24].includes(i))
  const hill=(x,y,w,d)=>Math.exp(-x*x/(w*w)-y*y/(d*d))
  function sculpt(x,y){
    const u=abs(x)
    return 14*hill(x,y-108,11,26)+(female?15:18)*hill(x,y-94,11,9)
      +6.5*hill(u-12,y-88,6,5)-2.1*hill(u-8,y-83,4,4)
      +3.1*hill(u-36,y-143,26,8)-3.3*hill(u-33,y-125,22,12)
      +6.5*hill(u-46,y-102,25,19)+4*hill(x,y-62,23,10)
      +5*hill(x,y-26,27,13)-2.2*hill(x,y-46,17,6)
  }
  h.surface(neat?46:18,ring.length,(i,a)=>{
    const [y,w,d,z]=ring[i],v=cos(a),u=curve(sin(a),v<=0?1:neat?1.16:1.64),x=w*u,s=abs(x),f=min(1,max(0,v*3))
    const front=z-d*Math.sign(v)*pow(max(0,1-pow(abs(u),2.36)),1/2.36)
    const cheek=f*hill(s-52,y-95,24,20)
    const shadow=f*(.15*hill(s-33,y-123,27,12)+.36*hill(s-8,y-83,7,4)+.12*hill(x,y-58,24,9))
    const stubble=f*(female?.06:mature?.32:.16)*min(1,max(0,(57-y+s*.28)/37))
    const shade=1.04-shadow-stubble-.25*max(0,(20-y)/20)-min(.34,max(0,(y-137)/100))*(cap?1:.58)
    h.vertex(x*.001,y*.001,(front-f*sculpt(x,y))*.001,skin,shade+cheek*.09)
    const index=h.rgb.length
    // A cooler temple, a warm cheek and a tight highlight along the
    // bridge keep features readable even in the blue ambient light.
    const rim=f*hill(s-72,y-112,15,44)
    const key=f*(.15*hill(x,y-110,8,27)+.16*hill(s-48,y-109,19,8))
    h.rgb[index-3]+=key+.08*rim
    if(neat&&style===5){
      const blush=hill(s-47,y-99,23,18)*f
      const edge=hill(s-78,y-116,17,55)*f
      h.rgb[index-3]+=.12*blush+.13*edge
      h.rgb[index-2]-=.028*blush
      h.rgb[index-1]+=.044*blush+.12*edge
    }
    h.rgb[index-2]=h.rgb[index-2]*(1-.16*cheek)+.74*key+.12*rim
    h.rgb[index-1]=h.rgb[index-1]*(1-.12*cheek+.58*stubble)+.52*key+.16*rim
  })
  const point=(x,y,lift=0,r=1)=>{
    const i=ring.findIndex(p=>p[0]>=y)
    const a=ring[i-1],b=ring[i],t=(y-a[0])/(b[0]-a[0]),at=k=>a[k]+(b[k]-a[k])*t
    const depth=at(3)-at(2)*pow(max(0,1-pow(abs(x)/at(1),2.36)),1/2.36)-sculpt(x,y)
    return [x*.001,y*.001,(depth-lift)*.001,r]
  }
  for(const s of [-1,1]){
    h.oval(skin,s*.089,.105,.003,.014,.028,.016,s*-.22)
    if(neat){
      h.oval(0xcc795c,s*.098,.107,-.002,.007,.016,.009)
      h.cord(0xf0ac86,.0024,[[s*.1,.111,-.01,.2],[s*.098,.121,-.009],[s*.092,.122,-.01],[s*.088,.116,-.014,.3]])
    }
    const lid=[],base=[],fold=[],start=h.pos.length
    const cols=neat?19:9,rows=neat?7:3
    const center=s*(mature?35:34),spread=female?19:18
    // Tapered, slightly tilted eye with a shaded upper lid. The iris is
    // baked into its surface, so it can't float in front of the face.
    for(let j=0;j<cols;j++){
      const t=2*j/(cols-1)-1,bulge=pow(max(.0001,1-t*t),.82),x=center+t*spread
      const cy=125.5+(female?1.8:.8)*t*s,top=cy+(female?8:6.9)*bulge,low=cy-(female?5.7:5.1)*bulge
      const lift=neat?1.6:2
      lid.push(point(x,top,lift+.6,.14+bulge))
      if(neat){
        base.push(point(x,low,lift+.1,.21+bulge*.63))
        fold.push(point(x,top+3.6,.91,.14+bulge*.6))
      }
      for(let i=0;i<rows;i++){
        const q=i/(rows-1),y=low+(top-low)*q
        const [x1,y1,z1]=point(x,y,lift+2.6*bulge*sin(q*PI))
        const dist=Math.hypot(x-center+s*.83,y-126.5)
        const k=h.pos.length/3
        const tone=dist<5.4?0x211825:dist<8.2?0x553131:0xfff4e9
        h.vertex(x1,y1,z1,tone,.99-.34*q*q)
        if(neat){
          const shine=hill(x-center+2.3,y-128.6,1.9,1.4)*1.65+.44*hill(x-center-3.1,y-123.6,1.1,1)
          for(let c=h.rgb.length-3;c<h.rgb.length;c++)h.rgb[c]+=shine
        }
        if(j&&i){const a=k-rows-1;h.idx.push(a,a+1,k,k,k-1,a)}
      }
    }
    if(female)lid[s>0?'push':'unshift'](point(s*57,130,1,.12))
    h.cord(0x382129,neat?.00164:.0021,lid,neat?5:3)
    if(!neat)h.cord(0xb46956,.0022,[point(4*s,85,1.1,.15),point(8*s,86,2.9),point(12*s,87,1.9,.15)],4)
    if(neat){
      h.cord(0xbb785a,.0011,base,4)
      h.cord(0xb7785c,.0012,fold,4)
      features.eyes.push([start,h.pos.length,center*.001,spread*.001])
      const pad=point(7*s,86,2.9)
      h.oval(0xa35848,...pad.slice(0,3),.0034,.0017,.0025,0,0,0,6)
    }
    const archStart=h.pos.length
    const brow=mature?0x554340:hair
    const arc=(female?1.5:0)+(s>0?1.1:-.33)
    h.cord(brow,mature?.0046:female?.0027:.00375,
      [[15,143,.37],[25,145,1.07],[39,147,.91],[49,146,.66],[60,142,.06]].map(([x,y,r])=>point(x*s,y+arc,neat?1.6:2.2,r)),neat?6:3)
    if(neat)features.brows.push([archStart,h.pos.length])
  }
  const lips=h.pos.length,upper=[],lower=[],crease=[]
  const count=neat?12:6
  for(let i=0;i<=count;i++){
    const k=i/count*2-1,x=k*(mature?23:25),t=1-k*k
    const y=61+(style===5?4.8:street?2.1:3.8)*k*k-.7*k
    upper.push(point(x,y+2.1*t+hill(abs(k)-.26,0,.22,1),1.48,.08+.9*t))
    lower.push(point(x,y-2.4*t,2.1,.07+t*.93))
    crease.push(point(x,y,3.3,.12+.9*Math.sqrt(t)))
  }
  if(neat)h.cord(lip,.0024,upper)
  h.cord(female?0xd77972:0xda8e70,female?.0037:.0031,lower,neat?6:3)
  h.cord(line,neat?.0016:.0024,crease,neat?6:3)
  if(neat){
    if(style===5)h.cord(0xffaaa3,.0011,[point(-9,57,4.2,.15),point(-3,57,4.45),point(6,57,4.1,.16)],4)
    features.lips=[lips,h.pos.length]
  }
  if(mature&&neat&&!alt){
    h.loft(0x695854,[[.006,.018,.018,-.067],[.013,.055,.04,-.067],[.027,.066,.028,-.077],[.038,.044,.016,-.085],[.041,.02,.013,-.085]],14)
    for(const s of [-1,1]){
      h.cord(0x62504c,.005,[[s*.003,.078,-.096,.54],[s*.019,.075,-.094],[s*.031,.067,-.088,.16]])
      const rim=[]
      for(let i=0;i<=16;i++){
        const a=TAU*i/16,k=.041+.032*curve(cos(a),.72)
        rim.push([s*k,.125+.021*curve(sin(a),.73),-.11+.17*k])
      }
      h.cord(0x35323a,.0028,rim)
      h.cord(0x48434a,.0025,[[s*.071,.134,-.097],[s*.092,.132,-.052],[s*.094,.133,.016]])
    }
    h.cord(0x39333a,.003,[[-.011,.13,-.109],[0,.133,-.11],[.011,.13,-.109]])
  }

  // Hairline rises at the brow and falls below the ear at the nape.
  const crown=h.pos.length
  const wave=(p,a,i)=>{
    const back=max(0,-cos(a)),brow=max(0,cos(a)),part=sin(a)
    const f=[1,.72,.23,0,0,0][i]
    p[1]+=f*(.067*brow-.073*back+.01*part)
    p[2]+=f*.032*(1-brow)
  }
  h.loft(hair,[[.109,.182,.18,.008,.56],[.132,.196,.216,.009],[.184,.199,.222,.008],[.219,.184,.211,.007],[.252,.139,.168,.012],[.273,.003,.008,.018]],n,.91,wave)
  if(cap){
    const dye=palette===race?0x14435a:alt?0xf5ede5:style?0x18364e:0x11253c
    h.loft(dye,[[.166,.203,.237,.008,.59],[.175,.21,.243,.009,.85],[.205,.207,.241,.008],[.243,.183,.214,.008],[.273,.122,.142,.008],[.284,.016,.022,.011]],n,.94,(p,a,i)=>p[1]+=(1-i/5)*.016*cos(a))
    if(neat&&style===0){
      h.oval(0x08182a,0,.178,.124,.055,.029,.008)
      for(const s of [-1,1]){
        h.cord(0x7fcfc1,.0044,[[s*.096,.185,.052,.32],[s*.082,.185,.083],[s*.061,.185,.107]])
        h.oval(0x557091,s*.083,.234,.038,.004,.006,.006)
      }
      h.cord(navy,.01,[[-.057,.164,.103],[0,.163,.13],[.058,.164,.103]])
      h.cord(0x5b788b,.004,[[-.013,.154,.132],[-.013,.17,.132],[.013,.17,.132],[.013,.154,.132],[-.013,.154,.132]])
      for(const s of [-1,1])h.cord(0x35506a,.0016,[[s*.063,.177,.106],[s*.056,.228,.098],[s*.041,.263,.073],[0,.286,.012]])
    }
    h.oval(dye,0,.182,-.112,.105,.008,.081,0,.11,0,neat?22:10)
    if(neat){
      h.oval(style?coat:teal,0,.186,-.115,.107,.005,.081,0,.11,0,22)
      for(const s of [-1,1]){
        h.cord(0x43546a,.0014,[[s*.068,.185,-.087],[s*.065,.22,-.09],[s*.05,.258,-.071],[0,.284,.011]])
        h.cord(white,.0045,[[s*.007-.009,.211,-.116],[s*.007+.003,.225,-.11],[s*.007+.007,.228,-.109,.4]])
        if(style===1&&!alt){
          h.oval(white,s*.102,.107,-.006,.008,.011,.011)
          h.oval(white,s*.103,.097,-.009,.004,.015,.004)
        }
      }
      h.oval(coat,0,.286,.011,.009,.004,.009)
    }
  }else{
    const sheen=[0,0x4c3431,0x89858a,0x733c32,0x373143,0x643749][style]
    if(neat){
      // Vary the part, fringe and side locks across the four street styles.
      // Ribbons of low-contrast colour break up the silhouette in side light.
      const sweep=[0,-1,1,1,-1,1][style]
      const highlight=new T.Color(hair).lerp(new T.Color(sheen),.42).getHex()
      const part=style===3?.004:style===5?.012:.035
      for(let j=0;j<9;j++){
        const a=.99-j*.249,x=sin(a),z=cos(a)
        const point=x*.086,flow=point+part*sweep
        const lock=style===3?.184:style===1?.174:style===5?.177+.012*sin(j*1.1):.154
        const end=lock+.022*x*x+.007*sin(2.1*j)+.009*x*sweep
        const shade=j===3||j===6?highlight:hair
        const curl=style===5?.016*sin(j*.84+.36):0
        const tip=point+.052*flow+curl
        const points=[
          [-part*sweep,.261,-.024,.22],
          [point*.61-part*sweep*.45,.258,-.054*z,1.02],
          [point*.91-part*sweep*.25,.236,-.089*z,1.08],
          [point,.208,-.1*z,.82],
          [.96*point+.016*flow+curl*.54,.2+(end-.2)*.5,-.103*z,.5],
          [tip+.006*sweep,end,-.105*z,.04]
        ]
        const arc=[points[0]]
        for(let k=1;k<points.length-1;k++)for(const other of [points[k-1],points[k+1]]){
          arc.push(points[k].map((v,i)=>v*.75+other[i]*.25))
        }
        arc.push(points[points.length-1])
        h.cord(shade,.0145,arc,6)
        if(j%2===0)h.cord(sheen,.0017,arc.slice(2).map(([u,y,w,r])=>[u+.003*sweep,y+r*.009,w-r*.012,r*.9]),4)
      }
      for(const s of [-1,1]){
        h.cord(hair,.008,[[s*.062,.223,-.051,.31],[s*.081,.193,-.056],[s*.087,.159,-.049],[s*.088,.135,-.041,.47],[s*.083,.111,-.049,.018]],6)
        h.cord(sheen,.0021,[[s*.082,.172,-.055,.04],[s*.088,.146,-.052],[s*.084,.124,-.051,.03]],4)
      }
    }
    if(style===4&&!alt||style===3&&alt){
      // Blunt bob, cut just above the collar.
      h.oval(hair,0,.079,.056,.108,.129,.084)
      for(const s of [-1,1]){
        h.oval(hair,s*.082,.098,.003,.025,.118,.076,-.02*s)
        if(neat)h.cord(sheen,.007,[[s*.068,.219,-.036],[s*.092,.147,-.064],[s*.093,.066,-.066],[s*.078,.008,-.039,.03]])
      }
    }
    if(style===4&&alt){
      h.oval(hair,0,.245,.092,.072,.079,.067)
      h.oval(0xffbf74,0,.224,.111,.059,.014,.072)
    }
    if(style===3&&!alt||style===5){
      const tie=style===5?0xfb5695:0xf19639
      h.oval(hair,0,.227,.111,.065,.06,.058)
      h.oval(tie,0,.201,.145,.049,.015,.045)
      h.loft(hair,[[-.123,.025,.025,.183],[.011,.103,.075,.169],[.119,.079,.066,.16],[.202,.068,.06,.143]],neat?15:7)
      for(const s of [-1,1])h.oval(0xf0c472,s*.095,.078,.003,.007,.008,.008)
    }
    if(style===5){
      if(neat){
        for(const s of [-1,1]){
          // Tapered strands lead the eye from the ponytail tie to the jaw.
          h.cord(sheen,.0033,[[s*.042,.21,.138,.3],[s*.029,.139,.176],[s*.046,.058,.187],[s*.035,-.044,.20],[s*.01,-.12,.192,.02]])
          h.cord(hair,.009,[[s*.063,.233,-.047,.47],[s*.086,.192,-.067],[s*.085,.154,-.069],[s*.079,.085,-.064,.61],[s*.083,.057,-.073,.04]],7)
          h.cord(0x944559,.0023,[[s*.073,.213,-.066,.1],[s*.084,.186,-.077],[s*.083,.152,-.078],[s*.077,.089,-.071,.03]])
        }
      }
      h.cord(0xe37289,.013,Array.from({length:17},(_,i)=>[.109*cos(i*PI/16),.105+.179*sin(i*PI/16),.007]))
      for(const s of [-1,1]){
        h.oval(white,s*.115,.113,-.001,.022,.05,.046,0,0,0,neat?16:6)
        h.oval(0xe6336e,s*.128,.113,-.001,.018,.044,.042,0,0,0,neat?16:6)
        if(neat){
          h.cord(0xffb6b3,.003,Array.from({length:17},(_,i)=>[s*.139,.113+.034*cos(i*PI/8),-.001+.033*sin(i*PI/8)]))
          // An inlaid star matches the light stick and the bag clasp.
          for(let j=0;j<5;j++){
            const a=j*TAU/5
            h.cord(white,.004,[[s*.146,.113,-.001],[s*.146,.113+.021*cos(a),-.001+.021*sin(a),.55]])
          }
        }
      }
    }
  }
  if(neat)for(let i=crown;i<h.pos.length;i+=3){
    const x=h.pos[i],y=h.pos[i+1],z=h.pos[i+2]
    const strand=.77+.16*cos(x*213+z*51)+.07*cos(292*x-149*z)
    const light=strand*hill(abs(x)-.06,y-.237-.27*z,.055,.046)
    h.rgb[i]+=.038*light;h.rgb[i+1]+=.046*light;h.rgb[i+2]+=.063*light
  }
}

function jersey(b,style,palette,street){
  const [skin,,coat,pants,accent]=palette,near=b.near,female=style>=3,elder=style===2,sport=style<=1&&!street,fan=style===5
  const n=near?24:10,waist=elder?.373:female?.268:.312,chest=female?.362:.409
  b.loft(pants,[[-.067,.11,.124,0,.72],[-.029,.28,.216,.012],[.028,.329,.212,.004],[.095,.27,.186,.003],[.141,.169,.128]],n)
  b.loft(skin,[[.421,.188,.153],[.488,.146,.143,0,.64],[.525,.112,.113,0,.78],
    [.566,.106,.116,-.012,.84],[.604,.102,.113,-.024,.74],[.622,.074,.091,-.026,.68]],n)
  const hem=fan?.154:style===3?.118:sport?.036:style===4?.139:.006
  function folds(p,a,i){
    const f=i===2||i===4||i===5
    p[1]+=(i<7?.013:.002)*sin(2*a+.7*i)
    p[2]+=(f?.007:.002)*cos(4*a-i)
    p[0]+=(f?.008:.002)*sin(3*a+i)
    if(fan&&near&&i>=13)p[1]-=.019*max(0,cos(a))
  }
  const top=fan?white:coat
  const fabric=b.pos.length
  b.loft(top,[
    [hem-.018,waist-.044,.218,.009,.62],[hem-.007,waist+.035,.258,.006,.77],
    [hem+.018,waist+.038,.263,.005,1.04],[hem+.027,waist+.019,.25,.005,.72],
    [hem+.05,waist+.035,.261,0,1.07],[hem+.079,waist,.245,0,.91],
    [hem+.13,waist+.006,.239,0,1.04],[.342,chest-.035,.273,-.012],
    [.39,chest,.276,-.012,1.04],[.395,chest+.005,.273,-.012,1,0,coat],[.435,chest+.02,.239,0,1,0,coat],
    [.465,chest+.008,.211,.005,1,0,coat],[.479,chest-.04,.19,.008,.98,0,coat],
    ...(fan&&near?[
      [.49,.234,.185,.004,.98,0,coat],[.492,.213,.182,.004,1,0,0xffdecf],
      [.499,.19,.17,.002,1,0,0xffdecf],[.5,.184,.163,.002,1,0,accent],
      [.511,.153,.144,.001,1,0,accent],[.504,.094,.107,.002,.72,0,accent]
    ]:[[.497,.217,.161,.004,.93,0,coat],[.514,.131,.128,.001,.78,0,coat],[.49,.08,.092,.006,.55,0,coat]])
  ],n,.89,folds)
  if(near){
    // A curved panel over the scapula catches the skyline. Sculpt two
    // shallow folds above the waistband without adding layered surfaces.
    for(let i=fabric;i<b.pos.length;i+=3){
      const x=b.pos[i],y=b.pos[i+1],z=b.pos[i+2]
      const hemline=y-hem
      const fold=hemline<.16?sin(hemline*119+x*25)*sin(hemline*18):0
      const ridge=max(0,min(1,(y+.32*abs(x)-.397)*16))
      b.pos[i+2]+=.0045*Math.sign(z)*fold
      const k=1+.116*fold-.17*max(0,1-abs(y-.351+abs(x)*.29)*21)
      b.rgb[i]=b.rgb[i]*k+.062*ridge
      b.rgb[i+1]=b.rgb[i+1]*k+.104*ridge
      b.rgb[i+2]=b.rgb[i+2]*k+.136*ridge
    }
    // Anchor a fabric gusset on the torso under the rotating shoulder.
    // It closes the armhole in high guards and overhead waves.
    for(const s of [-1,1])b.oval(coat,s*.177,.413,-.009,.066,.059,.075,s*-.31,0,0,9)
  }
  const collar=sport?navy:elder?0x675048:fan?0xe55385:coat
  if(!(fan&&near))b.loft(collar,[[.484,.193,.181,-.008],[.498,.176,.158,-.007],[.505,.144,.131,-.004],[.499,.123,.116,-.004]],n,1,(p,a)=>p[1]-=.023*max(cos(a),0))
  if(female)b.loft(pants,[[-.027,.225,.17,.008],[.022,.351,.245,.001],[.044,.35,.243],[.089,.302,.224],[hem+.009,.262,.211],[hem+.023,.24,.18]],n,.9)
  if(near){
    // Raglan seams, a narrow reflective yoke and a race bib. Keep the pacer
    // recognisable from behind as well as at the starting line.
    if(palette===race){
      for(const s of [-1,1]){
        b.cord(navy,.018,[[s*.155,.038,0],[s*.164,.123,.006],[s*.163,.252,.003],[s*.184,.36,.022],[s*.217,.429,.022]])
        b.cord(white,.005,[[s*.174,.414,.078],[s*.098,.394,.114],[0,.387,.133]])
        b.cord(0x005361,.009,[[s*.14,.431,-.108],[s*.106,.464,-.088],[s*.083,.487,-.038]])
      }
      for(const side of [-1,1]){
        const z=side*.132-.005
        b.loft(navy,[[.168,.15,.009,z],[.172,.178,.019,z],[.301,.178,.019,z],[.306,.154,.009,z]],12,.34)
        for(const x of [-.034,.034]){
          b.cord(white,.009,[[x-.022*side,.277,z+.013*side],[x+.021*side,.277,z+.013*side],[x-.007*side,.197,z+.013*side]],6)
        }
      }
    }
    if(style===0){
      // Vented running jacket, front runner and slanted pockets.
      b.cord(navy,.006,[[0,.04,-.129],[0,.109,-.13],[0,.218,-.125],[0,.351,-.154],[0,.404,-.147],[0,.478,-.089]])
      b.cord(accent,.0041,[[0,.449,-.126],[0,.425,-.147],[-.005,.412,-.153]])
      for(const s of [-1,1]){
        b.cord(0x006f74,.005,[[s*.125,.17,-.085],[s*.084,.108,-.114],[s*.065,.094,-.115]])
        b.cord(0x88e8d6,.0037,[[s*.031,.44,-.119],[s*.063,.448,-.112],[s*.089,.466,-.094]])
      }
    }
    // A small cross-body satchel and piping follow the hiker's spine.
    if(street&&style===1){
      b.cord(navy,.021,[[.105,.454,-.09],[.083,.396,-.147],[.026,.304,-.155],[-.057,.195,-.137],[-.114,.129,-.095],[-.163,.112,.015],[-.133,.133,.099],[-.071,.179,.138],[.066,.376,.141],[.117,.459,.087],[.128,.481,0],[.105,.454,-.09]],8)
      b.loft(0x19334b,[[.093,.155,.058,.124,1,-.047],[.11,.22,.086,.139,1,-.047],[.214,.224,.094,.135,1,-.047],[.239,.186,.073,.128,1,-.047]],14,.55)
      b.cord(0xf7b562,.006,[[-.144,.202,.17],[-.049,.196,.185],[.039,.194,.178]])
      b.oval(0xf2c17e,.027,.176,.179,.006,.016,.005)
    }
    if(street&&style===3){
      for(const s of [-1,1]){
        b.cord(0x79534a,.013,[[.139*s,.44,-.099],[.119*s,.48,.012],[.098*s,.412,.122],[.082*s,.278,.14]],7)
        b.oval(0xffdb83,.139*s,.44,-.104,.008,.012,.008)
      }
      b.loft(0x986246,[[.118,.125,.072,.14],[.138,.274,.145,.137],[.268,.303,.154,.135],[.39,.267,.114,.117],[.422,.156,.082,.115]],18,.78)
      b.loft(0xd79053,[[.154,.18,.042,.202],[.172,.225,.062,.193],[.251,.209,.064,.192],[.258,.174,.051,.186]],14,.62)
      b.oval(0xffcc76,0,.206,.226,.011,.014,.004)
    }
    if(sport&&style===1&&palette!==race){
      // Reflective arcs follow the seams of the running top.
      for(const s of [-1,1]){
        b.cord(0xffc69a,.006,[[s*.185,.432,-.087],[s*.141,.445,-.102],[s*.099,.46,-.112],[s*.077,.478,-.084]])
        b.cord(navy,.012,[[s*.103,.476,.084],[s*.096,.453,.103],[s*.076,.429,.125],[0,.32,.127]])
        b.cord(white,.0035,[[s*.039,.415,.128],[0,.353,.127]])
      }
      b.cord(navy,.005,[[0,.491,-.084],[0,.455,-.115],[0,.415,-.145],[0,.378,-.155],[0,.347,-.152,.23]])
      b.cord(white,.004,[[.079,.389,-.149,.1],[.095,.395,-.137],[.118,.416,-.121,1.4]])
      b.cord(white,.004,[[.096,.389,-.14,.1],[.113,.398,-.128],[.129,.413,-.118,1.4]])
      b.oval(white,0,.441,-.131,.004,.015,.005)
    }
    if(style===2||style===4){
      const cloth=street?(style===2?0x698baf:0xdb7783):style===2?0xb07336:0x507bab
      // Folded lapels around a narrow white undershirt.
      b.loft(white,[[.188,.031,.014,-.134],[.321,.084,.032,-.139],[.399,.129,.023,-.144],[.474,.178,.04,-.09]],12)
      for(const s of [-1,1]){
        b.cord(cloth,.016,[[s*.014,.176,-.129,.24],[s*.046,.315,-.15,.51],[s*.072,.389,-.145,.7],[s*.108,.452,-.096,1.95],[s*.074,.505,-.044,1.15]])
        b.cord(cloth,.004,[[s*.144,.342,-.086],[s*.123,.33,-.101],[s*.092,.32,-.119]])
      }
    }
    if(style===3){
      b.cord(white,.004,[[0,.45,-.118],[.027,.467,-.109],[.062,.489,-.084]])
      b.cord(white,.004,[[0,.45,-.118],[-.027,.467,-.109],[-.062,.489,-.084]])
      b.oval(0xd7892a,0,.442,-.124,.008,.012,.005)
    }
    if(style===0){
      // Curved hydration backpack with chest straps and contrast zipper pulls.
      b.loft(navy,[[.083,.148,.132,.131],[.118,.294,.176,.146],[.172,.323,.196,.141],[.37,.315,.189,.137],[.436,.271,.163,.122],[.472,.153,.122,.106],[.465,.04,.052,.091]],18,.76)
      b.loft(0x3c5776,[[.113,.139,.043,.221],[.142,.267,.071,.219],[.259,.268,.064,.217],[.281,.212,.051,.213],[.281,.04,.018,.204]],16,.67)
      b.cord(0x7e98ac,.006,[[-.121,.247,.239],[0,.245,.251],[.121,.247,.239]])
      b.cord(accent,.008,[[.085,.241,.253],[.093,.21,.261]])
      // Raised carry loop, taped side panels and reflective webbing.
      b.cord(0x476783,.011,[[-.054,.444,.143],[-.041,.488,.141],[.041,.488,.141],[.054,.444,.143]],7)
      b.cord(0x82d9cd,.006,[[-.077,.172,.249],[0,.168,.258],[.077,.172,.249]])
      for(const s of [-1,1]){
        b.cord(0x42647e,.009,[[s*.079,.456,.166],[s*.125,.409,.178],[s*.146,.365,.181],
          [s*.151,.28,.184],[s*.147,.182,.188],[s*.128,.131,.197]],6)
        b.cord(0x9abcc8,.006,[[s*.139,.397,.167],[s*.151,.361,.174],[s*.155,.319,.175]])
        b.cord(0x405976,.007,[[s*.13,.283,.207],[s*.091,.311,.223],[s*.067,.402,.216],[s*.044,.429,.208]])
      }
      for(const s of [-1,1]){
        b.cord(navy,.024,[[s*.139,.196,.096],[s*.166,.232,-.067],[s*.139,.415,-.112],[s*.12,.483,-.059],[s*.112,.498,.022],[s*.126,.416,.123]],8)
        b.cord(white,.008,[[s*.14,.37,-.133],[s*.14,.426,-.133]])
        b.cord(accent,.01,[[s*.043,.386,.234],[s*.023,.361,.235],[s*.043,.336,.235]])
      }
    }
    if(fan){
      // A rib-knit collar and shoulder piping follow the curved yoke.
      for(const s of [-1,1]){
        b.cord(0xffdad7,.0049,[[s*.072,.479,-.086],[s*.111,.449,-.108],[s*.145,.431,-.098],[s*.19,.428,-.089]])
        b.cord(0x106675,.0047,[[s*.068,.476,-.091],[s*.11,.439,-.112],[s*.15,.418,-.105],[s*.186,.412,-.094]])
      }
      // A stitched crest in the same palette as the illuminated star.
      b.oval(0x164860,.091,.36,-.137,.035,.034,.009,0,.05,-.31,11)
      for(let i=0;i<5;i++){
        const a=i*TAU/5
        b.cord(0xffd269,.0068,[[.091,.36,-.147],[.091+.024*sin(a),.36+.024*cos(a),-.147+.008*sin(a),.34]])
      }
      b.cord(0x542e56,.015,[[-.179,.46,-.056],[-.132,.418,-.128],[-.078,.382,-.153],[.013,.298,-.162],[.15,.201,-.145]])
      b.cord(0xff879f,.0028,[[-.174,.46,-.07],[-.127,.418,-.14],[-.073,.382,-.166],[.018,.298,-.175],[.15,.201,-.162]])
      b.oval(0xf9bc60,-.118,.401,-.153,.018,.013,.004,-.7)
      b.loft(accent,[[.122,.141,.064,-.163,1,.148],[.14,.187,.094,-.167,1,.148],[.219,.19,.092,-.17,1,.147],[.239,.132,.079,-.165,1,.145],[.237,.03,.051,-.164,1,.142]],12,.73)
      b.loft(0xe92c68,[[.142,.135,.019,-.207,1,.147],[.155,.16,.03,-.207,1,.147],[.199,.16,.03,-.207,1,.147],[.206,.151,.022,-.207,1,.147]],12,.53)
      b.cord(0xffc6b8,.004,[[.071,.212,-.2],[.113,.217,-.218],[.176,.217,-.218],[.207,.209,-.207]])
      b.cord(white,.005,[[.189,.215,-.221],[.2,.185,-.225]])
      b.oval(0xffca61,.144,.18,-.226,.016,.016,.004)
    }
  }
  // A soft gradient along the armhole reads as cloth occlusion in sunlight.
  for(let i=0;i<b.pos.length;i+=3)if(b.pos[i+1]>.16&&b.pos[i+1]<.46&&abs(b.pos[i])>.12){
    const k=max(.62,1-4.3*(abs(b.pos[i])-.12))
    b.rgb[i]*=k;b.rgb[i+1]*=k;b.rgb[i+2]*=k
  }
}

function trousers(leg,shin,style,palette,street){
  const [skin,,,trousers,accent]=palette,near=shin.near,n=near?14:8
  const little=style===1&&!street,capri=style===5,casual=style===3
  const pants=capri?skin:little?navy:trousers
  const y=little?-.209:capri?-.136:0
  leg.loft(pants,[
    [-.447,.055,.062,-.016,.84],[-.418,.112,.117,-.008,.95],[-.397,.124,.137,-.007,1.06],
    [-.362,.121,.128,0,.91],[-.282,.135,.155,0],...(y?[[y+.012,.146,.167]]:[[-.174,.158,.18,-.002],
    [-.097,.175,.211,.002],[-.033,.171,.208,.005,.93],[.008,.157,.183,.002,.83],[.042,.092,.114,.003,.65],[.054,.009,.042,.002,.62]])
  ],n,.98)
  if(little||capri){
    leg.loft(trousers,[[y-.006,.146,.181,-.003,.61],[y+.003,.172,.219,0,.9],[y+.013,.181,.216,0],[y+.023,.171,.211,.002],[ -.063,.182,.22,.007,1.05],[.003,.171,.188,.004],[.037,.142,.169,.004],[.069,.085,.123],[.073,.02,.034]],n,.81)
    if(near)for(const s of [-1,1])leg.cord(little?teal:white,.004,[[s*.086,y+.014,-.035],[s*.089,y+.046,-.005],[s*.089,-.048,.048]])
  }
  const cuff=capri?-.193:little?-.288:-.307
  shin.loft(pants,[
    [cuff-.016,.084,.092],...(capri?[]:[[-.249,.092,.107,.002],[-.207,.099,.118,.006]]),[-.136,.118,.153,.016,1.02],[-.082,.124,.145,.013],
    [-.049,.113,.126,.002,.87],[.004,.119,.123,-.004],[.038,.103,.101,-.01]
  ],n,.96)
  const sock=capri||little?white:casual?0xe1b382:pants
  shin.loft(sock,[[-.399,.084,.09],[cuff-.035,.103,.112,.003,.84],[cuff-.015,.102,.116],[cuff,.115,.124,.002],[cuff+.006,.092,.104]],n)
  if(near){
    shin.oval(pants,0,-.006,-.003,.059,.06,.064,0,0,0,10)
    if(!capri&&!little){
      for(const s of [-1,1]){
        leg.cord(0x202837,.0028,[[s*.084,-.053,.047],[s*.088,-.109,.01],[s*.07,-.251,.017],[s*.061,-.34,.012]])
        leg.cord(0x202837,.0025,[[s*.065,-.093,-.068],[s*.079,-.124,-.047],[s*.085,-.165,.002]])
      }
    }
    if(capri||little)shin.loft(accent,[[cuff-.024,.107,.116],[cuff-.016,.107,.116]],n)
    else if(!casual)for(const y of [-.248,-.304])shin.loft(pants,[[y-.019,.1,.114,0,.78],[y,.107,.117,.003,1.07],[y+.016,.09,.099]],n,1,(p,a)=>p[1]+=.014*sin(2*a))
  }
  const shoe=style===0||style===1?ink:style===2?0x754933:white
  shin.loft(shoe,[[-.45,.116,.24,-.056],[-.428,.123,.254,-.054],[-.407,.116,.236,-.051],[-.392,.109,.183,-.024],[-.354,.11,.129,-.002],[-.351,.088,.096,0,.81]],n,.78)
  shin.loft(sole,[[-.47,.103,.226,-.05,.65],[-.465,.126,.257,-.057],[-.449,.13,.265,-.057],[-.438,.122,.257,-.056]],n,.78)
  if(near){
    shin.oval(accent,0,-.399,.067,.038,.029,.008)
    for(const s of [-1,1])shin.cord(accent,.008,[[s*.058,-.428,-.124,.27],[s*.06,-.417,-.054],[s*.055,-.389,.023,1.26]])
    for(let k=0;k<4;k++)shin.cord(white,.0035,[[-.031,-.4+k*.009,-.109+k*.014],[0,-.395+k*.009,-.11+k*.014],[.031,-.4+k*.009,-.109+k*.014]])
  }
}

function sleeves(upper,fore,style,palette,street,opposite=false){
  const [skin,,coat,,accent]=palette,near=fore.near,n=near?14:8
  const long=style===4||style===0,work=style===2
  const cuff=long?-.212:work?-.058:-.128
  upper.loft(long||work?coat:skin,[[-.324,.018,.02],[-.307,.076,.084,.004,.89],[-.275,.099,.11,.004,.91],[-.231,long?.117:.1,long?.121:.11],[-.179,.119,.132],[-.105,.116,.129]],n)
  upper.loft(coat,[[-.19,.121,.127,0,.79],[-.18,.129,.138],[-.158,.126,.142],[-.138,.134,.144],[-.059,.139,.157],[-.004,.141,.153],[.016,.113,.126],[.033,.068,.074],[.037,.003,.006]],n,.94,(p,a,i)=>{
    if(!long&&!work&&i<4)p[1]+=.047
    if(i<4)p[1]+=.005*sin(a*2+.85*i)
    if(near&&i===2){p[0]*=.95;p[2]*=.94}
  })
  if(near)for(let i=0;i<upper.pos.length;i+=3){
    const x=upper.pos[i],y=upper.pos[i+1],z=upper.pos[i+2]
    const edge=max(0,min(1,(y+.071)*12))*min(1,abs(x)*19)
    const crease=max(0,1-abs(y+.138)*12)*sin(z*37+x*33+y*98)
    const k=1+.105*crease
    upper.rgb[i]=upper.rgb[i]*k+.05*edge
    upper.rgb[i+1]=upper.rgb[i+1]*k+.102*edge
    upper.rgb[i+2]=upper.rgb[i+2]*k+.174*edge
  }
  if(near&&style===0)for(const s of [-1,1]){
    upper.cord(0x0b706e,.007,[[s*.056,.008,-.032],[s*.069,-.038,-.029],[s*.068,-.117,-.03],[s*.064,-.182,-.026]])
    upper.cord(0x98e9d9,.0046,[[s*.06,-.005,-.035],[s*.068,-.03,-.035],[s*.067,-.076,-.036]])
  }
  if(near){
    // Cap the inside of bent elbows so a wrist turn never opens a seam.
    upper.oval(long||work?coat:skin,0,-.272,.004,long?.054:.047,.047,.051,0,0,0,10)
    if(palette===race){
      upper.loft(navy,[[-.14,.133,.141],[-.09,.138,.152]],n)
      upper.loft(accent,[[-.13,.137,.15],[-.117,.138,.154]],n)
      fore.loft(accent,[[-.224,.078,.089,-.005],[-.153,.091,.102,-.002]],n)
    }
  }
  if(near&&style===5){
    upper.loft(0x0c5169,[[-.144,.132,.143],[-.131,.139,.147],[-.121,.138,.147,0,1,0,white],[-.11,.135,.144,0,1,0,white]],n)
    if(opposite){
      // Festival wristband. Kept on the same wrist in every grip pose.
      fore.loft(accent,[[-.206,.072,.078,-.003],[-.191,.073,.08,-.003],[-.184,.075,.081,-.003,1,0,white]],n)
    }
  }
  if(near&&style===1)upper.loft(white,[[-.138,.134,.14],[-.129,.14,.149]],n)
  fore.loft(skin,[[-.255,.055,.061,-.012],[-.211,.063,.069,-.004],...(long?[]:[[-.144,.076,.086],[-.088,.094,.108,.002],[-.044,.097,.111,.003],[.004,.092,.1,.004],[.024,.082,.091,.004]])],n)
  if((long||work)&&!(near&&style===0)){
    fore.loft(coat,[[cuff-.012,.084,.102],[cuff,.109,.119,.002],[cuff+.006,.109,.123,0,.83],[cuff+.025,.119,.135],[cuff+.039,.114,.132,0,.92],[.004,.117,.121,.001],[.032,.094,.109]],n)
  }
  if(near&&style===1&&!street&&!opposite){
    fore.loft(navy,[[-.212,.079,.084,-.004],[-.183,.084,.092,-.004]],n)
    fore.oval(ink,0,-.196,-.046,.021,.021,.008)
    fore.oval(teal,0,-.197,-.051,.013,.013,.004)
  }
  // Reuse the same wrist seam for a relaxed hand and a closed grip. Fingers
  // follow independent tapered paths around the pad of the palm.
  if(!near){
    fore.loft(skin,[[-.32,.036,.063,-.015],[-.298,.051,.09,-.016],[-.265,.054,.093,-.012],[-.234,.054,.067,-.006]],n)
    fore.oval(skin,0,-.312,-.014,.022,.038,.035)
    return
  }
  if(style===0){
    fore.loft(navy,[[-.228,.075,.085,-.005,.74],[-.224,.083,.096,-.004],[-.214,.087,.1,-.003],[-.21,.085,.098]],18,.86)
    fore.loft(0x1f4554,[[-.217,.102,.117,-.001],[-.208,.117,.13],[-.203,.119,.13]],18,.87)
    fore.loft(0x76e3d7,[[-.205,.124,.136],[-.197,.126,.137]],18,.87)
    fore.loft(coat,[[-.2,.12,.13,0,.77],[-.188,.124,.133,0,1.07],[-.169,.113,.127,0,.87],
      [-.156,.125,.136,0,1.06],[-.137,.117,.128,0,.95],[-.089,.122,.133],[-.056,.127,.137],
      [-.039,.117,.124,0,.83],[-.028,.13,.141],[.004,.117,.121,.001],[.032,.094,.109]],18,.93,
      (p,a,k)=>{p[1]+=(k?.008:.001)*sin(a*3+.5*k)})
    if(!opposite){
      // Left wrist race watch, inset face and backlit dial.
      fore.oval(ink,-.046,-.209,-.013,.013,.028,.03,0,0,0,16)
      fore.oval(0x7186a2,-.055,-.209,-.013,.006,.025,.026,0,0,0,16)
      fore.oval(navy,-.059,-.209,-.013,.005,.021,.022,0,0,0,16)
      fore.cord(teal,.0022,Array.from({length:12},(_,j)=>[-.064,-.209+.016*cos(j*.46),-.013+.016*sin(j*.46)]),5)
      fore.cord(white,.0016,[[-.065,-.203,-.02],[-.065,-.209,-.013],[-.065,-.199,-.008]])
    }
  }
  const s=opposite?-1:1,nail=0xf2be9f
  // Inward is the normal of the palm. Separate the knuckles on the back
  // while leaving webs between fingers on the inside of the hand.
  const closed=new Part(true)
  closed.append(fore,0)
  for(const hand of [fore,closed]){
    const fist=hand===closed
    hand.loft(skin,[
      [-.321,.033,.067,-.013,.81,s*.003],[-.311,.049,.084,-.012,.98],
      [-.295,fist?.058:.052,.092,-.012,1.04],[-.273,.055,.087,-.011,1.04],
      [-.259,.056,.076,-.009,.91],[-.251,.058,.065,-.007,.98],
      [-.239,.059,.065,-.006,1.03],[-.232,.053,.058,-.006,.88]
    ],16,.79,(p,a,i)=>{ if(i<4)p[1]+=Math.max(0,p[2]+.004)*.26 })
    hand.oval(skin,s*.017,-.277,-.03,.016,.032,.02,-.16*s,.17,0,9)
    for(let i=0;i<4;i++){
      const z=-.044+.0215*i,y=-.311+[.002,0,.003,.009][i],r=[.0118,.012,.011,.0095][i]
      const end=y-[.061,.066,.062,.052][i]
      const spread=(i-1.5)*.004
      if(!fist||style===0){
        // Knuckles and faint tendon ridges share the back of the palm.
        hand.cord(skin,.0048,[[-s*.019,-.257,z*.55,.12],[-s*.024,y+.027,z*.87,.68],[-.023*s,y+.01,z,.92],[-.021*s,y-.002,z,.08]],5)
      }
      const path=fist?[
        [-.012*s,y+.024,z,1.1],[-.018*s,y-.005,z,1.13],[-.015*s,y-.019,z,1.05],
        [.004*s,y-.026,z,1],[.025*s,y-.022,z,.95],[.033*s,y-.008,z,.91],
        [.031*s,y+.005,z,.85],[.024*s,y+.011,z,.24]
      ]:[
        [-.008*s,y+.018,z,1.02],[-.009*s,y-.002,z,1.08],[-.004*s,y-.022,z,.91],
        [s*.001,end+.022,z+.001+spread*.76,.87],[s*.009,end+.006,z+.003+spread,.73],
        [s*.014,end+.001,z+.004+spread,.52],[s*.016,end,z+.004+spread,.05]
      ]
      hand.cord(skin,r,path,8)
      if(!fist)hand.oval(nail,s*.001,end+.009,z+.003+spread,.002,.007,.005,-.36*s,0,0,6)
      if(fist)hand.cord(0xd99070,.0011,[[s*.013,y-.027,z-r*.75,.14],[s*.015,y-.036,z],[s*.015,y-.027,z+r*.75,.14]],4)
    }
    if(fist){
      hand.cord(skin,.015,[[s*.011,-.261,-.031,1.18],[s*.026,-.278,-.049,1.22],[s*.039,-.3,-.053,1.01],[s*.043,-.311,-.035,.92],[s*.043,-.315,-.018,.81],[s*.043,-.314,-.011,.08]],10)
      hand.oval(nail,s*.054,-.313,-.021,.0023,.0075,.009,0,.15,0,8)
    }else{
      hand.cord(skin,.014,[[s*.012,-.264,-.035],[s*.018,-.279,-.049,1.12],[s*.026,-.299,-.06,.98],[s*.031,-.314,-.062,.83],[s*.032,-.323,-.06,.06]],9)
      hand.oval(nail,s*.026,-.312,-.072,.006,.008,.002,-.28*s,0,0,7)
    }
  }
  fore.grip=closed
}

export function figure(style,articulated=style===0||style===5,street=false,variation=0){
  const key=style+(articulated?10:0)+(street?20:0)+variation*40
  const palette=variation===2?race:(street?variation?other:sidewalk:styles)[style]
  if(kits.has(key))return kits.get(key)
  const [body,head,leg,calf,arm,fore]=Array.from({length:6},()=>new Part(articulated))
  portrait(head,style,palette,street);jersey(body,style,palette,street)
  trousers(leg,calf,style,palette,street);sleeves(arm,fore,style,palette,street)
  if(!articulated){
    body.append(head,.555,-.03);leg.append(calf,-.397);arm.append(fore,-.274)
  }
  const local=(articulated?[body,head,leg,calf,arm,fore]:[body,leg,arm]).map(part=>part.finish())
  if(articulated){
    // Hands have opposed thumbs. The runner wears a watch on one wrist only.
    const opposite=new Part(true)
    sleeves(new Part(true),opposite,style,palette,street,true)
    local[5].userData.grip=fore.grip.finish()
    local[5].userData.opposite=opposite.finish()
    local[5].userData.opposite.userData.grip=opposite.grip.finish()
  }
  kits.set(key,local)
  return local
}

// The crowd swaps rigs as people pass the camera. Keep each moving face's
// positions private, while sharing immutable normals, colours and indices.
const facialState=new WeakMap()
export function animatePortrait(mesh,t,{blink=0,gaze=0,smile=0,tension=0,seed=0,focus=0}={}){
  const source=mesh.geometry
  const features=source.userData.features
  if(!features)return
  let state=facialState.get(mesh)
  if(!state||state.geo!==source){
    const geo=new T.BufferGeometry()
    for(const key of ['normal','color'])geo.setAttribute(key,source.attributes[key])
    geo.setIndex(source.index)
    const pos=source.attributes.position.clone().setUsage(T.DynamicDrawUsage)
    geo.setAttribute('position',pos)
    geo.userData.features=features
    mesh.geometry=geo
    state={geo,pos,base:source.attributes.position.array}
    facialState.set(mesh,state)
  }
  const {pos,base}=state,out=pos.array
  const cycle=3.87+.7*sin(seed*5)
  const q=((t+seed*3)%cycle+cycle)%cycle
  const shut=max(blink,(1-focus)*min(1,q/.069,max(0,(.207-q)/.111)))
  // Keep a settled face completely static between glances and blinks.
  gaze=Math.round(16*min(1,max(-1,gaze)))/16
  if(state.shut===shut&&state.gaze===gaze&&state.smile===smile&&state.tension===tension)return
  Object.assign(state,{shut,gaze,smile,tension})
  const squeeze=min(1,shut+tension*.27+smile*.12)
  for(const [start,end,center,r] of features.eyes){
    for(let j=start;j<end;j+=3){
      const u=(base[j]-center)/r
      const shift=.0036*gaze*max(0,1-u*u)*(1-squeeze)
      out[j]=base[j]+shift
      out[j+1]=base[j+1]+(.123+.0016*u*Math.sign(center)+.0014*u*u-base[j+1])*.96*squeeze
      out[j+2]=base[j+2]+shift*base[j]*10
    }
  }
  for(const [start,end] of features.brows){
    for(let j=start;j<end;j+=3){
      out[j+1]=base[j+1]+tension*(.147*abs(base[j])-.007)+smile*.002-shut*.0012
    }
  }
  const [start,end]=features.lips
  for(let j=start;j<end;j+=3){
    const k=base[j]/.025
    out[j+1]=base[j+1]+k*k*(.0042*smile-.0046*tension)-.001*tension
  }
  const low=features.eyes[0][0]
  pos.clearUpdateRanges();pos.addUpdateRange(low,end-low);pos.needsUpdate=true
}
