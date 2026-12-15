import {Group,Mesh} from 'three'

// Alternative geometries are swapped onto an existing mesh. They never
// appear as separate scene children for the normal preparation traversal.
export function alternateGeometry(geometry){
  return geometry?.userData.grip??geometry?.userData.distant
}

// Keep the fixed-size district resident. Count shared geometry only once.
// This is an estimate of buffer bytes, not texture memory or process memory.
export function geometryBytes(scenes){
  const buffers=new Set()
  let bytes=0
  function add(attribute){
    const storage=attribute?.array?.buffer
    if(storage&&!buffers.has(storage)){
      buffers.add(storage)
      bytes+=storage.byteLength
    }
  }
  for(const scene of scenes)scene.traverse(o=>{
    if(!o.geometry)return
    for(const geo of [o.geometry,alternateGeometry(o.geometry)]){
      if(!geo)continue
      add(geo.index)
      for(const attr of Object.values(geo.attributes))add(attr)
    }
    add(o.instanceMatrix);add(o.instanceColor)
  })
  return bytes
}

// A zero-count render still binds materials, uploads buffers and configures
// vertex arrays in Three r180. This also covers hidden variants and meshes
// behind the camera, without rasterising another view of the whole city.
// Never yield while the scene is in this temporary state.
export function primeBuffers(renderer,scene,camera){
  const hidden=[],culled=[],ranges=new Map()
  // Prepare the first grip and distant runner before either comes into view.
  const variants=new Group(),seen=new Set()
  scene.traverse(o=>{
    const alternate=alternateGeometry(o.geometry)
    if(alternate&&!seen.has(alternate)){
      seen.add(alternate)
      variants.add(new Mesh(alternate,o.material))
    }
  })
  const sort=renderer.sortObjects
  try{
    scene.add(variants)
    scene.traverse(o=>{
      if(!o.visible&&!o.isLight){hidden.push(o);o.visible=true}
      const geo=o.geometry
      if(!geo)return
      if(o.frustumCulled){culled.push(o);o.frustumCulled=false}
      if(!ranges.has(geo)){
        if(!geo.boundingSphere)geo.computeBoundingSphere()
        ranges.set(geo,geo.drawRange.count)
        geo.drawRange.count=0
      }
    })
    renderer.sortObjects=false
    renderer.render(scene,camera)
  }finally{
    scene.remove(variants)
    renderer.sortObjects=sort
    for(const o of hidden)o.visible=false
    for(const o of culled)o.frustumCulled=true
    for(const [geo,count] of ranges)geo.drawRange.count=count
  }
}

// Work is admitted only during the loading screen, before controls, clocks
// and traffic start. Yield between heavy jobs so progress and input can paint.
export async function prepareDistrict({renderer,scene,camera,body,streetCars,prepareActor,room,updateStreets,progress}){
  const rain=updateStreets.prepareRainAsync()
  const pause=()=>new Promise(resolve=>setTimeout(resolve,0))
  progress('准备街头车辆',.16)
  await pause()
  for(const style of ['taxi','car','suv']){
    streetCars.prepare(style)
    await pause()
  }
  progress('准备街区居民',.31)
  for(let i=0;i<=8;i++){
    prepareActor(i)
    if(i%3===2)await pause()
  }
  progress('布置沿街店铺',.45)
  const rooms=[]
  for(const id of ['garage','shop','home']){
    rooms.push(room(id))
    await pause()
  }
  progress('整备车库',.62)
  for(const root of [body,rooms[0].showCar]){
    for(const i of [1,2]){
      root.userData.prepare(i)
      await pause()
    }
  }
  const wet=await rain
  const scenes=[scene,...rooms.map(r=>r.scene)]
  if(renderer.prepareScenes){
    progress('准备街景和动作',.74)
    await renderer.prepareScenes(scenes,wet,updateStreets.rainPaint,pause,progress)
  }
  if(renderer.isWebGLRenderer){
    progress('准备光影和路面',.74)
    renderer.initTexture(wet)
    const stripes=updateStreets.rainPaint
    renderer.initTexture(stripes.material.map)
    await renderer.compileAsync(stripes,camera,scene)
    // Use each room's own lighting. Compiling all material permutations
    // against outdoor lighting produces a cache miss at the first doorway.
    for(const [i,space] of scenes.entries()){
      await renderer.compileAsync(space,camera)
      primeBuffers(renderer,space,camera)
      progress('准备街景',.82+.04*i)
      await pause()
    }
  }
  if(renderer.prepare){
    progress('准备天空和海面',.78)
    for(let period=0;period<4;period++){
      await pause()
      renderer.prepare(period,scene)
      progress('准备天空和海面',.82+.04*period)
    }
  }
  return geometryBytes(scenes)
}
