// World lighting is shared by every face in a pass. The reflective coat uses
// a second light supplied by the material. All address arguments are bytes.
let phase:i32, physical:bool, lut:usize
let skyR0:f64, skyG0:f64, skyB0:f64, floorR:f64, floorG:f64, floorB:f64
let keyR:f64, keyG:f64, keyB:f64, lightX:f64, lightY:f64, lightZ:f64
let cameraX:f64, cameraY:f64, cameraZ:f64

export function lighting(period:i32,useLighting:bool,skyR:f64,skyG:f64,skyB:f64,
  groundR:f64,groundG:f64,groundB:f64,directR:f64,directG:f64,directB:f64,
  sunX:f64,sunY:f64,sunZ:f64,eyeX:f64,eyeY:f64,eyeZ:f64,srgb:usize):void{
  phase=period; physical=useLighting; lut=srgb
  skyR0=skyR; skyG0=skyG; skyB0=skyB
  floorR=groundR; floorG=groundG; floorB=groundB
  keyR=directR; keyG=directG; keyB=directB
  lightX=sunX; lightY=sunY; lightZ=sunZ
  cameraX=eyeX; cameraY=eyeY; cameraZ=eyeZ
}

let vertices:usize, colors0:usize, colorStride:i32, normals0:usize, facade:usize
let diffuse:bool, coatRole:i32, fresnel:f64, gloss:f64, sx:f64, sy:f64, sz:f64

export function finish(pos:usize,colors:usize,size:i32,normals:usize,city:usize,
  lit:bool,smooth:bool,role:i32,specular:f64,shininess:f64,sunX:f64,sunY:f64,sunZ:f64):void{
  vertices=pos; colors0=colors; colorStride=size*4
  normals0=smooth?normals:0; facade=city; diffuse=lit
  coatRole=role; fresnel=specular; gloss=shininess
  sx=sunX; sy=sunY; sz=sunZ
}

// Read the affine world matrix once per instance instead of per triangle.
let m0:f64,m1:f64,m2:f64,m4:f64,m5:f64,m6:f64,m8:f64,m9:f64,m10:f64,m12:f64,m13:f64,m14:f64
let baseR:f64,baseG:f64,baseB:f64
export function pose(m:usize,vr:f64,vg:f64,vb:f64):void{
  baseR=vr; baseG=vg; baseB=vb
  if(!diffuse||facade!=0)return
  m0=load<f64>(m); m1=load<f64>(m,8); m2=load<f64>(m,16)
  m4=load<f64>(m,32); m5=load<f64>(m,40); m6=load<f64>(m,48)
  m8=load<f64>(m,64); m9=load<f64>(m,72); m10=load<f64>(m,80)
  m12=load<f64>(m,96); m13=load<f64>(m,104); m14=load<f64>(m,112)
}

@inline function component(p:usize):f64{return <f64>load<f32>(p)}
@inline function rgb(linear:f64,bias:f64):u32{
  const index=<i32>(linear*4096.0+bias)
  return load<u8>(lut+min<i32>(4096,max<i32>(0,index)))
}
@inline function ramp(a:f64,b:f64,x:f64):f64{
  if(x<=a)return 0
  if(x>=b)return 1
  const t=(x-a)/(b-a)
  return t*t*(3.0-2.0*t)
}
@inline function inverseLength(x:f64,y:f64,z:f64):f64{
  const length=Math.sqrt(x*x+y*y+z*z)
  return length>0?1.0/length:1.0
}

