import {altitude} from '../lighting/daylight.js'
import {swellTile} from '../bay/tide.js';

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

function bakeSky(noise,period,clouds){
  const sky=new Uint32Array(SIZE*SIZE);
  const height=altitude(period);
  const sun=1/sqrt(.47**2+height**2+.88**2);
  const reuse=clouds[0]>0;
  const light=new Float32Array(4*4097);
  for(let i=0;i<=4096;i++){
    const r=i/2048;
    light[i*4]=period===0?.68*exp(-3.7*r):exp(-(period===1?4.2:7)*r);
    light[i*4+1]=exp(-9*r);
    light[i*4+2]=exp(-(period===0?35:period===1?30:28)*r);
    light[i*4+3]=1-(period===0?smooth(.035,.039,r):period===1?smooth(.022,.027,r):smooth(.028,.032,r));
  }
  for(let j=0;j<SIZE;j++){
    const v=(j+.5)*2/SIZE-1;
    for(let i=0;i<SIZE;i++){
      const u=(i+.5)*2/SIZE-1;
      const x=(u+v)*.5,z=(u-v)*.5,y=1-max(abs(u),abs(v));
      const inv=1/sqrt(x*x+y*y+z*z), h=y*inv;
      const index=j*SIZE+i;
      if(!reuse){
        const pr=inv/(.14+h);
        let a=x*pr*1.7+1.4,b=z*pr*3.2+4,cloud=0,w=.52;
        for(let k=0;k<5;k++){
          cloud+=noise(a,b)*w;
          const prev=a;
          a=1.68*prev+1.16*b+3.2;
          b=1.68*b-1.16*prev+3.2;
          w*=.49;
        }
        clouds[index]=cloud+.0074;
      }
      const cloud=clouds[index];
      const c=smooth(.50,.685,cloud)*smooth(.005,.085,h)*(.8-.64*smooth(.45,.85,h));
      const r=sqrt(max(0,2-2*(x*.47+y*height-z*.88)*inv*sun));
      const n=((r*2048+.5)|0)<<2;
      const halo=light[n],warm=light[n+1],glow=light[n+2],disc=light[n+3];
      if(period===1){
        const low=smooth(.015,.43,h),high=smooth(.32,.99,h),shade=smooth(.57,.77,cloud);
        const strength=c*1.1625;
        sky[index]=rgb(
          mix(mix(mix(mix(.78,.24,low),.068,high),1-.3*shade,strength)+.33*halo+.59*glow,1,disc),
          mix(mix(mix(mix(.94,.66,low),.31,high),.998-.148*shade,strength)+.26*halo+.52*glow,1,disc),
          mix(mix(mix(mix(1,.96,low),.7,high),.96+.02*shade,strength)+.15*halo+.3*glow,1,disc)
        );
        continue;
      }
      if(period===2){
        const low=smooth(0,.225,h),high=smooth(.09,.63,h);
        const detail=disc?.34+.66*noise(x*inv*202+3,z*inv*202+3):0;
        sky[index]=rgb(
          mix(mix(mix(mix(.53,.105,low),.012,high),.29,c*.4)+.18*halo+.29*glow,.79+.21*detail,disc),
          mix(mix(mix(mix(.28,.185,low),.027,high),.25,c*.4)+.34*halo+.44*glow,.89+.11*detail,disc),
          mix(mix(mix(mix(.57,.435,low),.105,high),.47,c*.4)+.46*halo+.49*glow,1,disc)
        );
        continue;
      }
      if(period===3){
        const upper=smooth(.01,.42,h),cover=.76*smooth(.26,.72,cloud);
        sky[index]=rgb(mix(mix(.37,.045,upper),.06,cover)+.16*halo,
          mix(mix(.43,.09,upper),.075,cover)+.195*halo,
          mix(mix(.56,.18,upper),.144,cover)+.24*halo);
        continue;
      }
      const edge=smooth(.51,.65,cloud), under=smooth(.08,.43,h);
      const mid=smooth(.07,.4,h), high=smooth(.32,.82,h), low=smooth(0,.13,h);
      let red=mix(mix(1,.41,mid),.073,high);
      let green=mix(mix(.69-.08*low,.68,mid),.39,high);
      let blue=mix(mix(.59-.03*low,.84,mid),.66,high);
      red=mix(red,mix(1,.77+.18*under,edge),c);
      green=mix(green,mix(.865,.44+.37*under,edge),c);
      blue=mix(blue,mix(.69,.54+.32*under,edge),c);
      sky[j*SIZE+i]=rgb(
        mix(mix(red,1,halo)+.37*warm+.50*glow,1,disc),
        mix(mix(green,.73,halo)+.285*warm+.32*glow,1,disc),
        mix(mix(blue,.445,halo)+.125*warm+.19*glow,.885,disc)
      );
    }
  }
  return sky;
}

