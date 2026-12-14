// Small fixtures sit in the kerb strip. All geometry is built in local
// coordinates, shared by every rack, and removed beyond walking distance.
import * as T from 'three'
const {sin,cos,PI}=Math
const steel=0x617689, charcoal=0x142332, white=0xf3f0dc, orange=0xffb11e, mint=0x14c9b3
const tau=2*PI
function cycles(batch){
  const b=batch()
  for(let bicycle=0;bicycle<2;bicycle++){
    const tint=bicycle?mint:orange
    const z0=(bicycle-.5)*1.94
    const p=(z,y,x=0)=>[x,y,z+z0]
    const pipe=(from,to,r=.02,color=tint)=>b.strut(p(...from),p(...to),r,color)
    const block=(z,y,x,w,h,d,c)=>b.block(x,y,z0+z,w,h,d,c)
    for(const end of [-1,1]){
      const z=.54*end
      const onRing=(a,r,x=0)=>[z+cos(a)*r,.338+r*sin(a),x]
      for(let i=0;i<24;i++){
        const a=tau*i/24,k=tau*(i+1)/24
        pipe(onRing(a,.31),onRing(k,.31),.029,charcoal)
        pipe(onRing(a,.279),onRing(k,.279),.011,steel)
        if(i%2===0)pipe([z,.338],onRing(a,.279),.0047,steel)
        if(i>1&&i<11)pipe(onRing(a,.367),onRing(k,.367),.018,tint)
      }
      for(const s of [-1,1]){
        pipe([z,.338,s*.03],end===1?[.356,.82,s*.03]:[-.235,.784,s*.039],.021)
        if(end===-1)pipe([z,.338,s*.034],[-.06,.319,s*.036],.018)
      }
      block(z,.296,0,.108,.085,.08,steel)
    }
    pipe([-.185,.651],[.37,.708],.042)
    pipe([-.06,.319],[.37,.699],.051)
    pipe([-.06,.319],[-.25,.823],.036)
    pipe([-.065,.321,.02],[-.543,.338,.02],.049,charcoal)
    pipe([.409,.7],[.286,1.093],.038,charcoal)
    pipe([.286,1.093,-.225],[.286,1.093,.225],.023,steel)
    for(const side of [-1,1]){
      pipe([.286,1.093,.205*side],[.21,1.059,.259*side],.028,charcoal)
      const d=side*.105
      pipe([-.06,.35,d],[-.06,.35+d,d],.016,steel)
      block(-.06,.33+d,d,.12,.028,.079,charcoal)
    }
    block(-.223,.824,0,.161,.059,.244,charcoal)
    block(-.349,.807,0,.156,.024,.035,0xf24e33)
    pipe([-.14,.34],[-.19,.012,.207],.014,steel)
    // Open wire basket with a colored reflector strip.
    block(.596,.731,0,.323,.027,.299,charcoal)
    for(const y of [.82,.954]){
      for(const s of [-1,1]){
        block(.596,y,.156*s,.014,.016,.302,charcoal)
        block(.596+.144*s,y,0,.323,.016,.016,charcoal)
      }
    }
    for(let i=-2;i<=2;i++)for(const s of [-1,1]){
      block(.596+i*.072,.741,s*.159,.015,.214,.012,charcoal)
      block(.596+s*.144,.741,i*.075,.012,.214,.015,charcoal)
    }
    block(.746,.815,0,.2,.061,.015,white)
  }
  return b.mesh('共享单车',true)
}
function recycling(batch){
 const b=batch()
 b.block(0,.016,0,.44,.054,1.16,charcoal)
 b.block(0,.075,0,.398,.976,1.049,steel)
 for(const s of [-1,1]){
   const z=s*.262
   b.block(0,.12,z,.424,.67,.474,0x273440)
   b.block(0,.815,z,.41,.21,.49,0x101c27)
   b.block(0,.8,z,.426,.048,.483,s>0?0x32c0a6:0x4cb1e1)
   for(let i=-2;i<=2;i++)b.block(0,.155,z+i*.094,.432,.313,.012,steel)
   for(const side of [-1,1]){
     const icon=[side*.215,.605,z]
     for(let i=0;i<3;i++){
       const pt=j=>[icon[0],icon[1]+.077*cos(j*tau/3),z+.077*sin(j*tau/3)]
       b.strut(pt(i),pt(i+1),.016,white,.006)
     }
   }
 }
 b.block(0,1.046,0,.546,.067,1.143,0x536a7b)
 return b.mesh('分类回收箱',true)
}