// Reflect the procedural sunset, mix clear-coat and Blinn highlights,
// then apply the same time-of-day grade as the JS software renderer.
function paintCarFace(red:f64,green:f64,blue:f64,nx:f64,ny:f64,nz:f64,
                      vx:f64,vy:f64,vz:f64,nv:f64):u32{
  const glass=coatRole==2
  const x=2.0*nv*nx-vx, h=2.0*nv*ny-vy, z=2.0*nv*nz-vz
  const edge=1.0-nv, cube=edge*edge*edge
  const coat=glass?.28+.64*cube:.072+.44*cube
  let skyline:f64=0.0
  if(h>.255)skyline=1.0
  else if(h>-.005){
    const block=Math.sin(Math.floor(Math.atan2(x,z)*9.0)*7.03)*791.1
    const height=.035+.22*(block-Math.floor(block))
    skyline=ramp(height-.04,height+.04,h)
  }
  const sky=ramp(.14,.58,h), high=ramp(.51,.93,h)
  const horizon=skyline*(1.0-sky)*(1.0-high), ground=(1.0-skyline)*(1.0-sky)*(1.0-high)
  const cloud=h>.54?ramp(.54,.89,h)*ramp(.25,.54,z+.108*Math.sin(18.0*x+3.2*z)+.035*Math.sin(37.0*z-4.0*x)):0.0
  const tint=ramp(.8,.98,h)*ramp(.09,.41,-x)
  const line=ramp(-.26,-.22,h)*(1.0-ramp(-.21,-.18,h))
  const sun=Math.pow(Math.max(0.0,sx*x+sy*h+sz*z),23.0)
  const low=sky*(1.0-high)
  const nl=Math.max(0.0,sx*nx+sy*ny+sz*nz)
  const vh=Math.sqrt(Math.max(1e-6,.5+.5*(sx*vx+sy*vy+sz*vz)))
  const nh=Math.min(1.0,(nv+nl)/(2.0*vh)), t=1.0-vh
  const spec=nl*11.5*(fresnel+(1.0-fresnel)*(t*t*t*t*t))*Math.pow(nh,gloss)
  const r=red*(.44684+.20202*ny+.68437*nl)+.68437*spec+coat*(.025*ground+horizon+.22*low+.035*high+.26*cloud+.3*tint+.24*line+sun)
  const g=green*(.41604+.18468*ny+.505*nl)+.505*spec+coat*(.036*ground+.47*horizon+.36*low+.062*high+.18*cloud+.23*tint+.21*line+.78*sun)
  const b=blue*(.43066+.15153*ny+.28599*nl)+.28599*spec+coat*(.064*ground+.27*horizon+.57*low+.132*high+.21*cloud+.15*tint+.19*line+.55*sun)
  const cr=rgb(r,.5),cg=rgb(g,.5),cb=rgb(b,.5)
  if(phase==0)return (cr<<16)|(cg<<8)|cb
  if(phase==1)return (cr<<16)|((<u32>Math.min(255.0,<f64>cg*1.08))<<8)|(<u32>Math.min(255.0,<f64>cb*1.2))
  const highlight=Math.max(0.0,<f64>cg-80.0)*.15
  return ((<u32>(<f64>cr*(glass?.39:.69)))<<16)|((<u32>(<f64>cg*.69))<<8)|
    (<u32>Math.min(255.0,<f64>cb*(glass?.88:.65)+highlight+<f64>cg*.046))
}

export function shade(a:i32,b:i32,c:i32):u32{
  if(facade!=0)return load<u32>(facade+((a>>2)<<2))
  let r=baseR,g=baseG,blue=baseB
  if(colors0!=0){
    const off=colors0+a*colorStride
    r*=component(off); g*=component(off+4); blue*=component(off+8)
  }
  if(diffuse){
    const p=vertices+12*a
    const ax=component(p),ay=component(p+4),az=component(p+8)
    let x:f64,y:f64,z:f64
    if(normals0!=0){
      const u=normals0+12*a,v=normals0+12*b,w=normals0+12*c
      x=component(u)+component(v)+component(w)
      y=component(u+4)+component(v+4)+component(w+4)
      z=component(u+8)+component(v+8)+component(w+8)
    }else{
      const q=vertices+12*b,t=vertices+12*c
      const bx=component(q)-ax,by=component(q+4)-ay,bz=component(q+8)-az
      const cx=component(t)-ax,cy=component(t+4)-ay,cz=component(t+8)-az
      x=by*cz-bz*cy; y=bz*cx-bx*cz; z=bx*cy-by*cx
    }
    let nx=m0*x+m4*y+m8*z,ny=m1*x+m5*y+m9*z,nz=m2*x+m6*y+m10*z
    const inverse=inverseLength(nx,ny,nz)
    nx*=inverse; ny*=inverse; nz*=inverse
    let vx=cameraX-(m0*ax+m4*ay+m8*az+m12)
    let vy=cameraY-(m1*ax+m5*ay+m9*az+m13)
    let vz=cameraZ-(m2*ax+m6*ay+m10*az+m14)
    // For diffuse shading only the sign of the dot product is needed.
    if(coatRole!=0){
      const iv=inverseLength(vx,vy,vz)
      vx*=iv; vy*=iv; vz*=iv
    }
    let nv=nx*vx+ny*vy+nz*vz
    if(nv<0){nx=-nx;ny=-ny;nz=-nz;nv=-nv}
    if(coatRole!=0)return paintCarFace(r,g,blue,nx,ny,nz,vx,vy,vz,nv)
    const direct=Math.max(0.0,nx*lightX+ny*lightY+nz*lightZ)
    if(physical){
      const up=.5*(1.0+ny),down=1.0-up
      r*=skyR0*up+floorR*down+direct*keyR
      g*=skyG0*up+floorG*down+direct*keyG
      blue*=skyB0*up+floorB*down+direct*keyB
    }else{
      r*=.41+ny*.17+direct*.685
      g*=.405+ny*.17+direct*.51
      blue*=.44+ny*.13+direct*.31
    }
  }
  return (rgb(r,0.0)<<16)|(rgb(g,0.0)<<8)|rgb(blue,0.0)
}
