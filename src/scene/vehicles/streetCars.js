import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {figure} from '../actors/citizens.js'
import {onRoad} from '../../domain/game.js'

const {PI,abs,cos,sin,sqrt,max}=Math
const {lerp,smoothstep}=T.MathUtils
const sides=[-1,1]
const rubber=0x151c26,ink=0x0c1422,slate=0x253448,chrome=0xb4c5cd,white=0xeff8ec
const sample=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))

// Geometry stays in body coordinates until a rigid assembly is sealed. All
// trim, upholstery and cabin parts within each assembly share a draw call.
function workshop(){
 const trim=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x454c56,shininess:36})
 trim.userData.smoothCPU=true
 const parts=new Map(),color=new T.Color()
 function add(finish,g){
  const colored=typeof finish==='number',mat=colored?trim:finish
  if(!parts.has(mat))parts.set(mat,{p:[],n:[],c:[],i:[]})
  const b=parts.get(mat),base=b.p.length/3,a=g.attributes
  b.p.push(...a.position.array)
  b.n.push(...a.normal.array)
  if(colored){
   color.setHex(finish)
   for(let i=0;i<a.position.count;i++)b.c.push(color.r,color.g,color.b)
  }
  if(g.index)for(const k of g.index.array)b.i.push(base+k)
  else for(let j=0;j<a.position.count;j++)b.i.push(base+j)
  g.dispose()
 }
 function seal(group,ox=0,oz=0){
  for(const [mat,b] of parts){
   const g=new T.BufferGeometry()
   for(const [key,v] of [['position',b.p],['normal',b.n],['color',b.c]]){
    if(v.length)g.setAttribute(key,new T.Float32BufferAttribute(v,3))
   }
   g.setIndex(b.i)
   if(ox||oz)g.translate(-ox,0,-oz)
   group.add(new T.Mesh(g,mat))
  }
  parts.clear()
 }
 function patch(m,cols,rows,point){
  const p=[],index=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   p.push(...point(i/cols,j/rows))
   if(i&&j){
    const k=j*(cols+1)+i
    index.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(index);g.computeVertexNormals();add(m,g)
 }
 function box(m,x,y,z,w,h,d,r=0,rx=0,ry=0){
  const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
  add(m,g.rotateX(rx).rotateY(ry).translate(x,y,z))
 }
 function line(m,r,pts){
  const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)))
  add(m,new T.TubeGeometry(path,max(3,pts.length-1),r,5,false))
 }
 return {box,patch,line,seal,add}
}

// Match the registration and roof light in life.js exactly as the car moves
// between instanced street traffic and the interactive level of detail.
function lettering(text,fg,bg){
 if(typeof document==='undefined')return new T.MeshBasicMaterial({color:bg})
 const sheet=document.createElement('canvas')
 sheet.width=512;sheet.height=128
 const pen=sheet.getContext('2d')
 pen.fillStyle=bg;pen.fillRect(0,0,512,128)
 pen.strokeStyle=fg;pen.lineWidth=3;pen.strokeRect(6,6,500,116)
 pen.fillStyle=fg;pen.textAlign='center';pen.textBaseline='middle'
 pen.font='bold 100px "PingFang SC", "Microsoft YaHei", sans-serif'
 pen.fillText(text,256,67,478)
 const map=new T.CanvasTexture(sheet)
 map.colorSpace=T.SRGBColorSpace
 return new T.MeshBasicMaterial({map})
}
function finish(proto,glass=false){
 // Material.clone() doesn't copy onBeforeCompile. Share the same lighting
 // uniforms and reflections, but keep traffic colours independent of the GT.
 const mat=proto?proto.clone():new T.MeshPhongMaterial({side:T.DoubleSide,specular:0x666666,shininess:90})
 if(proto){
  mat.onBeforeCompile=proto.onBeforeCompile
  mat.customProgramCacheKey=proto.customProgramCacheKey
  mat.userData.coatLight=proto.userData.coatLight
 }
 if(glass){
  mat.color.setHex(0x1a344e)
  mat.transparent=true;mat.opacity=.41;mat.depthWrite=false;mat.forceSinglePass=true
 }
 return mat
}

