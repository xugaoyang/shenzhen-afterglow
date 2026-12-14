import * as T from 'three'

// A fixed-size ring of tread segments bounds GPU and JS memory on long drives.
export function skidMarks(scene) {
  const capacity=240, positions=new Float32Array(capacity*18)
  const geo=new T.BufferGeometry()
  const attr=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',attr)
  geo.setDrawRange(0,0)
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({
    color:0x131320,transparent:true,opacity:.37,side:T.DoubleSide,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }))
  mesh.frustumCulled=false
  scene.add(mesh)
  let previous=null,head=0,count=0
  return function stamp(car,asphalt){
    if(!car.drift||!asphalt){previous=null;return}
    const c=Math.cos(car.heading),s=Math.sin(car.heading)
    const x=car.x-1.42*s,z=car.z+1.42*c
    if(previous){
      const dist=Math.hypot(previous.x-x,previous.z-z)
      if(dist<.24)return
      if(dist<6){
        for(const side of [-.84,.84]){
          const i=(head++%capacity)*18, p=previous, a=side-.1, b=side+.1
          positions.set([
            x+c*a,.024,z+s*a, p.x+p.c*a,.024,p.z+p.s*a, p.x+p.c*b,.024,p.z+p.s*b,
            p.x+p.c*b,.024,p.z+p.s*b,x+c*b,.024,z+s*b,x+c*a,.024,z+s*a
          ],i)
          count=Math.min(capacity,count+1)
        }
        geo.setDrawRange(0,count*6)
        attr.needsUpdate=true
      }
    }
    previous={x,z,s,c}
  }
}
