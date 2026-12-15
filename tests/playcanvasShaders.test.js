import test from 'node:test'
import assert from 'node:assert/strict'
import {Shader} from 'playcanvas'
import * as T from 'three'
import {buildShader} from '../src/scene/playcanvas/shaders.js'
import {createPrograms} from '../src/scene/playcanvas/programs.js'
import {buildSky} from '../src/scene/lighting/sky.js'
import {createSunAtlas} from '../src/scene/lighting/sunAtlas.js'

// Use the same preprocessor as the WebGL2 path, stopping before GPU allocation.
function program(mesh){
  const {vertex,fragment,attributes,uniforms}=buildShader(mesh)
  const device={shaders:[],isWebGL2:true,createShaderImpl(){}}
  const shader=new Shader(device,{vshader:vertex,fshader:fragment,attributes})
  assert.equal(shader.failed,false)
  const {vshader,fshader}=shader.definition
  for(const source of [vshader,fshader]){
    assert.match(source,/^#version 300 es/)
    assert.doesNotMatch(source,/#include/)
  }
  return {vshader,fshader,attributes,uniforms}
}

test('A wind hook and atlas compose on a cutout instanced mesh',()=>{
  const m=new T.MeshBasicMaterial({map:new T.Texture(),alphaTest:.31,alphaToCoverage:true})
  const plant=new T.InstancedMesh(new T.PlaneGeometry(),m,1)
  plant.setColorAt(0,new T.Color(0x77bb66))
  const clock={value:0}
  m.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock
    shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=clock*uv.y;')
  }
  createSunAtlas().receive(m)
  const {vshader,fshader,attributes,uniforms}=program(plant)
  assert.deepEqual(attributes,{position:'POSITION',uv:'TEXCOORD0',instanceColor:'ATTR14',
    i0:'ATTR10',i1:'ATTR11',i2:'ATTR12',i3:'ATTR13'})
  assert.equal(uniforms.clock,clock)
  assert.ok(uniforms.sunDepth.value.isDepthTexture)
  assert.match(vshader,/transformed.x\+=clock[\s\S]*groundRay=instanceMatrix\*groundRay/)
  assert.match(fshader,/discard;[\s\S]*outgoingLight\*=skylightShade/)
})

test('Sky retains its own display colors and live period. Facade gets one fog pass',()=>{
  const sky=buildSky(new T.Scene()),s=program(sky)
  assert.deepEqual(s.attributes,{position:'POSITION'})
  assert.equal(s.uniforms.period,sky.material.uniforms.period)
  assert.doesNotMatch(s.fshader,/toDisplay|fogDensity/)

  const m=new T.ShaderMaterial({
    uniforms:T.UniformsUtils.clone(T.UniformsLib.fog),fog:true,
    vertexShader:`#include <fog_pars_vertex>
      attribute float kind;
      void main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`#include <fog_pars_fragment>
      void main(){gl_FragColor=vec4(1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
  const {vshader,fshader,attributes,uniforms}=program(new T.Mesh(undefined,m))
  assert.equal(attributes.kind,'ATTR8')
  assert.equal(vshader.match(/attribute float kind;/g).length,1)
  assert.match(fshader,/toDisplay\(gl_FragColor.rgb\)[\s\S]*mix\(fogColor/)
  assert.equal(uniforms.fogDensity,undefined)
  assert.ok(m.uniforms.fogDensity)
})

test('Building contact shade keeps the fourth color component through blending',()=>{
  const geo=new T.PlaneGeometry()
  geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(16),4))
  const m=new T.MeshBasicMaterial({transparent:true,vertexColors:true})
  const {vshader,fshader}=program(new T.Mesh(geo,m))
  assert.match(vshader,/attribute vec4 color;/)
  assert.match(fshader,/diffuseColor\*=vColor;[\s\S]*vec4\(outgoingLight,diffuseColor.a\)/)
})

test('Adjacent joints share material bindings while matrices, separate materials and new frames refresh',()=>{
  const writes={}
  const device={shaderValid:true,activateShader(){},setShader(){},scope:{
    resolve:name=>({setValue:value=>{(writes[name]??=[]).push(value)}})
  }}
  const programs=createPrograms(device,{}),camera=new T.PerspectiveCamera(),scene=new T.Scene()
  const material=new T.MeshBasicMaterial({opacity:.8})
  const a=new T.Mesh(undefined,material),b=new T.Mesh(undefined,material)
  const c=new T.Mesh(undefined,new T.MeshBasicMaterial({opacity:.2}))
  const pass={shader:{},custom:[]},other={...pass}
  programs.frame(scene,camera)
  programs.bind(a,pass,camera)
  programs.bind(b,pass,camera)
  programs.bind(c,other,camera)
  programs.bind(b,pass,camera)
  material.opacity=.4
  programs.frame(scene,camera)
  programs.bind(a,pass,camera)
  assert.deepEqual(writes.opacity,[.8,.2,.8,.4])
  assert.deepEqual(writes.modelMatrix,[a,b,c,b,a].map(mesh=>mesh.matrixWorld.elements))
  assert.equal(writes.modelViewMatrix.length,5)
})
