import {accelerator} from './accelerator.js'
// Fallback for embedded browsers without WebGL 2. Uses the same camera,
// geometry, textures, and articulated objects, with a software depth buffer.
import * as T from 'three'
import {prepareCityShader} from './city-cpu.js'
import {paintCarFace} from './car-cpu.js'
import {makeHorizon} from './horizon.js'

const encode=new Uint8Array(4097)
for(let i=0;i<=4096;i++){
 const c=i/4096
 encode[i]=Math.round(255*(c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055))
}
const rgb=c=>encode[Math.min(4096,Math.max(0,(4096*c)|0))]
const textures=new WeakMap()
function texture(image){
 if(!image?.getContext)return null
 if(!textures.has(image)){
   const data=image.getContext('2d').getImageData(0,0,image.width,image.height)
   textures.set(image,data)
 }
 return textures.get(image)
}

export function softwareRenderer(canvas){
 const ctx=canvas.getContext('2d',{alpha:false})
 const horizon=makeHorizon()
 let fast=accelerator(encode)
 const near=.105
 let quality=1
 let w=0,h=0,fx,fy,im,depth,pixels,packed,ox,oy
 let tex,opacity,cutout,add,foggy,lit,city,mat,vr,vg,vb,normals
 let blocks=new WeakMap(),weather='',period=0,activeScene,useLighting=false
 let fogR=255,fogG=194,fogB=160,fogRate=.0048
 const skyLight=new T.Color(),groundLight=new T.Color(),directLight=new T.Color()
 function environment(scene){
   const next=scene.userData.weather||'sunset'
   if(weather===next&&activeScene===scene)return
   if(weather!==next)blocks=new WeakMap()
   activeScene=scene;weather=next;period=scene.userData.period||0
   const fog=scene.fog?.color.getHex()??0xffc2a0
   fogR=fog>>16;fogG=fog>>8&255;fogB=fog&255
   fogRate=3*(scene.fog?.density??0)
   const light=scene.userData.lighting?.light||scene.children.find(o=>o.isDirectionalLight)
   const fill=scene.userData.lighting?.fill||scene.children.find(o=>o.isHemisphereLight)
   useLighting=light&&fill&&(period!==0||!scene.userData.lighting)
   if(light&&fill){
     sun.copy(light.position).normalize()
     skyLight.copy(fill.color).multiplyScalar(fill.intensity/Math.PI)
     groundLight.copy(fill.groundColor).multiplyScalar(fill.intensity/Math.PI)
     directLight.copy(light.color).multiplyScalar(light.intensity/Math.PI)
   }
 }
 const sphere=new T.Sphere(),frustum=new T.Frustum()
 const m=new T.Matrix4(),local=new T.Matrix4(),mv=new T.Matrix4(),pv=new T.Matrix4()
 const v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3(),norm=new T.Vector3()
 const sun=new T.Vector3(.47,.145,-.88).normalize()
 const eye=new T.Vector3()
 let buf=new Float64Array(0),flags=new Uint8Array(0)
 // X,Y,positive depth, U,V in camera space; X,Y,1/depth, U/depth,V/depth on screen.
 const stride=10
 function project(i){
   const iz=1/buf[i+2]
   buf[i+5]=ox+buf[i]*iz
   buf[i+6]=oy+buf[i+1]*iz
   buf[i+7]=iz
   buf[i+8]=buf[i+3]*iz
   buf[i+9]=buf[i+4]*iz
 }
 function triangle(a,b,c,color){
   if(buf[a+6]>buf[b+6]){const k=a;a=b;b=k}
   if(buf[b+6]>buf[c+6]){const k=b;b=c;c=k}
   if(buf[a+6]>buf[b+6]){const k=a;a=b;b=k}
   const ax=buf[a+5],ay=buf[a+6],az=buf[a+7]
   const bx=buf[b+5],by=buf[b+6],cx=buf[c+5],cy=buf[c+6]
   const y0=Math.max(0,Math.ceil(ay)),y1=Math.min(h,Math.ceil(cy))
   if(y0>=y1)return
   const acx=cx-ax,acy=cy-ay,abx=bx-ax,aby=by-ay
   const area=abx*acy-aby*acx
   if(Math.abs(area)<.018)return
   const du=buf[b+8]-buf[a+8],dv=buf[b+9]-buf[a+9],dz=buf[b+7]-az
   const eu=buf[c+8]-buf[a+8],ev=buf[c+9]-buf[a+9],ez=buf[c+7]-az
   const zu=(dz*acy-ez*aby)/area,zv=(ez*abx-dz*acx)/area
   const uu=(du*acy-eu*aby)/area,uv=(eu*abx-du*acx)/area
   const vu=(dv*acy-ev*aby)/area,vv=(ev*abx-dv*acx)/area
   const au=buf[a+8],av=buf[a+9]
   const xAC=acx/acy,xAB=aby?abx/aby:0,xBC=cy>by?(cx-bx)/(cy-by):0
   const r=color>>16&255,g=color>>8&255,b0=color&255
   const tw=tex?.width||1,th=tex?.height||1,map=tex?.data
   const fog=foggy?1-Math.exp(-Math.pow(fogRate/(az+buf[b+7]+buf[c+7]),2)):0
   const inv=1-fog
   const fr=fogR*fog,fg=fogG*fog,fb=fogB*fog
   const red=r*inv,green=g*inv,blue=b0*inv
   // Opaque, untextured triangles use one packed pixel for every span.
   const solid=!map&&opacity>=.999&&!add
   const tone=solid?(0xff000000|Math.round(red+fr)|(Math.round(green+fg)<<8)|(Math.round(blue+fb)<<16)):0
   const opaque=map&&opacity>=.999&&!add&&!mat.transparent&&!cutout
   for(let y=y0;y<y1;y++){
     const sy=y-ay,l=ax+xAC*sy,right=y<by?ax+sy*xAB:bx+(y-by)*xBC
     const x0=Math.max(0,Math.ceil(Math.min(l,right))),x1=Math.min(w,Math.ceil(Math.max(l,right)))
     if(x0>=x1)continue
     let z=az+(x0-ax)*zu+sy*zv
     if(solid){
       for(let p=y*w+x0,end=y*w+x1;p<end;p++,z+=zu){
         if(depth[p]>z)continue
         depth[p]=z;packed[p]=tone
       }
       continue
     }
     let u=au+(x0-ax)*uu+sy*uv
     let v=av+(x0-ax)*vu+sy*vv
     if(opaque){
       for(let p=y*w+x0,end=y*w+x1;p<end;p++,u+=uu,v+=vu,z+=zu){
         if(depth[p]>z)continue
         const tu=u/z,tv=-v/z
         const j=4*(((tu-Math.floor(tu))*tw|0)+tw*((tv-Math.floor(tv))*th|0))
         const alpha=map[j+3],k=p*4
         if(alpha===255){
           depth[p]=z
           pixels[k]=red*(map[j]/255)+fr
           pixels[k+1]=green*(map[j+1]/255)+fg
           pixels[k+2]=blue*(map[j+2]/255)+fb
         }else if(alpha){
           const a=alpha/255
           pixels[k]=(1-a)*pixels[k]+a*(red*(map[j]/255)+fr)
           pixels[k+1]=(1-a)*pixels[k+1]+a*(green*(map[j+1]/255)+fg)
           pixels[k+2]=(1-a)*pixels[k+2]+a*(blue*(map[j+2]/255)+fb)
         }
       }
       continue
     }
     for(let p=y*w+x0,end=y*w+x1;p<end;p++,u+=uu,v+=vu,z+=zu){
       if(depth[p]>z)continue
       let blend=opacity,rr=red,gg=green,bb=blue
       if(map){
         const tu=u/z,tv=-v/z
         const offset=4*(((tu-Math.floor(tu))*tw|0)+tw*((tv-Math.floor(tv))*th|0))
         rr*=map[offset]/255;gg*=map[offset+1]/255;bb*=map[offset+2]/255
         blend*=map[offset+3]/255
         if(blend<cutout)continue
         if(cutout>0&&!mat.transparent)blend=1
       }
       rr+=fr;gg+=fg;bb+=fb
       const k=p*4
       if(blend>=.999&&!add){
         depth[p]=z
         pixels[k]=rr;pixels[k+1]=gg;pixels[k+2]=bb
       }else{
         const base=add?1:1-blend
         pixels[k]=base*pixels[k]+blend*rr
         pixels[k+1]=base*pixels[k+1]+blend*gg
         pixels[k+2]=base*pixels[k+2]+blend*bb
       }
     }
   }
 }
 const clipped=new Int32Array(5)
 function clip(a,b,c,color,extra){
   let count=0,prev=c
   for(let j=0;j<3;j++){
     const curr=j===0?a:j===1?b:c
     const z=buf[curr+2],old=buf[prev+2]
     if((old<near)!==(z<near)){
       const f=(near-old)/(z-old)
       for(let k=0;k<5;k++)buf[extra+k]=buf[prev+k]+(buf[curr+k]-buf[prev+k])*f
       project(extra)
       clipped[count++]=extra;extra+=stride
     }
     if(z>=near)clipped[count++]=curr
     prev=curr
   }
   if(count>=3)triangle(clipped[0],clipped[1],clipped[2],color)
   if(count===4)triangle(clipped[0],clipped[2],clipped[3],color)
 }
 function shade(a,b,c,pos,colors,size){
   if(city)return city(a)
   let r=vr,g=vg,blue=vb
   if(colors){
     const off=a*size
     r*=colors[off];g*=colors[off+1];blue*=colors[off+2]
   }
   if(lit){
     v1.fromArray(pos,3*a);v2.fromArray(pos,3*b).sub(v1);v3.fromArray(pos,3*c).sub(v1)
     if(normals&&(mat.userData.carFinish||mat.userData.smoothCPU||mat.isMeshStandardMaterial)){
       norm.fromArray(normals,3*a).add(v2.fromArray(normals,3*b)).add(v3.fromArray(normals,3*c)).transformDirection(m)
     }else norm.crossVectors(v2,v3).transformDirection(m)
     v1.applyMatrix4(m).sub(eye).normalize().negate()
     if(norm.dot(v1)<0)norm.negate()
     if(mat.userData.carFinish){
       const result=paintCarFace(mat,r,g,blue,norm.x,norm.y,norm.z,v1.x,v1.y,v1.z)
       if(result!==-1){
         if(period===0)return result
         const red=result>>16,green=result>>8&255,blue=result&255
         if(period===1)return (red<<16)|(Math.min(255,green*1.08)<<8)|(Math.min(255,blue*1.2)|0)
         const glass=mat.userData.carFinish==='glass'
         const highlight=Math.max(0,green-80)*.15
         return ((red*(glass?.39:.69))<<16)|((green*.69)<<8)|
           (Math.min(255,blue*(glass?.88:.65)+highlight+green*.046)|0)
       }
     }
     const direct=Math.max(0,norm.dot(sun))
     if(useLighting){
       const up=.5*(1+norm.y),down=1-up
       r*=skyLight.r*up+groundLight.r*down+direct*directLight.r
       g*=skyLight.g*up+groundLight.g*down+direct*directLight.g
       blue*=skyLight.b*up+groundLight.b*down+direct*directLight.b
     }else{
       r*=.41+norm.y*.17+direct*.685
       g*=.405+norm.y*.17+direct*.51
       blue*=.44+norm.y*.13+direct*.31
     }
   }
   return (rgb(r)<<16)|(rgb(g)<<8)|rgb(blue)
 }
 function draw(mesh,camera){
   const geo=mesh.geometry,attrs=geo.attributes
   mat=mesh.material
   if(!geo.boundingSphere)geo.computeBoundingSphere()
   if(attrs.kind&&mat.uniforms?.panes&&!blocks.has(mesh))blocks.set(mesh,prepareCityShader(mesh,weather))
   city=blocks.get(mesh)
   const pos=attrs.position.array,index=geo.index?.array
   const len=attrs.position.count,uv=city?.uv||attrs.uv?.array
   normals=attrs.normal?.array
   const colors=mat.vertexColors?attrs.color?.array:null
   const size=attrs.color?.itemSize||3
   const count=Math.min(index?.length??len,geo.drawRange.count)
   if(!count)return
   if(!fast&&buf.length<(len+2)*stride){
     buf=new Float64Array((len+2)*stride)
     flags=new Uint8Array(len)
   }
   tex=texture(city?.texture||mat.map?.image)
   cutout=mat.alphaTest||0
   add=mat.blending===T.AdditiveBlending
   opacity=mat.isShaderMaterial&&!city ? .19 : Math.min(mat.opacity,1)
   foggy=mat.fog!==false||!!city
   lit=mat.isMeshLambertMaterial||mat.isMeshPhongMaterial||mat.isMeshStandardMaterial
   let uploaded=false
   const instance=mesh.instanceColor?.array,n=mesh.isInstancedMesh?mesh.count:1
   for(let j=0;j<n;j++){
     if(mesh.isInstancedMesh){
       mesh.getMatrixAt(j,local);m.multiplyMatrices(mesh.matrixWorld,local)
     }else m.copy(mesh.matrixWorld)
     if(mesh.isInstancedMesh&&mesh.frustumCulled){
       sphere.copy(geo.boundingSphere).applyMatrix4(m)
       if(!frustum.intersectsSphere(sphere))continue
     }
     mv.multiplyMatrices(camera.matrixWorldInverse,m)
     const e=mv.elements
     vr=(mat.color?.r??1)*(instance?instance[j*3]:1)
     vg=(mat.color?.g??.76)*(instance?instance[j*3+1]:1)
     vb=(mat.color?.b??.017)*(instance?instance[j*3+2]:1)
     if(fast){
       // An instanced collection can be entirely outside the camera.
       // Wait for a visible instance before copying any of its attributes.
       if(!uploaded){
         fast.mesh(pos,uv,index,len,count,normals,colors,size,city,mat,tex,lit,opacity,cutout,add,foggy,mat.side===T.FrontSide)
         uploaded=true
       }
       fast.instance(m.elements,e,vr,vg,vb)
       continue
     }
     for(let i=0,k=0;i<len;i++,k+=stride){
       const ix=pos[i*3],iy=pos[i*3+1],iz=pos[i*3+2]
       const x=(e[0]*ix+e[4]*iy+e[8]*iz+e[12])*fx
       const y=-(e[1]*ix+e[5]*iy+e[9]*iz+e[13])*fy
       const z=-(e[2]*ix+e[6]*iy+e[10]*iz+e[14])
       flags[i]=(z<near?16:0)|(x< -ox*z?1:0)|(x>(w-ox)*z?2:0)|(y< -oy*z?4:0)|(y>(h-oy)*z?8:0)
       buf[k]=x;buf[k+1]=y;buf[k+2]=z
       buf[k+3]=uv?uv[i*2]:0;buf[k+4]=uv?uv[i*2+1]:0
       if(z>=near)project(k)
     }
     for(let i=0;i<count;i+=3){
       const a=index?index[i]:i,b=index?index[i+1]:i+1,c=index?index[i+2]:i+2
       if(flags[a]&flags[b]&flags[c])continue
       const A=a*stride,B=b*stride,C=c*stride
       if((flags[a]|flags[b]|flags[c])&16){
         clip(A,B,C,shade(a,b,c,pos,colors,size),len*stride)
         continue
       }
       const ay=buf[A+6],by=buf[B+6],cy=buf[C+6]
       if(Math.ceil(ay)===Math.ceil(by)&&Math.ceil(by)===Math.ceil(cy))continue
       const ax=buf[A+5],bx=buf[B+5],cx=buf[C+5]
       if(Math.ceil(ax)===Math.ceil(bx)&&Math.ceil(bx)===Math.ceil(cx))continue
       if(mat.side===T.FrontSide&&(bx-ax)*(cy-ay)>(cx-ax)*(by-ay))continue
       triangle(A,B,C,shade(a,b,c,pos,colors,size))
     }
   }
 }
 // Front-to-back opaque draws let the depth buffer reject overlapping
 // asphalt, mountain and bay pixels before perspective texture samples.
 const trans=[],opaque=[],distances=new WeakMap()
 const byDepth=(a,b)=>distances.get(a)-distances.get(b)
 function prime(image,key){
   try{fast?.upload(image,key)}catch{fast=null}
 }
 function prepare(period,scene){
   horizon.prepare(period)
   if(period!==0)return
   // Building blocks share a facade atlas. Prime even the blocks behind
   // the initial camera to avoid a new CPU bake at the next intersection.
   environment(scene)
   const materials=new Set()
   scene.traverse(mesh=>{
     const material=mesh.material
     if(!mesh.isMesh||!material)return
     if(mesh.geometry.attributes.kind&&material.uniforms?.panes){
       const shader=prepareCityShader(mesh,weather)
       blocks.set(mesh,shader)
       const atlas=texture(shader.texture)
       prime(atlas,material)
     }else if(material.map&&!materials.has(material)){
       materials.add(material)
       const tex=texture(material.map.image)
       if(tex)prime(tex,tex)
     }
   })
 }
 function render(scene,camera,t,interactive){
   const scale=quality*Math.min(1,Math.sqrt((interactive?245000:806400)/(innerWidth*innerHeight)))
   const width=Math.round(innerWidth*scale),height=Math.round(innerHeight*scale)
   if(w!==width||h!==height){
     w=canvas.width=width;h=canvas.height=height
     im=ctx.createImageData(w,h)
     depth=null;pixels=im.data;packed=new Uint32Array(pixels.buffer)
   }
   scene.updateMatrixWorld();camera.updateMatrixWorld()
   eye.copy(camera.position)
   // Project to pixel centres. An asymmetric frustum moves the optical
   // centre independently of the focal lengths, including during dialogue.
   const p=camera.projectionMatrix.elements
   ox=w*(.5-.5*p[8])-.5;oy=h*(.5+.5*p[9])-.5
   fx=w*p[0]*.5;fy=h*p[5]*.5
   frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   environment(scene)
   if(scene.background?.isColor){
     const c=scene.background.getHex()
     packed.fill(0xff000000|((c&255)<<16)|(c&0xff00)|(c>>16))
   }else horizon(ctx,camera,t,im,period)
   trans.length=opaque.length=0
   scene.traverseVisible(obj=>{
     if(!obj.isMesh||obj.renderOrder===1000||obj.material===activeScene.userData.bayWater)return
     // Avoid sorting invisible objects or preparing their facade shaders.
     // Instanced objects are culled individually at draw time.
     if(obj.frustumCulled&&!obj.isInstancedMesh&&!frustum.intersectsObject(obj))return
     if(obj.material.transparent)trans.push(obj)
     else{
       const geo=obj.geometry
       if(!geo.boundingSphere)geo.computeBoundingSphere()
       const d=obj.isInstancedMesh?75:sphere.copy(geo.boundingSphere).applyMatrix4(obj.matrixWorld).center.distanceTo(eye)
       distances.set(obj,d)
       opaque.push(obj)
     }
   })
   opaque.sort(byDepth)
   if(fast){
     try{
       fast.begin(pixels,w,h,ox,oy,fx,fy,fogR,fogG,fogB,fogRate,period,useLighting,
         skyLight,groundLight,directLight,sun,eye)
       paint(camera)
       fast.end(pixels)
     }catch(error){
       // The module only writes to private memory until end(). Retry the
       // same visible list without touching the simulation or sky image.
       console.warn('Software acceleration unavailable',error)
       fast=null
     }
   }
   if(!fast){
     depth??=new Float32Array(w*h)
     depth.fill(0)
     paint(camera)
   }
   ctx.putImageData(im,0,0)
 }
 function paint(camera){
   for(const obj of opaque)draw(obj,camera)
   for(const obj of trans)draw(obj,camera)
 }
 return {render,prepare,get accelerated(){return !!fast},setPixelRatio(value){quality=value}}
}
