// The low-level PlayCanvas Shader accepts complete WebGL2 programs. Keep the
// small set of chunk hooks used by Afterglow's materials, including the hooks
// that stack (e.g. wind + sun atlas). Light and reflection math is world-space.
const inputs={
  position:['vec3','POSITION'],normal:['vec3','NORMAL'],color:['vec3','COLOR'],
  uv:['vec2','TEXCOORD0'],kind:['float','ATTR8'],
  i0:['vec4','ATTR10'],i1:['vec4','ATTR11'],i2:['vec4','ATTR12'],i3:['vec4','ATTR13'],
  instanceColor:['vec3','ATTR14']
}
const bindings=Object.entries(inputs).map(([name,[type,semantic]])=>({
  name,type,semantic,pattern:new RegExp('\\b'+name+'\\b')
}))
const precision=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
#define texture2D texture
`
const vertexHeader=precision+`#define attribute in
#define varying out
uniform mat4 modelMatrix, viewMatrix, projectionMatrix, modelViewMatrix;
`
const fragmentHeader=precision+`#define varying in
out vec4 pixel;
#define gl_FragColor pixel
uniform vec3 cameraPosition;
`
const display=`
vec3 toDisplay(vec3 c) {
  return mix(1.055 * pow(max(c,vec3(0.)),vec3(1./2.4)) - .055,
    12.92*c,lessThanEqual(c,vec3(.0031308)));
}
`
// The car finish hook asks for a view-space normal and then converts the
// reflection back to world space. Its inputs are already in that space here.
const worldReflection=`
#define vViewPosition viewDir
#define normal N
#define inverseTransformDirection(direction, matrix) (direction)
`
const coverage=`
  float edgeWidth=max(fwidth(diffuseColor.a),.0001);
  diffuseColor.a=smoothstep(alphaTest,alphaTest+edgeWidth,diffuseColor.a);
  if(diffuseColor.a==0.) discard;
`
const chunks={
  begin_vertex:'vec3 transformed = position;',
  fog_pars_vertex:'varying float vFogDepth;',
  fog_vertex:'vFogDepth = -mvPosition.z;',
  fog_pars_fragment:'varying float vFogDepth; uniform vec3 fogColor; uniform float fogDensity;',
  tonemapping_fragment:'',
  colorspace_fragment:'gl_FragColor.rgb = toDisplay(gl_FragColor.rgb);',
  fog_fragment:`float distanceFog = vFogDepth * fogDensity;
    gl_FragColor.rgb = mix(fogColor,gl_FragColor.rgb,exp(-distanceFog*distanceFog));`
}

const specularCommon=`
  vec3 viewDir=normalize(cameraPosition-vWorldPosition);
  vec3 halfDir=normalize(sunDirection+viewDir);
  float nh=max(dot(N,halfDir),0.);
  float vh=max(dot(viewDir,halfDir),0.);
  float fresnel=exp2((-5.55473*vh-6.98316)*vh);
`
const phongSpecular=specularCommon+`
  vec3 F=mix(specular,vec3(1.),fresnel);
  outgoingLight += sunColor*nl*F*(.5*shininess+1.)*.25*invPI*pow(nh,shininess);
