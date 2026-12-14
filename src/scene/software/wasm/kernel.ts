// Indexed and non-indexed geometry share this pipeline. All offsets are
// bytes in a single linear memory. No allocator runs in the draw loop.
import {triangle,clip,NEAR,CLIP_STRIDE} from './raster'
export {screen,surface} from './raster'
export {lighting,finish,pose} from './shade'

let xx:f64,xy:f64,xz:f64,xw:f64,yx:f64,yy:f64,yz:f64,yw:f64,zx:f64,zy:f64,zz:f64,zw:f64
let ox:f64,oy:f64,fx:f64,fy:f64,right:f64,bottom:f64

export function camera(w:i32,h:i32,x:f64,y:f64,focalX:f64,focalY:f64):void {
  ox=x;oy=y;fx=focalX;fy=focalY
  right=f64(w)-ox;bottom=f64(h)-oy
}

@inline
function element(indices:usize,size:i32,i:i32):i32 {
  return size==0?i:size==2?i32(load<u16>(indices+usize(i)*2)):load<i32>(indices+usize(i)*4)
}

// Store just screen X, Y, 1/Z, and for textured meshes U/Z and V/Z.
// The few faces which straddle the near plane require the original camera
// coordinates too. Reproject their three corners in a separate scratch area.
@inline
function transform(pos:usize,uv:usize,i:i32,k:usize,textured:bool,raw:bool):i32 {
  const ptr=pos+usize(i)*12
  const a=f64(load<f32>(ptr)),b=f64(load<f32>(ptr,4)),c=f64(load<f32>(ptr,8))
  const x=(xx*a+xy*b+xz*c+xw)*fx
  const y=-(yx*a+yy*b+yz*c+yw)*fy
  const z=-(zx*a+zy*b+zz*c+zw)
  const u=uv?f64(load<f32>(uv+usize(i)*8)):0.
  const v=uv?f64(load<f32>(uv+usize(i)*8,4)):0.
  if(raw){
    store<f64>(k,x,40);store<f64>(k,y,48);store<f64>(k,z,56)
    store<f64>(k,u,64);store<f64>(k,v,72)
  }
  if(z>=NEAR){
    const iz=1./z
    store<f64>(k,ox+x*iz);store<f64>(k,oy+y*iz,8);store<f64>(k,iz,16)
    if(textured){
      store<f64>(k,u*iz,24);store<f64>(k,v*iz,32)
    }
  }
  return (z<NEAR?16:0)|(x< -ox*z?1:0)|(x>right*z?2:0)|(y< -oy*z?4:0)|(y>bottom*z?8:0)
}

function straddling(pos:usize,uv:usize,a:i32,b:i32,c:i32,k:usize):void {
  const A=k,B=A+CLIP_STRIDE,C=B+CLIP_STRIDE
  transform(pos,uv,a,A,true,true)
  transform(pos,uv,b,B,true,true)
  transform(pos,uv,c,C,true,true)
  clip(A,B,C,a,b,c,C+CLIP_STRIDE)
}

export function draw(m:usize,pos:usize,uv:usize,len:i32,indices:usize,size:i32,count:i32,
                    front:bool,flags:usize,buf:usize,textured:bool):void {
  xx=load<f64>(m); xy=load<f64>(m,32); xz=load<f64>(m,64); xw=load<f64>(m,96)
  yx=load<f64>(m,8); yy=load<f64>(m,40); yz=load<f64>(m,72); yw=load<f64>(m,104)
  zx=load<f64>(m,16); zy=load<f64>(m,48); zz=load<f64>(m,80); zw=load<f64>(m,112)
  const stride:usize=textured?40:24
  let k=buf,common=31
  for(let i=0;i<len;i++,k+=stride){
    const flag=transform(pos,uv,i,k,textured,false)
    store<u8>(flags+i,flag)
    common&=flag
  }
  // A conservative object sphere can straddle a frustum plane even when
  // every vertex is on its far side. Skip the whole index stream then.
  if(common)return
  for(let i=0;i<count;i+=3){
    const a=element(indices,size,i),b=element(indices,size,i+1),c=element(indices,size,i+2)
    const fa=load<u8>(flags+a),fb=load<u8>(flags+b),fc=load<u8>(flags+c)
    if(fa&fb&fc)continue
    const A=buf+usize(a)*stride,B=buf+usize(b)*stride,C=buf+usize(c)*stride
    if((fa|fb|fc)&16){
      straddling(pos,uv,a,b,c,k)
      continue
    }
    const ay=load<f64>(A,8),by=load<f64>(B,8),cy=load<f64>(C,8)
    if(Math.ceil(ay)==Math.ceil(by)&&Math.ceil(by)==Math.ceil(cy))continue
    const ax=load<f64>(A),bx=load<f64>(B),cx=load<f64>(C)
    if(Math.ceil(ax)==Math.ceil(bx)&&Math.ceil(bx)==Math.ceil(cx))continue
    const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
    if((front&&area>0)||Math.abs(area)<.018)continue
    triangle(A,B,C,a,b,c)
  }
}
