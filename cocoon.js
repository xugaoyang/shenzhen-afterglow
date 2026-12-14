import {weatherTint} from './daylight.js'
// An offset oval oculus, an arched south portal and a perforated aluminium
// envelope. Diameters are compressed to the same street grid as the missions.
import * as T from 'three'
const {cos,sin,PI,abs,pow,sqrt,max,min}=Math
const smooth=T.MathUtils.smoothstep
const tau=PI*2
const mix=(a,b,k)=>a.map((x,i)=>x+(b[i]-x)*k)
const offset=(p,dy)=>[p[0],p[1]+dy,p[2]]
function perimeter(a){
 const s=sin(a),c=cos(a)
 const z=43*c*(1+.16*s*s)
 const waist=1-.20*Math.exp(-(((z+10)/13)**2))
 const x=30.6*s*(1+.06*c+.34*c*c)*waist
 const south=c>0?max(0,1-(x/18.4)**2):0
 const east=s>0?max(0,1-(z/23.2)**2):0
 const h=.62+8.7*pow(south,.56)+6.1*pow(east,.65)+1.1*s*s+.52*(1-c)
 return [x,h,z]
}
function shell(a,v){
 const [x,y,z]=perimeter(a)
 // The higher rim is over the main bowl; the other end tapers down.
 const b=cos(v*PI/2),r=sin(v*PI/2),s=sin(a),c=cos(a)
 const xx=b*x+(1-b)*(s*17.2)
 const zz=b*z+(1-b)*(12.4+c*16.3)
 const crown=12.8+.82*c-2.9*s*s-1.35*Math.exp(-(((zz+9)/13)**2))
 const lift=2.1*max(0,-c)*sin(v*PI)
 return [-60+xx,y*(1-r)+r*crown+lift,-120+zz]
}
function fascia(root){
 if(typeof document==='undefined')return
 const canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=128
 const c=canvas.getContext('2d')
 const g=c.createLinearGradient(0,0,0,128)
 g.addColorStop(0,'#fffdf4');g.addColorStop(.23,'#dfe4ea');g.addColorStop(1,'#b5c4d7')
 c.fillStyle=g;c.fillRect(0,0,2048,128)
 for(let i=0;i<2048;i+=128){
   c.fillStyle='#4962823b';c.fillRect(i,0,1,128)
   c.fillStyle='#ffffffd6';c.fillRect(i+1,0,2,128)
 }
 c.fillStyle='#163059';c.textAlign='center';c.textBaseline='middle'
 c.font='bold 72px "PingFang SC","Noto Sans CJK SC",sans-serif'
 c.fillText('深 圳 湾 体 育 中 心',548,69,900)
 c.font='700 52px Arial,sans-serif';c.fillText('SHENZHEN BAY SPORTS CENTER',1456,68,960)
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const pos=[],uv=[],idx=[]
 for(let j=0;j<=60;j++){
   const a=(j/60-.5)*.81
   const p=shell(a,0)
   for(const k of [0,1]){
     pos.push(p[0],p[1]+.01-1.58*k,p[2]+.14)
     uv.push(j/60,1-k)
   }
   const n=j*2
   if(j)idx.push(n-2,n-1,n,n-1,n+1,n)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(idx)
 const name=new T.Mesh(geo,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}))
 name.name='South portal • folded fascia'
 root.add(name)
}

