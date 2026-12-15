import * as T from 'three'

const {sin,cos,PI}=Math
const smooth=T.MathUtils.smoothstep
export const shuttleBanner=[1210,894,318,66],shuttleMap=[1210,968,318,204]

// Share the tour rig's batches, including the poster sheet. Only a single
// solid at the rear of the cantilever sits outside the tactile footpath.
export function shuttleStop(frame,led,prints,panel,solids){
  const x=-16.45,z=-101.8,ink=0x1a3444
  frame.box(x,1.35,z,.12,2.58,6.2,ink)
  solids.push({x:x+.03,z,w:.25,d:6.2,blocksCamera:true})
  for(let s=-1;s<=1;s++){
    frame.box(x+.09,1.35,z+s*2.98,.22,2.59,.11,0x8ca2ab)
    led.box(x+.205,1.43,z+s*2.98,.02,1.92,.029,0xffd295)
  }
  for(const side of [-1,1]){
    frame.box(x+.068,1.35,z+side*1.49,.02,2.43,2.77,0x345365)
    frame.box(x+.089,.9,z+side*1.49,.02,.065,2.77,0x69b1bc)
    frame.box(x+.09,1.62,z+side*1.49,.025,1.37,2.08,ink)
    panel(prints,x+.112,1.62,z+side*1.49,PI/2,1.99,1.28,shuttleMap,0xc6c9d9)
    frame.box(x+1.21,2.61,z+side*2.98,2.55,.085,.12,ink)
    led.box(x+1.37,2.615,z+side*1.46,.13,.064,2.73,0xfff1c7)
  }
  frame.box(x+1.21,2.74,z,2.61,.18,6.41,0x2c485b)
  frame.box(x+2.53,2.61,z,.092,.533,6.43,ink)
  led.box(x+2.58,2.37,z,.035,.04,6.41,0x72ead4)
  panel(prints,x+2.59,2.636,z,PI/2,2.26,.46,shuttleBanner,0xe0f5fc)
  for(const sign of [-1,1]){
    const left=z+sign*2.09
    led.box(x+2.59,2.628,left,.017,.017,1.52,0x547585)
    for(let i=-2;i<=2;i++)led.box(x+2.6,2.628,left+.38*i,.022,.065,.065,i===0?0xffb774:0xa1ddcc)
  }
}

// Four fans leave the forecourt in two pairs. They keep their lane through
// the narrowest flag gap and fold their umbrellas only beneath the canopy.
// The smooth phase lets them turn, wave, and walk back without a seam.
export function departure(out,elapsed,lane){
  const phase=Math.max(0,elapsed%42-lane*3.25)
  const leave=lane?18:24.5
  const there=smooth(phase,0,13.5),back=smooth(phase,leave,leave+13.5)
  const returning=phase>leave-1
  const f=returning?phase-leave:phase
  const walking=smooth(f,0,3)*(1-smooth(f,10.5,13.5))
  const turn=smooth(f,0,1.36)*(1-smooth(f,12.3,14.4))
  out.travel=there-back
  out.yaw=-PI/2+(returning?1:-1)*turn*PI/2
  out.swing=sin(out.travel*PI*24)*walking
  out.pace=walking
  out.fold=smooth(phase,13.25,14.1)*(1-smooth(phase,leave-1.25,leave-.35))
  out.wave=(1-turn)*(.54+.46*sin(elapsed*2.82+lane))
  return out
}

// The canopy scales horizontally as the ribs close, while the shaft keeps
// constant thickness. The handle below reuses one of the fan light sticks.
export function umbrellas(parent){
  const segments=16,geo=new T.BufferGeometry(),positions=[],colors=[],indices=[]
  const color=new T.Color()
  const point=(x,y,z,shade)=>{
    positions.push(x,y,z)
    color.setScalar(shade)
    colors.push(color.r,color.g,color.b)
  }
  for(let j=0;j<segments;j++){
    const a=2*PI*j/segments,x=cos(a),z=sin(a),crease=j%2
    point(.005*x,.955,.005*z,1)
    point(.28*x,.907+crease*.006,.28*z,.85)
    point(.468*x,.822+crease*.01,.468*z,.67)
    point(.551*x,.74+crease*.027,.551*z,.55)
    point(.556*x,.72+crease*.027,.556*z,.96)
    for(let k=0;k<4;k++){
      const i=j*5+k,m=((j+1)%segments)*5+k
      indices.push(i,m,m+1,i,m+1,i+1)
    }
  }
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const roof=new T.InstancedMesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),2)
  roof.frustumCulled=false;roof.name='Closing umbrellas'
  roof.setColorAt(0,color.setHex(0xff8860))
  roof.setColorAt(1,color.setHex(0x72dddc))
  parent.add(roof)
  const matrix=new T.Matrix4()
  function canopy(i,handle,fold){
    const k=1-.92*fold
    matrix.makeScale(k,1+2.15*fold,k).setPosition(0,-.955*2.15*fold,0).premultiply(handle)
    roof.setMatrixAt(i,matrix)
    roof.instanceMatrix.needsUpdate=true
  }
  return {roof,canopy}
}
