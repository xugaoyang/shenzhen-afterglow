// Vertex data is ten f64 values: camera X,Y,Z,U,V followed by projected
// X,Y,1/Z,U/Z,V/Z. All pointers are byte offsets into caller-owned memory.
const NEAR:f64 = 0.105
const STRIDE:usize = 80
let W:i32, H:i32, rgba:usize, zbuf:usize
let centerX:f64, centerY:f64, airR:f64, airG:f64, airB:f64, density:f64
let texture:usize, texW:i32, texH:i32
let coverage:f64, threshold:f64
let additive:bool, translucent:bool, hazy:bool
let solid:bool, opaque:bool

export function screen(width:i32,height:i32,pixels:usize,depth:usize,ox:f64,oy:f64,
    fogR:f64,fogG:f64,fogB:f64,fogRate:f64):void {
  W=width; H=height; rgba=pixels; zbuf=depth
  centerX=ox; centerY=oy
  airR=fogR; airG=fogG; airB=fogB; density=fogRate
}

export function surface(map:usize,tw:i32,th:i32,opacity:f64,cutout:f64,
    add:bool,transparent:bool,foggy:bool):void {
  texture=map; texW=tw; texH=th
  coverage=opacity; threshold=cutout
  additive=add; translucent=transparent; hazy=foggy
  solid=map==0 && opacity>=.999 && !add
  opaque=map!=0 && opacity>=.999 && !add && !transparent && cutout==0
}

// ImageData uses ties-to-even Uint8ClampedArray conversion. Only additive
// blending can exceed 255. Keep destination alpha on non-solid surfaces.
@inline
function writeRGB(ptr:usize,r:f64,g:f64,b:f64):void {
  store<u8>(ptr,<u8>nearest<f64>(r))
  store<u8>(ptr,<u8>nearest<f64>(g),1)
  store<u8>(ptr,<u8>nearest<f64>(b),2)
}
@inline
function composite(ptr:usize,base:f64,alpha:f64,r:f64,g:f64,b:f64):void {
  writeRGB(ptr,
    min<f64>(255,base*<f64>load<u8>(ptr)+alpha*r),
    min<f64>(255,base*<f64>load<u8>(ptr,1)+alpha*g),
    min<f64>(255,base*<f64>load<u8>(ptr,2)+alpha*b))
}

@inline
function sample(u:f64,v:f64,z:f64):usize {
  const tu=u/z, tv=-v/z
  const x=<i32>((tu-floor<f64>(tu))*<f64>texW)
  const y=<i32>((tv-floor<f64>(tv))*<f64>texH)
  // A tiny negative coordinate can round up to exactly 1 after wrapping.
  // Avoid reading past the end of the atlas in that case.
  const j=x+texW*y
  return j<texW*texH ? texture+(<usize>j<<2) : 0
}