function seated(isPlayer){
 const [body,head,thigh,calf,upper,fore]=figure(isPlayer?0:1,true,!isPlayer)
 const fabric=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 fabric.userData.smoothCPU=true
 const seat=new T.Group()
 function part(parent,geo,x,y,z,angle=0){
  const m=new T.Mesh(geo,fabric)
  m.position.set(x,y,z);m.rotation.x=angle;parent.add(m)
  return m
 }
 const chest=part(seat,body,0,0,0,.085)
 const face=part(chest,head,0,.555,-.03,-.08)
 for(const s of sides){
  const leg=part(seat,thigh,s*.1,0,0,1.48)
  part(leg,calf,0,-.397,0,-.47)
  const shoulder=part(chest,upper,s*.21,.434,-.014,.85)
  const arm=part(shoulder,s>0?fore.userData.opposite:fore,0,-.274,0,1.05)
  arm.rotation.z=-s*.22
 }
 return {seat,face}
}

function buildTemplate(style,resources){
 const {box,patch,line,seal,add}=workshop()
 const car=new T.Group(),hinge=new T.Group(),lamp=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide})
 car.name='Street vehicle • '+style;hinge.name='Driver door'
 const suv=style==='suv',taxi=style==='taxi'
 const W=suv?.93:.891,H=suv?1.067:.925,R=suv?.374:.335,L=2.197
 const roof=H+(suv?.591:.507),back=suv?1.615:1.052,tail=suv?1.923:1.748
 const sill=.255,axle=1.38,arch=R+.033,pivot=-.96,end=.211
 const paint=finish(resources.paint),glass=finish(resources.glass,true)
 const stop=lamp(0xff3d3f),light=lamp(0xfffbec),amber=lamp(0xffb447)
 const belt=z=>H-.106*smoothstep(-z,1.09,L)+.027*smoothstep(z,.73,1.82)-.064*smoothstep(z,1.89,L)
 const bottom=z=>{
  const d=abs(abs(z)-axle)
  return d<arch ? R+sqrt(arch*arch-d*d):lerp(R,sill,smoothstep(d,arch,arch+.012))
 }
 const sx=(z,y)=>W-.073*smoothstep(y,belt(z)-.131,belt(z))-.048*smoothstep(-y,-.445,-sill)
   -.085*smoothstep(abs(z),1.94,L)+.009*sin((y-.32)*PI/.65)
 const side=(s,z,y,d=0)=>[s*(sx(z,y)+d),y,z]
 const wing=(s,z0,z1,n,open=false)=>{
  const grid=sample(n,u=>lerp(z0,z1,u))
  for(const dir of sides)for(const z of sample(22,u=>dir*axle+arch*cos(u*PI)))if(z>z0&&z<z1)grid.push(z)
  grid.sort((a,b)=>a-b)
  patch(paint,grid.length-1,9,(u,v)=>{
   const z=grid[Math.round(u*(grid.length-1))]
   return side(s,z,lerp(open?sill+.063:bottom(z),belt(z),v))
  })
  for(const [dy,mat,r] of [[.061,chrome,.007],[.098,paint,.009]]){
   line(mat,r,sample(n,u=>{const z=lerp(z0,z1,u);return side(s,z,belt(z)-dy,.002)}))
  }
 }
 // Build real apertures in the side wall, belt line and glazing. No opaque
 // cabin lid or fixed dummy panel remains behind the opening driver's door.
 for(const s of sides){
  wing(s,-L,pivot,15);wing(s,end,L,21)
  if(s>0)wing(s,pivot,end,8)
  for(const dir of sides){
   const p=(u,v)=>side(s,dir*axle+(arch+.021*v)*cos(PI*u),R+(arch+.021*v)*sin(PI*u),.005)
   patch(suv?slate:paint,24,2,p)
   patch(ink,24,1,(u,v)=>{const xyz=p(u,0);xyz[0]=lerp(xyz[0],s*.607,v);return xyz})
   patch(ink,24,1,(u,v)=>[s*.608,R+arch+v*(arch*sin(PI*u)-arch),dir*axle+arch*cos(PI*u)])
   if(s<0)continue // The bonnet and hatch span both sides.
   const z=dir*L
   patch(paint,14,8,(u,v)=>{
    const y=lerp(sill,belt(z),v)
    return [(u*2-1)*sx(z,y),y,z]
   })
   const outer=dir<0?-1.16:tail
   patch(paint,13,8,(u,v)=>{
    const z=lerp(outer,dir*L,v),q=u*2-1
    return [q*sx(z,belt(z)),belt(z)+.035*(1-q*q)*(1-v),z]
   })
  }
  box(ink,s*(W-.052),.28,0,.135,.08,1.904,.021)
  box(chrome,s*(W+.017),.294,0,.012,.017,1.898)
  line(ink,.007,sample(9,u=>side(s,end,lerp(.312,H,u),.007)))
  line(ink,.007,sample(9,u=>side(s,1.254-.34*u,lerp(H+.021,.347,u),.006)))
 }
 box(ink,0,.299,0,1.294,.121,4.201,.035)
 box(slate,0,.537,-1.307,1.38,.62,.986,.046)
 box(ink,0,.561,1.425,1.382,.595,.777,.04)
 box(slate,0,H-.013,-.93,1.595,.197,.539,.061)
 box(ink,0,H-.083,1.4,1.571,.249,.72,.027)
 // Windscreens, curved pillars and horizontal seals.
 const sideX=v=>lerp(.819,.687,v)+.017*sin(v*PI)
 const sideY=v=>lerp(H,roof,v)
 const edge=(s,v)=>s<0?lerp(-1.16,-.41,v):lerp(tail,back,v)
 for(const s of sides){
  patch(glass,14,7,(u,v)=>{
   const q=2*u-1
   return [q*sideX(v),sideY(v)+.025*(1-q*q),edge(s,v)+s*.034*(1-q*q)]
  })
  for(const dir of sides){
   line(ink,.044,sample(8,v=>[s*sideX(v),sideY(v),edge(dir,v)]))
   line(paint,.03,sample(8,v=>[s*(sideX(v)+.02),sideY(v),edge(dir,v)]))
  }
  patch(glass,6,6,(u,v)=>[s*sideX(v),sideY(v),lerp(.265,edge(1,v),u)])
  line(ink,.052,sample(6,v=>[s*sideX(v),sideY(v),.239]))
  if(suv)line(ink,.032,sample(6,v=>[s*sideX(v),sideY(v),1.161]))
  line(ink,.018,[[s*.822,H+.007,.203],[s*.822,H+.007,tail]])
  const z0=s<0?end:-1.16
  patch(paint,3,1,(u,v)=>{
   const z=lerp(z0,tail,u)
   return [s*lerp(sx(z,belt(z)),.819,v),lerp(belt(z),H+.003,v),z]
  })
  if(suv)box(slate,s*.589,roof+.094,.594,.067,.057,1.966,.025)
 }
 box(paint,0,roof+.019,(back-.41)/2,1.427,.093,back+.574,.045)
 box(ink,0,roof-.031,(back-.41)/2,1.351,.039,back+.399,.018)
 if(suv){
  box(paint,0,roof+.017,back+.102,1.44,.062,.282,.028)
  box(stop,0,roof-.018,back+.22,.514,.024,.022)
 }else box(stop,0,H+.056,tail-.151,.454,.036,.16,.006)
 // Colour-keyed roof light and chrome-edged number plates.
 function sign(mat,w,h,y,z,dir){
  const face=new T.Mesh(new T.PlaneGeometry(w,h),mat)
  face.rotation.y=dir<0?PI:0;face.position.set(0,y,z*dir);car.add(face)
 }
 if(taxi){
  box(ink,0,roof+.075,.15,.679,.035,.238,.013)
  box(0xccefe3,0,roof+.16,.15,.638,.184,.212,.034)
  for(const s of sides)sign(resources.taxi,.581,.14,roof+.16,.109+s*.15,s)
 }
 for(const s of sides){
  box(ink,0,H-.431,s*2.219,.516,.15,.052,.012)
  sign(resources.plate,.474,.119,H-.431,2.248,s)
  box(ink,s*.571,H-.241,-2.2,.481,.161,.033,.015)
  box(light,s*.571,H-.212,-2.22,.445,.044,.009)
  box(light,s*.721,H-.254,-2.221,.119,.052,.008)
  box(amber,s*.782,H-.285,-2.221,.046,.045,.009)
  box(0x711e30,s*.571,H-.223,2.201,.467,.163,.047,.019)
  for(const dh of [.17,.255])box(stop,s*.572,H-dh,2.227,.429,.029,.006)
  box(stop,s*.767,H-.217,2.225,.048,.103,.01)
  box(ink,s*.554,.369,-2.205,.298,.132,.032,.015)
  box(chrome,s*.564,.395,-2.224,.215,.023,.008)
  box(ink,s*.584,.281,2.188,.29,.09,.13,.033)
  box(chrome,s*.582,.277,2.243,.268,.041,.032,.013)
 }
 box(ink,0,H-.267,-2.198,.683,.213,.038,.017)
 for(let i=-1;i<=1;i++)box(slate,0,H-.264+i*.055,-2.218,.603,.014,.009)
 box(chrome,0,H-.264,-2.228,.092,.06,.02,.009)
 box(chrome,0,H-.229,2.207,.612,.028,.033,.009)
 box(slate,0,.3,-2.192,1.482,.089,.071,.025)
 box(ink,0,.338,2.198,1.433,.097,.044,.012)
 // Upholstery, a recessed footwell, console and the steering column are
 // visible through the tinted glass and in the open door shot.
 const hip=.473+(suv?.136:0)
 for(const s of sides){
  box(slate,s*.385,hip-.067,.035,.542,.148,.593,.063)
  box(slate,s*.385,hip+.188,.299,.53,.592,.15,.066,.105)
  box(ink,s*.385,hip+.582,.333,.317,.197,.121,.05)
  for(const d of sides){
   box(chrome,s*.385+d*.074,hip+.49,.333,.018,.12,.021)
   box(0x394858,s*.385+d*.205,hip+.202,.204,.103,.465,.105,.05,.105)
  }
  box(ink,s*.385,H+.074,1.14,.36,.21,.114,.049)
 }
 box(slate,0,hip+.024,1.02,1.394,.413,.42,.081)
 box(rubber,0,hip+.013,.054,.218,.304,.991,.068)
 box(chrome,0,hip+.112,-.348,.078,.276,.066,.022)
 box(ink,0,H-.059,-.617,.341,.197,.076,.021)
 box(0x519caf,0,H-.055,-.574,.29,.144,.013)
 box(ink,-.385,hip+.375,-.603,.119,.11,.252,.039)
 add(ink,new T.TorusGeometry(.174,.018,6,24).rotateX(-.289).translate(-.385,hip+.369,-.495))
 box(slate,-.385,hip+.369,-.495,.326,.055,.042,.015)
 box(ink,-.385,hip+.369,-.465,.122,.09,.044,.02)
 function handles(s,z){
  const x=s*(sx(z,H-.17)+.012)
  box(ink,x,H-.175,z,.037,.051,.194,.016)
  box(chrome,x+s*.025,H-.164,z,.034,.028,.177,.01)
 }
 function stripe(s,z0,z1){
  if(!taxi)return
  for(const [h,size,c] of [[.602,.243,white],[.734,.029,0x173c5b]]){
   patch(c,4,4,(u,v)=>side(s,lerp(z0,z1,u),h+(v-.5)*size,.006))
  }
 }
 function frontDoor(s){
  const topEdge=v=>lerp(-.966,-.346,v)
  patch(glass,6,6,(u,v)=>[s*sideX(v),sideY(v),lerp(topEdge(v),end,u)])
  line(ink,.022,sample(7,v=>[s*sideX(v),sideY(v),topEdge(v)]))
  line(ink,.019,[[s*.684,roof,-.352],[s*.684,roof,end]])
  line(ink,.022,sample(6,v=>[s*sideX(v),sideY(v),end]))
  line(ink,.021,[[s*.818,H+.009,pivot],[s*.818,H+.009,end]])
  line(ink,.007,sample(8,u=>side(s,pivot,lerp(.327,H,u),.004)))
  handles(s,.076);stripe(s,pivot+.014,end-.016)
  // Inset door card, armrest and contrasting release lever.
  box(rubber,s*(W-.105),.572+(H-.925)*.5,-.382,.084,H-.444,1.104,.037)
  box(slate,s*(W-.127),H-.368,-.341,.128,.078,.623,.029)
  box(chrome,s*(W-.163),H-.215,-.406,.037,.038,.188,.013)
  line(ink,.042,[[s*.793,H,-.784],[s*.897,H+.064,-.807],[s*.968,H+.041,-.81]])
  box(rubber,s*(W+.097),H+.06,-.794,.235,.129,.146,.055)
  box(paint,s*(W+.097),H+.08,-.813,.239,.108,.139,.052)
  box(chrome,s*(W+.097),H+.053,-.726,.176,.071,.018,.008)
 }
 for(const s of sides){
  handles(s,1.011);stripe(s,end+.012,1.046)
  patch(ink,2,6,(u,v)=>[s*sideX(v),sideY(v),lerp(edge(-1,v),lerp(-.966,-.346,v),u)])
 }
 frontDoor(1)
 seal(car)
 wing(-1,pivot,end,8,true)
 for(const z of [pivot,end])patch(paint,2,7,(u,v)=>{
  const y=lerp(.318,H,v)
  return [lerp(-sx(z,y),-W+.116,u),y,z]
 })
 frontDoor(-1)
 hinge.position.set(-.84,0,pivot)
 seal(hinge,-.84,pivot)
 // Reuse the four wheels' geometries, retaining independent steering pivots.
 const wheel=new T.Group()
 const disc=(c,x,r,w)=>add(c,new T.CylinderGeometry(r,r,w,24).rotateZ(PI/2).translate(x,0,0))
 disc(rubber,0,R,.2)
 disc(ink,.104,R*.709,.014)
 disc(0x4f606e,.112,R*.56,.016)
 add(chrome,new T.TorusGeometry(R*.67,.014,5,24).rotateY(PI/2).translate(.117,0,0))
 const count=suv?6:8
 for(let j=0;j<count;j++){
  const a=j*2*PI/count
  box(chrome,.122,R*.35*cos(a),R*.35*sin(a),.03,R*.624,suv?.059:.033,0,a)
 }
 disc(slate,.139,R*.187,.023);disc(chrome,.153,R*.108,.011)
 seal(wheel)
 const shadow=new T.Mesh(new T.PlaneGeometry(2.35,4.96).rotateX(-PI/2),resources.shadow)
 shadow.position.y=.027
 return {style,car,hinge,wheel,paint,stop,shadow,W,R,axle,hip}
}

