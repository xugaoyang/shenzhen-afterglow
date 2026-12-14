// An optional software backend for browsers that cannot create a WebGL 2
// context. The embedded module has no imports, fetches or worker setup.
// If Wasm is unavailable or memory is tight the JS renderer can redraw
// the same frame. Scene state, controls and the clock stay in JavaScript.
const page=65536
const matrices=page,lookup=page+256,frame=page*2
const textureStart=frame+12*1024*1024
const limit=128*1024*1024
const align=n=>(n+7)&~7

export function accelerator(encode){
  if(typeof __AFTERGLOW_RASTER__==='undefined'||typeof WebAssembly==='undefined')return null
  try{
    const code=Uint8Array.from(atob(__AFTERGLOW_RASTER__),c=>c.charCodeAt(0))
    const kernel=new WebAssembly.Instance(new WebAssembly.Module(code)).exports
    if(kernel.memory.buffer.byteLength>page)return null
    let memory,matrix
    function reserve(end){
      if(end>limit)throw new RangeError('Software memory limit')
      const missing=end-kernel.memory.buffer.byteLength
      if(missing<=0)return
      // Grow in chunks so multiple adjacent textures share one rebind.
      const pages=Math.ceil(missing/page)
      kernel.memory.grow(memory?Math.min((limit-memory.length)/page,Math.ceil(pages/64)*64):pages)
      memory=new Uint8Array(kernel.memory.buffer)
      matrix=new Float64Array(memory.buffer,matrices,32)
    }
    reserve(frame)
    memory.set(encode,lookup)
    let pool=textureStart
    const maps=new WeakMap()
    function upload(image,key){
      if(!image)return 0
      const pixels=image.data
      let entry=maps.get(key)
      if(entry?.pixels===pixels)return entry.offset
      // Facades share a material and replace their atlas on weather changes.
      if(!entry||entry.size<pixels.byteLength){
        entry={offset:pool,size:pixels.byteLength}
        pool+=align(entry.size)
        reserve(pool)
        maps.set(key,entry)
      }
      memory.set(pixels,entry.offset)
      entry.pixels=pixels
      return entry.offset
    }
    function begin(image,w,h,ox,oy,fx,fy,fr,fg,fb,fog,period,physical,sky,ground,direct,sun,eye){
      const depth=frame+image.length,end=depth+image.length
      if(end>textureStart)throw new RangeError('Software framebuffer size')
      reserve(end)
      memory.set(image,frame)
      memory.fill(0,depth,end)
      kernel.screen(w,h,frame,depth,ox,oy,fr,fg,fb,fog)
      kernel.camera(w,h,ox,oy,fx,fy)
      kernel.lighting(period,!!physical,sky.r,sky.g,sky.b,ground.r,ground.g,ground.b,
        direct.r,direct.g,direct.b,sun.x,sun.y,sun.z,eye.x,eye.y,eye.z,lookup)
    }
    function end(image){
      image.set(memory.subarray(frame,frame+image.length))
    }

    // Reuse one mesh's working space. Never retain a second copy of the
    // entire city. Pose attributes may change between any two draw calls.
    let scratch,position,uvs,indices,step,vertices,faces,front,mask,projected,textured
    // Cache only byte views. Always transfer current data for moving actors.
    const bytes=new WeakMap()
    function copy(data){
      if(!data)return 0
      const ptr=scratch
      scratch+=align(data.byteLength)
      let src=bytes.get(data)
      if(!src){
        src=new Uint8Array(data.buffer,data.byteOffset,data.byteLength)
        bytes.set(data,src)
      }
      memory.set(src,ptr)
      return ptr
    }
    function mesh(pos,uv,index,len,count,normals,colors,size,city,mat,tex,lit,opacity,cutout,add,foggy,frontOnly){
      const map=upload(tex,city?mat:tex)
      textured=!!map
      if(!map)uv=null
      const role=mat.userData.carFinish
      const light=mat.userData.coatLight?.sun?.value
      const normal=!city&&lit&&(role||mat.userData.smoothCPU||mat.isMeshStandardMaterial)?normals:null
      const tint=city?.colors
      if(tint)colors=null
      scratch=pool
      // 24 or 40 projected bytes plus one clip flag per vertex. Allow
      // for alignment and five 80-byte corners used by near-plane clipping.
      reserve(pool+pos.byteLength+(uv?.byteLength||0)+(index?.byteLength||0)+(normal?.byteLength||0)
        +(colors?.byteLength||0)+(tint?.byteLength||0)+(textured?41:25)*len+512)
      position=copy(pos);uvs=copy(uv);indices=copy(index)
      const colorPtr=copy(colors),normalPtr=copy(normal),cityPtr=copy(tint)
      step=index?.BYTES_PER_ELEMENT||0
      vertices=len;faces=count;front=frontOnly
      mask=scratch;projected=mask+align(len)
      kernel.surface(map,tex?.width||1,tex?.height||1,opacity,cutout,add,mat.transparent,foggy)
      kernel.finish(position,colorPtr,size,normalPtr,cityPtr,lit,!!normal,
        role==='paint'?1:role==='glass'?2:0,mat.specular?.r||0,mat.shininess||0,
        light?.x||0,light?.y||0,light?.z||0)
    }
    function instance(world,view,r,g,b){
      matrix.set(world);matrix.set(view,16)
      kernel.pose(matrices,r,g,b)
      kernel.draw(matrices+128,position,uvs,vertices,indices,step,faces,front,mask,projected,textured)
    }
    return {begin,mesh,instance,end,upload}
  }catch{
    return null
  }
}
