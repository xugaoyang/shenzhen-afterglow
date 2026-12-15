import {BufferGeometry,Float32BufferAttribute,Mesh,MeshBasicMaterial,DoubleSide,AdditiveBlending,Vector3} from 'three'

// Reuse the soft shoe-shadow texture. A single static mesh holds a broken
// reflection, tapering to small flecks on the rougher end of the pavement.
export function lightstickReflection(scene){
  const source=scene.getObjectByName('Encore • star')
  const map=scene.getObjectByName('Contact shadows')?.material.map
  const points=[],colors=[],uv=[],star=new Vector3()
  for(let i=0;i<46;i++){
    const t=i/46,z=t*1.28,x=Math.sin(i*3.73)*.049+Math.cos(i*1.48)*.027
    const k=Math.sin(Math.PI*t)**.8
    const w=.016+k*(.095+.055*Math.sin(i*1.33)),h=.009+k*(.016+.014*Math.cos(i*2.54))
    const intensity=k*(.7+.3*Math.sin(i*4.71))
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      points.push(x+w*(u*2-1),0,z+h*(v*2-1))
      uv.push(u,v)
      colors.push(intensity,(t>.65?.39:.054)*intensity,(t>.65?.07:.32)*intensity)
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(points,3))
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  const mat=new MeshBasicMaterial({map:map||null,vertexColors:true,side:DoubleSide,
    transparent:true,blending:AdditiveBlending,opacity:.34,depthWrite:false})
  const gleam=new Mesh(geo,mat)
  gleam.name='Encore • wet star'
  gleam.visible=false
  scene.add(gleam)
  return (model,t,camera)=>{
    const g=model.guest
    gleam.visible=!!model.encore&&g?.phase==='waiting'&&model.weather==='rain'
    if(!gleam.visible)return
    if(source)star.set(-.011,-.672,-.008).applyMatrix4(source.matrixWorld)
    else star.set(g.x,1.8,g.z)
    const dx=camera.position.x-star.x,dz=camera.position.z-star.z
    const d=Math.hypot(dx,dz),step=Math.min(.019,.08/Math.max(1,d))
    gleam.position.set(star.x+step*dx,.094,star.z+step*dz)
    gleam.rotation.y=Math.atan2(dx,dz)+.028*Math.sin(t*3.2)
    gleam.scale.set(1+.17*Math.sin(t*6),1,Math.min(1.42,d*.19))
    mat.opacity=.29+.042*Math.sin(t*4.73)
  }
}
