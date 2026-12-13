// Software background. The upper hemisphere packs into one square by rotating
// an octahedral normal map 45 degrees, so even straight-up views have no seam.
const SIZE=768, {min,max,abs,floor,sqrt,exp}=Math;
const smooth=(lo,hi,x)=>{
  const s=max(0,min(1,(x-lo)/(hi-lo)));
  return s*s*(3-2*s);
};
const mix=(a,b,t)=>a+(b-a)*t;
const rgb=(r,g,b)=>0xff000000 | (min(255,b*255+.5)<<16) | (min(255,g*255+.5)<<8) | (min(255,r*255+.5)|0);

function noiseField(){
  const field=new Float32Array(256*256);
  for(let y=0;y<256;y++) for(let x=0;x<256;x++){
    const i=x>127?x-256:x,j=y>127?y-256:y;
    let a=i*.1031,b=j*.11369,c=i*.13787;
    a-=floor(a); b-=floor(b); c-=floor(c);
    const h=a*(b+19.19)+b*(c+19.19)+c*(a+19.19);
    const f=(a+b+2*h)*(c+h);
    field[(y<<8)+x]=f-floor(f);
  }
  return (x,y,mask=255)=>{
    const u=floor(x),v=floor(y);
    const i=u&mask,j=(u+1)&mask,k=(v&mask)<<8,l=((v+1)&mask)<<8;
    x-=u; y-=v;
    x=x*x*(3-2*x); y=y*y*(3-2*y);
    return mix(mix(field[k+i],field[k+j],x),mix(field[l+i],field[l+j],x),y);
  };
}

function bakeSky(noise){
  const sky=new Uint32Array(SIZE*SIZE);
  const sun=1/sqrt(.47**2+.145**2+.88**2);
  const light=new Float32Array(4*4097);
  for(let i=0;i<=4096;i++){
    const r=i/2048;
    light[i*4]=.68*exp(-3.7*r);
    light[i*4+1]=exp(-9*r);
    light[i*4+2]=exp(-35*r);
    light[i*4+3]=1-smooth(.035,.039,r);
  }
  for(let j=0;j<SIZE;j++){
    const v=(j+.5)*2/SIZE-1;
    for(let i=0;i<SIZE;i++){
      const u=(i+.5)*2/SIZE-1;
      const x=(u+v)*.5,z=(u-v)*.5,y=1-max(abs(u),abs(v));
      const inv=1/sqrt(x*x+y*y+z*z), h=y*inv;
      const pr=inv/(.14+h);
      let a=x*pr*1.7+1.4,b=z*pr*3.2+4,cloud=0,w=.52;
      for(let k=0;k<5;k++){
        cloud+=noise(a,b)*w;
        const prev=a;
        a=1.68*prev+1.16*b+3.2;
        b=1.68*b-1.16*prev+3.2;
        w*=.49;
      }
      cloud+=.0074;
      const c=smooth(.50,.685,cloud)*smooth(.005,.085,h)*(.8-.64*smooth(.45,.85,h));
      const edge=smooth(.51,.65,cloud), under=smooth(.08,.43,h);
      const mid=smooth(.07,.4,h), high=smooth(.32,.82,h), low=smooth(0,.13,h);
      let red=mix(mix(1,.41,mid),.073,high);
      let green=mix(mix(.69-.08*low,.68,mid),.39,high);
      let blue=mix(mix(.59-.03*low,.84,mid),.66,high);
      red=mix(red,mix(1,.77+.18*under,edge),c);
      green=mix(green,mix(.865,.44+.37*under,edge),c);
      blue=mix(blue,mix(.69,.54+.32*under,edge),c);
      const r=sqrt(max(0,2-2*(x*.47+y*.145-z*.88)*inv*sun));
      const n=((r*2048+.5)|0)<<2;
      const halo=light[n],warm=light[n+1],glow=light[n+2],disc=light[n+3];
      sky[j*SIZE+i]=rgb(
        mix(mix(red,1,halo)+.37*warm+.50*glow,1,disc),
        mix(mix(green,.73,halo)+.285*warm+.32*glow,1,disc),
        mix(mix(blue,.445,halo)+.125*warm+.19*glow,.885,disc)
      );
    }
  }
  return sky;
}

