import {
  VertexBuffer, VertexFormat, IndexBuffer, BUFFER_STATIC, BUFFER_DYNAMIC,
  INDEXFORMAT_UINT8, INDEXFORMAT_UINT16, INDEXFORMAT_UINT32, PRIMITIVE_TRIANGLES,
  TYPE_FLOAT32
} from 'playcanvas'
import {DynamicDrawUsage} from 'three'

const semantics={
  position:'POSITION',normal:'NORMAL',color:'COLOR',uv:'TEXCOORD0',kind:'ATTR8',
  instanceMatrix:'ATTR10',instanceColor:'ATTR14'
}
const vertexNames=['position','normal','color','uv','kind']

// Three's ranges count scalar components. PlayCanvas unlock takes byte ranges
// aligned to four bytes. Collapse adjacent edits into a single sub-data upload.
function update(stream){
  const {attribute,buffer,version}=stream
  if(version===attribute.version)return
  const {array,updateRanges}=attribute
  if(array!==buffer.storage){
    if(!buffer.setData(array))throw Error('Buffer size changed in place')
  }else if(updateRanges.length&&attribute.version===version+1){
    let start=array.length,end=0
    for(let i=0;i<updateRanges.length;i++){
      const range=updateRanges[i]
      start=Math.min(start,range.start)
      end=Math.max(end,range.start+range.count)
    }
    const first=Math.floor(start*array.BYTES_PER_ELEMENT/4)*4
    const last=Math.ceil(end*array.BYTES_PER_ELEMENT/4)*4
    if(last>array.byteLength)buffer.unlock()
    else if(last>first)buffer.unlock(first,last-first)
  }else{
    // A culled mesh may have missed earlier edits to a different range.
    buffer.unlock()
  }
  attribute.clearUpdateRanges()
  stream.version=attribute.version
}

export function createBuffers(device){
  const geometries=new WeakMap(),instances=new WeakMap()
  const formats=new Map(),streams=new WeakMap()
  let count=0

  function formatFor(name,attribute){
    const key=name+attribute.itemSize
    let format=formats.get(key)
    if(!format){
      const layout=name==='instanceMatrix'
        ? ['ATTR10','ATTR11','ATTR12','ATTR13'].map(semantic=>({semantic,type:TYPE_FLOAT32,components:4}))
        : [{semantic:semantics[name],type:TYPE_FLOAT32,components:attribute.itemSize}]
      format=new VertexFormat(device,layout)
      format.instancing=name==='instanceMatrix'||name==='instanceColor'
      formats.set(key,format)
    }
    return format
  }

  // Keep separate streams so moving a wrist only uploads its positions. Some
  // posed variants also reuse the source geometry's normal and color arrays.
  function retain(name,attribute){
    let stream=streams.get(attribute)
    if(!stream){
      const {array,count,version}=attribute
      const usage=attribute.usage===DynamicDrawUsage||attribute.isInstancedBufferAttribute?BUFFER_DYNAMIC:BUFFER_STATIC
      let buffer
      if(name==='index'){
        const type=array instanceof Uint32Array?INDEXFORMAT_UINT32:array instanceof Uint16Array?INDEXFORMAT_UINT16:INDEXFORMAT_UINT8
        buffer=new IndexBuffer(device,type,count,usage,array)
      }else{
        if(!(array instanceof Float32Array))throw Error('Expected float vertex data for '+name)
        buffer=new VertexBuffer(device,formatFor(name,attribute),count,{usage,data:array})
      }
      attribute.clearUpdateRanges()
      stream={attribute,buffer,version,refs:0}
      streams.set(attribute,stream)
    }
    stream.refs++
    return stream
  }

  function release(stream){
    if(stream&&--stream.refs===0){
      stream.buffer.destroy()
      streams.delete(stream.attribute)
    }
  }

  function createGeometry(geometry){
    const vertices=[]
    for(const name of vertexNames){
      const attribute=geometry.attributes[name]
      if(attribute)vertices.push(retain(name,attribute))
    }
    const index=geometry.index&&retain('index',geometry.index)
    const primitive={type:PRIMITIVE_TRIANGLES,indexed:!!index,indexBuffer:index?.buffer??null,base:0,count:0}
    const entry={vertices,index,primitive}
    geometries.set(geometry,entry)
    count++
    geometry.addEventListener('dispose',function dispose(){
      geometry.removeEventListener('dispose',dispose)
      for(const stream of vertices)release(stream)
      release(index)
      geometries.delete(geometry)
      count--
    })
    return entry
  }

  function bindStream(stream){
    update(stream)
    device.setVertexBuffer(stream.buffer)
  }

  function bindInstances(mesh){
    let entry=instances.get(mesh)
    if(!entry){
      entry={matrix:retain('instanceMatrix',mesh.instanceMatrix),color:null}
      instances.set(mesh,entry)
      mesh.addEventListener('dispose',function dispose(){
        mesh.removeEventListener('dispose',dispose)
        release(entry.matrix)
        release(entry.color)
        instances.delete(mesh)
      })
    }
    bindStream(entry.matrix)
    // setColorAt allocates instanceColor lazily, after an empty batch is primed.
    if(mesh.instanceColor&&!entry.color)entry.color=retain('instanceColor',mesh.instanceColor)
    if(entry.color)bindStream(entry.color)
  }

  function bind(mesh){
    const {geometry}=mesh
    const {vertices,index,primitive}=geometries.get(geometry)??createGeometry(geometry)
    for(let i=0;i<vertices.length;i++)bindStream(vertices[i])
    if(index)update(index)
    if(mesh.isInstancedMesh)bindInstances(mesh)
    const total=geometry.index?.count??geometry.attributes.position.count
    const {start,count}=geometry.drawRange
    primitive.base=Math.min(total,Math.max(0,start))
    primitive.count=Math.max(0,Math.min(total,start+count)-primitive.base)
    return primitive
  }

  // Use the device's own VAO cache with the same stream order as draw().
  // No shader or material is needed to prime hidden pose variants.
  function prepare(mesh){
    try{
      const primitive=bind(mesh)
      device.setBuffers(primitive.indexBuffer)
    }finally{
      device.clearVertexBuffer()
    }
  }

  return {prepare,bind,get count(){return count}}
}
