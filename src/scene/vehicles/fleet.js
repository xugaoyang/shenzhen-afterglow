import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {makeCar} from './car.js'
import {passengerPlaces} from '../../domain/passenger.js'
import {installCabin} from './passenger.js'

const stock=[0xff5425,0x18ceb0,0xebb657]
const {PI,cos,sin,abs,max,sqrt}=Math
const {lerp,smoothstep}=T.MathUtils
const sides=[-1,1]
const vec=p=>new T.Vector3(...p)
const samples=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))

// Body, door and wheels each batch their rigid parts by finish.
function coachwork(){
 const batches=new Map()
 function add(mat,geo){
  if(!batches.has(mat))batches.set(mat,{position:[],normal:[],uv:[],index:[]})
  const b=batches.get(mat),offset=b.position.length/3,n=geo.attributes.position.count
  for(const key of ['position','normal','uv']) {
   const data=geo.attributes[key]?.array
   if(data) for(const v of data)b[key].push(v)
   else for(let i=0;i<n*2;i++)b.uv.push(0)
  }
  if(geo.index) for(const i of geo.index.array)b.index.push(offset+i)
  else for(let i=0;i<n;i++)b.index.push(offset+i)
  geo.dispose()
 }
 function finish(group){
  for(const [mat,b] of batches){
   const geo=new T.BufferGeometry()
   for(const key of ['position','normal','uv'])geo.setAttribute(key,new T.Float32BufferAttribute(b[key],key==='uv'?2:3))
   geo.setIndex(b.index)
   group.add(new T.Mesh(geo,mat))
  }
  batches.clear()
 }
 function box(m,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0){
  const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
  add(m,g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z))
 }
 function pipe(m,r,points,n=points.length){
  add(m,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vec)),max(3,n),r,6,false))
 }
 function disc(m,x,y,z,r,d,axis=0,n=24){
  const g=new T.CylinderGeometry(r,r,d,n)
  if(axis===1)g.rotateZ(PI/2)
  else g.rotateX(PI/2)
  add(m,g.translate(x,y,z))
 }
 function ring(m,x,y,z,r,t,side=false){
  const g=new T.TorusGeometry(r,t,6,28)
  if(side)g.rotateY(PI/2)
  add(m,g.translate(x,y,z))
 }
 function patch(m,nu,nv,point){
  const p=[],index=[],uv=[]
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
   p.push(...point(i/nu,j/nv))
   if(m.map)uv.push(i/nu,j/nv)
   if(i&&j){
    const k=j*(nu+1)+i
    index.push(k-nu-2,k-nu-1,k,k-nu-2,k,k-1)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  if(m.map)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals();add(m,g)
 }
 return {box,pipe,disc,ring,patch,finish}
}
function plate(text){
 const c=document.createElement('canvas');c.width=640;c.height=206
 const ctx=c.getContext('2d')
 ctx.fillStyle='#1037aa';ctx.fillRect(0,0,640,206)
 ctx.strokeStyle='#ecf1ff';ctx.lineWidth=5;ctx.strokeRect(8,8,624,190)
 ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.font='bold 134px Arial,"PingFang SC","Noto Sans CJK SC",sans-serif'
 ;[...text].forEach((ch,i)=>ctx.fillText(ch,[67,151,203,262,339,419,497,579][i],115,74))
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 return new T.MeshBasicMaterial({map,side:T.DoubleSide})
}

