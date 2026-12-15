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
// Local right hand at ten past the hour. The left hand uses the same atlas
// mirrored. The cuff stays aligned with the forearm as the grip follows the rim.
function buildGrip(scale,weave){
 const w=166,h=540
 const image=canvas(Math.ceil(w*scale),Math.ceil(h*scale)),c=image.getContext('2d')
 c.scale(image.width/w,image.height/h);c.translate(74,78)
 const grainFill=c.createPattern(weave,'repeat')
 const sleeve='M-17 57 Q21 42 52 35 L77 81 Q94 132 90 459 H-5 L-10 153 L-13 100 Z'
 path(c,sleeve,gradient(c.createLinearGradient(-12,140,89,127),'#071b20','#125460','#208481','#135660','#152831'),'#09161d',3)
 path(c,sleeve,grainFill)
 path(c,'M-14 103 Q15 94 73 67 L82 83 Q20 94 -14 113 Z M12 127 Q39 108 79 100 L80 115 Z','#06131f66')
 path(c,'M53 82 Q72 120 69 459',null,'#7ffce285',2)
 // Stitched, padded driving gloves. Strong rim light separates the knuckles
 // from the much darker wheel and dashboard.
 const hand='M-13 83 Q-21 65 -34 43 Q-58 13 -57 -17 Q-58 -28 -47 -30 Q-37 -32 -30 -13 L-24 -17 Q-28 -36 -19 -53 Q-15 -65 -3 -64 Q9 -64 11 -54 Q23 -56 32 -44 Q45 -43 52 -27 Q66 -23 66 -9 Q64 12 53 27 L57 58 Q23 86 -13 83 Z'
 const leather=gradient(c.createLinearGradient(-39,15,65,-19),'#0a1017','#28323f','#46505b','#252c35','#121421')
 c.lineJoin='round';c.lineCap='round'
 path(c,hand,leather,'#0b0d18',3)
 path(c,hand,grainFill)
 path(c,'M-34 38 Q-17 21 -29 -6 Q-39 -30 -48 -29 Q-59 -28 -55 -9 Q-45 1 -34 38',gradient(c.createLinearGradient(-58,-21,-31,12),'#99847a','#545459','#19212c'))
 path(c,'M-20 -49 Q-10 -66 9 -53 Q22 -54 31 -41 Q42 -40 50 -25 Q66 -23 64 -7 Q58 8 46 9 L32 -4 Q-1 -3 -21 -21 Z',gradient(c.createLinearGradient(19,-49,8,-1),'#292d35','#676264','#373641','#18202a'))
 path(c,'M-18 -53 Q-14 -68 4 -61 M13 -52 Q24 -53 31 -43 M36 -41 Q45 -38 50 -28 M54 -24 Q62 -23 64 -14 M-54 -25 Q-48 -31 -42 -26',null,'#ffd6a499',3)
 path(c,'M11 -54 Q9 -36 0 -24 M32 -44 Q28 -26 16 -17 M52 -27 Q42 -11 35 -10 M-27 -11 Q-12 5 -18 30',null,'#0b0c15b3',3)
 const panel='M-12 1 L-4 -10 Q23 0 49 19 L42 43 Q13 54 -4 51 Z'
 path(c,panel,gradient(c.createLinearGradient(4,-11,29,50),'#293642','#1b2431','#101924'),'#84999a99',1.3)
 for(let i=0;i<5;i++)for(let j=0;j<4;j++){
   c.fillStyle='#010915aa';c.fillRect(-7+8*i+j*1.6,4+3.5*i+j*7,2.8,3.5)
 }
 path(c,'M-12 62 Q22 59 53 39 L59 51 Q26 74 -10 71 Z','#d37336')
 path(c,'M-18 69 Q20 68 58 46 L66 68 Q29 91 -10 95 Z',gradient(c.createLinearGradient(3,63,10,96),'#414857','#11141d','#070d14'),'#0b111c',2)
 c.setLineDash([3,3])
 path(c,'M-10 84 Q18 84 61 61',null,'#829393',1.4)
 return image
}

const wipeTime=1.35, rainCycle=2.65
// The wet pane is baked at a bounded resolution. Erase the swept sector
// behind the blade, then let it bead up again while the wiper is parked.
function wetPane(w,h){
 const ratio=Math.min(1,1024/w,610/h)
 const image=canvas(Math.ceil(w*ratio),Math.ceil(h*ratio)),c=image.getContext('2d')
 let seed=843
 const sample=()=>(seed=seed*16807%2147483647)/2147483647
 for(let i=0;i<image.width*image.height/1050;i++){
   const x=sample()*image.width,y=sample()*image.height
   const r=.65+sample()**4*2.4
   if(y>image.height*.87)continue
   c.save();c.translate(x,y);c.rotate(-.12);c.scale(r,r*(1+sample()*.65))
   c.beginPath();c.arc(0,0,1,0,2*PI)
   c.fillStyle='#07192c56';c.fill()
   arc(c,0,0,.8,.54,2.22,'#e3fbffa1',.53)
   if(r>1.6)arc(c,0,0,.72,3.58,4.5,'#a3c8ecb0',.37)
   c.restore()
 }
 return image
}
function sweep(c,wet,phase){
 const {width:w,height:h}=wet
 const pivotX=.61*w,pivotY=.89*h,r=.78*h
 const travel=phase<wipeTime?(1-Math.cos(phase*2*PI/wipeTime))/2:0
 const start=-PI-.06,angle=start+2.13*travel
 const removal=phase<wipeTime?.98:clamp(1-(phase-wipeTime)/(rainCycle-wipeTime),0,1)
 c.clearRect(0,0,w,h);c.drawImage(wet,0,0)
 c.save();c.translate(pivotX,pivotY)
 c.globalCompositeOperation='destination-out';c.globalAlpha=removal
 c.beginPath();c.moveTo(0,0);c.arc(0,0,r,start,phase<wipeTime/2?angle:start+2.13)
 c.closePath();c.fill()
 c.restore()
 if(!travel)return
 c.save();c.translate(pivotX,pivotY);c.rotate(angle)
 c.lineCap='round'
 c.beginPath();c.moveTo(0,0);c.lineTo(.23*r,12);c.lineTo(.55*r,0)
 c.strokeStyle='#10151d';c.lineWidth=4.5;c.stroke()
 c.strokeStyle='#657588';c.lineWidth=1;c.stroke()
 c.fillStyle='#151920';c.fillRect(.52*r,-4,18,10)
 c.strokeStyle='#10151d'
 c.beginPath();c.moveTo(.17*r,0);c.quadraticCurveTo(.58*r,2,r,0)
 c.lineWidth=5;c.stroke()
 c.translate(0,-1.9);c.strokeStyle='#8193a2';c.lineWidth=1;c.stroke()
 c.restore()
}

