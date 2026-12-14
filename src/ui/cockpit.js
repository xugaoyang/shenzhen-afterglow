// Screen-space instruments are shared by both renderers. All dimensions below
// use the steering wheel as a fixed reference, independent of world resolution.
const PI=Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
function canvas(w,h){
 const node=document.createElement('canvas')
 node.width=w; node.height=h
 return node
}
function gradient(g,...colors){
 colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
 return g
}
function path(c,d,fill,line,width=1){
 const p=typeof d==='string'?new Path2D(d):d
 if(fill){c.fillStyle=fill;c.fill(p)}
 if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(p)}
}
function arc(c,x,y,r,a,b,color,w){
 c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function label(c,str,x,y,size,color,style='bold'){
 c.font=style+' '+size+'px Arial, sans-serif'
 c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(str,x,y)
}
function grain(){
 const tile=canvas(96,96),ctx=tile.getContext('2d'),pixels=ctx.createImageData(96,96)
 let seed=9123
 for(let i=0;i<pixels.data.length;i+=4){
  seed=seed*16807%2147483647
  const v=seed%256
  pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v
  pixels.data[i+3]=v<135?28:10
 }
 ctx.putImageData(pixels,0,0)
 return tile
}
function buildWheel(scale,weave){
 const size=Math.ceil(610*scale),image=canvas(size,size),c=image.getContext('2d')
 c.translate(size/2,size/2); c.scale(size/610,size/610)
 const metal=gradient(c.createLinearGradient(0,-24,0,37),'#e3c7a7','#79767b','#23252d','#555865','#15161d')
 const leather=gradient(c.createLinearGradient(0,-106,0,84),'#655854','#38373f','#21222a','#0f0e14')
 // Forged spokes, thumb pads and stitched horn cover.
 for(const sign of [-1,1]){
  c.save();c.scale(sign,1)
  path(c,'M76 -56 Q112 -11 235 -17 L257 52 L99 83 Z',metal,'#090b0e',6)
  path(c,'M96 -36 L209 -10 L223 32 L111 46 Z','#11131a','#665f58',3)
  for(let j=0;j<3;j++){
   const x=138+24*j
   path(c,'M'+x+' -9 l16 3 v25 l-16 3 z','#252833','#070917',2)
   label(c,['‹','•','›'][j],x+8,7,15,'#f5ebe6')
  }
  arc(c,171,53,22,0,2*PI,'#070913',14)
  arc(c,171,53,20,0,2*PI,'#d15b33',5)
  c.restore()
 }
 c.save(); c.translate(0,15)
 const hub='M-97 -41 Q-87 -104 0 -103 Q87 -104 97 -41 L79 53 Q74 95 0 101 Q-74 95 -79 53 Z'
 path(c,hub,leather,'#131317',8);path(c,hub,c.createPattern(weave,'repeat'),'#5e595a',2)
 path(c,'M-91 -51 Q-65 -101 0 -96 Q65 -101 91 -51',null,'#938178',2)
 path(c,'M-40 -56 L0 -46 L40 -56 L0 -35 Z',metal,'#151719',2)
 c.restore()
 // Torus profile, brushed highlights and hand grips, all baked once.
 const ring=gradient(c.createRadialGradient(0,0,230,0,0,290),'#090a10','#403d43','#25262d','#1c1b20','#413d43','#655a59','#14141c')
 arc(c,0,0,260,0,2*PI,'#060712',65)
 arc(c,0,0,260,0,2*PI,ring,60)
 arc(c,0,0,260,0,2*PI,c.createPattern(weave,'repeat'),58)
 arc(c,0,0,286,PI*1.12,PI*1.88,'#ffdfb676',2)
 arc(c,0,0,230,PI*1.1,PI*1.9,'#9f9298',1.5)
 c.setLineDash([5,4])
 for(const radius of [237,241])arc(c,0,0,radius,0,2*PI,'#d48863',1.7)
 c.setLineDash([])
 for(let i=0;i<2;i++){
  c.save();c.rotate(i*PI)
  for(const a of [-.76,.76]){
   c.save();c.rotate(a)
   path(c,'M229 0 L291 0',null,'#08090d',4)
   path(c,'M231 3 L288 3',null,'#867776',1.5)
   c.restore()
  }
  for(let i=-28;i<=28;i++){
   c.save();c.rotate(.025*i)
   for(let j=0;j<7;j++){
    c.fillStyle='#04050ba8'; c.fillRect(247+j*5,(i%2)*2-1,2.4,2.4)
   }
   c.restore()
  }
  c.restore()
 }
 arc(c,0,0,260,PI*1.484,PI*1.516,'#161924',60)
 arc(c,0,0,260,PI*1.488,PI*1.512,gradient(c.createLinearGradient(0,-289,0,-231),'#fff6cb','#ffd449','#f8a622','#be5a22'),58)
 return image
}

function shell(ctx,half,H,weave){
 const c=ctx
 const grainFill=c.createPattern(weave,'repeat')
 const metal=gradient(c.createLinearGradient(0,-129,0,33),'#b19f93','#302f37','#8c898d','#424450','#10121b')
 // Slim pillars with the soft black border of laminated glass.
 for(const sign of [-1,1]){
  c.save(); c.scale(sign,1)
  const x=half-Math.min(half*.24,H*.265), y=-H*1.12
  const tx=half+.04*H,ty=-.268*H
  const width=Math.min(half*.105,H*.059)
  c.translate(x,y); c.rotate(-Math.atan2(tx-x,ty-y))
  const trim=gradient(c.createLinearGradient(-width,0,width,0),'#13161d00','#12141f44','#0e1016','#433c3c','#1c1c22','#18171d','#15131b','#17181e00')
  c.fillStyle=trim;c.fillRect(-width,0,width*2,H*1.2)
  c.fillStyle=sign<0?'#eeb09277':'#fdd4b844';c.fillRect(-width*.2,0,1.9,H*1.2)
  c.fillStyle='#0c0b1166';c.fillRect(width*.27,0,4,H*1.2)
  c.restore()
 }
 // Main dash and the light catching the windscreen vent.
 const w=half*1.27, edge=-Math.min(118,H*.138)
 const cover='M'+(-w)+' '+(edge-23)+' Q0 '+(edge+17)+' '+w+' '+(edge-23)+' v540 H'+(-w)+'Z'
 path(c,cover,gradient(c.createLinearGradient(0,edge-22,0,115),'#887771','#4a4547','#20212a','#171721','#090b11'),'#17171d',7)
 path(c,cover,grainFill)
 for(const sign of [-1,1]){
  c.save(); c.scale(sign,1)
  const band='M273 -83 L'+w+' -109'
  path(c,band,null,'#262328',12)
  path(c,band,null,'#c8a78c66',1.2)
  const lip='M286 -24 Q465 -65 '+w+' -67'
  path(c,lip,null,'#080b10',24)
  path(c,lip,null,metal,9)
  path(c,lip,null,'#ffa260',2)
  c.setLineDash([5,4])
  path(c,'M278 -56 Q492 -86 '+w+' -88',null,'#edaa808c',2)
  c.setLineDash([])
  // Machined side vent and horizontal blades.
  c.translate(395,-7); c.transform(1,-.088,-.22,1,0,0)
  path(c,'M-55 -45 H65 L42 62 H-67 Z','#111117','#0f0e12',9)
  path(c,'M-55 -45 H65 L42 62 H-67 Z',null,metal,5)
  for(let n=0;n<7;n++){
   c.fillStyle='#42424b';c.fillRect(-50,-34+n*12,104-2*n,4)
   c.fillStyle='#726b69';c.fillRect(-50,-34+n*12,104-2*n,1)
  }
  c.restore()
 }
 const cowl='M-379 48 Q-336 -72 -277 -145 Q-207 -215 0 -217 Q206 -215 277 -145 Q336 -72 379 48 V320 H-379 Z'
 path(c,cowl,gradient(c.createLinearGradient(0,-218,0,-72),'#b2a195','#554d4e','#34323a','#161923','#0d0c12'),'#101116',5)
 path(c,cowl,grainFill)
 c.setLineDash([6,4])
 path(c,'M-321 -60 Q-248 -201 0 -201 Q248 -201 321 -60',null,'#f0ae86',2)
 c.setLineDash([])
 path(c,'M-314 172 L-314 -46 Q-274 -186 0 -188 Q274 -186 314 -46 L314 172 Z',gradient(c.createLinearGradient(0,-186,0,30),'#101219','#090910','#171c25'),'#07090e',7)
 path(c,'M-245 64 L-235 -68 Q-213 -147 0 -165 Q213 -147 235 -68 L245 64 Z',gradient(c.createLinearGradient(0,-156,0,42),'#242f45','#0f1c2e','#080b13'),'#3d444d',4)
 for(const s of [-1,1]){
  c.save();c.scale(s,1)
  path(c,'M167 -30 L183 -84 L211 -86 Q224 -72 217 -34 L197 39 L165 22 Z',metal,'#1d1e21',2)
  c.restore()
  label(c,s<0?'−':'+',201*s,-59,24,'#eee9df')
 }
}

function display(c,kmh,gear,rpm,energy,boost,brake){
 const mint='#5bffdb',gold='#ffdf5e',warning='#ff4b39'
 const segments=48
 for(let i=0;i<segments;i++){
  const a=-2.53+i*1.92/segments
  const color=i>=39?warning:i>=32?gold:boost?mint:'#d3faff'
  arc(c,0,70,210,a,a+.031,i<rpm?color:i>=39?'#7c3a41':'#36495b',10)
 }
 for(let i=0;i<=8;i++){
  const a=-2.53+i*.24
  label(c,String(i),Math.cos(a)*190,70+Math.sin(a)*190,13,i>6?'#ff8a68':'#bdcede')
 }
 label(c,kmh,0,-73,59,'#ffffff','italic 900')
 label(c,'KM/H',0,-35,13,'#c2d6e4')
 c.strokeStyle=gold;c.lineWidth=2;c.strokeRect(-116,-70,34,34)
 label(c,gear,-99,-51,25,gold,'italic 800')
 label(c,brake?'BRAKE':'BOOST',101,-60,12,brake?warning:mint)
 for(let j=0;j<10;j++){
  c.fillStyle=j<energy?mint:'#334658'
  c.fillRect(74+j*5.7,-49,4,9)
 }
}
export function makeCockpit(){
 const layer=document.createElement('canvas')
 layer.id='cockpit';layer.setAttribute('aria-hidden','true')
 layer.style.cssText='position:fixed;left:-6%;top:-6%;width:112%;height:112%;pointer-events:none'
 layer.hidden=true
 document.getElementById('screen').after(layer)
 const c=layer.getContext('2d')
 let wheel,base,scale,x,y,width,height,screenW,screenH,last='',active=false
 function resize(w,h){
  const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(2100000/(w*h)))
  layer.width=Math.ceil(1.12*w*ratio);layer.height=Math.ceil(1.12*h*ratio)
  const unit=Math.min(h/845,w/(w<h?665:936))
  scale=unit*ratio
  x=Math.round(layer.width/2)
  y=Math.round(1.06*h*ratio)
  // Keep the instrument readouts above the portrait touch controls.
  const lift=w<h ? Math.max(0,Math.min(128/unit,.4*h/unit-227)) : 0
  c.setTransform(scale,0,0,scale,x,y-lift*scale)
  const weave=grain()
  shell(c,w/(2*unit),h/unit-lift,weave)
  wheel=buildWheel(scale,weave)
  // Cache only the area touched by the moving wheel and LCD.
  width=2*Math.ceil(306*scale)
  height=Math.ceil((252+lift)*scale+.06*layer.height)
  x-=width/2; y-=Math.ceil((232+lift)*scale)
  base=canvas(width,height)
  base.getContext('2d').drawImage(layer,x,y,width,height,0,0,width,height)
  c.resetTransform()
  screenW=w;screenH=h;last=''
 }
 // Warm the wheel and instrument fonts in the hidden layer. Draw at rest
 // once and keep the usual cache key so a moving car always redraws.
 function prepare(){
  if(innerWidth<=0||innerHeight<=0||(innerWidth===screenW&&innerHeight===screenH))return
  resize(innerWidth,innerHeight)
  if(!active)instruments({speed:0,steer:0,energy:100},false,0)
 }
 function update(model,t=0){
  const {player,car,angle=0,pitch=0,braking}=model
  const visible=player.driving&&player.firstPerson
  if(active!==visible){layer.hidden=!visible;active=visible}
  if(!visible)return
  prepare()
  if(!base)return
  const yaw=angle-(car.heading||0)
  const look=Math.atan2(Math.sin(yaw),Math.cos(yaw))
  const dx=Math.round(clamp(-look*.48,-.055,.055)*screenW)
  const dy=Math.round(clamp(pitch*.58,-.052,.37)*screenH)
  layer.style.transform='translate3d('+dx+'px,'+dy+'px,0)'
  layer.style.opacity=String(clamp((1.54-Math.abs(look))*1.5,0,1))
  instruments(car,braking,t)
 }
 function instruments(car,braking,t){
  const kmh=Math.round(Math.abs(car.speed)*3.6)
  const gear=car.speed<-.1?'R':kmh<1?'N':Math.min(6,1+Math.floor(kmh/28))
  const withinGear=Math.min(1,(kmh-(Number(gear)||1)*28+28)/28)
  const revs=kmh===0 ? 4.35+.35*Math.sin(t*4) : kmh<28 ? 5+withinGear*36 : 20+withinGear*22
  const rpm=Math.round(Math.min(48,revs+(car.boost?6:0)))
  const steer=Math.round(car.steer*540)
  const energy=Math.ceil(car.energy/10)
  const key=((((kmh*3+(gear==='R'?1:gear==='N'?2:0))*49+rpm)*1081+steer)*11+energy)*4+(car.boost?2:0)+(braking?1:0)
  if(last===key)return
  last=key
  c.clearRect(x,y,width,height)
  c.drawImage(base,x,y)
  c.save()
  c.translate(x+width/2,y+232*scale); c.scale(scale,scale)
  display(c,kmh,gear,rpm,energy,car.boost,braking)
  c.translate(0,70); c.rotate(steer/1000)
  c.drawImage(wheel,-305,-305,610,610)
  c.restore()
 }
 return Object.assign(update,{prepare})
}
