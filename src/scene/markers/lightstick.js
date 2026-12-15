import {BufferGeometry,Float32BufferAttribute,Mesh,MeshBasicMaterial,DoubleSide} from 'three'

// Broken highlights along the wet pavement. Keep one small, static mesh
// in the prepared scene and let it follow the passenger's waving wrist.
export function lightstickReflection(scene){
  const points=[],colors=[]
  for(let i=0;i<20;i++){
    const t=i/20,z=t*1.85,x=Math.sin(i*3.73)*.055,w=.022+(.065+.055*Math.sin(i*1.33))*(1-t)
    const h=.031+.044*(1-t),tip=i>15
    for(const [dx,dz] of [[-w,0],[w,0],[w,h],[-w,0],[w,h],[-w,h]]){
      points.push(x+dx,0,z+dz)
      colors.push(.93-t*.43,tip?.49:.08,tip?.11:.31)
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(points,3))
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  const mat=new MeshBasicMaterial({vertexColors:true,side:DoubleSide,transparent:true,opacity:.48,depthWrite:false})
  const gleam=new Mesh(geo,mat)
  gleam.visible=false
  scene.add(gleam)
  return (model,t,camera)=>{
    const g=model.guest
    gleam.visible=!!model.encore&&g?.phase==='waiting'&&model.weather==='rain'
    if(!gleam.visible)return
    gleam.position.set(g.x+.35*Math.cos(g.heading),.118,g.z+.35*Math.sin(g.heading))
    gleam.rotation.y=Math.atan2(camera.position.x-g.x,camera.position.z-g.z)+.04*Math.sin(t*3.2)
    gleam.scale.x=1+.24*Math.sin(t*6)
  }
}