// One wrap of granite coping, sloped armour and the tide mark. The texture
// follows the cross section, so the streaks run down the blocks towards sea.
function seawall(scene){
  if(typeof document==='undefined')return ()=>{}
  const canvas=document.createElement('canvas')
  const width=canvas.width=1024,height=canvas.height=256
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,height)
  let seed=92711
  const rand=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const grain=new Float32Array(4096)
  for(let i=0;i<grain.length;i++)grain[i]=rand()-.5
  function noise(u,v){
    const i=Math.floor(u),j=Math.floor(v),x=u-i,y=v-j
    const a=i&63,b=(i+1)&63,c=(j&63)*64,d=((j+1)&63)*64
    return ((1-x)*grain[c+a]+x*grain[c+b])*(1-y)+((1-x)*grain[d+a]+x*grain[d+b])*y
  }
  for(let x=0;x<width;x++){
    const tide=186+noise(x/16,5)*13+noise(x/64,7)*25
    for(let y=0;y<height;y++){
      const n=noise(x/4,y/5),m=noise(x/16,y/19)
      const mineral=(rand()-.5)*25+(rand()<.032?(rand()-.5)*112:0)
      const stains=noise(x/4,y/52)*.58+noise(x/16,y/65)*.42
      const cap=y<=55,row=cap?0:1+Math.floor((y-56)/43)
      const u=(x+(row%2)*49+(cap?0:1.4*n+1.7*m))&(cap?127:63)
      const v=cap?14:(y-56)%43
      const joint=v<2||u<2,lip=v===2||u===2
      const seam=joint?-.41:lip?.23:0
      const wet=y-tide+8*n+12*stains
      const dark=Math.max(0,Math.min(1,(wet+8)/17))
      const salt=Math.max(0,1-Math.abs(wet+28)/9)
      const g=grain[row*64+Math.floor((x+(row%2)*49)/64)]
      const light=(cap?171:143)+mineral+22*n+24*m+g*(cap?13:39)+stains*(cap?10:53)
      const tone=light*(1+seam)-dark*58+salt*17
      const i=(x+width*y)*4
      image.data[i]=tone+8-37*dark
      image.data[i+1]=tone
      image.data[i+2]=tone-4-13*dark
      image.data[i+3]=255
    }
  }
  ctx.putImageData(image,0,0)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.anisotropy=4
  const pos=[],uv=[],ix=[]
  // From the landward lip down to the toe at x=35.6 on the waterline.
  const rim=[[33.707,.055,1],[33.707,.191,12],[33.722,.208,14],
    [34.017,.208,39],[34.037,.19,42],[34.037,.012,55],[35.87,-1.29,255]]
  for(let i=1;i<rim.length;i++)for(let j=-8;j<8;j++){
    const base=pos.length/3
    for(const [x,y,v] of [rim[i-1],rim[i]])for(const u of [j,j+1]){
      pos.push(x,y,u*12.8)
      uv.push(u,1-v/height)
    }
    ix.push(base,base+1,base+2,base+2,base+1,base+3)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(ix);geo.computeVertexNormals()
  const wall=new T.Mesh(geo,new T.MeshLambertMaterial({map,side:T.DoubleSide}))
  wall.name='Granite seawall';scene.add(wall)
  return camera=>{
    wall.visible=camera.position.x>4
    wall.position.z=Math.round(camera.position.z/12.8)*12.8
  }
}