`
// GGX and correlated Smith visibility for the metallic stadium shell.
const standardSpecular=specularCommon+`
  float nv=max(dot(N,viewDir),0.);
  float a=max(.002,roughness*roughness);
  float a2=a*a;
  float d=nh*nh*(a2-1.)+1.;
  float D=invPI*a2/(d*d);
  float V=.5/max(.00001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  vec3 F=mix(mix(vec3(.04),diffuseColor.rgb,metalness),vec3(1.),fresnel);
  outgoingLight += sunColor*nl*F*D*V;
`

function meshProgram(mesh){
  const {material:m,geometry:{attributes:a},isInstancedMesh:instanced}=mesh
  const phong=m.isMeshPhongMaterial,standard=m.isMeshStandardMaterial
  const lit=phong||standard||m.isMeshLambertMaterial
  const smooth=lit && a.normal && !m.flatShading
  const worldPosition=lit&&(!smooth||phong||standard)
  const vertexColor=m.vertexColors&&a.color
  const instanceColor=instanced&&mesh.instanceColor
  const colored=vertexColor||instanceColor
  const fog=m.fog!==false&&m.colorWrite!==false
  const cutoff=m.alphaToCoverage?coverage:'if(diffuseColor.a<alphaTest) discard;'
  const varyings=`
    ${fog?'#include <fog_pars_vertex>':''}
    ${colored?'varying vec4 vColor;':''}
    ${m.map?'varying vec2 vUv;':''}
    ${smooth?'varying vec3 vWorldNormal;':''}
    ${worldPosition?'varying vec3 vWorldPosition;':''}
  `
  const vertexShader=`
    ${varyings}
    void main() {
      ${instanced?'mat4 instanceMatrix=mat4(i0,i1,i2,i3);':''}
      ${colored?'vColor='+(vertexColor?'color':'vec4(1.)')+(instanceColor?'*vec4(instanceColor,1.)':'')+';':''}
      ${m.map?'vUv='+(a.uv?'uv':'vec2(0.)')+';':''}
      #include <begin_vertex>
      ${smooth?`
        mat3 basis=mat3(modelMatrix)${instanced?'*mat3(instanceMatrix)':''};
        vec3 scale2=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
        vWorldNormal=normalize(basis*(normal/max(scale2,vec3(1e-12))));
      `:''}
      #include <project_vertex>
      ${fog?'#include <fog_vertex>':''}
    }`
  const project=`
      vec4 mvPosition=vec4(transformed,1.);
      ${instanced?'mvPosition=instanceMatrix*mvPosition;':''}
      ${worldPosition?'vWorldPosition=(modelMatrix*mvPosition).xyz;':''}
      mvPosition=modelViewMatrix*mvPosition;
      gl_Position=projectionMatrix*mvPosition;`
  const lighting=lit?`
      const float invPI=.31830988618;
      vec3 N=normalize(${smooth?'vWorldNormal':'cross(dFdx(vWorldPosition),dFdy(vWorldPosition))'});
      ${smooth&&m.side?'if(!gl_FrontFacing) N=-N;':''}
      float nl=max(dot(N,sunDirection),0.);
      vec3 ambient=mix(groundColor,skyColor,.5*N.y+.5);
      vec3 outgoingLight=emissive+diffuseColor.rgb*${standard?'(1.-metalness)*':''}invPI*(ambient+sunColor*nl);
      ${phong?phongSpecular:standard?standardSpecular:''}
    `:'vec3 outgoingLight=diffuseColor.rgb;'
  const fragmentShader=`
    ${varyings.replace('<fog_pars_vertex>','<fog_pars_fragment>')}
    uniform vec3 diffuse;
    uniform float opacity;
    ${m.map?'uniform sampler2D map;':''}
    ${m.alphaTest?'uniform float alphaTest;':''}
    ${lit?'uniform vec3 emissive,sunColor,sunDirection,skyColor,groundColor;':''}
    ${phong?'uniform vec3 specular; uniform float shininess;':''}
    ${standard?'uniform float roughness,metalness;':''}
    void main() {
      vec4 diffuseColor=vec4(diffuse,opacity);
      ${colored?'diffuseColor*=vColor;':''}
      ${m.map?'diffuseColor*=texture2D(map,vUv);':''}
      ${m.alphaTest?cutoff:''}
      ${lighting}
      #include <opaque_fragment>
      #include <colorspace_fragment>
      ${fog?'#include <fog_fragment>':''}
    }`
  const alpha=m.transparent||m.alphaToCoverage?'diffuseColor.a':'1.'
  return {vertexShader,fragmentShader,uniforms:{},project_vertex:project,
    opaque_fragment:`gl_FragColor=vec4(outgoingLight,${alpha});`}
}

function expand(source,program){
  return source.replace(/#include <(\w+)>/g,(_,key)=>{
    const body=chunks[key]??program[key]
    if(body===undefined)throw new Error('Unsupported shader chunk '+key)
    return body
  })
}

export function buildShader(mesh){
  const m=mesh.material
  const program=m.isShaderMaterial?{
    vertexShader:m.vertexShader,fragmentShader:m.fragmentShader,uniforms:{...m.uniforms}
  }:meshProgram(mesh)
  m.onBeforeCompile?.(program)
  const {uniforms}=program
  // Scene fog varies by camera and room. Never shadow the frame uniforms
  // with the initial values cloned by the city facade.
  if(m.fog)for(const key of ['fogColor','fogDensity','fogNear','fogFar'])delete uniforms[key]
  const defines=Object.entries(m.defines||{}).filter(([,v])=>v!==false)
    .map(([key,value])=>'#define '+key+' '+value+'\n').join('')
  const vertexBody=expand(program.vertexShader,program)
  let vertex=vertexHeader+defines+(mesh.isInstancedMesh?'#define USE_INSTANCING\n':'')
  const attributes={}
  for(const {name,type,semantic,pattern} of bindings){
    if(!pattern.test(vertexBody))continue
    attributes[name]=semantic
    const glslType=name==='color'&&!m.isShaderMaterial?'vec4':type
    if(!vertexBody.includes('attribute '+glslType+' '+name+';'))vertex+='attribute '+glslType+' '+name+';\n'
  }
  const fragmentBody=expand(program.fragmentShader,program)
  let fragment=fragmentHeader+defines
  if(fragmentBody.includes('inverseTransformDirection('))fragment+=worldReflection
  if(fragmentBody.includes('toDisplay('))fragment+=display
  return {vertex:vertex+vertexBody,fragment:fragment+fragmentBody,uniforms,attributes}
}
