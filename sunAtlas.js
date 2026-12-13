import * as T from 'three'

// One static sun-view of the test block. The map is independent of the
// gameplay camera and its per-frame instance visibility lists. No dynamic
// shadow pass, streaming, or scene-name lookups. The old contact patches
// stay active for cars and feet. The fallback does not allocate a target.
export function createSunAtlas(renderer,sky){
  const size=1536
  const origin=new T.Vector3(-59,2,119)
  const camera=new T.OrthographicCamera(-119,119,61,-61,2,510)
  const casters=new T.Scene()
  const depth=new T.DepthTexture(size,size,T.UnsignedShortType)
  const target=new T.WebGLRenderTarget(size,size,{format:T.RedFormat,depthTexture:depth,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false})
  const matrix=new T.Matrix4()
  const uniforms={sunDepth:{value:depth},sunDepthMatrix:{value:matrix},sunActive:{value:0}}
  const mask=`
    uniform highp sampler2D sunDepth;
    uniform mat4 sunDepthMatrix;
    uniform float sunActive;
    float blockedSun(vec3 world, float bias){
      if(sunActive<.5)return 0.;
      vec3 p=(sunDepthMatrix*vec4(world,1.)).xyz*.5+.5;
      vec2 edge=abs(p.xy-.5);
      float strength=1.-smoothstep(.435,.495,max(edge.x,edge.y));
      if(strength<=0.||p.z<0.||p.z>1.)return 0.;
      vec2 grid=p.xy*1536.-.5;
      vec2 coord=(floor(grid)+.5)/1536.;
      vec2 frac=fract(grid);
      vec2 texel=vec2(1./1536.,0.);
      float ref=p.z-bias;
      vec4 shadow=step(vec4(0.),ref-vec4(texture2D(sunDepth,coord).x,texture2D(sunDepth,coord+texel.xy).x,texture2D(sunDepth,coord+texel.yx).x,texture2D(sunDepth,coord+texel.xx).x));
      return strength*mix(mix(shadow.x,shadow.y,frac.x),mix(shadow.z,shadow.w,frac.x),frac.y);
    }
    vec3 skylightShade(vec3 world, float weight, float bias){
      vec3 tint=sunActive==1.?vec3(.36,.51,.66):vec3(.45,.52,.77);
      return mix(vec3(1.),tint,blockedSun(world,bias)*weight);
    }`
  const solid=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
  const leaf=new Map()
  function cast(object){
    if(!object)return
    let mat=solid
    if(object.material.alphaTest&&object.material.map){
      const texture=object.material.map
      if(!leaf.has(texture))leaf.set(texture,new T.MeshBasicMaterial({map:texture,alphaTest:.38,side:T.DoubleSide,colorWrite:false}))
      mat=leaf.get(texture)
    }
    const proxy=object.isInstancedMesh?new T.InstancedMesh(object.geometry,mat,object.count):new T.Mesh(object.geometry,mat)
    if(object.isInstancedMesh)proxy.instanceMatrix.copy(object.instanceMatrix)
    object.updateWorldMatrix(true,false)
    proxy.matrix.copy(object.matrixWorld);proxy.matrixAutoUpdate=false
    casters.add(proxy)
  }
  const bound=new WeakSet()
  function receive(mat,amount=1,bias=.0013,fallback=false){
    if(!mat||bound.has(mat))return
    bound.add(mat)
    const prev=mat.onBeforeCompile,prevKey=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>prevKey+'/sunAtlas/'+amount+'/'+bias+'/'+fallback
    mat.onBeforeCompile=(shader,r)=>{
      prev.call(mat,shader,r)
      Object.assign(shader.uniforms,uniforms)
      shader.vertexShader='varying vec3 sunPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vec4 groundRay=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          groundRay=instanceMatrix*groundRay;
        #endif
        sunPosition=(modelMatrix*groundRay).xyz;
        #include <project_vertex>`)
      const lighting=fallback ? `
        vec2 edge=abs((sunDepthMatrix*vec4(sunPosition,1.)).xy)*.5;
        diffuseColor.a*=smoothstep(.435,.495,max(edge.x,edge.y));
      ` : `outgoingLight*=skylightShade(sunPosition,${amount.toFixed(4)},${bias.toFixed(6)});`
      shader.fragmentShader='varying vec3 sunPosition;\n'+mask+"\n"+shader.fragmentShader.replace('#include <opaque_fragment>',`
        ${lighting}
        #include <opaque_fragment>`)
    }
  }
  function facade(mat){
    Object.assign(mat.uniforms,uniforms)
    mat.fragmentShader=mask+'\n'+mat.fragmentShader
    mat.defines={...mat.defines,BLOCK_OCCLUSION:1}
  }
  let last
  function bake(){
    const period=sky.material.uniforms.period.value
    uniforms.sunActive.value=period===0?2:period===1?1:0
    if(period>1||last===period)return
    const sun=sky.material.uniforms.sun.value
    camera.position.copy(origin).addScaledVector(sun,289)
    camera.lookAt(origin);camera.updateMatrixWorld()
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const old=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(target)
      renderer.render(casters,camera)
      last=period
    }finally{renderer.setRenderTarget(old)}
  }
  return {cast,receive,facade,bake}
}