// Lookup colors by distance, signed offset from the sun and wave height.
// The repeating ripple field scrolls at two rates in world coordinates.
function bakeSea(noise){
  const ripples=new Uint8Array(65536), colors=new Uint32Array(32*128*32);
  for(let y=0;y<256;y++) for(let x=0;x<256;x++){
    const value=noise(x/16,y/16,15);
    ripples[(y<<8)+x]=min(15,value*16);
  }
  for(let d=0;d<32;d++){
    const dist=80*(d+.5)/(31.5-d);
    const fade=sqrt(smooth(0,420,dist)), haze=smooth(300,1450,dist);
    const detail=1-smooth(80,350,dist);
    for(let a=0;a<128;a++) for(let k=0;k<32;k++){
      const angle=(a-64)/64;
      const n=(k-15)*.037, x=.19*angle/(1-.81*abs(angle))+n*.14;
      const light=sqrt(max(0,1-x*x));
      const amber=light*exp(-6*x*x),shine=light*exp(-125*x*x);
      const foam=smooth(.12,.36,n)*.09;
      const sun=amber*(.22+.39*fade*fade+.37*n), gold=shine*(.625+.45*n);
      const gleam=smooth(.28,.53,n+.31*shine+.10*amber)*(.3+.92*shine)*(.28+.72*detail);
      const red=mix(mix(.075+.505*fade+n*.22+foam,.98,sun),1,gold)+gleam;
      const green=mix(mix(.37+.24*fade+n*.24+foam,.57,sun),.74,gold)+.81*gleam;
      const blue=mix(mix(.46+.29*fade+n*.22+foam,.51,sun),.47,gold)+.52*gleam;
      colors[(d<<12)+(a<<5)+k]=rgb(mix(max(0,red),.97,haze),mix(green,.72,haze),mix(blue,.66,haze));
    }
  }
  return {ripples,colors};
}

export function makeHorizon(){
  const noise=noiseField(), sky=bakeSky(noise), {ripples,colors}=bakeSea(noise);
  let cached;
  return function drawHorizon(ctx,camera,t,imageData){
    if(!imageData){
      const {width,height}=ctx.canvas;
      if(!cached||cached.width!==width||cached.height!==height) cached=ctx.createImageData(width,height);
    }
    const {width,height,data}=imageData||cached;
    const pixels=new Uint32Array(data.buffer,data.byteOffset,width*height);
    camera.updateMatrixWorld();
    const m=camera.matrixWorld.elements,p=camera.projectionMatrix.elements;
    const dx=2/(width*p[0]),dy=2/(height*p[5]);
    const sx=dx*m[0],sy=dx*m[1],sz=dx*m[2];
    const left=(1-width)*.5;
    const ox=sx*left-m[8],oy=sy*left-m[9],oz=sz*left-m[10];
    const h=m[13]+1.1, toCoast=33-m[12];
    const px=m[12]*.882+m[14]*.471,pz=m[12]*.471-m[14]*.882;
    let index=0;
    for(let j=0;j<height;j++){
      const v=((height-1)*.5-j)*dy;
      let x=ox+m[4]*v,y=oy+m[5]*v,z=oz+m[6]*v;
      for(let i=0;i<width;i++,index++,x+=sx,y+=sy,z+=sz){
        if(y>=0){
          const s=(SIZE*.5-.001)/(abs(x)+abs(z)+y);
          const a=(SIZE*.5+(x+z)*s)|0,b=(SIZE*.5+(x-z)*s)|0;
          pixels[index]=sky[b*SIZE+a];
        }else if(h*x+toCoast*y<0){
          // This ray hits the land mesh before it can intersect the water.
          pixels[index]=0xff785f25;
        }else{
          const ray=-h/y, len=sqrt(x*x+z*z), dist=ray*len;
          const side=x*.882+z*.471, along=x*.471-z*.882;
          // Allocate most of the azimuth samples to the sun's reflection.
          const a=along<0?0:min(127,max(0,(64.5+64*side/(.19*len+.81*abs(side)))|0));
          const d=(32*dist/(dist+80))|0;
          const u=px+ray*side,w=pz+ray*along;
          const p1=(floor(u*7+t*3.7)&255)+((floor(w*31-u*.88+t*11)&255)<<8);
          const p2=(floor(u*2.75+t*1.14)&255)+((floor(w*11+u*.56-t*4.9)&255)<<8);
          pixels[index]=colors[(d<<12)+(a<<5)+ripples[p1]+ripples[p2]];
        }
      }
    }
    if(!imageData) ctx.putImageData(cached,0,0);
  };
}