// Table by eye elevation, azimuth from the sun and the local wave slope
// towards the camera. Sample the same wave gradients as the GPU, but cache
// the expensive lighting terms for the software renderer.
function bakeSea(period){
  const colors=new Uint32Array(32*64*64);
  const day=period===1,dark=period>=2,rain=period===3;
  const sun=altitude(period);
  const deep=day?[.027,.367,.401]:rain?[.059,.108,.152]:dark?[.032,.081,.142]:[.052,.255,.302];
  const air=day?[.75,.886,.924]:rain?[.31,.389,.456]:dark?[.421,.261,.491]:[.905,.57,.521];
  const zenith=day?[.18,.594,.82]:rain?[.053,.104,.172]:dark?[.065,.14,.332]:[.296,.488,.66];
  const ridge=day?[.213,.412,.536]:dark?[.058,.09,.178]:[.291,.293,.429];
  const light=day?[.85,.97,1]:dark?[.61,.838,1]:[1,.708,.378];
  const glimmer=[1,.806,.553],tone=[0,0,0];
  // The two angles contribute independently to the Gaussian highlights.
  // Factor each exp(k * (a² + b²)) into column and row/slope terms.
  const spot=day?-1080:-845, intensity=rain?.088:dark?.67:1;
  const azimuth=new Float64Array(64*5);
  for(let col=0;col<64;col++){
    const v=col/63,az=v*.148/(1-.852*v),sq=az*az,k=col*5;
    azimuth[k]=exp(-4.1*sq);
    azimuth[k+1]=exp(-335*sq);
    azimuth[k+2]=exp(spot*sq);
    azimuth[k+3]=exp(-19*sq);
    azimuth[k+4]=exp(-151*sq);
  }
  const sky=[0,0,0];
  for(let row=0;row<32;row++){
    const u=(row+.5)/32;
    const y=u*.135/(1-.865*u);
    const far=1-smooth(.008,.078,y);
    for(let i=0;i<64;i++){
      const slope=(i-32)*.0057;
      const reflected=y+2*slope;
      const high=smooth(.02,dark?.27:.57,reflected);
      const f=.085+.87*(1-min(1,max(0,y+slope)))**3.65;
      const m=(reflected-sun)**2;
      const pin=1.22*exp(spot*m),a=.23*exp(-19*m),b=.44*exp(-151*m);
      const land=.77*(1-smooth(-.018,.128,reflected));
      const shade=.93+max(-.25,min(.25,slope*2));
      for(let j=0;j<3;j++)sky[j]=mix(air[j],zenith[j],high);
      for(let col=0;col<64;col++){
        const k=col*5;
        const shine=intensity*(pin*azimuth[k+2]+a*azimuth[k+3]+b*azimuth[k+4]+.38*azimuth[k+1]*far);
        const warm=azimuth[k]*(.83-.55*high);
        for(let j=0;j<3;j++){
          const color=period?sky[j]:mix(sky[j],glimmer[j],warm);
          const mirror=mix(color,ridge[j],land);
          tone[j]=mix(mix(deep[j]*shade,mirror,f),ridge[j],.26*far)+light[j]*shine;
        }
        colors[(row<<12)|(col<<6)|i]=rgb(tone[0],tone[1],tone[2]);
      }
    }
  }
  return colors;
}

