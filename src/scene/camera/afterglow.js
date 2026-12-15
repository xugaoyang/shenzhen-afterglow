import {Vector3} from 'three'

// The eastern tower of the Shenzhen Bay bridge and the subject's near eye.
const tower=new Vector3(346,38,-396)
const v=new Vector3()
function within(camera,x,y,z){
  v.set(x,y,z).project(camera)
  return v.z>0&&v.z<1&&Math.abs(v.x)<.97&&Math.abs(v.y)<.97
}
export function framePhoto(camera,s,g,ratio){
  const wide=s.wide,compact=ratio<1.2
  const k=compact?Math.min(1,(1.2-ratio)*1.6):0
  camera.position.set(24.6,wide?1.78:2.08,wide?57.2:55.3)
  camera.lookAt(g.x+.1,1.12,g.z-(wide?1.5:.32))
  camera.rotation.order='YXZ'
  camera.rotation.y-=s.pan
  camera.rotation.x+=s.tilt
  camera.fov=(wide?50:34)+k*(wide?27:12)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  // Works in both landscape and portrait. Sample the actual perspective
  // so a badly cropped shot is a normal postcard, not a special stamp.
  const rx=Math.cos(g.heading),rz=Math.sin(g.heading)
  s.framed=wide&&within(camera,tower.x,tower.y,tower.z)&&
    within(camera,g.x,1.58,g.z)&&within(camera,g.x+.68*rx,2.13,g.z+.68*rz)
}

export function frameDoor(camera,car,m,ratio){
  const c=Math.cos(car.heading),s=Math.sin(car.heading)
  const approach=Math.max(0,1-(m.entering?m.age:m.duration-m.age)/m.walk)
  const extra=Math.min(2.5,Math.max(0,1.2-ratio)*3)
  const side=4.04+extra+approach*1.44,back=1.8+approach*2.2
  camera.position.set(car.x+c*side-s*back,1.58+approach*.44,car.z+s*side+c*back)
  camera.lookAt(car.x+c*(1.04+approach*.65),.97,car.z+s*(1.04+approach*.65))
  camera.fov=49+extra*4;camera.updateProjectionMatrix()
}
