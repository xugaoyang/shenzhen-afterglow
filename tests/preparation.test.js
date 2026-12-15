import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {primeBuffers,geometryBytes} from '../src/scene/preparation.js'
import {resolution} from '../src/scene/resolution.js'
import {head,animateHead} from '../src/scene/actors/runner-portrait.js'

test('Priming handles hidden, shared and dynamic geometry, restoring state even on context error',()=>{
  const scene=new T.Scene(),group=new T.Group()
  const geo=new T.BoxGeometry()
  geo.setDrawRange(3,12)
  const a=new T.Mesh(geo),b=new T.Mesh(geo)
  a.frustumCulled=false
  group.visible=false;b.visible=false
  group.add(a,b);scene.add(group)
  const renderer={sortObjects:true,render(){
    assert.ok(group.visible&&a.visible&&b.visible)
    assert.ok(!a.frustumCulled&&!b.frustumCulled)
    assert.equal(geo.drawRange.count,0)
    throw Error('lost')
  }}
  assert.throws(()=>primeBuffers(renderer,scene,{}),/lost/)
  assert.ok(!group.visible&&a.visible&&!b.visible)
  assert.ok(!a.frustumCulled&&b.frustumCulled)
  assert.deepEqual(geo.drawRange,{start:3,count:12})
  assert.equal(renderer.sortObjects,true)
})

test('Geometry estimate counts shared buffers once and includes instance storage',()=>{
  const geometry=new T.BoxGeometry()
  const mesh=new T.Mesh(geometry)
  const instanced=new T.InstancedMesh(geometry,mesh.material,5)
  instanced.setColorAt(0,new T.Color())
  const total=geometry.index.array.byteLength+Object.values(geometry.attributes)
    .reduce((n,a)=>n+a.array.byteLength,0)
  assert.equal(geometryBytes([mesh,instanced]),total+5*(16+3)*4)
})

test('Manual resolution stays locked, auto recovery requires two sustained readings',()=>{
  const calls=[]
  const q=resolution(()=>calls.push(q.scale))
  q.select('low');q.adapt(1);q.adapt(1);q.select('low');q.select('toString')
  assert.deepEqual(calls,[.65])
  q.select('auto');q.adapt(.72);q.adapt(.88);q.adapt(.72)
  assert.equal(q.scale,.72)
  q.adapt(1);q.adapt(1)
  assert.deepEqual(calls,[.65,1,.72,1])
})

test('Near and distant runner geometry are both warmed and counted before the first street view',()=>{
  const near=head(),mesh=new T.Mesh(near),scene=new T.Scene()
  scene.add(mesh)
  const warmed=new Set()
  const renderer={render(){
    scene.traverse(o=>{if(o.geometry)warmed.add(o.geometry)})
  }}
  const bytes=geometryBytes([scene])
  primeBuffers(renderer,scene,{})
  assert.equal(mesh.geometry,near)
  assert.equal(scene.children.length,1)
  animateHead(mesh,{distance:80})
  const far=mesh.geometry
  assert.notEqual(far,near)
  assert.ok(warmed.has(near)&&warmed.has(far))
  const cost=g=>g.index.array.byteLength+Object.values(g.attributes).reduce((sum,a)=>sum+a.array.byteLength,0)
  assert.equal(bytes,cost(near)+cost(far))
})