export function buildCocoon(scene,solids,batch,sign){
 const hall=new T.Group()
 hall.name='春茧'
 const screen=batch(),glass=batch(),steel=batch(),led=batch(),trim=batch()
 const columns=76, courses=8, da=tau/columns, dv=.5/courses
 const night=0xffe6b9
 function mullion(a,h,scale=1){
   const [x,,z]=perimeter(a)
   return [-60+x*scale,h,-120+z*scale]
 }
 function aperture(p,dy){
   const k=.978
   return [-60+(p[0]+60)*k,p[1]-dy,-110+(p[2]+110)*k]
 }
 const light=new T.Color(0xf6f6f2),shade=new T.Color(0x9eafc1),steelTint=new T.Color()
 // Staggered diamond panels with deep jambs. Each edge matches its neighbour.
 for(let j=0;j<=2*courses;j++){
   const v=j*dv
   for(let i=0;i<columns;i++){
     const a=(i+(j%2)*.5)*da
     const center=shell(a,v)
     const pts=[shell(a-da/2,v),shell(a,max(0,v-dv)),shell(a+da/2,v),shell(a,min(1,v+dv))]
     const open=.91*(1-smooth(v,.24,.79))*(1-.84*smooth(perimeter(a)[1],4,8))
     const amount=.56+.36*sin(v*1.9)+.10*cos(2*a-.58)+.04*sin(i*1.276+j*3.5)
     const tone=steelTint.lerpColors(shade,light,min(1,amount))
     if(open<.09||!j||j===2*courses){
       screen.quad(...pts,tone)
     }else{
       const holes=pts.map(p=>mix(center,p,open))
       const inside=holes.map(p=>aperture(p,.205))
       for(let k=0;k<4;k++){
         const l=(k+1)%4
         screen.quad(pts[k],pts[l],holes[l],holes[k],tone)
         glass.quad(holes[k],holes[l],inside[l],inside[k],k<2?0x607386:0xacc0d5,0x233654)
       }
     }
     if(j<2*courses){
       const under=(u,w)=>aperture(shell(u,w),.52)
       glass.quad(under(a,v),under(a+da,v),under(a+da,v+dv),under(a,v+dv),
         j%4?0x254660:0x162c49,j%4?0x466378:0x8e9ab9)
     }
   }
 }
 for(let i=0;i<columns;i++){
   const a=da*i,b=a+da
   const p=shell(a,0),q=shell(b,0),ap=shell(a,1),aq=shell(b,1)
   const up=p[1]-.11,uq=q[1]-.11
   const low=mullion(a,.27,.89),low2=mullion(b,.27,.89)
   const top=mullion(a,up,.89),top2=mullion(b,uq,.89)
   glass.quad(p,q,top2,top,0x687788,0x1e2a3e)
   glass.quad(low,low2,top2,top,0x5b899b,0x102337)
   glass.quad(mullion(a,.08,1.025),mullion(b,.08,1.025),low2,low,0xb0b1b5,0x3a4e60)
   steel.strut(low,top,.078,0x8196a8)
   const dp=mullion(a,.2,.975)
   if(i%2===0&&up>1.2&&!(cos(a)>.9||sin(a)>.92))steel.strut(dp,p,.14,0xced9e0,.28)
   if(up>2&&cos(a)<.92){
     const band=mullion(a,up*.63,.905),band2=mullion(b,uq*.63,.905)
     led.strut(band,band2,.042,night)
     steel.strut(mullion(a,.23,.902),mullion(a,up,.902),.048,0xdeddda)
   }
   trim.strut(p,q,.13,0xeff6fd)
   led.strut(offset(p,-.13),offset(q,-.13),.042,0xffdda9)
   const under=offset(ap,-.39),underQ=offset(aq,-.39)
   trim.quad(ap,aq,underQ,under,0xc0cfe2,0x63768b)
   glass.quad(under,underQ,offset(underQ,-9),offset(under,-9),0x0e2c41,0x168988)
 }
 // The sheltered entrance and glass doors under the south arch.
 for(let side of [-1,1]){
   const y=perimeter(side*.405)[1]
   steel.block(-60+15.75*side,.13,-80.6,.75,y-.18,1.75,0x96a9b9,0xf6f6f4)
   led.block(-60+15.75*side,.17,-79.7,.12,y-.65,.045,night)
   steel.block(-26.62,.075,-120+side*9,.3,4.3,.3,0x83919f)
   solids.push({x:-26.62,z:-120+side*9,w:.32,d:.32})
 }
 for(let i=0;i<6;i++){
   const z=-76.3-i*.42
   steel.block(-60,.08,z,29-i*.5,.064*(i+1),.52,0x778798,0xc2cbd5)
   if(i%2===0)led.block(-60,.11+.064*i,z+.266,28-i*.5,.02,.013,0xffdfaf)
 }
 function doors(x,z,n,east){
   const place=(u,y,v,w,h,d,col,s=glass,t=col)=>{
     if(east)s.block(x+v,y,z+u,d,h,w,col,t)
     else s.block(x+u,y,z+v,w,h,d,col,t)
   }
   const len=n*1.72
   // Recess the inner lobby behind the pulled-open centre doors.
   place(0,.12,-1.53,len+1,4.3,.15,0x101e31)
   place(0,.22,-.7,len,.15,1.63,0x9eabae,steel)
   for(const side of [-1,1])place(side*len*.5,.23,-.73,.18,3.63,1.58,0x32465a)
   for(let k=-3;k<=3;k++){
     place(k*1.14,.34,-1.39,.98,2.8,.065,0x562f28,glass,0xffb16e)
     place(k*1.14,2.93,-1.21,.79,.095,.08,night,led)
     place(k*1.14,.38,-.62,.073,1.12,.16,0x607484,steel)
     place(k*1.14,1.48,-.62,.19,.069,.21,0x76ffd8,led)
   }
   for(let i=0;i<n;i++){
     const u=(i+.5-n*.5)*1.72
     if(abs(u)<1.8)continue
     place(u,.38,.05,1.68,3.38,.057,0x698899,glass,0x1b344b)
     place(u,2.76,.104,1.65,.115,.018,0x95bfd1)
     place(u,2.25,.104,1.65,.041,.018,0x79a5b8)
     place(u-.83,.37,.12,.061,3.4,.108,0xadc0ca,steel)
     place(u,1.45,.128,1.66,.083,.024,0xe3f3ff)
     place(u+(i%2?-.67:.67),1.05,.175,.056,.81,.095,0xd6dfe3,steel)
     place(u,3.74,.18,1.63,.06,.09,night,led)
   }
   place(0,3.91,.79,len+.58,.28,1.92,0x9fb2c7,steel)
 }
 doors(-60,-81.36,13,false)
 doors(-28.8,-120,10,true)
 for(const side of [-1,1]){
   // Striped planter seats and low bollards along the stepped forecourt.
   for(let i=0;i<5;i++){
     const x=-60+side*(3.4+i*2.28)
     steel.block(x,.09,-75.28,.18,.72,.18,0x2a3642)
     led.block(x,.72,-75.28,.187,.056,.187,night)
   }
   steel.block(-60+side*15.4,.08,-79.3,1.18,.26,6.34,0x798899)
   for(let j=0;j<7;j++)
     steel.block(-60+side*15.4,.35,-81.9+j*.85,1.22,.09,.82,0xc49067)
 }
 for(let i=-1;i<=1;i++){
   const x=-60+i*7.2
   glass.block(x,4.22,-81.13,4.2,.62,.1,0x102b42)
   led.block(x,4.25,-81.06,3.89,.08,.035,night)
   for(let j=-1;j<=1;j++)led.block(x+j*.61,4.48,-81.06,.45,.1,.04,0x5eebcc)
 }
 // The east lobby sits behind the existing animated concert stage.
 steel.block(-28.1,3.93,-120,5.6,.31,20.6,0x8da4ba)
 led.block(-28.1,3.81,-120,5.63,.105,20.62,night)
 glass.block(-26.4,4.24,-120,.32,3.01,18.92,0x3a4d60)
 sign(hall,-26.15,5.78,-120,PI/2,18.8,'深 圳 湾 体 育 中 心','SHENZHEN  BAY  SPORTS  CENTER')
 fascia(hall)
 // Conservative collision strips follow the pinched waist of the building.
 for(let i=0;i<22;i++){
   const z=(i+.5)*86/22-43
   let lo=0,hi=PI
   for(let j=0;j<14;j++){
     const a=(lo+hi)*.5
     if(perimeter(a)[2]>z)lo=a
     else hi=a
   }
   const width=perimeter(lo)[0]
   solids.push({x:-60,z:-120+z,w:2*width+.18,d:86/22,blocksCamera:true})
 }
 const aluminium=screen.mesh('Spring Cocoon • lattice',true)
 aluminium.material.dispose()
 aluminium.material=new T.MeshStandardMaterial({roughness:.39,metalness:.18,side:T.DoubleSide,vertexColors:true})
 const vitrage=weatherTint(glass.mesh('Spring Cocoon • glass'),0xebfaff,0x8793e8,0x828eb8)
 hall.add(vitrage,aluminium,steel.mesh('Structural steel',true),trim.mesh('Bowl rim',true),led.mesh('Concourse • wash'))
 scene.add(hall)
 return camera=>{
   if(!camera)return
   hall.visible=Math.hypot(camera.position.x+60,camera.position.z+120)<350
 }
}
