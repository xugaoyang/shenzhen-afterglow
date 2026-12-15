import {
  WebglGraphicsDevice,BlendState,BLENDEQUATION_ADD,BLENDMODE_SRC_ALPHA,
  BLENDMODE_ONE,BLENDMODE_ONE_MINUS_SRC_ALPHA,CLEARFLAG_COLOR,CLEARFLAG_DEPTH,
  CULLFACE_NONE,CULLFACE_BACK,CULLFACE_FRONT,FRONTFACE_CW,FRONTFACE_CCW
} from 'playcanvas'
import {DoubleSide,BackSide,AdditiveBlending,Color,Frustum,Matrix4,Vector3} from 'three'
import {createVisibility} from './visibility.js'
import {alternateGeometry} from '../preparation.js'
import {createBuffers} from './buffers.js'
import {createPrograms} from './programs.js'
import {createTextures} from './textures.js'

const alpha=new BlendState(true,BLENDEQUATION_ADD,BLENDMODE_SRC_ALPHA,BLENDMODE_ONE_MINUS_SRC_ALPHA,
  BLENDEQUATION_ADD,BLENDMODE_ONE,BLENDMODE_ONE_MINUS_SRC_ALPHA)
const add=new BlendState(true,BLENDEQUATION_ADD,BLENDMODE_SRC_ALPHA,BLENDMODE_ONE)
const solidOrder=(a,b)=>a.mesh.renderOrder-b.mesh.renderOrder||a.z-b.z||a.mesh.id-b.mesh.id
const glassOrder=(a,b)=>a.mesh.renderOrder-b.mesh.renderOrder||b.z-a.z||a.mesh.id-b.mesh.id

// PlayCanvas owns the graphics device, passes, programs and GPU resources.
// The procedural city keeps its original transforms, animation and queries.
export function playcanvasRenderer(canvas,gl){
  // Use the canvas' antialiasing. A second multisampled backbuffer would
  // introduce an additional resolve on every frame.
  const device=new WebglGraphicsDevice(canvas,{gl,alpha:false,antialias:false,stencil:false})
  const buffers=createBuffers(device),textures=createTextures(device)
  const programs=createPrograms(device,textures),visibility=createVisibility(device)
  const info={render:{calls:0,triangles:0},memory:{geometries:0,textures:0}}
  const clear={color:[0,0,0,1],depth:1,flags:CLEARFLAG_DEPTH|CLEARFLAG_COLOR}
  const background=new Color(),clip=new Matrix4(),frustum=new Frustum(),center=new Vector3()
  const entries=new WeakMap(),opaque=[],transparent=[]
  let target=null

  async function prepareScenes(scenes,wet,stripes,pause,progress){
    textures.texture(wet)
    const work=[stripes]
    for(const scene of scenes)scene.traverse(o=>{if(o.isMesh)work.push(o)})
    for(const mesh of work)programs.program(mesh)
    let slice=performance.now()
    for(const [i,mesh] of work.entries()){
      visibility.prepare(mesh)
      buffers.prepare(mesh)
      const alternate=alternateGeometry(mesh.geometry)
      if(alternate){
        if(!alternate.boundingSphere)alternate.computeBoundingSphere()
        buffers.prepare({geometry:alternate})
      }
      if(performance.now()-slice>10){
        progress('载入街景和动作',.76+.15*i/work.length)
        await pause()
        slice=performance.now()
      }
    }
    progress('准备光影和海面',.94)
    await programs.finish(pause)
  }

  function enqueue(mesh){
    if(!mesh.isMesh||!mesh.material.visible||mesh.count===0||!mesh.geometry.drawRange.count)return
    if(mesh.frustumCulled&&!frustum.intersectsObject(mesh))return
    let entry=entries.get(mesh)
    if(!entry)entries.set(mesh,entry={mesh,z:0})
    const sphere=mesh.boundingSphere??mesh.geometry.boundingSphere
    if(sphere)center.copy(sphere.center)
    else center.set(0,0,0)
    entry.z=center.applyMatrix4(mesh.matrixWorld).applyMatrix4(clip).z
    if(mesh.material.transparent)transparent.push(entry)
    else opaque.push(entry)
  }

  function submit(queue,camera){
    for(const {mesh} of queue){
      const parts=visibility.ranges(mesh,clip)
      if(parts?.visible===0)continue
      const m=mesh.material,pass=programs.program(mesh)
      programs.bind(mesh,pass,camera)
      device.setDepthState(pass.depth)
      device.setCullMode(m.side===DoubleSide?CULLFACE_NONE:m.side===BackSide?CULLFACE_FRONT:CULLFACE_BACK)
      device.setFrontFace(mesh.matrixWorld.determinant()<0?FRONTFACE_CW:FRONTFACE_CCW)
      device.setBlendState(!m.colorWrite?BlendState.NOWRITE:m.blending===AdditiveBlending?add:m.transparent?alpha:BlendState.NOBLEND)
      device.setAlphaToCoverage(m.alphaToCoverage)
      const primitive=buffers.bind(mesh)
      device.draw(primitive,primitive.indexBuffer,mesh.isInstancedMesh?mesh.count:-1,parts?.commands)
      info.render.calls+=parts&&!device.extMultiDraw?parts.commands.count:1
      info.render.triangles+=(parts?.visible??primitive.count)*(mesh.isInstancedMesh?mesh.count:1)/3
    }
  }

  function render(scene,camera){
    if(device.contextLost)return
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(clip)
    opaque.length=transparent.length=0
    scene.traverseVisible(enqueue)
    opaque.sort(solidOrder)
    transparent.sort(glassOrder)
    programs.frame(scene,camera)
    info.render.calls=info.render.triangles=0
    device.frameStart()
    device.setRenderTarget(textures.target(target))
    device.updateBegin()
    const w=target?.width??gl.drawingBufferWidth,h=target?.height??gl.drawingBufferHeight
    device.setViewport(0,0,w,h)
    device.setScissor(0,0,w,h)
    background.set(scene.background??0).convertLinearToSRGB().toArray(clear.color)
    clear.flags=target?CLEARFLAG_DEPTH:CLEARFLAG_DEPTH|CLEARFLAG_COLOR
    device.clear(clear)
    submit(opaque,camera)
    submit(transparent,camera)
    device.updateEnd()
    device.frameEnd()
    info.memory.geometries=buffers.count
    info.memory.textures=textures.count
  }

  return {
    engine:'PlayCanvas',info,prepareScenes,render,
    setDrawingBufferSize(w,h,scale){device.setResolution(Math.max(1,Math.floor(w*scale)),Math.max(1,Math.floor(h*scale)))},
    setRenderTarget(rt){target=rt},getRenderTarget(){return target}
  }
}
