import * as T from 'three'
import {stops} from '../../domain/coast.js'
import {flight,gullLaunch} from '../../domain/gull.js'

// Bake each rigid part into one vertex-colour mesh, including the small brass
// details. Only the bells, the swivel of the scope and the wings need joints.
const {sin,cos,PI}=Math
const half=PI/2,teal=0x167d80,gold=0xffbe61,iron=0x283f55,ivory=0xfff6e0
function part(parent,name){
 const xyz=[],rgb=[],m=new T.Matrix4(),tint=new T.Color(),q=new T.Quaternion(),v=new T.Vector3()
 function add(g,c,x,y,z,rx,ry,rz){
   q.setFromEuler(new T.Euler(rx,ry,rz))
   m.makeRotationFromQuaternion(q).setPosition(x,y,z)
   const points=g.attributes.position,idx=g.index
   tint.set(c)
   for(let j=0;j<(idx?.count??points.count);j++){
     v.fromBufferAttribute(points,idx?idx.getX(j):j).applyMatrix4(m)
     xyz.push(v.x,v.y,v.z);rgb.push(tint.r,tint.g,tint.b)
   }
   g.dispose()
 }
 function tube(c,x,y,z,r,h,rx=0,rz=0,r2=r){
   add(new T.CylinderGeometry(r,r2,h,16),c,x,y,z,rx,0,rz)
 }
 function bulb(c,x,y,z,a,b,d,rz=0){
   add(new T.SphereGeometry(1,14,10).scale(a,b,d),c,x,y,z,0,0,rz)
 }
 function box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
   add(new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz)
 }
 function finish(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
   g.computeVertexNormals()
   const o=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
   o.name=name;parent.add(o);return o
 }
 return {tube,bulb,box,finish}
}
function chimes(root){
 const frame=part(root,'Wind organ')
 for(const side of [-1,1]){
   const z=1.18*side
   frame.tube(iron,0,1.27,z,.04,2.46)
   frame.tube(teal,0,.29,z,.079,.42,0,0,.118)
   for(const y of [.11,.46,2.25,2.39])frame.tube(gold,0,y,z,.077,.034)
   frame.bulb(gold,0,2.52,z,.078,.119,.078)
 }
 frame.tube(iron,0,2.36,0,.059,2.67,half)
 frame.tube(gold,0,2.46,0,.017,2.32,half)
 for(let i=-7;i<=7;i++)frame.tube(i%2?teal:gold,0,2.48,i*.13,.014,.10+.14*cos(i*.49))
 frame.finish()
 const pipes=Array.from({length:7},(_,i)=>{
   const l=.62+.17*cos(i*.9)+.17*sin(i*1.41)
   const p=part(root,'Bell '+i)
   p.tube(iron,0,-.125,0,.007,.25)
   p.tube(i%2?0xffb250:0xffdd9e,0,-.215-l/2,0,.052,l)
   for(const y of [-.25,-.268,-.17-l,-.21-l])p.tube(i%2?iron:teal,0,y,0,.055,.011)
   p.tube(gold,0,-.27-l,0,.008,.12)
   p.bulb(0xc96432,0,-.35-l,0,.048,.059,.048)
   p.box([teal,0xff793e,ivory][i%3],0,-.494-l,0,.009,.2,.069,0,.24-.17*i)
   const pipe=p.finish();pipe.position.set(0,2.36,(i-3)*.296);return pipe
 })
 return (t,age)=>pipes.forEach((p,i)=>{
   const a=age-i*.085
   const k=a>0?.45*sin(a*8)*Math.exp(-a*.96):0
   p.rotation.z=.041*sin(t*2+i*.73)+k
   p.rotation.x=.025*sin(t*1.6+i*.93)+k*.16
 })
}
function scope(root){
 const post=part(root,'Observation deck')
 for(const [y,r,h,c] of [[.11,.29,.067,iron],[.17,.212,.069,teal],[.78,.107,1.2,teal],[.27,.123,.056,gold],[1.17,.113,.038,gold],[1.34,.159,.182,iron]])post.tube(c,0,y,0,r,h)
 for(const s of [-1,1]){
   post.box(iron,0,1.49,s*.208,.165,.31,.049)
   post.tube(gold,0,1.63,s*.226,.077,.082,half)
 }
 post.finish()
 const p=part(root,'Bay telescope')
 p.bulb(teal,0,0,0,.287,.174,.224)
 for(const s of [-1,1]){
   const z=s*.099
   for(const [x,r,h,c] of [[.19,.097,.3,iron],[.30,.102,.025,gold],[.343,.076,.009,0x47c1dd],[-.264,.072,.11,iron],[-.317,.076,.022,gold],[-.332,.058,.017,0x121626],[-.343,.038,.008,0x467aa5]])p.tube(c,x,0,z,r,h,0,half)
 }
 const head=p.finish();head.position.y=1.63;head.rotation.z=.14
 return t=>head.rotation.y=.25+.08*sin(.7*t)
}
const ramp=(a,lo,hi)=>T.MathUtils.smoothstep(a,lo,hi)