export function makeCockpit(){
 const layer=document.createElement('canvas')
 layer.id='cockpit';layer.setAttribute('aria-hidden','true')
 layer.style.cssText='position:fixed;left:-6%;top:-6%;width:112%;height:112%;pointer-events:none'
 layer.hidden=true
 document.getElementById('screen').after(layer)
 const glass=canvas(1,1)
 glass.id='windscreen';glass.setAttribute('aria-hidden','true')
 glass.style.cssText=layer.style.cssText;glass.hidden=true;layer.before(glass)
 const pane=glass.getContext('2d')
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
 let wet,lastWipe=-1,grip,lean=0,dip=0,previous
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
  grip=buildGrip(scale,weave)
  wet=null;lastWipe=-1
  // Cache only the area touched by the moving wheel and LCD.
  width=2*Math.ceil(390*scale)
  height=Math.ceil((300+lift)*scale+.06*layer.height)
  x-=width/2; y-=Math.ceil((280+lift)*scale)
  base=canvas(width,height)
  base.getContext('2d').drawImage(layer,x,y,width,height,0,0,width,height)
  c.resetTransform()
  screenW=w;screenH=h;last=''
 }
 function preparePane(){
  wet=wetPane(layer.width,layer.height)
  glass.width=wet.width;glass.height=wet.height
 }
 // Warm the wheel and instrument fonts in the hidden layer. Draw at rest
 // once and keep the usual cache key so a moving car always redraws.
 function prepare(quality=1){
  if(innerWidth<=0||innerHeight<=0||(innerWidth===screenW&&innerHeight===screenH))return
  resize(innerWidth,innerHeight)
  if(!active){
   instruments({speed:0,steer:0,energy:100},false,0)
   if(quality>.65&&!reduced?.matches){
    preparePane()
    sweep(pane,wet,0)
    lastWipe=0
   }
  }
 }
 function update(model,t=0,quality=1){
  const {player,car,angle=0,pitch=0,braking}=model
  const visible=player.driving&&player.firstPerson
  if(active!==visible){layer.hidden=!visible;active=visible}
  const rain=visible&&model.weather==='rain'&&quality>.65&&!reduced?.matches
  if(glass.hidden===rain)glass.hidden=!rain
  if(!visible){previous=undefined;lean=dip=0;return}
  prepare(quality)
  if(!base)return
  const yaw=angle-(car.heading||0)
  const look=Math.atan2(Math.sin(yaw),Math.cos(yaw))
  const blend=previous===undefined||reduced?.matches?0:1-Math.exp(-clamp(t-previous,0,.1)*9)
  previous=t
  if(reduced?.matches)lean=dip=0
  lean+=(car.steer*clamp(Math.abs(car.speed)/29,0,1)*.012-lean)*blend
  dip+=((braking?clamp(car.speed/23,0,1)*.013:0)-dip)*blend
  const dx=Math.round(clamp(-look*.48+lean,-.055,.055)*screenW)
  const dy=Math.round(clamp(pitch*.58-dip,-.052,.37)*screenH)
  layer.style.transform='translate3d('+dx+'px,'+dy+'px,0)'
  layer.style.opacity=String(clamp((1.54-Math.abs(look))*1.5,0,1))
  if(rain){
    glass.style.transform=layer.style.transform
    glass.style.opacity=layer.style.opacity
    if(!wet)preparePane()
    const phase=t%rainCycle
    const tick=phase<wipeTime?Math.floor(phase*30):100+Math.floor(phase*10)
    if(tick!==lastWipe){sweep(pane,wet,phase);lastWipe=tick}
  }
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
  c.beginPath();c.rect(x,y,width,height);c.clip()
  c.translate(x+width/2,y+280*scale); c.scale(scale,scale)
  display(c,kmh,gear,rpm,energy,car.boost,braking)
  c.translate(0,70); c.save();c.rotate(steer/1000)
  c.drawImage(wheel,-305,-305,610,610)
  c.restore()
  for(let side=-1;side<=1;side+=2){
   const angle=.87+side*steer/1000
   c.save();c.scale(side,1)
   c.translate(270*Math.sin(angle),-270*Math.cos(angle))
   c.rotate(Math.min(.28,side*steer*.00082))
   c.drawImage(grip,-74,-78,166,540)
   c.restore()
  }
  c.restore()
 }
 return Object.assign(update,{prepare})
}