// A compact bilinear tap for the first few metres, fading the high frequencies
// in the distance. Pairwise weighted sums retain both components in one word.
const average=(a,b)=>(a&b)+(((a^b)&0xfefefe)>>1);
function wave(tile,x,y){
  const i=floor(x),j=floor(y),a=i&255,b=(i+1)&255,c=(j&255)<<8,d=((j+1)&255)<<8;
  const p=tile[a+c],q=tile[b+c],r=tile[a+d],s=tile[b+d];
  const u=x-i,v=y-j;
  const dx=mix(mix(p&255,q&255,u),mix(r&255,s&255,u),v);
  const dz=mix(mix(p>>8&255,q>>8&255,u),mix(r>>8&255,s>>8&255,u),v);
  return (dx+.5)|((dz+.5)<<8);
}

function tint(color,amount,r,g,b){
  return 0xff000000 | (mix(color&255,r,amount)|0) |
      (mix((color>>8)&255,g,amount)<<8) | (mix((color>>16)&255,b,amount)<<16);
}

// Only the moon's high-contrast rim needs filtered texels at display size.
function lunarSample(sky,u,v){
  const i=floor(u),j=floor(v),off=i+j*SIZE;
  const a=sky[off],b=sky[off+1],c=sky[off+SIZE],d=sky[off+SIZE+1];
  u-=i;v-=j;
  let result=0xff000000;
  for(let n=0;n<=16;n+=8){
    const low=mix(a>>n&255,b>>n&255,u),high=mix(c>>n&255,d>>n&255,u);
    result|=mix(low,high,v)<<n;
  }
  return result;
}

