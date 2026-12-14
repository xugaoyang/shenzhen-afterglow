import * as T from 'three'

// Near-field lights for both renderers. Three textures of soft transparent
// spots, pools and streaks replace individual shadow-casting point lights.
function falloff(shape) {
  const c=document.createElement('canvas')
  c.width=128;c.height=256
  const ctx=c.getContext('2d'),img=ctx.createImageData(c.width,c.height)
  let seed=302
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let y=0;y<256;y++){
    const v=(y-127.5)/128
    const jitter=(noise()-.5)*.18, glitter=.28+noise()*.89
    for(let x=0;x<128;x++){
      const u=(x-63.5)/64, r=Math.sqrt(u*u+v*v)
      let a
      if(shape==='streak') {
        const offset=Math.abs(u+jitter+.08*(noise()-.5))
        a=glitter*(1-Math.abs(v))**1.65*(.71*Math.exp(-offset*7)+.5*Math.exp(-offset*2.7))
      } else if(shape==='pool') a=Math.max(0,1-r*r)**2.1
      else a=Math.min(1,Math.exp(-r*4.9)*.64+Math.exp(-r*r*86))
      const i=(y*128+x)*4
      img.data[i]=img.data[i+1]=img.data[i+2]=255
      img.data[i+3]=Math.min(1,a)*255
    }
  }
  ctx.putImageData(img,0,0)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

// Each rectangle is specified by a center, and two local half-axis vectors.
// Keep one dynamic buffer per effect, with no draw calls when the sun is up.
function quads(root,shape,max) {
  const geo=new T.BufferGeometry(), idx=[]
  const xyz=new T.BufferAttribute(new Float32Array(max*12),3).setUsage(T.DynamicDrawUsage)
  const rgb=new T.BufferAttribute(new Float32Array(max*12),3).setUsage(T.DynamicDrawUsage)
  const uv=new Float32Array(max*8)
  for(let i=0;i<max;i++){
    const a=4*i
    idx.push(a,a+1,a+2,a,a+2,a+3)
    uv.set([0,0,1,0,1,1,0,1],8*i)
  }
  geo.setIndex(idx)
  geo.setAttribute('position',xyz)
  geo.setAttribute('color',rgb)
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  geo.boundingSphere=new T.Sphere(new T.Vector3(),1200)
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({
    map:falloff(shape),side:T.DoubleSide,blending:T.AdditiveBlending,
    transparent:true,depthWrite:false,forceSinglePass:true,vertexColors:true,fog:false
  }))
  mesh.name='夜景 · '+shape
  mesh.visible=false
  root.add(mesh)
  const col=new T.Color()
  let n=0
  return {
    add(x,y,z,ax,az,bx,by,bz,tint,alpha){
      if(n>=max||alpha<.008)return
      const i=n++*4
      xyz.setXYZ(i,x-ax-bx,y-by,z-az-bz)
      xyz.setXYZ(i+1,x+ax-bx,y-by,z+az-bz)
      xyz.setXYZ(i+2,x+ax+bx,y+by,z+az+bz)
      xyz.setXYZ(i+3,x-ax+bx,y+by,z-az+bz)
      col.setHex(tint).multiplyScalar(alpha*alpha)
      for(let v=i;v<i+4;v++)rgb.setXYZ(v,col.r,col.g,col.b)
    },
    flush(){
      mesh.visible=n>0
      if(n){
        geo.setDrawRange(0,6*n)
        xyz.needsUpdate=rgb.needsUpdate=true
      }
      n=0
    }
  }
}