// A driver may be beside another vehicle of the same style. Both can reuse
// the entire mesh set. Only their moving parts, paint and brake lamps differ.
function instantiate(template){
 const {style,wheel,W,R,axle,hip}=template
 const car=template.car.clone(),hinge=template.hinge.clone(),wheels=[]
 const paint=finish(template.paint),stop=template.stop.clone()
 car.visible=false
 car.add(hinge)
 car.traverse(o=>{
  if(o.material===template.paint)o.material=paint
  if(o.material===template.stop)o.material=stop
 })
 for(const s of sides)for(const q of sides){
  const knuckle=new T.Group(),rim=wheel.clone()
  knuckle.position.set(s*(W-.094),R,q*axle)
  if(s<0)rim.scale.x=-1
  knuckle.add(rim);car.add(knuckle);wheels.push({knuckle,rim,front:q<0})
 }
 const driver=seated(false),hero=seated(true)
 car.add(template.shadow.clone(),driver.seat,hero.seat)
 return {
  car,style,
  update(v,body,taken,boarding,street,player,dt,braking){
   const f=boarding?street.progress:0
   car.position.set(body.x,onRoad(body)?0:.08,body.z)
   car.rotation.y=-body.heading
   paint.color.setHex(v.paint)
   stop.color.setHex((taken?braking:v.speed<.5)?0xff9e7b:0xff203a)
   hinge.rotation.y=boarding?-1.15*street.door:0
   for(const {knuckle,rim,front} of wheels){
    if(front)knuckle.rotation.y=taken?-.34*(body.steer||0):0
    rim.rotation.x-=dt*(body.speed||0)/R
   }
   driver.seat.visible=!taken&&f<.35
   const leaving=smoothstep(f,.245,.35)
   driver.seat.position.set(-.385,hip-.038*leaving,-.042)
   driver.seat.rotation.y=.26*leaving
   driver.face.rotation.y=.56*smoothstep(f,0,.236)
   hero.seat.visible=taken?player.driving:f>=.84
   hero.seat.position.set(-.385,hip,-.042)
  }
 }
}