// The rail is a .099 × .084 m ellipse centred at y=1.062. Put the feet
// on its crown and wrap the contact patch around the tube, not over it.
function shadows(root){
 const pts=[],tri=[]
 for(let j=0;j<=10;j++){
   const a=(j-5)*.19
   for(const s of [-1,1])pts.push(.101*sin(a),1.062+.086*cos(a),.116*s*cos(a*1.43))
   const k=j*2
   if(k)tri.push(k-2,k-1,k,k-1,k+1,k)
 }
 const arc=new T.BufferGeometry()
 arc.setAttribute('position',new T.Float32BufferAttribute(pts,3));arc.setIndex(tri)
 const outline=new T.Shape()
 outline.moveTo(.27,0)
 for(const s of [-1,1]){
   const line=[[.12,.08],[.08,.29],[-.16,.67],[-.08,.33],[-.14,.08],[-.33,.09],[-.29,0]]
   for(const [x,y] of s<0?line:line.reverse())outline.lineTo(x,s*y)
 }
 outline.closePath()
 const silhouette=new T.ShapeGeometry(outline).rotateX(-half)
 function shade(geo,name){
   const o=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x0b2634,transparent:true,depthWrite:false,side:T.DoubleSide}))
   o.material.forceSinglePass=true;o.name=name;root.add(o)
   return o
 }
 return ()=>{
   const contact=shade(arc,'Rail contact'),sea=shade(silhouette,'Gull on water')
   return (o,flap)=>{
     const {x,y,z}=o.position
     contact.visible=y<1.6
     contact.position.z=z
     contact.material.opacity=.48*(1-ramp(y,1.36,1.6))
     sea.visible=x>2.35
     if(!sea.visible)return
     sea.position.set(x,-1.05,z+.23)
     sea.rotation.y=o.rotation.y
     sea.scale.z=1.1-.37*Math.abs(flap)
     sea.material.opacity=.32*ramp(x,2.35,3.45)
   }
 }
}

