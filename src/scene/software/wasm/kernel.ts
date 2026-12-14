// Indexed and non-indexed geometry share this pipeline. All offsets are
// bytes in a single linear memory. No allocator runs in the draw loop.
import {triangle,clip} from './raster'
import {shade} from './shade'
export {screen,surface} from './raster'
export {lighting,finish,pose} from './shade'

const stride:usize=80
const near:f64=.105
let ox:f64,oy:f64,fx:f64,fy:f64,right:f64,bottom:f64

export function camera(w:i32,h:i32,x:f64,y:f64,focalX:f64,focalY:f64):void {
  ox=x;oy=y;fx=focalX;fy=focalY
  right=f64(w)-ox;bottom=f64(h)-oy
}

@inline
function element(indices:usize,size:i32,i:i32):i32 {
  return size==0?i:size==2?i32(load<u16>(indices+usize(i)*2)):load<i32>(indices+usize(i)*4)
}

// Each entry stores camera coordinates, UVs, projected screen coordinates,
// reciprocal depth and perspective-correct UV numerators in that order.
export function draw(m:usize,pos:usize,uv:usize,len:i32,indices:usize,size:i32,count:i32,
                    front:bool,flags:usize,buf:usize):void {
  const xx=load<f64>(m),xy=load<f64>(m,32),xz=load<f64>(m,64),xw=load<f64>(m,96)
  const yx=load<f64>(m,8),yy=load<f64>(m,40),yz=load<f64>(m,72),yw=load<f64>(m,104)
  const zx=load<f64>(m,16),zy=load<f64>(m,48),zz=load<f64>(m,80),zw=load<f64>(m,112)
  let k=buf
  for(let i=0;i<len;i++,k+=stride){
    const ptr=pos+usize(i)*12
    const a=f64(load<f32>(ptr)),b=f64(load<f32>(ptr,4)),c=f64(load<f32>(ptr,8))
    const x=(xx*a+xy*b+xz*c+xw)*fx
    const y=-(yx*a+yy*b+yz*c+yw)*fy
    const z=-(zx*a+zy*b+zz*c+zw)
    const mask=(z<near?16:0)|(x< -ox*z?1:0)|(x>right*z?2:0)|(y< -oy*z?4:0)|(y>bottom*z?8:0)
    store<u8>(flags+i,mask)
    const u=uv?f64(load<f32>(uv+usize(i)*8)):0.
    const v=uv?f64(load<f32>(uv+usize(i)*8,4)):0.
    store<f64>(k,x);store<f64>(k,y,8);store<f64>(k,z,16)
    store<f64>(k,u,24);store<f64>(k,v,32)
    if(z>=near){
      const iz=1./z
      store<f64>(k,ox+x*iz,40);store<f64>(k,oy+y*iz,48)
      store<f64>(k,iz,56);store<f64>(k,u*iz,64);store<f64>(k,v*iz,72)
    }
  }
  for(let i=0;i<count;i+=3){
    const a=element(indices,size,i),b=element(indices,size,i+1),c=element(indices,size,i+2)
    const fa=load<u8>(flags+a),fb=load<u8>(flags+b),fc=load<u8>(flags+c)
    if(fa&fb&fc)continue
    const A=buf+usize(a)*stride,B=buf+usize(b)*stride,C=buf+usize(c)*stride
    if((fa|fb|fc)&16){
      clip(A,B,C,shade(a,b,c),k)
      continue
    }
    const ay=load<f64>(A,48),by=load<f64>(B,48),cy=load<f64>(C,48)
    if(Math.ceil(ay)==Math.ceil(by)&&Math.ceil(by)==Math.ceil(cy))continue
    const ax=load<f64>(A,40),bx=load<f64>(B,40),cx=load<f64>(C,40)
    if(Math.ceil(ax)==Math.ceil(bx)&&Math.ceil(bx)==Math.ceil(cx))continue
    const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
    if((front&&area>0)||Math.abs(area)<.018)continue
    triangle(A,B,C,shade(a,b,c))
  }
}
