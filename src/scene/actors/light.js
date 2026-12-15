import {Color,Matrix4,Vector3,MathUtils} from 'three'

const {max,floor}=Math
const cell=(x,z)=>floor(x/10)+1024*floor(z/10)

// Sample the same lights that illuminate the pavement. The light positions
// must be read once at load time, before visibility culling compacts them.
export function actorLighting(scene){
  const cells=new Map(),color=new Color(),matrix=new Matrix4(),point=new Vector3()
  function add(x,z,hex,radius,nx=0,nz=0){
    color.setHex(hex)
    const light={x,z,nx,nz,r:color.r,g:color.g,b:color.b,inv:1/(radius*radius)}
    for(let i=floor((x-radius)/10);i<=floor((x+radius)/10);i++){
      for(let j=floor((z-radius)/10);j<=floor((z+radius)/10);j++){
        const key=i+1024*j
        if(!cells.has(key))cells.set(key,[])
        cells.get(key).push(light)
      }
    }
  }
  for(const {x,z,nx,nz,neon} of scene.userData.shopLights||[])add(x,z,neon,7,nx,nz)
  const lamps=scene.getObjectByName('Street lights')
  if(lamps?.isInstancedMesh){
    if(!lamps.geometry.boundingSphere)lamps.geometry.computeBoundingSphere()
    const center=lamps.geometry.boundingSphere.center
    for(let i=0;i<lamps.count;i++){
      lamps.getMatrixAt(i,matrix)
      point.copy(center).applyMatrix4(matrix)
      add(point.x,point.z,0xffd18d,9)
    }
  }
  // Vertex tint, not additional render passes. Keep the fill on the face
  // warmer than on the jacket, then fade into the unlit mid-distance kit.
  return function light(materials,p,viewer,guest=false){
    const {weather,software}=scene.userData
    const dark=weather==='rain'||weather==='night'
    const end=software?6.5:9
    const distance=viewer&&!p.engaged?Math.hypot(p.x-viewer.x,p.z-viewer.z):0
    const k=(dark?1:weather==='sunset'?.18:0)*(1-MathUtils.smoothstep(distance,end-3,end))
    let r=0,g=0,b=0
    const lights=k&&cells.get(cell(p.x,p.z))
    if(lights)for(const source of lights){
      const dx=p.x-source.x,dz=p.z-source.z
      if(dx*source.nx+dz*source.nz<0)continue
      const fade=max(0,1-(dx*dx+dz*dz)*source.inv)**2
      r+=source.r*fade;g+=source.g*fade;b+=source.b*fade
    }
    const exposure=k/max(1,r,g,b)
    // Preserve the dedicated peach key over the concert entrance. The wand
    // gives the guest a much fainter pink bounce outside the entrance.
    const gate=guest?(dark?1:weather==='sunset'?.24:.09)*
      (1-MathUtils.smoothstep(Math.hypot(p.x+24,p.z+120),4.1,9.8)):0
    const wand=guest&&dark?1-gate:0
    // The light stick doubles as a small warm bounce in the portrait.
    // Match the guest's face to her neck and forearms across camera cuts.
    const portrait=p.portrait?wand*(.88+.12*(p.pose||0)):0
    const fill=k*(1-gate)
    const red=r*exposure*(1-gate),green=g*exposure*(1-gate),blue=b*exposure*(1-gate)
    if(materials.face)materials.face.color.setRGB(
      1+1.38*fill+red+2.84*gate+.55*wand+1.11*portrait,1+.89*fill+green+1.45*gate+.95*portrait,1+.64*fill+blue+.34*gate+.22*wand+.56*portrait)
    materials.coat.color.setRGB(
      1+.57*fill+.77*red+1.27*gate+1.21*portrait,1+.71*fill+.77*green+.63*gate+.87*portrait,1+.9*fill+.77*blue+.14*gate+.51*portrait)
    materials.hand.color.setRGB(
      1+1.02*fill+red+2.28*gate+.56*wand+1.04*portrait,1+.76*fill+green+1.06*gate+.74*portrait,1+.69*fill+blue+.25*gate+.16*wand+.47*portrait)
    if(materials.leg)materials.leg.color.setRGB(
      1+.24*fill+.4*red+.55*gate+1.06*portrait,1+.31*fill+.4*green+.3*gate+.61*portrait,1+.45*fill+.4*blue+.1*gate+.29*portrait)
  }
}