function gulls(root){
 const body=part(root,'Black-headed gull')
 body.bulb(0xf7f5f1,0,0,0,.221,.108,.104,.15)
 body.bulb(0xffffff,.118,.055,0,.091,.111,.086,-.42)
 body.bulb(0xb8c2d3,-.113,.046,0,.14,.041,.091,.08)
 for(let i=-3;i<=3;i++){
   body.bulb(0xf7f5f1,-.21,.011,.024*i,.119-.003*Math.abs(i),.017,.02)
 }
 const master=body.finish()
 const group=[master,master.clone(),master.clone(),master.clone()]
 for(const bird of group.slice(1))root.add(bird)
 // Build one rig then share its geometry between the four birds.
 const templates=new T.Group()
 const h=part(templates,'Gull head')
 h.bulb(0x322b30,.03,.042,0,.087,.09,.083)
 h.tube(0xea5733,.153,.035,0,.004,.093,0,-half,.018)
 h.tube(0x7c3533,.201,.035,0,.002,.018,0,-half,.005)
 for(const s of [-1,1]){
   h.bulb(0xfff9f0,.051,.055,s*.077,.018,.021,.008)
   h.bulb(0x0c131b,.054,.055,s*.081,.015,.015,.008)
   h.bulb(0xffffff,.059,.061,s*.089,.004,.004,.003)
 }
 const head=h.finish()
 const f=part(templates,'Gull foot')
 f.tube(0xd46836,0,-.065,0,.009,.133)
 f.box(0xf28737,.013,-.134,0,.071,.013,.025)
 const foot=f.finish()
 const w=part(templates,'Primary feathers')
 w.bulb(0xd2d7de,-.017,.022,.188,.122,.037,.209)
 for(let i=0;i<8;i++){
   const z=.51-i*.04,x=-.165+i*.025
   w.bulb(i<3?0x38485d:0xe7edf7,x,.024,z,.033,.016,.185-i*.009)
   if(i<3)w.bulb(0xffffff,x,.027,z+.154,.021,.013,.034)
 }
 const wing=w.finish(),shade=shadows(root)
 const flock=group.map(o=>{
   const face=head.clone()
   o.add(face)
   const sides=[-1,1].map(s=>{
     const p=wing.clone(),leg=foot.clone()
     p.position.set(.046,.031,s*.055)
     o.add(leg,p)
     return {s,p,leg}
   })
   return {o,face,sides,shadow:shade(),start:-Infinity}
 })
 return (t,age,visitor)=>flock.forEach((b,i)=>{
   const {o,face,sides}=b,dir=i%2?1:-1,z=(i-1.5)*1.46
   const d=visitor&&!visitor.driving?Math.hypot(visitor.x-root.position.x,visitor.z-root.position.z-z):Infinity
   if(age>=0)b.start=-Infinity
   else if(d<3.9&&visitor.speed>5.5&&t-b.start>4)b.start=t+.065*d
   const active=age>=0
   const a=Math.max(0,active?age-gullLaunch(i):Math.min(1.3,t-b.start))
   const u=Math.min(1,a/1.3),arc=4*u*(1-u)
   const air=active?ramp(a,0,.27):ramp(arc,0,.58)
   const focus=(active?1:1-ramp(d,1.35,4.5))*(1-air)
   const beat=sin(13.5*a-.9)
   const flutter=active?air*(1-.77*ramp(a,1.31,1.95)+.58*ramp(a,2.06,2.83)):air
   const travel=active?flight(a,i):{x:3.45*arc,y:.94*arc,z:.56*arc*(.5-u)}
   const zStep=.091*focus*sin(t*3.2+i)
   o.position.set(travel.x,1.36+travel.y,z+travel.z+zStep)
   o.rotation.set(air*.10*sin(t*4+i),dir*1.37*(1-air)+air*(active?.62+.14*sin(t+i):PI*u),
      air*(.15-.14*ramp(a,1,2)+.052*beat),'YXZ')
   face.position.set(.14,.111+.025*focus+.006*sin(t*3+i),0)
   face.rotation.set(0,dir*(.56*focus+.24*sin(t*1.87+i)*(1-air)),.13*focus+.06*sin(t*3+i))
   for(const {s,p,leg} of sides){
     const footLift=.034*focus*Math.max(0,s*sin(t*3.2+i))
     leg.position.set(-.012,-.079+footLift,s*.041)
     leg.rotation.z=-1.17*air
     p.rotation.set(-s*(.13*air+.81*beat*flutter),-s*1.41*(1-air),0,'YXZ')
     p.scale.z=s*(.54+.46*air)
   }
   b.shadow(o,beat*flutter)
 })
}

export function promenade(scene,solids){
 const places=stops.map((stop,i)=>{
   const root=new T.Group()
   root.name=stop.name
   const x=[32.72,33.6,32.8][i]
   root.position.set(x,0,stop.z)
   if(i!==1)solids.push({x,z:stop.z,w:.49,d:i===0?2.55:.62})
   scene.add(root)
   return {stop,root,update:[chimes,gulls,scope][i](root)}
 })
 return (camera,t,out,visitor)=>{
   for(const {stop,root,update} of places){
     const active=out?.id===stop.id
     root.visible=active||camera.position.distanceToSquared(root.position)<(stop.id==='gulls'?34:66)**2
     if(root.visible)update(t,active?out.age:-1,visitor)
   }
 }
}

export function viewStop(camera,out,ratio){
 const t=out.age,k=Math.min(1,t/4.5),z=out.z
 const zoom=Math.max(0,1-ratio)
 if(out.id==='scope'){
   camera.position.set(33.65,1.68,z)
   camera.fov=40-17*Math.min(1,t/1.2)+zoom*24
   camera.lookAt(141+k*56,39,-368)
 }else if(out.id==='gulls'){
   const f=flight(Math.max(0,t-gullLaunch(1.5)))
   const slide=1-ramp(t,3,4.5)*.65
   const x=33.6+f.x*slide,mid=z+f.z*slide,height=1.36+f.y*.89
   const narrow=1-ramp(ratio,.84,1.85)
   const dolly=1+narrow*(.06+.53*ramp(t,.4,4.5))
   const length=dolly*(1+zoom*.85)
   const lead=(.29+.45*narrow)*slide
   camera.position.set(x-2.58*length,height+.88*length,mid+4.66*length)
   camera.fov=40+zoom*59+8*narrow
   camera.lookAt(x+lead,height,mid+.38)
 }else{
   camera.position.set(30.04-zoom*1.4,1.74,z+.89-1.7*k)
   camera.fov=42+zoom*18
   camera.lookAt(32.72,1.66,z)
 }
 camera.updateProjectionMatrix()
}