function buildTourer(suv){
 const {box,pipe,disc,ring,patch,finish}=coachwork()
 const car=new T.Group()
 // Placeholder finishes keep the template independent of either scene's
 // lighting uniforms, which are supplied when the live vehicle is created.
 const paint=new T.MeshPhongMaterial(),glass=new T.MeshPhongMaterial()
 const metal=(color,specular=0x454548)=>new T.MeshPhongMaterial({color,specular,side:T.DoubleSide})
 const lamp=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide})
 const black=metal(0x141722),rubber=metal(0x171820,0x151518),dark=lamp(0x090b12)
 const graphite=metal(0x424853),chrome=metal(0xc5ced2,0xeeeeee),cream=metal(0xfff2d7)
 const roof=suv?black:cream,accent=suv?metal(0xff6a23):cream
 const stop=lamp(0xff1b3c),core=lamp(0xff8477),white=lamp(0xfaffff),gold=lamp(0xffac27)
 const alloy=suv?metal(0x999da8):metal(0xe3b061),plateMat=plate(suv?'粤B·YX821':'粤B·MS226')
 // Half length, half width, axle station, tyre radius and body belt height.
 const [L,W,A,R,H,sill]=suv?[2.104,.934,1.355,.404,1.145,.264]:[1.902,.858,1.207,.329,.928,.159]
 const cr=suv ? .112:.199, arch=R+.048
 const corner=z=>cr-sqrt(max(0,cr*cr-max(0,abs(z)-L+cr)**2))
 const hood=z=>H-(suv ? .037:.132)*smoothstep(-z,1,L)-.02*smoothstep(z,1.47,L)
 const bottom=z=>{
  const d=abs(abs(z)-A)
  return d<=arch ? R+sqrt(arch*arch-d*d):lerp(R,sill,smoothstep(d,arch,arch+.034))
 }
 const sideX=(z,y)=>W-corner(z)-.041*smoothstep(y,hood(z)-.092,hood(z))
  -.033*smoothstep(-y,-sill-.2,-sill)+.013*sin((y-sill)*PI/(H-sill))
 const side=(s,z,y,out=0)=>[s*(sideX(z,y)+out),y,z]
 const deck=(z,t,dy=0)=>[t*sideX(z,hood(z)),hood(z)+(1-t*t)*(suv ? .021:.046)+dy,z]
 const zs=samples(84,u=>lerp(-L,L,u))
 for(const s of sides){
  for(let n=1;n<10;n++)zs.push(s*(L-cr*(1-cos(n*.05*PI))))
  for(const q of sides){
   for(let n=0;n<=15;n++)zs.push(s*A+q*arch*sin(n*PI/30))
   zs.push(s*A+q*(arch+.034))
  }
 }
 const {hingeZ,handleZ}=passengerPlaces[suv?2:1],doorEnd=suv ? .072:.495
 const grid=[...new Set([...zs,hingeZ,doorEnd])].sort((a,b)=>a-b)
 const station=u=>grid[Math.round(u*(grid.length-1))]
 // Omit the belt-height solid deck through the passenger compartment.
 // Use the same sampled stations on the cut and the corresponding panel.
 const forward=grid.filter(z=>z<=hingeZ),aft=grid.filter(z=>z>=doorEnd)
 const opening=grid.filter(z=>z>=hingeZ&&z<=doorEnd)
 const sampleZ=(list,u)=>list[Math.round(u*(list.length-1))]
 for(const list of [forward,aft]){
  patch(paint,list.length-1,12,(u,v)=>deck(sampleZ(list,u),2*v-1))
 }
 function flank(s,list,open=false){
  patch(paint,list.length-1,11,(u,v)=>{
   const z=sampleZ(list,u)
   return side(s,z,lerp(open?sill+.103:bottom(z),hood(z),v))
  })
 }
 box(dark,0,sill+.048,0,1.34,.114,L*2-.10)
 for(const s of sides){
  if(s<0)flank(s,grid)
  else{
   flank(s,forward)
   flank(s,aft)
   patch(paint,12,1,(u,v)=>side(1,lerp(hingeZ,doorEnd,u),sill+.103*v))
  }
  patch(dark,grid.length-1,1,(u,v)=>{
   const z=station(u),y=bottom(z)
   return [s*lerp(sideX(z,y),.633,v),y,z]
  })
  patch(paint,20,11,(u,v)=>{
   const y=lerp(sill,hood(s*L),v)
   return [(2*u-1)*sideX(s*L,y),y,s*L]
  })
  patch(paint,20,1,(u,v)=>[deck(s*L,2*u-1)[0],lerp(hood(s*L),deck(s*L,2*u-1)[1],v),s*L])
  // Wheel eyebrows and return lips. Tall overfenders on the utility body.
  for(const q of sides){
   patch(dark,22,1,(u,v)=>{
    const a=PI*u
    return [s*.644,lerp(sill,R+(arch+.009)*sin(a),v),q*A+(arch+.009)*cos(a)]
   })
   const fender=(u,v)=>{
    const a=PI*u,r=arch+v*(suv ? .091:.046)
    const y=R+r*sin(a),z=q*A+r*cos(a)
    return side(s,z,y,(suv ? .071:.031)-v*v*(suv ? .062:.026))
   }
   patch(black,28,6,fender)
   patch(rubber,28,1,(u,v)=>{const p=fender(u,0);p[0]-=s*v*.111;return p})
   for(const i of [0,1]){
    const [x,y,z]=fender(i,.5)
    box(black,x,(sill+y)/2,z,suv ? .09:.05,y-sill+.027,suv ? .094:.055,.012)
   }
   if(suv) for(let i=1;i<8;i++){
    const [x,y,z]=fender(i/8,.51)
    disc(graphite,x,y,z,.014,.021,1,6)
   }
  }
  const extent=A-arch-.034
  box(black,s*(W+.007),sill+.03,0,suv ? .148:.082,.107,extent*2,.027)
  box(suv?graphite:chrome,s*(W+(suv ? .082:.048)),sill+.04,0,.022,.025,extent*1.89)
  if(suv)for(let n=-6;n<=6;n++)box(black,s*(W+.071),sill+.079,n*.116,.089,.012,.049)
 }

 // A common greenhouse with a different rake, glass area and roof contour.
 const [fw,rw,front,brow,back,lip,top]=suv?[.893,.799,-1.086,-.69,2.033,1.925,1.768]:
  [.789,.689,-1.029,-.427,1.804,1.509,1.389]
 // Dark parcel shelf and padded dash sit beneath the tinted windows.
 patch(black,16,9,(u,v)=>deck(lerp(doorEnd,back-.048,v),1.82*u-.91,.007))
 patch(black,16,3,(u,v)=>deck(lerp(front+.044,hingeZ,v),1.82*u-.91,.007))
 const vY=v=>lerp(H+.014,top,v),vX=v=>lerp(fw,rw,v)+.021*sin(v*PI)
 const edge=(e,v)=>e<0?lerp(front,brow,v):lerp(back,lip,v)
 const windowPoint=(s,u,v,dx=0)=>[s*(vX(v)+dx+.09*u*(1-u)),vY(v),lerp(edge(-1,v),edge(1,v),u)]
 const sidePane=(z,v,dx=0)=>windowPoint(1,(z-edge(-1,v))/(edge(1,v)-edge(-1,v)),v,dx)
 const paneFront=v=>lerp(hingeZ,brow+.125,v)
 const paneBack=v=>(suv ? .037:.47)-.087*v
 function sideTrim(z0,z1){
  pipe(black,.026,samples(9,u=>sidePane(lerp(z0,z1,u),0)))
  pipe(suv?black:chrome,.011,samples(10,u=>sidePane(lerp(z0,z1,u),0,.026)))
 }
 function characterLine(s,a,b){
  pipe(suv?graphite:chrome,.011,samples(16,u=>side(s,lerp(a,b,u),H-.097,.003)))
 }
 function handle(s,z){
  const [x,y]=side(s,z,H-.17,.019)
  box(black,x,y,z,.041,.057,.225,.019)
  box(suv?graphite:chrome,x+s*.021,y+.014,z+.001,.031,.032,.193,.013)
 }
 function mirror(s){
  const mz=suv?-.852:-.762,my=H+.126
  pipe(black,.032,[[s*(W-.082),H+.041,mz],[s*(W+.021),my-.022,mz],[s*(W+.096),my,mz]])
  box(black,s*(W+.095),my+.013,mz,.229,.146,.165,.061)
  box(roof,s*(W+.099),my+.038,mz-.016,.229,.121,.155,.052)
  box(chrome,s*(W+.096),my+.025,mz+.073,.182,.104,.027,.013)
 }
 for(const s of sides){
  // Slight crown across the windscreens catches the skyline reflection.
  patch(glass,22,9,(u,v)=>[(u*2-1)*vX(v),vY(v),edge(s,v)+s*.067*(1-(2*u-1)**2)])
  if(s<0)patch(glass,12,12,(u,v)=>windowPoint(s,u,v))
  else{
   patch(glass,3,12,(u,v)=>sidePane(lerp(edge(-1,v),paneFront(v),u),v))
   patch(glass,9,12,(u,v)=>sidePane(lerp(paneBack(v),edge(1,v),u),v))
  }
  for(const end of sides){
   const pillar=end<0 ? .037:suv ? .052:.082
   patch(paint,5,8,(u,v)=>windowPoint(s,end<0?pillar*u:1-pillar*u,v,.009))
   pipe(black,.015,samples(8,v=>windowPoint(s,end<0?pillar:1-pillar,v,.009)))
   pipe(paint,suv ? .041:.037,samples(9,v=>windowPoint(s,end<0?0:1,v)))
  }
  for(const z of suv?[.037,1.037]:[.47]){
   patch(black,2,8,(u,v)=>{
    const k=(z+(u-.5)*.119-.087*v-edge(-1,v))/(edge(1,v)-edge(-1,v))
    return windowPoint(s,k,v,.009)
   })
  }
  for(const v of [0,1]){
   if(s<0||v===1)pipe(black,.026,samples(9,u=>windowPoint(s,u,v)))
   pipe(black,.019,samples(16,u=>[(u*2-1)*vX(v),vY(v),edge(s,v)+s*.067*(1-(2*u-1)**2)]))
  }
  if(s<0){
   pipe(suv?black:chrome,.011,samples(10,u=>windowPoint(s,u,0,.026)))
   characterLine(s,-1.64,1.64)
   mirror(s)
  }else{
   sideTrim(front,hingeZ)
   sideTrim(doorEnd,back)
   characterLine(1,-1.64,hingeZ)
   characterLine(1,doorEnd,1.64)
  }
  const seams=suv?[hingeZ,doorEnd,.877]:[hingeZ,doorEnd]
  for(const [i,z] of seams.entries()){
   if(s>0&&i<2)continue
   pipe(dark,.005,samples(13,u=>side(s,z-(i ? .084:-.068)*u*u,lerp(H-.006,sill+.103,u),.004)))
   if(i)handle(s,z-.163)
  }
 }
 const roofZ=(brow+lip)/2,roofLength=lip-brow+.185
 box(roof,0,top+.038,roofZ,2*rw+.178,.148,roofLength,.074)
 if(suv){
  // Open expedition rack with raised runners, cross rails and lamps.
  for(const s of sides){
   for(const z of [-.292,.681,1.653]){
    box(black,s*.693,top+.179,z,.085,.151,.157,.022)
    box(black,s*.664,top+.302,z,.041,.066,.059,.011)
   }
   box(graphite,s*.693,top+.251,.68,.067,.081,2.22,.03)
   box(black,s*.661,top+.327,.682,.042,.047,2.095,.02)
   box(graphite,s*.416,top+.338,1.702,.234,.06,.091,.009)
  }
  for(let i=0;i<7;i++)box(graphite,0,top+.247,-.283+i*.319,1.395,.064,.089,.016)
  for(const z of [-.347,1.7])box(graphite,0,top+.302,z,1.361,.102,.085,.026)
  for(let i=-3;i<=3;i++)box(white,i*.165,top+.303,-.392,.138,.046,.015)
  for(const s of sides){
   box(black,s*.618,H+.009,-1.555,.189,.054,.454,.017,-.047)
   for(let j=0;j<7;j++)box(graphite,s*.618,H+.032+j*.002,-1.68+j*.043,.145,.011,.014)
   for(const z of [-.791,.124])for(const h of [.46,.935])
    box(graphite,s*(W+.02),h,z,.038,.057,.133,.012)
  }
 }else{
  // Twin pinstripes continue from bonnet to the high contrast roof.
  for(const offset of [-.21,.21]){
   box(paint,offset,top+.114,roofZ,.143,.005,roofLength-.146)
   patch(cream,14,2,(u,v)=>deck(lerp(-L,-.984,u),offset/.799+(v-.5)*.17,.004))
   patch(cream,2,2,(u,v)=>{
    const q=offset/.799+(u-.5)*.17
    const [x,y]=deck(-L,q)
    return [x,lerp(.669,y+.002,v),-L-.004]
   })
  }
  box(black,0,top+.037,lip+.125,1.472,.056,.265,.026,-.119)
  box(cream,0,top+.083,lip+.141,1.491,.052,.264,.024,-.116)
  pipe(black,.009,[[0,top+.113,1.232],[0,top+.306,1.417]])
 }
 box(stop,0,top-.027,lip+.096,.47,.026,.029,.009)
 // Rear glass heater wires and parked wiper.
 for(let i=1;i<=6;i++){
  const v=.126*i
  pipe(graphite,.0019,samples(12,u=>[(2*u-1)*vX(v)*.934,vY(v),edge(1,v)+.069-.059*(2*u-1)**2]))
 }
 pipe(black,.014,[[0,H+.07,back+.065],[-.217,H+.112,back+.045],[-.536,H+.143,back+.008]])

 const plateY=suv ? .454:.526
 for(const e of sides){
  // Leading and trailing bumpers and individual local number plates.
  const y=e===1?plateY:suv ? .456:.344
  const z=e*(L+(suv ? .106:e>0 ? .035:.073))
  box(black,0,y,z,.491,.173,.043,.016)
  if(!suv&&e>0)box(black,0,y,z-.026,.48,.165,.032,.012)
  patch(plateMat,1,1,(u,v)=>[(u-.5)*.458*e,y+.145*(v-.5),z+e*.023])
  if(suv){
   box(black,0,.427,e*(L-.015),1.824,.247,.214,.064)
   box(graphite,0,.343,e*(L+.088),1.044,.133,.074,.028)
   for(const s of sides){
    box(black,s*.756,.45,e*(L+.034),.342,.253,.156,.044)
    box(e===1?stop:white,s*.739,.483,e*(L+.115),.164,.043,.025,.011)
    box(accent,s*.585,.336,e*(L+.096),.116,.092,.098,.022)
    box(dark,s*.582,.338,e*(L+.147),.069,.047,.009)
   }
  }else{
   box(black,0,.246,e*(L-.011),1.611,.177,.167,.073)
   box(graphite,0,.201,e*(L+.053),1.029,.096,.071,.024)
   box(cream,0,.333,e*(L+.021),1.423,.037,.067,.018)
   for(const s of sides){
    box(e===1?stop:gold,s*.632,.282,e*(L+.077),.147,.032,.021,.009)
    disc(chrome,s*.482,.205,e*(L+.091),.064,.098)
    disc(e===1?dark:white,s*.482,.206,e*(L+.142),.051,.007)
   }
  }
 }
 if(suv){
  // Upright split grille and a pair of angular brackets on each tail lamp.
  box(black,0,.826,-L-.021,1.477,.46,.058,.029)
  for(let j=-5;j<=5;j++)box(graphite,.087*j,.848,-L-.058,.046,.309,.028,.011)
  for(const s of sides){
   const x=.633*s
   box(dark,x,.847,-L-.056,.313,.323,.061,.026)
   ring(white,x,.851,-L-.094,.117,.019)
   box(white,x,.851,-L-.118,.264,.024,.034)
   box(gold,x,.657,-L-.071,.243,.029,.035)
   box(black,s*.69,.834,L+.028,.234,.438,.081,.04)
   for(const y of [.755,.935]){
    box(stop,s*.69,y,L+.068,.175,.15,.033,.016)
    box(dark,s*.69,y,L+.086,.101,.085,.011)
    box(core,s*.69,y-.045,L+.091,.131,.011,.009)
   }
   box(white,s*.69,.648,L+.075,.114,.019,.021)
   box(graphite,s*.477,.748,L+.036,.132,.067,.059,.023)
   box(graphite,s*.477,1.152,L+.036,.132,.067,.059,.023)
  }
  box(black,0,.998,L+.084,.5,.711,.163,.061)
  for(const s of sides){
   pipe(dark,.006,[[s*.524,.539,L+.011],[s*.529,.85,L+.011],[s*.53,1.063,L+.011],[s*.563,1.104,L+.011]])
   for(let j=0;j<3;j++)box(graphite,s*(.348+j*.062),.35,L+.129,.042,.054,.004)
   box(graphite,s*.452,.261,L+.064,.203,.069,.103,.026)
   box(dark,s*.452,.262,L+.119,.167,.049,.009,.004)
  }
  box(white,-.18,.868,-L-.081,.15,.018,.023)
  box(white,.18,.868,-L-.081,.15,.018,.023)
 }else{
  // Round lamps with annular running lights and a floating central badge.
  box(black,0,.524,-L-.016,.979,.213,.077,.038)
  for(let j=0;j<4;j++)box(graphite,0,.46+j*.044,-L-.057,.887,.015,.023)
  for(const s of sides){
   const x=s*.578
   disc(black,x,.594,-L-.021,.151,.082)
   ring(chrome,x,.594,-L-.071,.143,.014)
   ring(white,x,.594,-L-.079,.108,.019)
   disc(white,x,.594,-L-.077,.046,.018)
   box(gold,x,.389,-L-.036,.153,.04,.044,.019)
   disc(black,x,.67,L+.005,.154,.082)
   ring(chrome,x,.67,L+.044,.144,.011)
   ring(stop,x,.67,L+.058,.105,.024)
   ring(core,x,.67,L+.077,.108,.008)
   disc(stop,x,.67,L+.058,.054,.018)
   box(white,x,.474,L+.023,.151,.038,.035,.013)
   box(chrome,x*.325,.723,L+.027,.38,.019,.025)
   pipe(dark,.004,[[s*.352,.411,L+.009],[s*.39,.457,L+.009],[s*.392,.725,L+.009],[s*.396,.838,L+.009],[s*.444,.881,L+.009]],9)
   for(const [y,h] of [[.441,.073],[.372,.018]]){
    patch(cream,8,2,(u,v)=>side(s,lerp(s>0?doorEnd:hingeZ,.787,u),y+h*(v-.5),.005))
   }
   for(let j=0;j<3;j++)box(graphite,s*(.245+j*.05),.186,L+.098,.014,.076,.034)
   pipe(chrome,.007,samples(12,u=>side(s,lerp(.62,1.466,u),.814,.005)))
  }
  box(black,0,.716,L+.032,.137,.069,.069,.012)
  box(black,0,.195,L+.097,.339,.047,.011,.005)
  for(let j=-3;j<=3;j++)box(graphite,j*.04,.2,L+.104,.013,.056,.021)
 }
 for(const s of sides){
  for(const e of sides){
   if(e>0&&suv)continue
   box(chrome,s*.035,e>0 ? .718:suv ? .866:.543,e*(L+.082),.082,.021,.021,0,0,0,s*.311)
  }
 }

 // Wheel meshes face +X. The fifth wheel sits flat against the rear door.
 finish(car)

 const leaf=new T.Group()
 flank(1,opening,true)
 patch(glass,7,12,(u,v)=>sidePane(lerp(paneFront(v),paneBack(v),u),v))
 pipe(black,.019,samples(9,v=>sidePane(paneFront(v),v)))
 pipe(black,.019,samples(9,u=>sidePane(lerp(paneFront(1),paneBack(1),u),1)))
 sideTrim(hingeZ,doorEnd)
 characterLine(1,hingeZ,doorEnd)
 for(const z of [hingeZ,doorEnd]){
  pipe(dark,.006,samples(13,u=>side(1,z,lerp(H-.006,sill+.103,u),.004)))
 }
 if(!suv)for(const [y,h] of [[.441,.073],[.372,.018]]){
  patch(cream,8,2,(u,v)=>side(1,lerp(hingeZ,doorEnd,u),y+h*(v-.5),.005))
 }
 handle(1,handleZ)
 mirror(1)
 finish(leaf)
 const wheel=new T.Group()
 disc(rubber,0,0,0,R,.197,1,36)
 for(const s of sides)ring(rubber,.092*s,0,0,R-.041,.042,true)
 if(suv)for(let i=0;i<33;i++){
  const a=2*PI*i/33
  box(rubber,0,(R-.01)*cos(a),(R-.01)*sin(a),.256,.032,.047,0,a,(i%2?1:-1)*.112)
 }
 disc(black,.131,0,0,R*.713,.023,1)
 disc(graphite,.145,0,0,R*.545,.015,1)
 ring(alloy,.149,0,0,R*.652,.018,true)
 const spokes=suv?6:9
 for(let i=0;i<spokes;i++){
  const a=2*PI*i/spokes
  box(suv?black:alloy,.157,.36*R*cos(a),.36*R*sin(a),.033,R*.599,suv ? .091:.036,0,a)
  if(suv)box(alloy,.176,.422*R*cos(a),.422*R*sin(a),.009,R*.369,.027,0,a)
  disc(chrome,.193,R*.15*cos(a),R*.15*sin(a),.01,.009,1,6)
 }
 disc(black,.174,0,0,R*.198,.033,1)
 disc(chrome,.194,0,0,R*.086,.016,1,10)
 finish(wheel)
 return {car,leaf,wheel,paint,glass,stop,core,W,A,L,R}
}

