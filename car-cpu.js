// Software approximation of car.js's clear coat and the lights in sky.js.
const srgb = Uint8Array.from({length:4097}, (_,i) => {
  const c=i/4096
  return Math.round(255*(c<.0031308 ? 12.92*c : 1.055*c**(1/2.4)-.055))
})
const byte = x => srgb[Math.min(4096, Math.max(0, (x*4096+.5)|0))]
function smooth(a,b,x) {
  if(x<=a) return 0
  if(x>=b) return 1
  const t=(x-a)/(b-a)
  return t*t*(3-2*t)
}

export function paintCarFace(material,red,green,blue,nx,ny,nz,viewX,viewY,viewZ) {
  const role=material.userData.carFinish, glass=role==='glass'
  if(!glass && role!=='paint') return -1
  const direction=material.userData.coatLight.sun.value

  // The lofted panels use double-sided materials.
  let nv=nx*viewX+ny*viewY+nz*viewZ
  if(nv<0){ nx=-nx; ny=-ny; nz=-nz; nv=-nv }
  const x=2*nv*nx-viewX, h=2*nv*ny-viewY, z=2*nv*nz-viewZ
  const edge=(1-nv)**3, coat=glass ? .28+.64*edge : .072+.44*edge
  let skyline=0
  if(h>.255) skyline=1
  else if(h>-.005) {
    const block=Math.sin(Math.floor(Math.atan2(x,z)*9)*7.03)*791.1
    const height=.035+.22*(block-Math.floor(block))
    skyline=smooth(height-.04,height+.04,h)
  }
  const sky=smooth(.14,.58,h), high=smooth(.51,.93,h)
  const horizon=skyline*(1-sky)*(1-high), ground=(1-skyline)*(1-sky)*(1-high)
  const cloud=h>.54 ? smooth(.54,.89,h)*smooth(.25,.54,z+.108*Math.sin(18*x+3.2*z)+.035*Math.sin(37*z-4*x)) : 0
  const tint=smooth(.8,.98,h)*smooth(.09,.41,-x)
  const line=smooth(-.26,-.22,h)*(1-smooth(-.21,-.18,h))
  const sun=Math.max(0,direction.x*x+direction.y*h+direction.z*z)**23
  const low=sky*(1-high)
  // Hemisphere, directional diffuse and a Blinn highlight.
  const nl=Math.max(0,direction.x*nx+direction.y*ny+direction.z*nz)
  const vh=Math.sqrt(Math.max(1e-6,.5+.5*(direction.x*viewX+direction.y*viewY+direction.z*viewZ)))
  const nh=Math.min(1,(nv+nl)/(2*vh)), f=material.specular.r
  const spec=nl*11.5*(f+(1-f)*(1-vh)**5)*nh**material.shininess
  const r=red*(.44684+.20202*ny+.68437*nl)+.68437*spec+coat*(.025*ground+horizon+.22*low+.035*high+.26*cloud+.3*tint+.24*line+sun)
  const g=green*(.41604+.18468*ny+.505*nl)+.505*spec+coat*(.036*ground+.47*horizon+.36*low+.062*high+.18*cloud+.23*tint+.21*line+.78*sun)
  const b=blue*(.43066+.15153*ny+.28599*nl)+.28599*spec+coat*(.064*ground+.27*horizon+.57*low+.132*high+.21*cloud+.15*tint+.19*line+.55*sun)
  return (byte(r)<<16)|(byte(g)<<8)|byte(b)
}