export function triangle(a:usize,b:usize,c:usize,color:u32):void {
  if(load<f64>(a,48)>load<f64>(b,48)){const s=a;a=b;b=s}
  if(load<f64>(b,48)>load<f64>(c,48)){const s=b;b=c;c=s}
  if(load<f64>(a,48)>load<f64>(b,48)){const s=a;a=b;b=s}
  const ax=load<f64>(a,40),ay=load<f64>(a,48),az=load<f64>(a,56)
  const bx=load<f64>(b,40),by=load<f64>(b,48),cx=load<f64>(c,40),cy=load<f64>(c,48)
  const y0=max<i32>(0,<i32>ceil<f64>(ay)),y1=min<i32>(H,<i32>ceil<f64>(cy))
  if(y0>=y1)return
  const acx=cx-ax,acy=cy-ay,abx=bx-ax,aby=by-ay
  const area=abx*acy-aby*acx
  if(abs<f64>(area)<.018)return
  const bz=load<f64>(b,56),cz=load<f64>(c,56)
  const dz=bz-az,ez=cz-az
  const zu=(dz*acy-ez*aby)/area,zv=(ez*abx-dz*acx)/area
  let au:f64=0,av:f64=0,uu:f64=0,uv:f64=0,vu:f64=0,vv:f64=0
  if(texture!=0){
    au=load<f64>(a,64);av=load<f64>(a,72)
    const du=load<f64>(b,64)-au,dv=load<f64>(b,72)-av
    const eu=load<f64>(c,64)-au,ev=load<f64>(c,72)-av
    uu=(du*acy-eu*aby)/area;uv=(eu*abx-du*acx)/area
    vu=(dv*acy-ev*aby)/area;vv=(ev*abx-dv*acx)/area
  }
  const xAC=acx/acy,xAB=aby!=0?abx/aby:0,xBC=cy>by?(cx-bx)/(cy-by):0
  let fog:f64=0
  if(hazy){
    const d=density/(az+bz+cz)
    fog=1-Math.exp(-(d*d))
  }
  const inv=1-fog
  const fr=airR*fog,fg=airG*fog,fb=airB*fog
  const red=<f64>((color>>16)&255)*inv
  const green=<f64>((color>>8)&255)*inv
  const blue=<f64>(color&255)*inv
  // Packed solid fills use Math.round like the JS path (ties round up).
  const tone:u32=solid ? 0xff000000 | <u32>(red+fr+.5) |
    (<u32>(green+fg+.5)<<8) | (<u32>(blue+fb+.5)<<16) : 0

  for(let y=y0;y<y1;y++){
    const sy=<f64>y-ay,left=ax+xAC*sy,right=<f64>y<by?ax+sy*xAB:bx+(<f64>y-by)*xBC
    const x0=max<i32>(0,<i32>ceil<f64>(min<f64>(left,right)))
    const x1=min<i32>(W,<i32>ceil<f64>(max<f64>(left,right)))
    if(x0>=x1)continue
    const row=y*W
    const start=<usize>(row+x0)<<2,end=<usize>(row+x1)<<2
    const sx=<f64>x0-ax
    let z=az+sx*zu+sy*zv
    if(solid){
      for(let p=start;p<end;p+=4,z+=zu){
        if(<f64>load<f32>(zbuf+p)>z)continue
        store<f32>(zbuf+p,<f32>z)
        store<u32>(rgba+p,tone)
      }
      continue
    }
    let u=au+sx*uu+sy*uv
    let v=av+sx*vu+sy*vv
    if(opaque){
      for(let p=start;p<end;p+=4,u+=uu,v+=vu,z+=zu){
        if(<f64>load<f32>(zbuf+p)>z)continue
        const j=sample(u,v,z)
        if(j==0)continue
        const alpha=load<u8>(j,3)
        if(alpha==0)continue
        const r=red*(<f64>load<u8>(j)/255)+fr
        const g=green*(<f64>load<u8>(j,1)/255)+fg
        const b0=blue*(<f64>load<u8>(j,2)/255)+fb
        if(alpha==255){
          store<f32>(zbuf+p,<f32>z)
          writeRGB(rgba+p,r,g,b0)
        }else{
          const f=<f64>alpha/255
          composite(rgba+p,1-f,f,r,g,b0)
        }
      }
      continue
    }
    for(let p=start;p<end;p+=4,u+=uu,v+=vu,z+=zu){
      if(<f64>load<f32>(zbuf+p)>z)continue
      let blend=coverage,rr=red,gg=green,bb=blue
      if(texture!=0){
        const j=sample(u,v,z)
        if(j==0)continue
        rr*=<f64>load<u8>(j)/255
        gg*=<f64>load<u8>(j,1)/255
        bb*=<f64>load<u8>(j,2)/255
        blend*=<f64>load<u8>(j,3)/255
        if(blend<threshold)continue
        if(threshold>0&&!translucent)blend=1
      }
      rr+=fr;gg+=fg;bb+=fb
      if(blend>=.999&&!additive){
        store<f32>(zbuf+p,<f32>z)
        writeRGB(rgba+p,rr,gg,bb)
      }else{
        composite(rgba+p,additive?1:1-blend,blend,rr,gg,bb)
      }
    }
  }
}

@inline
function intersect(prev:usize,curr:usize,extra:usize):void {
  const old=load<f64>(prev,16)
  const f=(NEAR-old)/(load<f64>(curr,16)-old)
  for(let k:usize=0;k<40;k+=8){
    const x=load<f64>(prev+k)
    store<f64>(extra+k,x+(load<f64>(curr+k)-x)*f)
  }
  const iz=1/load<f64>(extra,16)
  store<f64>(extra,centerX+load<f64>(extra)*iz,40)
  store<f64>(extra,centerY+load<f64>(extra,8)*iz,48)
  store<f64>(extra,iz,56)
  store<f64>(extra,load<f64>(extra,24)*iz,64)
  store<f64>(extra,load<f64>(extra,32)*iz,72)
}

// Clipping against one plane produces at most two new vertices. Keep the
// fan in registers and preserve the input winding and JS edge traversal.
export function clip(a:usize,b:usize,c:usize,color:u32,extra:usize):void {
  let p0:usize=0,p1:usize=0,p2:usize=0,p3:usize=0
  let count=0,prev=c
  for(let i=0;i<3;i++){
    const curr=i==0?a:i==1?b:c
    const z=load<f64>(curr,16),old=load<f64>(prev,16)
    if((old<NEAR)!=(z<NEAR)){
      intersect(prev,curr,extra)
      if(count==0)p0=extra
      else if(count==1)p1=extra
      else if(count==2)p2=extra
      else p3=extra
      count++
      extra+=STRIDE
    }
    if(z>=NEAR){
      if(count==0)p0=curr
      else if(count==1)p1=curr
      else if(count==2)p2=curr
      else p3=curr
      count++
    }
    prev=curr
  }
  if(count>=3)triangle(p0,p1,p2,color)
  if(count==4)triangle(p0,p2,p3,color)
}