// The showroom and the outdoor world use the same static body and wheels.
// Only moving parts, reflections and brake state belong to each scene.
const templates=[]
function makeTourer(id,finishes){
 const suv=id===2
 const template=templates[id]??=buildTourer(suv)
 const {wheel,W,A,L,R}=template
 const {paint,glass,shadow,flame}=finishes
 const car=template.car.clone(),stop=template.stop.clone(),core=template.core.clone()
 const leaf=template.leaf.clone()
 for(const mesh of [...car.children,...leaf.children]){
  if(mesh.material===template.paint)mesh.material=paint
  if(mesh.material===template.glass)mesh.material=glass
  if(mesh.material===template.stop)mesh.material=stop
  if(mesh.material===template.core)mesh.material=core
 }
 installCabin(car,id,leaf)
 const pivots=[]
 for(const s of sides)for(const end of sides){
  const pivot=new T.Group(),rim=wheel.clone()
  pivot.position.set(s*(W-.116),R,end*A)
  if(s<0)rim.rotation.y=PI
  pivot.add(rim);car.add(pivot);pivots.push({pivot,rim,end})
 }
 if(suv){
  const spare=wheel.clone()
  spare.position.set(0,1.023,L+.162);spare.rotation.y=-PI/2;car.add(spare)
 }
 if(shadow){
  const shade=shadow.clone()
  shade.scale.set(suv?1.06:.938,L/2.23,1); car.add(shade)
 }
 let glow
 if(flame){
  glow=flame.material.clone()
  glow.color.setHex(0xff142d);glow.opacity=.54
  for(const s of sides){
   const point=new T.Mesh(new T.PlaneGeometry(suv ? .424:.523,suv ? .705:.519),glow)
   point.position.set(s*(suv ? .69:.578),suv ? .862:.67,L+.109)
   car.add(point)
  }
 }
 const jets=new T.Group()
 if(flame)for(const s of sides){
  const sprite=flame.clone()
  sprite.position.set(s*(suv ? .454:.482),0,.215)
  sprite.rotation.set(PI/2,0,0)
  jets.add(sprite)
  const crossed=sprite.clone()
  crossed.rotation.set(PI/2,0,PI/2,'ZXY')
  jets.add(crossed)
 }
 jets.position.set(0,suv ? .255:.206,L+.125);jets.visible=false;car.add(jets)
 let time=0
 car.userData.repaint=color=>paint.color.set(color)
 car.userData.update=(dt,speed,steer,braking,boost)=>{
  for(const {pivot,rim,end} of pivots){
   if(end<0)pivot.rotation.y=-steer*.352
   rim.rotation.x-=dt*speed/R
  }
  time+=dt
  if(glow)glow.opacity=braking?1.16:.54
  stop.color.setHex(braking?0xff7056:0xff1335)
  core.color.setHex(braking?0xffeed3:0xff9582)
  jets.visible=!!boost
  jets.scale.z=1+.283*sin(time*52)
 }
 return car
}

export function makeFleet(){
 const root=new T.Group(),gt=makeCar(stock[0]),cars=[gt]
 root.add(gt)
 // Use the GT's two clear-coat shaders for consistent reflections in both
 // renderers. A single live vehicle owns the selected paint at any time.
 const finishes=gt.userData.finishes()
 let current=0,color
 function repaint(next){
  color=next
  cars[current].userData.repaint(next??stock[current])
 }
 // Preparing a showroom or street vehicle must not switch the player's
 // current model or change the paint material shared by this fleet.
 const vehicleId=i=>i===1||i===2?i:0
 function prepare(i){
  const id=vehicleId(i)
  if(!cars[id]){
   cars[id]=makeTourer(id,finishes)
   cars[id].visible=false
   root.add(cars[id])
  }
  return cars[id]
 }
 function select(i){
  const next=prepare(i)
  cars[current].userData.passenger()
  cars[current].visible=false
  current=vehicleId(i)
  next.visible=true
  repaint(color)
 }
 root.userData={select,prepare,repaint,
   passenger:(open,seated,driving)=>cars[current].userData.passenger(open,seated,driving),
   update:(dt,speed,steer,braking,boost)=>cars[current].userData.update(dt,speed,steer,braking,boost)
 }
 return root
}