export function parkFurniture(scene,solids,batch){
  const items=[],updateWall=seawall(scene)
  const bikes=cycles(batch),bin=recycling(batch),shade=batch()
  function place(source,x,z,w,d){
    const mesh=source.clone()
    mesh.position.set(x,.076,z)
    scene.add(mesh);items.push(mesh)
    solids.push({x,z,w,d})
    const line=source===bikes
    const floor=(u,v)=>[x+u*w-.32*(.5+u),.090,z+v*d+.63*(.5+u)]
    shade.quad(floor(-.53,-.53),floor(-.53,.53),floor(.53,.53),floor(.53,-.53),0x152033)
    if(line)for(const i of [-1,1])for(const sign of [-1,1]){
      const a=z+i*.97+sign*.54
      shade.quad([x-.055,.089,a-.144],[x-.055,.089,a+.144],[x+.055,.089,a+.144],[x+.055,.089,a-.144],0x141525)
    }
  }
  for(const z of [-198,-138,-26,84,147.5,228]){
    place(bikes,10.36,z,.52,3.66)
    place(bin,10.36,z+3.6,.47,1.12)
  }
  for(const z of [-259,-197,-104,-39,23,101,146,223])place(bin,24.06,z,.43,1.08)
  const shadow=shade.mesh('Street fixture shadows')
  Object.assign(shadow.material,{depthWrite:false,transparent:true,opacity:.24,forceSinglePass:true})
  scene.add(shadow)
  return camera=>{
    const {x,z}=camera.position
    updateWall(camera)
    shadow.visible=scene.userData.period<2 && x>-72
    for(const m of items)m.visible=(m.position.x-x)**2+(m.position.z-z)**2<69**2
  }
}

// A sunlight projection follows vehicle orientation and the sun's elevation.
// Project two contours, then form the hull to avoid stacking translucent faces.
export function vehicleShade(scene){
  const geo=new T.BufferGeometry(),v=new T.BufferAttribute(new Float32Array(54),3)
  v.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',v)
  const indices=[]
  for(let i=1;i<16;i++)indices.push(0,i,i+1)
  geo.setIndex(indices)
  const mat=new T.MeshBasicMaterial({color:0x10182d,opacity:.34,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false})
  const mesh=new T.Mesh(geo,mat)
  mesh.name='Vehicle • projected silhouette';mesh.frustumCulled=false
  scene.add(mesh)
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
  const points=Array.from({length:16},()=>[0,0]),poly=[]
  const dims=[[1,2.31,1.28],[.93,1.975,1.48],[1.04,2.37,1.77]]
  let lastHeading,lastPeriod,lastVehicle
  return (car,camera,onRoad)=>{
    const period=scene.userData.period
    mesh.visible=period<2&&Math.hypot(camera.position.x-car.x,camera.position.z-car.z)<75
    if(!mesh.visible)return
    mesh.position.set(car.x,onRoad?.025:.098,car.z)
    if(lastHeading===car.heading&&lastPeriod===period&&lastVehicle===car.vehicle)return
    lastHeading=car.heading;lastPeriod=period;lastVehicle=car.vehicle
    const [w,d,h]=dims[car.vehicle]||dims[0],s=sin(car.heading),c=cos(car.heading)
    const stretch=period===0?2.02:1.24
    mat.opacity=period===0?.31:.36
    let idx=0
    for(const side of [-1,1])for(const end of [-1,1]){
      const add=(x,z,y)=>{
        const p=points[idx++]
        p[0]=x*c-z*s-.47*y*stretch
        p[1]=x*s+z*c+.88*y*stretch
      }
      add(w*.9*side,d*end,.44)
      add(w*side,d*.86*end,.52)
      add(w*.76*side,d*.47*end+.17,h*.91)
      add(w*.67*side,d*.42*end+.17,h)
    }
    points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
    poly.length=0
    for(const step of [1,-1]){
      const start=poly.length
      for(let i=0;i<points.length;i++){
        const p=points[step<0?points.length-1-i:i]
        while(poly.length>=start+2&&cross(poly.at(-2),poly.at(-1),p)<=0)poly.pop()
        poly.push(p)
      }
      poly.pop()
    }
    poly.forEach(([x,z],i)=>v.setXYZ(i,x,0,z))
    geo.setDrawRange(0,3*(poly.length-2))
    v.needsUpdate=true
  }
}
