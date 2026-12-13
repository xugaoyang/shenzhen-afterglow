// A single red-orange running kit with an open raglan collar and a reflective
// race number. Measurements live here, independent of the street encounter.
import * as T from 'three'
import {Part} from './citizens.js'
import {head,animateHead} from './runner-portrait.js'
const skin=0xf1ac79,chilli=0xff672b,brick=0xe65927,mesh=0x253748,deep=0x162435
const silver=0xe9edda,mint=0x6bf1da,ink=0x121b2b,cream=0xffdfae
const {abs,sin,cos,max,min,exp}=Math
const clamp=x=>max(0,min(1,x))
const ridge=x=>exp(-x*x)
const smooth=x=>x<0?0:x>1?1:x*x*(3-2*x)
const wrinkled=(p,a,i)=>{
  const roll=sin(2*a+.47*i)
  p[1]+=.004*roll
  p[2]+=.0027*cos(3*a-.4*i)
}

function torso(){
  const b=new Part(true)
  b.loft(mesh,[[-.056,.086,.16],[-.03,.294,.205],[.029,.342,.217],[.114,.25,.171]],24)
  // The upper neck narrows under the jaw and flares towards the clavicles.
  b.loft(skin,[
    [.438,.208,.154,.001,.47],[.477,.184,.149,.005,.82],
    [.497,.161,.142,.005,.9],[.507,.138,.137,.003,.97],
    [.518,.122,.127,0,.83],[.533,.11,.122,-.002,.69],
    [.549,.106,.118,-.004,.57],[.565,.109,.121,-.008,.48],[.605,.124,.121,-.015,.62]
  ],32,.99,(p,a,i)=>{
    const tendon=ridge((abs(sin(a))-.29-.069*i)/.157)
    p[2]-=(.0039*tendon+.002*ridge(sin(a)*4))*max(0,cos(a))
  })
  const rings=[
    [-.009,.246,.181,.007,.41],[.008,.357,.256,.006,.61],[.022,.372,.266,.005,.96],
    [.036,.374,.267,.007,1.06],[.044,.369,.268,.006,.9],[.055,.366,.26,.002,.8],
    [.079,.362,.248,.003,.73],[.113,.337,.241,0,.79],[.143,.327,.231,.001,.67],
    [.159,.329,.238,0,.71],[.167,.336,.249,0,1.11],[.176,.339,.25,.003,1.01],
    [.189,.318,.223,.004,.78],[.202,.318,.234,.003,1.08],[.211,.322,.237,.002,1.07],
    [.22,.321,.23,.002,.94],[.232,.326,.225,.002,.91],[.244,.334,.234,.002,1.03],
    [.259,.337,.236,.003,.99],[.271,.344,.23,.005,.955],[.281,.348,.233,.001,1],
    [.293,.36,.242,-.001,1.02],[.303,.366,.248,-.004,1.04],
    [.317,.375,.252,-.006,1.05],[.331,.379,.26,-.009,1.04],
    [.347,.384,.269,-.011,.94],[.363,.393,.274,-.011,1],[.381,.397,.279,-.011,1.08],
    [.402,.403,.274,-.01,1.08],[.422,.398,.253,-.005,.99],[.438,.394,.234,.001,1.04],
    [.451,.389,.223,.003,1.01],[.464,.362,.208,.004,1.02],[.477,.309,.192,.005,.98],
    [.489,.254,.168,.003,.91],[.496,.211,.153,.001,.78],[.503,.152,.137,0,.72],
    [.492,.101,.105,0,.5]
  ]
  // Knit folds pull diagonally out from the armpit and bunch over the belt.
  // Use a fine grid only across the shirt so the wear pattern follows the pose.
  const fabric=b.pos.length
  b.loft(chilli,rings,48,.905,(p,a,i)=>{
    const x=abs(p[0]),y=p[1],side=p[0]<0?-1:1
    const tension=ridge((y-.293)/.057)*smooth((x-.068)*10)
    const stretch=ridge((y-.221)/.072)
    const crease=.011*tension*sin(184*y-42*x+side)
    p[0]+=side*(.004*stretch*sin(y*146+side*1.3)+crease)*abs(sin(a))
    p[1]+=.0023*sin(2*a+.53*i)+.013*stretch*sin(2*a+.23*i)+.012*tension*sin(4*a)
    p[2]+=(.004*stretch*cos(3*a-.41*i)-crease)*cos(a)
    if(i>33)p[1]-=.019*max(0,cos(a))
  })
  for(let j=fabric;j<b.pos.length;j+=3){
    const x=abs(b.pos[j]),y=b.pos[j+1]
    const panel=smooth((x-.098-max(0,y-.226)*.33)*21)
    const underarm=ridge((x-.175)/.033)*ridge((y-.33)/.085)
    const seam=smooth((x+y-.536)*20)
    const zipper=ridge(x/.012)*smooth((y-.322)*29)
    const grain=.025*sin(j*1.03+sin(j*.84)*12)
    const k=1-.5*panel-.32*underarm-.247*seam-.27*zipper+grain
    b.rgb[j]*=k;b.rgb[j+1]*=k*(1-.28*panel);b.rgb[j+2]*=k
  }
  b.loft(mesh,[[.488,.202,.216,-.009],[.498,.19,.208,-.007],[.509,.164,.184,-.005],[.512,.138,.145,-.002],[.492,.106,.112]],30,1,(p,a)=>p[1]-=.025*max(0,cos(a)))
  b.cord(mesh,.008,Array.from({length:33},(_,i)=>{
    const a=i*Math.PI/16
    return [.096*sin(a),.489-.026*max(0,cos(a)),-.009-.108*cos(a)]
  }),8)
  for(const s of [-1,1]){
    b.cord(cream,.0027,[[s*.079,.482,-.074],[s*.094,.465,-.095],[s*.116,.436,-.104],[s*.134,.412,-.113],[s*.149,.388,-.115],[s*.157,.374,-.101,.03]])
    b.cord(mesh,.006,[[s*.141,.163,-.067],[s*.139,.22,-.071],[s*.148,.26,-.068],[s*.168,.308,-.078],[s*.185,.346,-.075,.38]])
    b.cord(0xff843d,.0021,[[s*.129,.229,-.079,.03],[s*.148,.253,-.07],[s*.16,.275,-.064,.05]])
  }
  b.cord(deep,.005,[[0,.471,-.121],[0,.447,-.116],[0,.432,-.126],[0,.404,-.15],[0,.384,-.155],[0,.355,-.153],[0,.34,-.147],[0,.32,-.137,.13]])
  b.oval(0x505f66,0,.423,-.142,.007,.007,.005)
  b.cord(silver,.0039,[[.001,.425,-.147],[-.001,.417,-.15],[-.006,.398,-.158,.52]])
  // Reflective mark on the left chest, and the Shenzhen area code.
  for(let j=0;j<3;j++)b.cord(silver,.004,[[.075+j*.011,.372,-.145+j*.004],[.088+j*.011,.393-.003*j,-.139+j*.005,.65]])
  const digits=[[0,1,2,3,4,5],[0,1,2],[0,5,6,2,3],[0,5,6,2,3]]
  const segments=[[0,0,1,0],[1,0,1,1],[1,1,1,2],[0,2,1,2],[0,1,0,2],[0,0,0,1],[0,1,1,1]]
  digits.forEach((row,d)=>{
    function digitPoint(u,v){
      const x=-.048-d*.019-u*.012
      return [x,.396-v*.013,-.155+1.305*x*x]
    }
    for(const line of row){
      const [x1,y1,x2,y2]=segments[line]
      b.cord(cream,.0019,[digitPoint(x1,y1),digitPoint(x2,y2)])
    }
  })
  // Contoured belt and a zip pocket offset slightly towards the left hip.
  b.loft(deep,[[.072,.342,.236],[.078,.38,.272],[.087,.385,.284],[.139,.373,.286],[.151,.363,.28],[.16,.32,.235]],36,.94,(p,a)=>p[1]+=.013*sin(a))
  b.loft(mesh,[[.058,.134,.072,-.123],[.067,.201,.091,-.133],[.092,.246,.109,-.136],[.144,.229,.098,-.128],[.156,.167,.077,-.122],[.157,.063,.046,-.118]],22,.74,(p,a)=>{p[1]+=.16*p[0];p[0]+=.017})
  b.cord(ink,.007,[[-.089,.102,-.167],[-.051,.105,-.184],[.007,.117,-.19],[.077,.128,-.183],[.115,.133,-.168]])
  b.cord(mint,.003,[[-.085,.104,-.17],[-.052,.107,-.187],[.007,.119,-.195],[.077,.13,-.19],[.114,.135,-.17]])
  b.cord(silver,.005,[[.076,.131,-.194],[.07,.098,-.194]])
  return b.finish()
}

