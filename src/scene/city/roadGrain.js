// Generate seamless grain and mottling with several spatial scales.
export function addNoise(ctx,levels,makeCanvas,random) {
  for (const [size,alpha] of levels) {
    const noise=makeCanvas(size,size);
    const img=noise.createImageData(size,size);
    for (let n=0;n<img.data.length;n+=4) {
      const val=random()*255;
      img.data[n]=img.data[n+1]=img.data[n+2]=val;
      img.data[n+3]=255;
    }
    noise.putImageData(img,0,0);
    ctx.globalAlpha=alpha;
    ctx.drawImage(noise.canvas,0,0,ctx.canvas.width,ctx.canvas.height);
  }
  ctx.globalAlpha=1;
}

// Both routes use the same canvas operations and a private copy of the seed.
// Keep these functions self-contained so the bundled page can run offline.
function wetImage(ctx,seed,makeCanvas,noise) {
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  ctx.fillStyle='#777';ctx.fillRect(0,0,768,768);
  noise(ctx,[[8,.43],[38,.23],[139,.16],[768,.085]],makeCanvas,random);
  const image=ctx.getImageData(0,0,768,768),data=image.data;
  for(let i=0;i<data.length;i+=4){
    const t=Math.max(0,Math.min(1,(data[i]-109)/49));
    const b=40+t*t*(3-2*t)*44+random()*9;
    data[i]=b*.77;data[i+1]=b*.94;data[i+2]=b*1.23;
  }
  // The lane paint and reflections sample the same puddles as the road.
  const size=768,marks=ctx.createImageData(size,size);
  seed=75;
  for(let x=0;x<size;x++){
    const offset=19*(x/size-.5)
    const tracks=Math.exp(-(((Math.abs(offset)%4.75)-2.38)**2)*.46)
    for(let y=0;y<size;y++){
      const i=4*(y*size+x)
      const t=Math.min(1,Math.max(0,(data[i+2]-65)/38))
      const wet=t*t*(3-2*t)
      const glint=random()
      const g4=glint*glint*glint*glint
      const grain=(glint-.5)*14+wet*(g4*g4*glint*28+4)-tracks*6
      data[i]+=grain*.7;data[i+1]+=grain*.88;data[i+2]+=grain
      const value=196+wet*42+glint*28
      marks.data[i]=marks.data[i+1]=marks.data[i+2]=value
      marks.data[i+3]=255
    }
  }
  ctx.putImageData(image,0,0)
  // Fine arcs broken up by the asphalt aggregate.
  for(let i=0;i<840;i++){
    const x=10+Math.floor(random()*(size-20)),y=10+Math.floor(random()*(size-20))
    if(data[(y*size+x)*4+2]<89)continue
    const angle=random()*6.28,r=2+random()*6
    ctx.strokeStyle='rgba(158,210,250,.37)'
    ctx.beginPath();ctx.arc(x,y,r,angle,angle+4.1);ctx.stroke()
    ctx.strokeStyle='rgba(159,213,242,.18)'
    ctx.beginPath();ctx.arc(x,y,r+1.9,angle+2,angle+6);ctx.stroke()
  }
  return marks;
}

function workerMain(paint,noise){
  const canvas=(w,h)=>new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true});
  self.onmessage=({data:seed})=>{
    const ctx=canvas(768,768);
    const marks=paint(ctx,seed,canvas,noise);
    const image=ctx.getImageData(0,0,768,768);
    self.postMessage({image,marks},[image.data.buffer,marks.data.buffer]);
  };
}

async function workerImage(seed){
  if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return;
  let url,worker,timer;
  try{
    // Only bundled code goes into the blob. Send the seed as data.
    const source='('+workerMain+')('+wetImage+','+addNoise+');';
    url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
    worker=new Worker(url);
    return await new Promise(resolve=>{
      worker.onmessage=e=>resolve(e.data);
      worker.onerror=e=>{e.preventDefault();resolve()};
      worker.onmessageerror=()=>resolve();
      timer=setTimeout(resolve,2500);
      worker.postMessage(seed);
    });
  }catch{
    // Some browsers disable blob workers even when OffscreenCanvas exists.
    return;
  }finally{
    clearTimeout(timer);
    worker?.terminate();
    if(url)URL.revokeObjectURL(url);
  }
}

export function rainSurface(seed,makeCanvas,texture,paint){
  let wet,pending;
  function finish(result){
    if(!wet){
      const ctx=makeCanvas(768,768,{willReadFrequently:true}),gloss=makeCanvas(768,768);
      if(result)ctx.putImageData(result.image,0,0);
      const marks=result?.marks??wetImage(ctx,seed,makeCanvas,addNoise);
      gloss.putImageData(marks,0,0);
      paint.map=texture(gloss);
      paint.needsUpdate=true;
      wet=texture(ctx);
    }
    return wet;
  }
  return {
    prepareRain:()=>finish(),
    prepareRainAsync:()=>wet?Promise.resolve(wet):(pending??=workerImage(seed).then(finish))
  };
}
