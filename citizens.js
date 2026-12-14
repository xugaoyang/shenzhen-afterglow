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
export const coats=sidewalk.map(p=>p?.[2])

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
    return g
  }
}

export function portrait(h,style,palette,street){
  const [skin,hair,coat]=palette,female=style>=3,cap=style<=1&&!street,mature=style===2
  const neat=h.near,n=neat?28:10
  const lip=female?0xc34e52:0xae5f51,line=0x6a3434
  // Rounded skull, cheekbones and tapering jaw. A flattened front keeps the
  // brows and eyes anchored on the face even when seen from the side.
  h.loft(skin,[
    [.004,.014,.013,-.053,.67],[.014,.07,.082,-.045,.77],
    [.032,female?.114:.133,.138,-.02,.95],[.068,female?.151:.164,.181,-.002,1.12],
    [.102,.175,.198,.004,1.18],[.127,.179,.201,.006,1.14],
    [.15,.18,.205,.006,1.12],[.178,.18,.202,.007,1.04],
    [.217,.163,.182,.01,.92],[.247,.108,.118,.01],[.262,.01,.012,.01]
  ],n,.81)
  if(neat){
    // The cap shades the brow. Warm the cheekbones and cool the chin.
    for(let i=0;i<h.pos.length;i+=3){
      const x=abs(h.pos[i]),y=h.pos[i+1],front=h.pos[i+2]<-.03;
      const flush=front&&y>.068&&y<.127&&x>.041&&x<.078;
      const k=cap&&front&&y>=.15?.77:!female&&y<=.032?.78:1;
      h.rgb[i]*=k;
      h.rgb[i+1]*=flush?.78:k;
      h.rgb[i+2]*=flush?.85:k;
    }
  }
  for(const s of [-1,1]){
    h.oval(skin,s*.089,.105,.003,.014,.028,.016,s*-.22)
    if(neat)h.oval(0xcc795c,s*.098,.107,-.002,.007,.016,.009)
    const x=s*.037,angle=-s*.245
    if(neat){
      // White sclera, warm irises, pupils and a displaced catchlight.
      h.oval(0xe69a72,x,.126,-.088,.021,.009,.005,s*.055,0,angle)
      h.oval(0xfffcf7,x,.127,-.091,.0195,female?.009:.008,.006,s*.065,0,angle,12)
      h.oval(0x573333,x-s*.001,.128,-.0965,.0084,.0087,.0026,0,0,angle)
      h.oval(0x261d29,x-s*.001,.128,-.0982,.0063,.007,.0016,0,0,angle)
      h.oval(0xffffff,x+.001,.131,-.1,.0028,.0027,.0014,0,0,0,6)
      h.cord(hair,.0021,[[s*.017,.127,-.096,.12],[s*.027,.134,-.097],[s*.036,.136,-.096],[s*.044,.135,-.094],[s*.054,.132,-.089],[s*.06,female?.136:.133,-.084,.16]])
      h.cord(hair,mature?.0046:female?.0028:.004,[[s*.015,.148,-.097,.52],[s*.031,.153,-.096,1.18],[s*.047,.154,-.091],[s*.058,.15,-.085,.62],[s*.064,.147,-.083,.13]])
      if(!female)h.cord(0xb86b52,.001,[[s*.028,.115,-.093,.2],[s*.042,.114,-.09],[s*.052,.117,-.087,.1]])
    }else h.oval(hair,x,.128,-.091,.009,.011,.006,0,0,angle)
  }
  h.loft(skin,[[.079,.01,.007,-.09,.76],[.086,.03,.021,-.098,.85],[.095,.023,.03,-.099,1.19],[.108,.018,.019,-.095,1.19],[.143,.016,.01,-.094,1.08]],neat?12:6)
  if(neat){
    for(const s of [-1,1])h.oval(0xa85c49,s*.008,.085,-.105,.0035,.002,.003,0,0,0,6)
    h.cord(lip,female?.0038:.0028,[[-.024,.065,-.089,.05],[-.012,.06,-.093],[0,.058,-.095],[.014,.06,-.093],[.024,.065,-.089,.05]])
    h.cord(line,.0026,[[-.027,.065,-.089,.24],[-.015,.063,-.094],[0,.062,-.096],[.014,.063,-.094],[.026,.066,-.09,.15]])
  }else h.oval(lip,0,.061,-.091,.018,.004,.004)
  if(mature&&neat){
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
  const wave=(p,a,i)=>{
    const back=max(0,-cos(a)),brow=max(0,cos(a)),part=sin(a)
    const f=[1,.72,.23,0,0,0][i]
    p[1]+=f*(.067*brow-.073*back+.01*part)
    p[2]+=f*.032*(1-brow)
  }
  h.loft(hair,[[.109,.182,.18,.008,.56],[.132,.196,.216,.009],[.184,.199,.222,.008],[.219,.184,.211,.007],[.252,.139,.168,.012],[.273,.003,.008,.018]],n,.91,wave)
  if(cap){
    const dye=style?0x18364e:0x11253c
    h.loft(dye,[[.166,.203,.237,.008,.59],[.175,.21,.243,.009,.85],[.205,.207,.241,.008],[.243,.183,.214,.008],[.273,.122,.142,.008],[.284,.016,.022,.011]],n,.94,(p,a,i)=>p[1]+=(1-i/5)*.016*cos(a))
    h.oval(dye,0,.182,-.112,.105,.008,.081,0,.11,0,neat?22:10)
    if(neat){
      h.oval(style?coat:teal,0,.186,-.115,.107,.005,.081,0,.11,0,22)
      for(const s of [-1,1]){
        h.cord(0x43546a,.0014,[[s*.068,.185,-.087],[s*.065,.22,-.09],[s*.05,.258,-.071],[0,.284,.011]])
        h.cord(white,.0045,[[s*.007-.009,.211,-.116],[s*.007+.003,.225,-.11],[s*.007+.007,.228,-.109,.4]])
        if(style===1){
          h.oval(white,s*.102,.107,-.006,.008,.011,.011)
          h.oval(white,s*.103,.097,-.009,.004,.015,.004)
        }
      }
      h.oval(coat,0,.286,.011,.009,.004,.009)
    }
  }else{
    const sheen=[0,0x4c3431,0x89858a,0x733c32,0x373143,0x643749][style]
    if(neat)for(let j=0;j<7;j++){
      const a=.9-j*.285,x=sin(a),z=cos(a)
      h.cord(j%4?hair:sheen,.016,[[.024,.248,-.022,.25],[x*.054+.012,.252,-.048*z],[x*.088+.012,.234,-.085*z],[x*.096,.206,-.097*z],[x*.101-.008,.187,-.101*z,.64],[x*.096-.014,.17+.014*sin(3*a),-.105*z,.04]],8)
    }
    if(style===4){
      // Blunt bob, cut just above the collar.
      h.oval(hair,0,.079,.056,.108,.129,.084)
      for(const s of [-1,1]){
        h.oval(hair,s*.082,.098,.003,.025,.118,.076,-.02*s)
        if(neat)h.cord(sheen,.007,[[s*.068,.219,-.036],[s*.092,.147,-.064],[s*.093,.066,-.066],[s*.078,.008,-.039,.03]])
      }
    }
    if(style===3||style===5){
      const tie=style===5?0xfb5695:0xf19639
      h.oval(hair,0,.227,.111,.065,.06,.058)
      h.oval(tie,0,.201,.145,.049,.015,.045)
      h.loft(hair,[[-.123,.025,.025,.183],[.011,.103,.075,.169],[.119,.079,.066,.16],[.202,.068,.06,.143]],neat?15:7)
      for(const s of [-1,1])h.oval(0xf0c472,s*.095,.078,.003,.007,.008,.008)
    }
    if(style===5){
      h.cord(0xe37289,.013,Array.from({length:17},(_,i)=>[.109*cos(i*PI/16),.105+.179*sin(i*PI/16),.007]))
      for(const s of [-1,1]){
        h.oval(white,s*.115,.113,-.001,.022,.05,.046)
        h.oval(0xe6336e,s*.128,.113,-.001,.018,.044,.042)
      }
    }
  }
}

function jersey(b,style,palette,street){
  const [skin,,coat,pants,accent]=palette,near=b.near,female=style>=3,elder=style===2,sport=style<=1&&!street,fan=style===5
  const n=near?24:10,waist=elder?.373:female?.268:.312,chest=female?.362:.409
  b.loft(pants,[[-.067,.11,.124,0,.72],[-.029,.28,.216,.012],[.028,.329,.212,.004],[.095,.27,.186,.003],[.141,.169,.128]],n)
  b.loft(skin,[[.421,.188,.153],[.488,.146,.143,0,.59],[.525,.112,.113,0,.68],[.566,.118,.118,-.004,.79],[.606,.146,.144,-.011,.74]],n)
  const hem=fan?.154:style===3?.118:sport?.036:style===4?.139:.006
  function folds(p,a,i){
    const f=i===2||i===4||i===5
    p[1]+=(i<7?.013:.002)*sin(2*a+.7*i)
    p[2]+=(f?.007:.002)*cos(4*a-i)
    p[0]+=(f?.008:.002)*sin(3*a+i)
  }
  const top=fan?white:coat
  b.loft(top,[
    [hem-.018,waist-.044,.218,.009,.62],[hem-.007,waist+.035,.258,.006,.77],
    [hem+.018,waist+.038,.263,.005,1.04],[hem+.027,waist+.019,.25,.005,.72],
    [hem+.05,waist+.035,.261,0,1.07],[hem+.079,waist,.245,0,.91],
    [hem+.13,waist+.006,.239,0,1.04],[.342,chest-.035,.273,-.012],
    [.39,chest,.276,-.012,1.04],[.395,chest+.005,.273,-.012,1,0,coat],[.435,chest+.02,.239,0,1,0,coat],
    [.465,chest+.008,.211,.005,1,0,coat],[.479,chest-.04,.19,.008,.98,0,coat],
    [.497,.217,.161,.004,.93,0,coat],[.514,.131,.128,.001,.78,0,coat],[.49,.08,.092,.006,.55,0,coat]
  ],n,.89,folds)
  const collar=sport?navy:elder?0x675048:fan?0xe55385:coat
  b.loft(collar,[[.484,.193,.181,-.008],[.498,.176,.158,-.007],[.505,.144,.131,-.004],[.499,.123,.116,-.004]],n,1,(p,a)=>p[1]-=.023*max(cos(a),0))
  if(female)b.loft(pants,[[-.027,.225,.17,.008],[.022,.351,.245,.001],[.044,.35,.243],[.089,.302,.224],[hem+.009,.262,.211],[hem+.023,.24,.18]],n,.9)
  if(near){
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
    if(sport&&style===1){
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
      for(const s of [-1,1]){
        b.cord(navy,.024,[[s*.139,.196,.096],[s*.166,.232,-.067],[s*.139,.415,-.112],[s*.12,.483,-.059],[s*.112,.498,.022],[s*.126,.416,.123]],8)
        b.cord(white,.008,[[s*.14,.37,-.133],[s*.14,.426,-.133]])
        b.cord(accent,.01,[[s*.043,.386,.234],[s*.023,.361,.235],[s*.043,.336,.235]])
      }
    }
    if(fan){
      b.cord(0x5d3d5b,.014,[[-.18,.461,-.056],[-.132,.418,-.115],[-.078,.382,-.149],[.013,.298,-.162],[.15,.201,-.145]])
      b.loft(accent,[[.122,.141,.064,-.163,1,.148],[.14,.187,.094,-.167,1,.148],[.219,.19,.092,-.17,1,.147],[.239,.132,.079,-.165,1,.145],[.237,.03,.051,-.164,1,.142]],12,.73)
      b.cord(white,.006,[[.093,.218,-.215],[.195,.218,-.215]])
    }
  }
  // A soft gradient along the armhole reads as cloth occlusion in sunlight.
  for(let i=0;i<b.pos.length;i+=3)if(b.pos[i+1]>.16&&b.pos[i+1]<.46&&abs(b.pos[i])>.12){
    const k=max(.62,1-4.3*(abs(b.pos[i])-.12))
    b.rgb[i]*=k;b.rgb[i+1]*=k;b.rgb[i+2]*=k
  }
}

function trousers(leg,shin,style,palette,street){
  const [skin,,coat,trousers,accent]=palette,near=shin.near,n=near?14:8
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
  })
  if(near&&style===1)upper.loft(white,[[-.138,.134,.14],[-.129,.14,.149]],n)
  fore.loft(skin,[[-.255,.055,.061,-.012],[-.211,.063,.069,-.004],...(long?[]:[[-.144,.076,.086],[-.088,.094,.108,.002],[-.044,.097,.111,.003],[.004,.092,.1,.004],[.024,.082,.091,.004]])],n)
  if(long||work){
    fore.loft(coat,[[cuff-.012,.084,.102],[cuff,.109,.119,.002],[cuff+.006,.109,.123,0,.83],[cuff+.025,.119,.135],[cuff+.039,.114,.132,0,.92],[.004,.117,.121,.001],[.032,.094,.109]],n)
  }
  if(near&&style===1&&!street&&!opposite){
    fore.loft(navy,[[-.212,.079,.084,-.004],[-.183,.084,.092,-.004]],n)
    fore.oval(ink,0,-.196,-.046,.021,.021,.008)
    fore.oval(teal,0,-.197,-.051,.013,.013,.004)
  }
  fore.loft(skin,[[-.32,.036,.063,-.015],[-.298,.051,.09,-.016],[-.265,.054,.093,-.012],[-.234,.054,.067,-.006]],n)
  if(near){
    for(let i=0;i<4;i++){
      const z=-.046+.021*i
      fore.oval(skin,0,-.326,z,.015,.033+.006*(1-abs(1-i)),.0115,0,.21-.045*i,0,7)
    }
    fore.oval(skin,opposite?-.014:.014,-.282,-.055,.015,.034,.015,0,.34,0,8)
  }else fore.oval(skin,0,-.312,-.014,.022,.038,.035)
}

export function figure(style,articulated=style===0||style===5,street=false){
  const key=style+(articulated?10:0)+(street?20:0)
  const palette=(street?sidewalk:styles)[style]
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
    local[5].userData.opposite=opposite.finish()
  }
  kits.set(key,local)
  return local
}
