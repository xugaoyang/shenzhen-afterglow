import * as T from 'three'

import {skies,sunVector} from './daylight.js'

function generator(seed){
  return ()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
}

function lightBatch(){
  const pos=[],colors=[]
  const c=new T.Color()
  function rect(x,y,z,dx,dz,h,hex){
    c.setHex(hex)
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      pos.push(x+dx*a,y+h*b,z+dz*a)
      colors.push(c.r,c.g,c.b)
    }
  }
  function mesh(name){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const mat=new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide,
      transparent:true,opacity:.82,depthWrite:false,blending:T.AdditiveBlending})
    mat.forceSinglePass=true
    const object=new T.Mesh(geo,mat)
    object.name=name;object.visible=false
    return object
  }
  return {rect,mesh}
}

function nightLights(scene){
  const rand=generator(249),stars=lightBatch(),bay=lightBatch()
  // Camera-relative star dome behind all driveable scenery.
  for(let i=0;i<1850;i++){
    const a=rand()*2*Math.PI,h=.085+rand()*.908,r=Math.sqrt(1-h*h)*1370
    const u=Math.cos(a),v=Math.sin(a),size=.48+rand()**4*1.58
    stars.rect(u*r,h*1370,v*r,-v*size,u*size,size,rand()<.7?0xb7d3ff:0xffe9cb)
  }
  // Window anchors come from the building definition, not triangle order.
  const lights=[0x7cd1ff,0xffcc8b,0xfca0cc,0xbdb8ff]
  for(const {x,y,z,w,d,h} of scene.userData.bayWindows||[]){
    const hex=lights[Math.floor(rand()*4)]
    for(let v=3;v<h-1;v+=4.4){
      if(rand()<.38)continue
      const f=.2+rand()*.6
      bay.rect(x+w*f-(d?.4:0),y+v,z+d*f+Math.sign(w)*.4,w*.13,d*.13,.58,hex)
    }
  }
  for(let x=34;x<798;x+=24){
    const z=-355-.13*(x-34),y=12+5*Math.sin(Math.PI*Math.min(1,(x-34)/430))
    bay.rect(x,y+4.68,z+3.9,.83,0,.39,0xffda99)
    bay.rect(x+12,y+.27,z+5.2,12,-1.56,.22,0x6fbdff)
  }
  for(const [x,dir] of [[154,-1],[346,1]]){
    const y=12+5*Math.sin(Math.PI*(x-34)/430)
    for(let j=0;j<=18;j++){
      const f=j/18
      bay.rect(x+dir*12*f,y+4+58*f,-355-.13*(x-34)+11-7*f,.42,0,.76,j===18?0xff4b63:0x8edfff)
    }
  }
  const dome=stars.mesh('Stars over Nanshan'),harbour=bay.mesh('Bay skyline lights')
  scene.add(dome,harbour)
  return (period,camera)=>{
    dome.visible=period===2
    if(dome.visible)dome.position.copy(camera.position)
    harbour.visible=period>=2
    harbour.material.opacity=period===3?.34:.79
  }
}

// Rain lives inside the scene, behind the HUD. Drops are depth-tested against
// the same car, road and buildings in both renderers and appear in photos.
function showers(scene){
  const rand=generator(902),seeds=new Float32Array(2300*4)
  for(let i=0;i<seeds.length;i++)seeds[i]=rand()
  const maxDrops=850
  const position=new T.BufferAttribute(new Float32Array(maxDrops*18),3).setUsage(T.DynamicDrawUsage)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',position)
  geo.setDrawRange(0,0)
  const mat=new T.MeshBasicMaterial({color:0xc1deff,transparent:true,opacity:.26,fog:false,
    blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
  mat.forceSinglePass=true
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false;mesh.visible=false;mesh.name='Bayside rain'
  scene.add(mesh)
  const wrap=(v,n)=>v-n*Math.floor(v/n)
  return function rain(enabled,camera,model,t){
    mesh.visible=enabled
    if(!enabled)return
    camera.updateMatrixWorld()
    const {x:cx,y:cy,z:cz}=camera.position
    const m=camera.matrixWorld.elements,p=camera.projectionMatrix.elements
    const speed=model.player?.speed||0,heading=model.player?.heading||0
    const sx=Math.sin(heading)*speed-1.6,sz=-Math.cos(heading)*speed-.72
    let n=0
    for(let i=0;i<seeds.length&&n<maxDrops*6;i+=4){
      const a=seeds[i+3]
      const x=wrap(seeds[i]*34+1.6*t-cx,34)-17,z=wrap(seeds[i+2]*34+.72*t-cz,34)-17
      const d=-x*m[8]-z*m[10]
      if(d< -12)continue
      const y=wrap(seeds[i+1]*17-t*(11+6*a),17)-cy
      const depth=d-y*m[9]
      if(depth<1.25||Math.abs((x*m[0]+y*m[1]+z*m[2])*p[0])>depth*1.05||
         Math.abs((x*m[4]+y*m[5]+z*m[6])*p[5])>depth*1.08)continue
      const width=depth*(.00048+.00058*a)
      const dx=width*m[0],dy=width*m[1],dz=width*m[2]
      const step=Math.min(.018,.0027*depth)*(.66+.52*a)
      const X=x+cx,Y=y+cy,Z=z+cz
      const A=X+sx*step,B=Y+step*(11+6*a),C=Z+sz*step
      position.setXYZ(n++,X-dx,Y-dy,Z-dz)
      position.setXYZ(n++,X+dx,Y+dy,Z+dz)
      position.setXYZ(n++,A+dx,B+dy,C+dz)
      position.setXYZ(n++,X-dx,Y-dy,Z-dz)
      position.setXYZ(n++,A+dx,B+dy,C+dz)
      position.setXYZ(n++,A-dx,B-dy,C-dz)
    }
    geo.setDrawRange(0,n)
    position.needsUpdate=true
  }
}

export function buildAtmosphere(scene,sky){
  const {light,fill}=scene.userData.lighting
  const period=sky.material.uniforms.period, rain=showers(scene), lights=nightLights(scene)
  const {sun}=sky.material.uniforms
  const water=scene.userData.bayWater
  if(water)Object.assign(water.uniforms,{bayPeriod:period,sun})
  const bayColors=new Map()
  scene.traverse(({material})=>{
    const tones=material?.userData?.weatherTints
    if(tones)bayColors.set(material,tones)
    const light=material?.userData?.coatLight
    if(light)Object.assign(light,{period,sun})
  })
  let last
  return function update(model,t,camera){
    const weather=Object.hasOwn(skies,model.weather)?model.weather:'sunset'
    const profile=skies[weather]
    if(last!==weather){
      last=scene.userData.weather=weather
      period.value=scene.userData.period=profile.period
      sky.material.uniforms.sun.value.fromArray(sunVector(profile)).normalize()
      light.position.copy(sky.material.uniforms.sun.value).multiplyScalar(120)
      light.color.setHex(profile.key);light.intensity=profile.strength
      fill.color.setHex(profile.sky);fill.groundColor.setHex(profile.ground);fill.intensity=profile.fill
      scene.fog.color.setHex(profile.fog);scene.fog.density=profile.density
      for(const [material,tones] of bayColors)material.color.setHex(tones[profile.period])
    }
    lights(profile.period,camera)
    rain(profile.period===3&&!model.room,camera,model,t)
  }
}