export function makeHorizon(){
  const noise=noiseField(),cache=[];
  let cached,tile,clouds=new Float32Array(SIZE*SIZE),baked=0;
  function prepare(period=0){
    if(!tile)tile=new Uint32Array(swellTile().buffer);
    if(!cache[period]){
      cache[period]={sky:bakeSky(noise,period,clouds),colors:bakeSea(period)};
      if(++baked===4)clouds=null;
    }
    return cache[period];
  }

  // The sky is infinitely far away. Translation never changes its projected
  // pixels, but any rotation, zoom, asymmetric lens or weather change does.
  let lastSky,screenW,screenH,skyPixels=new Uint32Array(0),saved=0;
  const orientation=new Float64Array(12),projection=new Float64Array(16);
  function drawHorizon(ctx,camera,t,imageData,period=0){
    const {sky,colors}=prepare(period);
    const time=period===3?t*1.32:t;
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
    const left=(1-width)*.5+width*p[8]*.5;
    const ox=sx*left-m[8],oy=sy*left-m[9],oz=sz*left-m[10];
    const h=m[13]+1.1, toCoast=33-m[12];
    function sea(x,y,z){
      const ray=-h/y, len=sqrt(x*x+z*z)+1e-6, dist=ray*len;
      const side=x*.882+z*.471, along=x*.471-z*.882;
      const px=m[12]+ray*x,pz=m[14]+ray*z;
      const elevation=h/sqrt(dist*dist+h*h);
      const row=min(31,32*elevation/(.135+.865*elevation)|0);
      const u=px+time*.52,v=pz-time*.27;
      const a=wave(tile,(px+time*1.04)*8.258,(pz+time*.20)*8.258);
      const shore=px-34,shoal=shore<9&&dist<30;
      let wx=((a&255)-128)*.00056,wz=((a>>8)-128)*.00056;
      let surge=0,foam=0;
      // Modulate the small ripples by the longer sea and let the strongest
      // crests break near the sloping revetment. No extra taps offshore.
      const wind=.96+.0025*((a>>8)-128);
      if(shoal){
        surge=Math.sin(shore*1.77+time*2.46+pz*.36+wx*11);
        wx+=(.062*surge+.031*Math.sin(shore*2.23-time*1.46+pz*.61+15*wz))*
          min(1,(10-shore)*.115);
      }
      if(dist<70){
        const b=wave(tile,(u*.8-v*.6)*25.6+54,(u*.6+v*.8)*25.6+54);
        const k=(b&255)-128,l=(b>>8)-128;
        const amp=.00064*wind*(1-smooth(18,70,dist));
        wx+=(k*.8+l*.6)*amp;wz+=(l*.8-k*.6)*amp;
      }
      if(dist<24){
        const a=px+time*.14,b=pz+time*.28;
        const c=wave(tile,(a*.28+b*.96)*77.34,(b*.28-a*.96)*77.34);
        const k=(c&255)-128,l=(c>>8)-128;
        const amp=.00055*wind*(1-smooth(9,24,dist));
        wx+=(k*.28-l*.96)*amp;wz+=(k*.96+l*.28)*amp;
        if(shoal){
          const toe=shore-1.59;
          const lace=k*.006+l*.003+wz*2.3+wx*.69;
          const contact=max(0,1-abs(toe-.22-wz*2.2)*1.6);
          const breaker=max(0,surge+wx-.56)*min(2.2,(7.5-toe)*.38);
          foam=min(.83,(contact*.73+breaker*.31+max(0,4.6-toe)*.062)*
            smooth(-.32,.48,lace+.086*surge));
        }
      }
      const scale=dist>32?max(.087,32/dist):1;
      const n=(x*wx+z*wz)*scale/len;
      const across=abs(side+2*(elevation+n)*(wx*.882+wz*.471)*len*scale);
      const col=along<0?63:min(63,63*across/(.148*len+.852*across)+.5|0);
      const slope=max(0,min(63,n*175+32.5|0));
      let pixel=colors[(row<<12)|(col<<6)|slope];
      const r=elevation+n*2;
      const offset=pz+355+.13*(px-34);
      if(z+.13*x<-.01&&offset>0){
        const reach=-offset/(z+.13*x);
        const hit=px+x*reach+min(2.2,reach*.021)*wx*7;
        if(hit>34&&hit<850){
          const top=12+5*max(0,1-((hit-249)/207)**2);
          const sy=r*reach*len-top-1.1;
          const deck=abs(sy+.96)<2.2;
          const station=abs(hit-250)-96;
          const mast=abs(station-12*max(0,sy-4)/58)<(sy<0?4.1:2.8)&&sy<62;
          const pier=(hit<=88||hit>410||abs(hit-250)<30)&&abs((hit-22)%24-12)<(sy<2-top?2.64:1.65);
          if(sy>-top-3&&(deck||mast||pier&&sy<0)){
            pixel=period>=2?(deck||mast?tint(pixel,.51,73,140,200):tint(pixel,.74,8,12,27)):
              tint(pixel,.48,45,64,86);
          }
        }
      }
      if(period>=2&&r>-.022&&r<.082){
        const lane=noise((side/len+wx*.044+wz*.069)*28,3.71);
        if(lane>.52)pixel=tint(pixel,(lane-.52)*.56,135,117,186);
      }
      if(shoal){
        const dark=period>=2,day=period===1;
        const light=(9-shore)*(.031+.016*surge);
        pixel=tint(pixel,light,dark?11:day?25:35,dark?42:day?129:92,dark?61:day?128:95);
        if(shore<3.4)pixel=tint(pixel,.49*(1-smooth(1.5,3.4,shore)),8,12,25);
        if(foam>0)pixel=tint(pixel,foam,dark?99:day?206:238,dark?130:day?238:208,dark?166:day?241:184);
      }
      return pixel;
    }
    // Above the smallest render sizes, shade every other row of
    // nearby water. Both visibility tests are linear in screen coordinates.
    // Keep a one-row margin so the blend never reads land or sky pixels.
    const rowMargin=abs((h*m[4]+toCoast*m[5])*dy)+1e-6;
    const minAngle=max(.039,abs(m[5]*dy)+1e-6);
    const interpolate=width*height>218000;
    let same=sky===lastSky&&screenW===width&&screenH===height;
    for(let i=0;same&&i<12;i++)same=orientation[i]===m[i];
    for(let i=0;same&&i<16;i++)same=projection[i]===p[i];
    if(!same){
      for(let i=0;i<12;i++)orientation[i]=m[i];
      projection.set(p);
      lastSky=sky;screenW=width;screenH=height;saved=0;
    }
    // Keep only complete scanlines above the horizon. Rows which cross the
    // horizon with camera roll always use the regular per-ray path below.
    const top=(height-1)*.5+height*p[9]*.5;
    let index=0,from=-1,end=-1;
    if(saved){
      pixels.set(skyPixels.subarray(0,saved));
      index=saved;
    }else{
      const threshold=max(0,-(width-1)*sy)+1e-7;
      for(let j=0;j<height;j++){
        const v=(top-j)*dy;
        let x=ox+m[4]*v,y=oy+m[5]*v,z=oz+m[6]*v;
        if(y<threshold)break;
        for(let i=0;i<width;i++,index++,x+=sx,y+=sy,z+=sz){
          const s=(SIZE*.5-.001)/(abs(x)+abs(z)+y);
          const a=SIZE*.5+(x+z)*s,b=SIZE*.5+(x-z)*s;
          const texel=sky[(b|0)*SIZE+(a|0)];
          pixels[index]=period===2&&(texel&255)>100&&y>.14?
            lunarSample(sky,a-.5,b-.5):texel;
        }
      }
      if(same&&index){
        if(skyPixels.length<index)skyPixels=new Uint32Array(index);
        skyPixels.set(pixels.subarray(0,index));
        saved=index;
      }
    }
    const wideX=sx*(width-1),wideY=sy*(width-1);
    const minSide=min(0,h*wideX+toCoast*wideY),maxSide=max(0,h*wideX+toCoast*wideY);
    for(let j=index/width;j<height;j++){
      const defer=interpolate&&(j&1)&&j+1<height;
      const v=(top-j)*dy;
      let x=ox+m[4]*v,y=oy+m[5]*v,z=oz+m[6]*v;
      // Both half-plane tests are affine across a row. If the entire span
      // is land, a bulk fill replaces one branch per hidden pixel.
      const topY=y+max(0,wideY),side=h*x+toCoast*y;
      if(defer&&topY < -minAngle-1e-7&&side+minSide>rowMargin+1e-7){
        from=index;
        index+=width;
        end=index-1;
        continue;
      }
      if(topY < -1e-7&&side+maxSide< -1e-7){
        pixels.fill(0xff785f25,index,index+width);
        index+=width;
      }else for(let i=0;i<width;i++,index++,x+=sx,y+=sy,z+=sz){
        if(y>=0){
          const s=(SIZE*.5-.001)/(abs(x)+abs(z)+y);
          const a=(SIZE*.5+(x+z)*s)|0,b=(SIZE*.5+(x-z)*s)|0;
          const texel=sky[b*SIZE+a];
          pixels[index]=period===2&&(texel&255)>100&&y>.14?
            lunarSample(sky,SIZE*.5+(x+z)*s-.5,SIZE*.5+(x-z)*s-.5):texel;
        }else if(h*x+toCoast*y<0){
          // This ray hits the land mesh before it can intersect the water.
          pixels[index]=0xff785f25;
        }else if(defer&&y < -minAngle&&h*x+toCoast*y>rowMargin){
          if(from<0)from=index;
          end=index;
        }else{
          // Long, horizontal highlights can be reconstructed along the
          // scanline. Keep full vertical frequency so they move smoothly.
          let color=sea(x,y,z);
          pixels[index]=color;
          while(i+4<width&&y+4*sy<0&&h*(x+4*sx)+toCoast*(y+4*sy)>0&&(!defer||y> -minAngle)){
            x+=sx*4;y+=sy*4;z+=sz*4;i+=4;index+=4;
            const next=sea(x,y,z);
            const middle=average(color,next);
            pixels[index-3]=average(color,middle);
            pixels[index-2]=middle;
            pixels[index-1]=average(middle,next);
            pixels[index]=color=next;
          }
        }
      }
      if(!defer&&from>=0){
        for(let k=from;k<=end;k++)pixels[k]=average(pixels[k-width],pixels[k+width]);
        from=-1;
      }
    }
    if(!imageData) ctx.putImageData(cached,0,0);
  }
  return Object.assign(drawHorizon,{prepare});
}