function groundShadow(){
 let map=null
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96
  const c=canvas.getContext('2d')
  const fill=c.createRadialGradient(48,48,22,48,48,49)
  fill.addColorStop(0,'#fff');fill.addColorStop(.68,'#ffffffa9');fill.addColorStop(1,'#ffffff00')
  c.fillStyle=fill;c.fillRect(0,0,96,96);map=new T.CanvasTexture(canvas)
 }
 return new T.MeshBasicMaterial({color:0x121726,transparent:true,opacity:.64,map,depthWrite:false})
}

// Two near cars at most: one in use, one available to enter. The transition
// only promotes the drawing; original traffic objects retain their identities.
export function buildStreetCars(scene,body){
 const models=[],templates=new Map(),resources={}
 body?.traverse(o=>{
  const type=o.material?.userData?.carFinish
  if(type)resources[type]=o.material
 })
 let selected=null
 function create(style){
  if(!resources.plate){
   resources.plate=lettering('粤B·37K86','#fffcf3','#1853b7')
   resources.taxi=lettering('出 租  TAXI','#006764','#e7fff4')
   resources.shadow=groundShadow()
  }
  if(!templates.has(style))templates.set(style,buildTemplate(style,resources))
  const m=instantiate(templates.get(style))
  scene.add(m.car)
  models.push(m)
  return m
 }
 function draw(v,body,taken,boarding,street,player,dt,braking){
  if(!v||v.style==='bus')return
  const m=models.find(m=>!m.car.visible&&m.style===v.style)??create(v.style)
  m.car.visible=true
  m.update(v,body,taken,boarding,street,player,dt,braking)
 }
 function present(car,player,street,dt,camera,braking){
  for(const m of models)m.car.visible=false
  if(selected)selected.detailed=false
  selected=null
  if(!street)return
  const occupied=street.vehicle,boarding=street.subject
  const target=boarding||street.target
  if(occupied&&!(player.driving&&player.firstPerson)){
   draw(occupied,car,true,false,street,player,dt,braking)
  }
  if(target&&target!==occupied&&!target.claimed&&target.style!=='bus'){
   selected=target;selected.detailed=true
   draw(selected,selected,false,!!boarding,street,player,dt,braking)
  }
 }
 present.prepare=style=>(models.find(m=>m.style===style)??create(style)).car
 return present
}
