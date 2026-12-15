import test from 'node:test'
import assert from 'node:assert/strict'
import {WebglGraphicsDevice} from 'playcanvas'
import {Mesh,Matrix4,BufferGeometry,Float32BufferAttribute,OrthographicCamera} from 'three'
import {engineChoice} from '../src/scene/engine.js'
import {createVisibility} from '../src/scene/playcanvas/visibility.js'

test('Engine override is session-only and accepts only known backends',()=>{
  const stored=key=>{assert.equal(key,'afterglow-engine-v1');return 'three'}
  assert.equal(engineChoice('',stored),'three')
  assert.equal(engineChoice('?engine=playcanvas&test=1',stored),'playcanvas')
  assert.equal(engineChoice('?engine=auto',stored),'auto')
  assert.equal(engineChoice('?engine=invalid',stored),'three')
  assert.equal(engineChoice('',()=>{throw Error('storage disabled')}),'auto')
  assert.equal(engineChoice('',()=>null),'auto')
})

function street(indexed,alternating=false){
  const device=Object.create(WebglGraphicsDevice.prototype)
  device.extMultiDraw={}
  const g=new BufferGeometry(),v=[]
  for(let i=0;i<12;i++){
    const x=alternating?i%2*100:Math.floor(i/4)*100
    for(let j=0;j<48;j++)v.push(x,0,0,x+1,0,0,x,1,0)
  }
  g.setAttribute('position',new Float32BufferAttribute(v,3))
  if(indexed)g.setIndex([...Array(v.length/3).keys()])
  const mesh=new Mesh(g),visibility=createVisibility(device)
  visibility.prepare(mesh)
  const clip=new OrthographicCamera(90,110,10,-10,-1,1).projectionMatrix
  return {mesh,g,device,at:()=>visibility.ranges(mesh,clip)}
}

for(const indexed of [true,false])test('Cut offscreen street runs with correct '+(indexed?'index bytes':'vertex offsets'),()=>{
  const {mesh,g,at}=street(indexed)
  const row=at()
  assert.equal(row.visible,4*48*3)
  assert.equal(row.commands.count,1)
  assert.equal(row.commands.impl.glOffsetsBytes[0],row.visible*(indexed?2:1))
  mesh.matrixWorld.makeTranslation(600,0,0)
  assert.equal(at().visible,0)
  mesh.matrixWorld.copy(new Matrix4())
  g.setDrawRange(0,12)
  assert.equal(at(),null)
  g.setDrawRange(0,Infinity)
  g.attributes.position.needsUpdate=true
  assert.equal(at(),null)
  g.dispose()
  assert.equal(at(),null)
})

test('Keep one regular draw for highly fragmented batches without multi-draw',()=>{
  const {device,at}=street(true,true)
  assert.equal(at().commands.count,6)
  device.extMultiDraw=null
  assert.equal(at(),null)
})

test('Static street groups retain clipped runs across a whole rejected block and a short tail',()=>{
  const device=Object.create(WebglGraphicsDevice.prototype)
  device.extMultiDraw={}
  const g=new BufferGeometry(),v=[]
  for(let i=0;i<51;i++){
    const x=(i>=14&&i<16||i>=32&&i<34||i===50)?100:0
    for(let j=0;j<48;j++)v.push(x,0,0,x+1,0,0,x,1,0)
  }
  g.setAttribute('position',new Float32BufferAttribute(v,3))
  const mesh=new Mesh(g),visibility=createVisibility(device)
  visibility.prepare(mesh)
  const clip=new OrthographicCamera(90,110,10,-10,-1,1).projectionMatrix
  const row=visibility.ranges(mesh,clip)
  assert.equal(row.visible,5*48*3)
  assert.equal(row.commands.count,3)
  assert.deepEqual([...row.commands.impl.glOffsetsBytes.slice(0,3)],[14,32,50].map(i=>i*48*3))
  mesh.matrixWorld.makeTranslation(600,0,0)
  assert.equal(visibility.ranges(mesh,clip).visible,0)
})