// Reuse the seeded street texture so reflected highlights follow exactly
// the same puddles as the base colour. This runs once, on the first rain.
function wetSurface(root){
  const asphalt=root.getObjectByName('Asphalt').material.map
  const paint=root.getObjectByName('Lane guidance')
  const ctx=asphalt.image.getContext('2d'),size=asphalt.image.width
  const pixels=ctx.getImageData(0,0,size,size),data=pixels.data
  const flecks=document.createElement('canvas')
  flecks.width=flecks.height=size
  const gloss=flecks.getContext('2d'),marks=gloss.createImageData(size,size)
  let seed=75
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let x=0;x<size;x++){
    const offset=19*(x/size-.5)
    const tracks=Math.exp(-(((Math.abs(offset)%4.75)-2.38)**2)*.46)
    for(let y=0;y<size;y++){
      const i=4*(y*size+x)
      const wet=T.MathUtils.smoothstep(data[i+2],65,103)
      const glint=random()
      const g4=glint*glint*glint*glint
      const grain=(glint-.5)*14+wet*(g4*g4*glint*28+4)-tracks*6
      data[i]+=grain*.7;data[i+1]+=grain*.88;data[i+2]+=grain
      const value=196+wet*42+glint*28
      marks.data[i]=marks.data[i+1]=marks.data[i+2]=value
      marks.data[i+3]=255
    }
  }
  ctx.putImageData(pixels,0,0)
  gloss.putImageData(marks,0,0)
  // Fine arcs broken up by the asphalt aggregate.
  for(let i=0;i<840;i++){
    const x=10+Math.floor(random()*(size-20)),y=10+Math.floor(random()*(size-20))
    if(data[(y*size+x)*4+2]<89)continue
    const angle=random()*6.28,r=2+random()*6
    ctx.strokeStyle='rgba(158,210,250,.37)'
    ctx.beginPath();ctx.arc(x,y,r,angle,angle+4.1);ctx.stroke()
    ctx.strokeStyle='rgba(159,213,242,.18)'
    ctx.beginPath();ctx.arc(x,y,r+1.9,angle+2,angle+6);ctx.stroke()
  }
  asphalt.needsUpdate=true
  const paintMap=new T.CanvasTexture(flecks)
  paintMap.colorSpace=T.SRGBColorSpace
  paintMap.wrapS=paintMap.wrapT=T.RepeatWrapping
  paintMap.anisotropy=4
  const position=paint.geometry.attributes.position
  const uv=new T.BufferAttribute(new Float32Array(position.count*2),2)
  // Match the rotated UVs of the 19 m wide roads in streets.js.
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i)
    const dx=x-120*Math.round(x/120)
    if(Math.abs(dx)<=9.5)uv.setXY(i,.5+dx/19,(309.5-z)/19)
    else uv.setXY(i,.5+(z-60-120*Math.round((z-60)/120))/19,(x-120*Math.floor(x/120)-9.5)/19)
  }
  paint.geometry.setAttribute('uv',uv)
  const mat=paint.material
  return rain=>{
    if(!!mat.map===rain)return
    mat.map=rain?paintMap:null
    if(rain)mat.color.setHex(0xa5c9eb)
    mat.needsUpdate=true
  }
}

// Thin, uneven sheets of run-off along the kerbs. Use the existing streak
// buffer and stop at the crosswalks so no strip runs through a junction.
function gutters(stripe,cx,cz){
  for(const rotated of [false,true]){
    const cross=rotated?cz:cx,along=rotated?cx:cz
    const axis=rotated?60:0
    const center=Math.round((cross-axis)/120)*120+axis
    if(rotated?Math.abs(center)>300:center>0||center<-360)continue
    for(let section=rotated?-300:-240;section<=(rotated?-60:240);section+=120){
      if(Math.abs(along-section)>94)continue
      for(const side of [-1,1]){
        const edge=center+side*9.31
        const fade=1-Math.abs(cross-edge)/23
        if(fade<=0)continue
        for(let i=-6;i<=6;i++){
          const p=section+i*7.3
          const a=fade*(1-Math.abs(along-p)/49)*(.33+.11*Math.sin(i*7.5+section))
          if(rotated)stripe.add(p,.015,edge,0,.84,6.65,0,0,0x81caff,a)
          else stripe.add(edge,.015,p,.84,0,0,0,6.65,0x81caff,a)
        }
      }
    }
  }
}

const lamp=0xffd18d,head=0xcce9ff,tail=0xff173b
const signals={red:0xff1746,green:0x04ffbb,amber:0xffab15}