function limb(parent,side,make){
  const sleeve=new Part(true),arm=new Part(true),palm=new Part(true)
  const sleeveRings=[
    [-.143,.119,.13,0,.68],[-.134,.13,.146,0,.76],[-.124,.132,.147,0,1.04],
    [-.119,.128,.145,0,.86],[-.111,.125,.146,0,.97],[-.098,.132,.151,.002,1.06],
    [-.089,.13,.148,0,.94],[-.074,.129,.15,.002,1],[-.057,.134,.157,.006],
    [-.039,.138,.159,.005],[-.019,.132,.157,.004],[-.003,.133,.152,.002],
    [.012,.122,.143,.002],[.026,.112,.138,.003],[.038,.091,.134,.003],
    [.05,.077,.106,.003],[.059,.057,.076,.003],[.064,.036,.04,.003]
  ]
  sleeve.loft(brick,sleeveRings,24,.98,(p,a,i)=>{
    const slope=smooth((p[1]+.049)/.143)
    p[0]-=side*(.091*slope+.005)
    if(i>2&&i<11)wrinkled(p,a,i)
    if(i>9)p[1]-=.003*abs(sin(a))
  })
  sleeve.loft(mesh,[[-.149,.121,.137],[-.144,.137,.151],[-.127,.14,.155],[-.119,.138,.153]],24,1,p=>p[0]-=.005*side)
  sleeve.loft(silver,[[-.14,.14,.155],[-.136,.142,.156]],24,1,p=>p[0]-=.005*side)
  const shoulder=make(parent,sleeve.finish(),.19*side,.431,-.012)
  const elbow=new T.Group();elbow.position.y=-.274;shoulder.add(elbow)
  arm.loft(skin,[
    [-.511,.052,.055,-.004],[-.486,.06,.066,-.002],[-.454,.066,.076],
    [-.414,.078,.089],[-.373,.094,.106,.003],[-.339,.101,.111,.005],
    [-.314,.096,.105,.007],[-.296,.095,.101,.008],[-.275,.096,.097,.009,.94],
    [-.254,.098,.103,.008],[-.233,.103,.111],[-.197,.115,.119],
    [-.169,.114,.123,0,.97],[-.142,.113,.119,0,.77],[-.101,.101,.103,0,.59]
  ],18)
  const geo=arm.finish()
  make(shoulder,geo,0,0,0).frustumCulled=false
  if(side<0){
    const watch=new Part(true)
    watch.loft(ink,[[-.214,.068,.074],[-.183,.073,.082]],18)
    watch.oval(deep,0,-.198,-.04,.024,.024,.008)
    watch.oval(mint,0,-.198,-.047,.014,.014,.002)
    make(elbow,watch.finish(),0,0,0)
  }
  palm.loft(skin,[[-.094,.059,.028,0,.87],[-.081,.081,.042],[-.067,.089,.046],[-.046,.086,.052],[-.027,.072,.055],[-.004,.059,.056],[.012,.047,.045]],18)
  const fingers=[]
  for(let i=0;i<4;i++){
    const x=side*(i-1.5)*.0195
    const length=[.054,.062,.055,.043][i]
    const r=[.0106,.0109,.01,.0092][i],dy=-.078-length*.86
    const first=palm.pos.length
    palm.cord(skin,r,[
      [x,-.063,.002,.96],[x,-.082,-.001,1.02],[x,dy+.016,-.008,.92],
      [x*.976,dy+.009,-.013],[x*.957,dy+.003,-.024,.85],
      [x*.93,dy,-.036,.84],[x*.9,dy+.001,-.045,.72],[x*.9,dy+.004,-.048,.09]
    ],10)
    palm.oval(0xe7a17f,x*.932,dy-.007,-.036,r*.54,.0016,.007,0,0,0,7)
    fingers.push([first,palm.pos.length,i])
  }
  palm.cord(skin,.016,[[-side*.022,-.03,.004],[-side*.039,-.044,-.014],[-side*.05,-.061,-.031,.77],[-side*.052,-.073,-.045,.71],[-side*.047,-.086,-.056,.55],[-side*.045,-.089,-.06,.11]],10)
  const hand=make(elbow,palm.finish(),0,-.223,-.004)
  const pos=geo.attributes.position,normal=geo.attributes.normal
  const ref=pos.array.slice(),dir=normal.array.slice()
  const v=new T.Vector3(),q=new T.Quaternion()
  const phalanges=hand.geometry.attributes.position,open=phalanges.array.slice()
  const cap=shoulder.geometry.attributes.position,capNormals=shoulder.geometry.attributes.normal
  const relaxed=cap.array.slice(),restNormals=capNormals.array.slice()
  const inverse=new T.Quaternion()
  const pinned=[]
  for(let j=0;j<relaxed.length;j+=3){
    const weight=smooth((relaxed[j+1]+.061)/.12)*smooth((.065-side*relaxed[j])/.127)
    if(weight)pinned.push({j,weight})
  }
  let previous=-1
  function bend(grip=0){
    if(grip!==previous){
      // The fingers relax at rest and wrap towards the case on contact.
      for(const [from,to,i] of fingers)for(let j=from;j<to;j+=3){
        const flex=smooth((-.074-open[j+1])/.046)
        const fold=flex*(1-grip)
        phalanges.array[j]=open[j]*(1+.163*fold)
        phalanges.array[j+1]=open[j+1]+fold*(.004*i-.009)
        phalanges.array[j+2]=open[j+2]+fold*(.026-.002*i)-grip*flex*.006
      }
      phalanges.needsUpdate=true;previous=grip
    }
    // Pin the raglan panel to the clavicle while the cuff follows the arm.
    // Blend in object space so both renderers and the sun atlas see the pose.
    inverse.copy(shoulder.quaternion).invert()
    for(const {j,weight} of pinned){
      q.identity().slerp(inverse,weight)
      v.fromArray(relaxed,j).applyQuaternion(q).toArray(cap.array,j)
      v.fromArray(restNormals,j).applyQuaternion(q).toArray(capNormals.array,j)
    }
    cap.needsUpdate=capNormals.needsUpdate=true
    for(let i=0;i<pos.count;i++){
      const j=i*3,k=clamp((-.219-ref[j+1])/.11)
      if(i%18===0)q.identity().slerp(elbow.quaternion,k*k*(3-2*k))
      v.fromArray(ref,j).sub(elbow.position).applyQuaternion(q).add(elbow.position).toArray(pos.array,j)
      v.fromArray(dir,j).applyQuaternion(q).toArray(normal.array,j)
    }
    normal.needsUpdate=pos.needsUpdate=true
  }
  return {shoulder,elbow,hand,bend}
}
export const runnerLook={head,animateHead,torso,limb}
