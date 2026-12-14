import test from 'node:test'
import assert from 'node:assert/strict'
import {WebglGraphicsDevice} from 'playcanvas'
import {BoxGeometry,InstancedMesh,Float32BufferAttribute,Uint32BufferAttribute,Color} from 'three'
import {createBuffers} from '../src/scene/playcanvas/buffers.js'

// Keep the actual PlayCanvas draw path, VAO cache and upload logic. Only the
// WebGL calls are replaced so the checks run without a browser or GPU.
function harness(){
  const uploads=[],edits=[],pointers=[],divisors=[],draws=[],vaos=[]
  const gl={
    UNSIGNED_INT:5125, UNSIGNED_SHORT:5123,
    createBuffer:()=>({}),deleteBuffer(){},bindBuffer(){},
    createVertexArray(){const vao={};vaos.push(vao);return vao},
    deleteVertexArray(){},bindVertexArray(){},enableVertexAttribArray(){},
    vertexAttribPointer(i,n,type,normalized,stride,offset){pointers.push([i,n,stride,offset])},
    vertexAttribDivisor(i,d){divisors.push([i,d])},
    bufferData(target,data){uploads.push(data)},
    bufferSubData(target,offset,data,start,size){edits.push([offset,size??data.byteLength])},
    drawElements(mode,...args){draws.push(args)},
    drawElementsInstanced(mode,...args){draws.push(args)},
    drawArrays(mode,...args){draws.push(args)}
  }
  const device=Object.assign(Object.create(WebglGraphicsDevice.prototype),{
    gl,glType:[],glPrimitive:[],buffers:new Set(),_vram:{vb:0,ib:0},vertexBuffers:[],
    shader:{impl:{uniforms:[],samplers:[]}},shaderValid:true,_drawCallsPerFrame:0
  })
  const buffers=createBuffers(device)
  function draw(mesh){
    const p=buffers.bind(mesh)
    device.draw(p,p.indexBuffer,mesh.isInstancedMesh?mesh.count:-1)
    return p
  }
  return {buffers,device,draw,uploads,edits,pointers,divisors,draws,vaos}
}

test('Priming uploads hidden geometry, including facade kind and RGBA, then reuses its VAO',()=>{
  const h=harness(),geometry=new BoxGeometry(),mesh={geometry}
  geometry.setAttribute('kind',new Float32BufferAttribute(new Float32Array(24),1))
  geometry.setAttribute('color',new Float32BufferAttribute(new Float32Array(24*4),4))
  geometry.setDrawRange(0,0)
  h.buffers.prepare(mesh)
  assert.equal(h.device.vertexBuffers.length,0)
  assert.equal(h.uploads.length,6)
  assert.deepEqual(h.pointers,[[0,3,12,0],[1,3,12,0],[4,4,16,0],[5,2,8,0],[8,1,4,0]])
  geometry.setDrawRange(3,9)
  const primitive=h.draw(mesh)
  geometry.setDrawRange(33,Infinity)
  assert.equal(h.draw({geometry}),primitive)
  assert.deepEqual(h.draws,[[9,5123,6],[3,5123,66]])
  assert.equal(h.vaos.length,1)
  assert.equal(h.uploads.length,6)
  assert.equal(h.edits.length,0)
  geometry.dispose()
  assert.equal(h.device.buffers.size,0)
  assert.equal(h.buffers.count,0)
})

test('Instances share geometry, keep separate matrices, add colors lazily and only upload dirty ranges',()=>{
  const h=harness(),geometry=new BoxGeometry()
  geometry.setIndex(new Uint32BufferAttribute(geometry.index.array,1))
  const a=new InstancedMesh(geometry,undefined,8),b=new InstancedMesh(geometry,undefined,2)
  a.count=0
  h.buffers.prepare(a)
  h.draw(a)
  assert.equal(h.draws.length,0)
  assert.deepEqual(h.pointers.slice(-4),[[10,4,64,0],[11,4,64,16],[12,4,64,32],[13,4,64,48]])
  assert.deepEqual(h.divisors,[[10,1],[11,1],[12,1],[13,1]])
  a.count=2
  a.setColorAt(0,new Color())
  h.draw(a)
  assert.deepEqual(h.divisors.at(-1),[14,1])
  a.instanceMatrix.addUpdateRange(16,16)
  a.instanceMatrix.needsUpdate=true
  a.instanceColor.addUpdateRange(0,6)
  a.instanceColor.needsUpdate=true
  h.draw(a)
  h.draw(b)
  assert.deepEqual(h.edits,[[64,64],[0,24]])
  assert.deepEqual(h.draws.at(-1),[36,5125,0,2])
  assert.equal(h.buffers.count,1)
  assert.equal(h.uploads.length,7)
  a.dispose()
  b.dispose()
  geometry.dispose()
  assert.deepEqual(h.device._vram,{vb:0,ib:0})
})

test('Pose variants share normals and UVs, and refresh missed changes after culling',()=>{
  const h=harness(),base=new BoxGeometry().toNonIndexed(),pose=base.clone()
  pose.setAttribute('uv',base.attributes.uv)
  pose.setAttribute('normal',base.attributes.normal)
  h.buffers.prepare({geometry:base})
  h.buffers.prepare({geometry:pose})
  base.dispose()
  assert.equal(h.uploads.length,4)
  assert.equal(h.device.buffers.size,3)
  const p=pose.attributes.position
  p.addUpdateRange(6,3)
  p.needsUpdate=true
  pose.setDrawRange(3,6)
  h.draw({geometry:pose})
  assert.deepEqual(h.draws,[[3,6]])
  assert.deepEqual(p.updateRanges,[])
  p.needsUpdate=true
  p.addUpdateRange(15,3)
  p.needsUpdate=true
  h.draw({geometry:pose})
  assert.deepEqual(h.edits,[[24,12],[0,p.array.byteLength]])
  pose.dispose()
  assert.equal(h.device.buffers.size,0)
})