export function buildNightLights(scene,root,positions,signs,poles,phases) {
  const sources=positions.map(([x,,z,,a])=>[x-2.51*Math.cos(a),z+2.51*Math.sin(a)])
  const halo=quads(root,'halo',256),pool=quads(root,'pool',152),stripe=quads(root,'streak',180)
  const {hypot,cos,sin,max,min}=Math
  let cx,cy,cz,rightX,rightZ,wet,surface

  function bloom(x,y,z,w,h,color,a){
    halo.add(x,y,z,w*rightX,w*rightZ,0,h,0,color,a)
  }
  // Project the virtual image below the road back to the horizontal plane.
  // Rain stretches the specular highlight towards the viewer and adds ripples.
  function reflect(x,y,z,width,color,strength){
    const dx=x-cx,dz=z-cz,d=hypot(dx,dz)
    if(d>140||d<2)return
    const t=cy/(cy+y), spread=min(.9*t,1.1*(1-t),wet?.37:.17)
    const w=width/d
    stripe.add(cx+dx*t,.018,cz+dz*t,dz*w,-dx*w,spread*dx,0,spread*dz,
      color,strength*(wet?1:.3)*min(1,(140-d)/60))
  }
  function vehicle(car,hero){
    const d=hypot(car.x-cx,car.z-cz)
    if(d>93)return
    const x=sin(car.heading),z=-cos(car.heading),half=(car.length||4.65)*.5
    const h=car.style==='bus'?.88:.61
    const front=(cx-car.x)*x+(cz-car.z)*z>0
    for(const s of [-1,1]){
      const a=car.x-z*s*(car.width||2)*.33,b=car.z+x*s*(car.width||2)*.33
      const f=front?half:-half,color=front?head:tail
      const px=a+x*f,pz=b+z*f
      if(!hero||d>3){
        bloom(px,h,pz,1.35,.69,color,front?.86:.61)
        reflect(px,h,pz,hero?.78:.95,color,front?1:.81)
      }
      // A broad cone on the tarmac ahead of the bumper and red spill behind.
      const len=hero?10:5.5
      pool.add(a+x*(half+len*.75),.026,b+z*(half+len*.75),-z*2.78,x*2.78,
        x*len,0,z*len,head,hero?.23:.125)
      pool.add(a-x*(half+.35),.023,b-z*(half+.35),-z,x,-x*1.38,0,-z*1.38,tail,.21)
    }
  }
  function draw(camera){
    cx=camera.position.x;cy=max(.45,camera.position.y);cz=camera.position.z
    const rot=camera.matrixWorld.elements
    rightX=rot[0];rightZ=rot[2]
    if(scene.userData.heroCar)vehicle(scene.userData.heroCar,true)
    if(scene.userData.traffic)for(const car of scene.userData.traffic)vehicle(car,false)
    for(const [x,z] of sources){
      const d=hypot(cx-x,cz-z)
      if(d>197)continue
      const fade=min(1,(197-d)/85)
      bloom(x,8.37,z,2.96,2.25,lamp,fade*(wet?.98:.85))
      bloom(x,8.4,z,1.16,.26,0xfffee4,fade)
      pool.add(x,.02,z,7,0,0,0,7.7,lamp,.21*fade)
      reflect(x,8.4,z,1.26,lamp,.95)
    }
    for(const [x,,z,angle,id] of signs){
      const dx=cos(angle),dz=-sin(angle)
      if(hypot(cx-x,cz-z)>150||(cz-z)*dx-(cx-x)*dz<0)continue
      const color=id%2?0x1cffd0:0x1daaff
      halo.add(x,6.89,z,6.8*dx,6.8*dz,0,4.5,0,color,.21)
      for(const y of [5.77,8.01])halo.add(x,y,z,5*dx,5*dz,0,.46,0,color,.67)
      reflect(x,6.8,z,1.84,color,.83)
    }
    for(let i=0;i<poles.length;i++){
      const [x,,z,,a]=poles[i],state=phases[i].state
      const dx=cos(a),dz=-sin(a)
      if(hypot(cx-x,cz-z)>134||(cz-z)*dx-(cx-x)*dz<0)continue
      for(const s of [2.52,6.88]){
        const u=s+(state==='red'?-.41:state==='green'?.41:0)
        const px=x+dx*u-.34*dz,pz=z+dz*u+.34*dx
        bloom(px,5.98,pz,1.22,1.08,signals[state],.8)
        reflect(px,5.98,pz,.77,signals[state],.71)
      }
    }
    for(const {x,z,nx,nz,neon} of scene.userData.shopLights||[]){
      const d=hypot(cx-x,cz-z)
      if(d>88||(cx-x)*nx+(cz-z)*nz<0)continue
      const fade=min(1,(88-d)/40)
      halo.add(x,3.27,z,nz*7.5,-nx*7.5,0,1.41,0,neon,.32*fade)
      pool.add(x+nx*1.7,.097,z+nz*1.7,nz*6,-nx*6,nx*4.2,0,nz*4.2,neon,.24*fade)
      reflect(x,4.2,z,2.24,neon,.96*fade)
    }
  }
  return function update(camera,dark){
    wet=scene.userData.weather==='rain'
    if(wet)surface??=wetSurface(root)
    surface?.(wet)
    if(dark)draw(camera)
    if(wet)gutters(stripe,cx,cz)
    halo.flush()
    pool.flush()
    stripe.flush()
  }
}
