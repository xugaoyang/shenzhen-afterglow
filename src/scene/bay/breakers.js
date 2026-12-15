// The foam follows a curved commuter route. Sample the earlier
// position of the hull at each station so the wake doesn't pivot with the boat.
import * as T from 'three'
import {weatherTint} from '../lighting/daylight.js'
const {sin,cos,min}=Math

export function ferryTrack(t,out){
  const a=.044*t-.38,s=sin(a),c=cos(a)
  const speed=Math.hypot(136*s,174*c)
  return out.set(199-136*c,39-174*s,136*s/speed,-174*c/speed)
}

// Feather the edges and break up the highlights on both renderers.
let bubbles
function foamMap(){
  if(typeof document==='undefined')return null
  if(bubbles)return bubbles
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(64,64)
  pixels.data.fill(255)
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const u=x/63*2-1,v=y/63*2-1
    const grain=sin(17*u-10*v)*cos(11*u+15*v)+.6*sin(29*v+3*u)*sin(23*u-13*v)
    const alpha=(1-u*u)*(1-v*v)*(1.63+grain*.9+.6*cos(5*v+u*9))
    pixels.data[(y*64+x)*4+3]=Math.max(0,Math.min(255,alpha*255))
  }
  ctx.putImageData(pixels,0,0)
  return bubbles=new T.CanvasTexture(canvas)
}

// One reusable stream of broken ribbons. Triangle footprint and taper carry
// the detail even in the software renderer, where the ocean is a backdrop.
function ribbon(scene,name,capacity){
  const geo=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(capacity*12),3)
  geo.setAttribute('position',pos.setUsage(T.DynamicDrawUsage))
  const ix=[],uv=[]
  for(let i=0;i<capacity*4;i+=4){
    ix.push(i,i+1,i+2,i+2,i+1,i+3)
    uv.push(0,0,1,0,0,1,1,1)
  }
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(ix)
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map:foamMap(),transparent:true,opacity:.68,
    depthWrite:false,side:T.DoubleSide,forceSinglePass:true}))
  mesh.name=name
  // The surface changes around the camera. Do not reuse a previous bounding sphere.
  mesh.frustumCulled=false
  scene.add(weatherTint(mesh,0xd8f6f8,0x819bc1,0x9cb5ca,0xffead7))
  let n=0
  return {mesh,draw(x,y,z,X,Y,Z,w,W,dx,dz){
    pos.setXYZ(n++,x-dx*w,y,z-dz*w)
    pos.setXYZ(n++,x+dx*w,y,z+dz*w)
    pos.setXYZ(n++,X-dx*W,Y,Z-dz*W)
    pos.setXYZ(n++,X+dx*W,Y,Z+dz*W)
  },finish(){
    geo.setDrawRange(0,n*1.5);pos.needsUpdate=true
    mesh.visible=n>0;n=0
  }}
}

export function commuterWake(scene){
  const wash=ribbon(scene,'Commuter wake',5*25+24)
  const p=new T.Vector4()
  return (t,station)=>{
    const rain=scene.userData.period===3,rough=rain?1.42:1
    wash.mesh.material.opacity=rain?.75:scene.userData.period===1?.97:.9
    // A turbulent centre strip flanked by two diverging fronts per side.
    // The short gaps slide away from the transom with the prop wash.
    for(let row=-2;row<=2;row++){
      const outer=Math.abs(row)===2
      let X,Y,Z,W
      for(let j=0;j<=25;j++){
        const u=j/25,phase=j*1.81-t*3.34+row*3.7
        ferryTrack(t-u*(outer?5.7:3.9),p)
        // Keep the stern attached to its two prop streams. Farther aft,
        // successive eddies curl in opposite directions into the wash.
        const eddy=sin(phase*.62)*(.09+.44*u)
        const span=row*(outer?.86+3.89*u:.91+3.83*u)+eddy
        const back=outer?3.5:6.9
        const x=p.x-back*p.z-span*p.w,z=p.y-back*p.w+span*p.z
        const glint=.5+.27*sin(phase)+.23*sin(phase*1.47)
        const y=-1.075+rough*(.046+.125*glint)*(1-u)*(outer?1:.58)
        const beam=outer?.61:row?.54+.27*u:1.21+1.18*u
        const w=beam*(1-u*u)*(.32+.91*glint)*rough
        if(j&&(u<.32||glint>.4*u))wash.draw(X,Y,Z,x,y,z,W,w,-p.w,p.z)
        X=x;Y=y;Z=z;W=w
      }
    }
    // Short arcs at the bow, with no history buffer to lose on pause or a cut.
    for(let j=0;j<24;j++){
      const u=(t*1.65+j*.382)%1,side=j%2?1:-1
      const back=5.15-u*(5.2+sin(5*j)),span=side*(1.02+u*(1.25+.52*sin(j)))
      const x=station.x+back*station.z-span*station.w
      const z=station.y+back*station.w+span*station.z
      const y=-1.04+u*(1-u)*(1.68+.79*cos(j))*rough
      wash.draw(x,y,z,x-.72*station.z,y+.13-.26*u,z-.72*station.w,.036,.18*(1-u),-station.w,station.z)
    }
    wash.finish()
  }
}

// Match the GPU waterline at the foot of the sloped granite revetment.
function waterline(t,z){
  return -1.1+.7*(.086*sin(t*2.46+z*.36+2.82)+.061*sin(z*.61-t*1.46+3.55))
}

export function shoreSpray(scene){
  const surf=ribbon(scene,'Tidal spray',27*19)
  return (time,camera)=>{
    if(!camera||camera.position.x<8){surf.mesh.visible=false;return}
    const rain=scene.userData.period===3
    const t=time*(rain?1.32:1),rough=rain?1.46:1
    const centre=Math.round(camera.position.z/2.6)
    surf.mesh.material.opacity=rain?.72:.83
    // Seed each breaking patch by world position. Moving the camera simply
    // culls distant patches and never restarts the wave at the player's feet.
    for(let i=centre-13;i<=centre+13;i++){
      const seed=i*128.51,base=i*2.6+.51*sin(seed)
      const fade=min(1,(13-Math.abs(i-centre))*.5)
      const crest=.5+.5*sin(t*2.46+base*.36+2.82+.42*sin(base*.71+t))
      const lift=rough*fade*crest*crest
      if(lift<.035)continue
      for(let j=0;j<19;j++){
        const a=seed+j*2.4,z=base+1.37*sin(a)+.1*sin(a*4+t)
        const k=(.5+.5*sin(a*1.61+t*.87)),h=waterline(t,z)
        const toe=35.60-1.4*(h+1.1)
        if(j<9){
          const x=toe+.22+k*.62+.18*sin(a+t*3.2)
          const width=lift*(.055+.14*k)
          surf.draw(x,h+.046,z,x+.13*sin(a),h+.062,z+.18+.28*k,width,width*.13,1,0)
        }else{
          const u=(time*2.14+j*.482+sin(seed)+1)%1
          const x=toe+.11+u*(.24+.51*k)
          const y=h+.033+u*(1-u)*lift*(.81+k*1.31)
          const w=lift*(1-u)*(.023+.04*k)
          surf.draw(x,y,z,x+.06,y+.13*lift*(1-2*u),z+.051,w,w*.29,0,1)
        }
      }
    }
    surf.finish()
  }
}
