import {Shader,DepthState,FUNC_LESSEQUAL,FUNC_ALWAYS} from 'playcanvas'
import {Color,Vector3} from 'three'
import {buildShader} from './shaders.js'

// Layers of paint can share one program, but retain separate live uniforms.
// Avoid constructing shader strings and resolving scope names on each draw.
export function createPrograms(device,textures){
  const shaders=new Map(),materials=new WeakMap(),slots=new Map()
  const rgb=new Color(),sun=new Vector3()
  let bound=null
  function slot(name){
    let s=slots.get(name)
    if(!s){
      s={id:device.scope.resolve(name),data:null}
      slots.set(name,s)
    }
    return s
  }
  function assign(s,v){
    if(v?.isTexture)v=textures.texture(v)
    else if(v?.elements)v=v.elements
    else if(v?.toArray){
      s.data??=new Float32Array(v.isVector4?4:v.isVector2?2:3)
      v.toArray(s.data)
      v=s.data
    }
    s.id.setValue(v)
  }
  const set=(name,v)=>assign(slot(name),v)

  function program(mesh){
    const {material:m,geometry:{attributes:a}}=mesh
    const variant=(mesh.isInstancedMesh?1:0)|(mesh.instanceColor?2:0)|(a.color?4:0)|(a.uv?8:0)|(a.normal?16:0)
    let entries=materials.get(m)
    if(!entries)materials.set(m,entries=[])
    if(entries[variant])return entries[variant]
    const {vertex,fragment,attributes,uniforms}=buildShader(mesh)
    const key=vertex+'\n'+fragment
    let shader=shaders.get(key)
    if(!shader){
      shader=new Shader(device,{name:'Afterglow/'+shaders.size,vshader:vertex,fshader:fragment,attributes})
      shaders.set(key,shader)
    }
    const custom=Object.entries(uniforms).map(([k,u])=>({scope:slot(k),uniform:u}))
    for(const {uniform} of custom)if(uniform.value?.isTexture)textures.texture(uniform.value)
    if(m.map)textures.texture(m.map)
    const depth=new DepthState(m.depthTest?FUNC_LESSEQUAL:FUNC_ALWAYS,m.depthWrite)
    if(m.polygonOffset){
      depth.depthBias=m.polygonOffsetUnits
      depth.depthBiasSlope=m.polygonOffsetFactor
    }
    return entries[variant]={shader,custom,depth}
  }

  function activate(shader){
    device.setShader(shader)
    device.activateShader()
    if(!device.shaderValid&&!device.contextLost){
      const gl=device.gl,p=shader.impl
      throw Error(shader.name+' '+[gl.getShaderInfoLog(p.glVertexShader),gl.getShaderInfoLog(p.glFragmentShader),gl.getProgramInfoLog(p.glProgram)].join(' '))
    }
  }
  async function finish(pause){
    for(const shader of shaders.values()){
      while(!shader.ready&&!device.contextLost&&!shader.impl.isLinked(device))await pause()
      activate(shader)
    }
  }
  function frame(scene,camera){
    bound=null
    set('projectionMatrix',camera.projectionMatrix)
    set('viewMatrix',camera.matrixWorldInverse)
    set('cameraPosition',camera.position)
    set('fogDensity',scene.fog?.density??0)
    if(scene.fog)set('fogColor',rgb.copy(scene.fog.color).convertLinearToSRGB())
    for(const light of scene.children){
      if(light.isDirectionalLight){
        set('sunDirection',sun.subVectors(light.position,light.target.position).normalize())
        set('sunColor',rgb.copy(light.color).multiplyScalar(light.intensity))
      }else if(light.isHemisphereLight){
        set('skyColor',rgb.copy(light.color).multiplyScalar(light.intensity))
        set('groundColor',rgb.copy(light.groundColor).multiplyScalar(light.intensity))
      }
    }
  }
  function bind(mesh,pass,camera){
    const m=mesh.material
    set('modelMatrix',mesh.matrixWorld)
    set('modelViewMatrix',mesh.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld))
    // Adjacent limbs often share a material variant. Only their matrices
    // differ. Rebind all live material values after a pass or frame change.
    if(bound===pass)return
    activate(pass.shader)
    bound=pass
    if(!m.isShaderMaterial){
      set('diffuse',m.color)
      set('opacity',m.opacity)
      if(m.map)set('map',m.map)
      if(m.alphaTest)set('alphaTest',m.alphaTest)
      if(m.emissive)set('emissive',rgb.copy(m.emissive).multiplyScalar(m.emissiveIntensity))
      if(m.isMeshPhongMaterial){
        set('specular',m.specular)
        set('shininess',m.shininess)
      }
      if(m.isMeshStandardMaterial){
        set('roughness',m.roughness)
        set('metalness',m.metalness)
      }
    }
    for(const {scope,uniform} of pass.custom)assign(scope,uniform.value)
  }
  return {program,finish,frame,bind}
}
