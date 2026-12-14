// A shared cutout atlas. Growing twigs and leaflets here keeps edge detail
// in the software renderer, with no image downloads or per-leaf draw calls.
import * as THREE from 'three'

const {cos,sin,PI,sqrt,min}=Math, tau=2*PI
function seeded(s){
  return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
}

function botany(makeCanvas,texture){
  const c=makeCanvas(1024,1024)
  const rand=seeded(37364)
  function stroke(x,y,X,Y,w,col){
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y)
    c.lineWidth=w;c.strokeStyle=col;c.stroke()
  }
  function leaf(x,y,a,l,w,col,bright){
    const dx=cos(a)*l,dy=sin(a)*l,nx=sin(a)*w,ny=-cos(a)*w
    c.fillStyle=col
    c.beginPath();c.moveTo(x,y)
    c.quadraticCurveTo(x+dx*.4+nx,y+dy*.4+ny,x+dx,y+dy)
    c.quadraticCurveTo(x+dx*.42-nx,y+dy*.42-ny,x,y)
    c.fill()
    // A small fold on the sun-facing side and a thin midrib.
    c.beginPath();c.moveTo(x,y)
    c.quadraticCurveTo(x+dx*.4+nx,y+dy*.4+ny,x+dx*.94,y+dy*.94)
    c.fillStyle=bright;c.fill()
    if(l>21)stroke(x,y,x+dx*.78,y+dy*.78,.75,'#ffefae4a')
  }
  const dark=['#214532','#294f35','#355c37','#456f3d','#527b40','#608b43','#7ca347','#8eae52','#aac960']
  const medium=['#193e32','#1e5137','#286440','#377444','#4c8543','#679444','#7caa49','#90b852','#afcf69']
  function fan(x,y,r,light,n,palette,shape){
    for(let j=0;j<n;j++){
      const a=rand()*tau,d=r*sqrt(rand()),X=x+d*cos(a),Y=y+d*sin(a)
      const l=(10+rand()*17)*shape,w=l*(.31+rand()*.36)
      const t=Math.max(0,Math.min(8,Math.floor(light+(rand()-.54)*6-sin(a)*1.35)))
      leaf(X,Y,a+rand()*1.65-.82,l,w,palette[t],t>3?'#f4ff9530':'#dffff013')
    }
  }
  function blossom(x,y,shift){
    const reds=shift?['#f83668','#ff5a63','#fa638a','#ec2951','#ff988f']:['#df1554','#ff397c','#e4478a','#ee166d','#ff6aa2']
    const a0=rand()*tau
    for(let j=0;j<3;j++){
      const a=a0+2.095*j
      leaf(x,y,a,6+rand()*7,6+rand()*6,reds[(rand()*5)|0],'#ffdbec5a')
    }
    c.fillStyle='#ffefa6';c.fillRect(x-.95,y-1,2,2)
  }
  // Upper tiles are leafy bouquets. Their lower edge always meets a branch.
  for(let tile=0;tile<6;tile++){
    c.save();c.translate(8+336*(tile%3),8+336*(tile/3|0))
    c.beginPath();c.rect(0,0,320,320);c.clip()
    if(tile===5){
      for(let j=0;j<74;j++){
        const x=13+rand()*294,y=319-rand()*26
        const d=(1-Math.abs(x-160)/210)*(85+rand()*209),w=2+rand()*8,bend=rand()*170-85
        const g=c.createLinearGradient(x,y,x,y-d)
        g.addColorStop(0,'#678745');g.addColorStop(.32,'#719043')
        g.addColorStop(1,rand()<.58?'#a3c553':'#dddc76')
        c.beginPath();c.moveTo(x,y)
        c.quadraticCurveTo(x+bend*.32,y-d*.92,x+bend,y-d)
        c.quadraticCurveTo(x+bend*.4+w*.64,y-d*.92,x+w,y)
        c.fillStyle=g;c.fill()
      }
    }else{
      const flower=tile===3||tile===4
      const palette=tile===0?dark:medium
      const sprigs=[]
      for(let i=0;i<23;i++){
        const a=tau*i*.381966,r=sqrt((i+1)/23)
        const x=160+106*cos(a)*r,y=147+98*sin(a)*r
        const u=160+(x-160)*.45,v=279-(303-y)*.38
        stroke(160,320,u,v,4,'#5f5335')
        stroke(u,v,x,y,2,'#695b3a')
        sprigs.push([x,y])
      }
      for(const [x,y] of sprigs){
        const light=2.5+(206-y)*.018
        fan(x,y,31,light,flower?50:56,palette,tile===2||flower?1.22:1.06)
      }
      if(flower){
        for(const [x,y] of sprigs){
          if(y>196||rand()<.24)continue
          for(let i=0;i<12;i++){
            const a=rand()*tau,d=rand()*28
            blossom(x+d*cos(a),y+d*sin(a),tile===4)
          }
        }
      }
    }
    c.restore()
  }

  // A feather-palm frond. Each segment of the arched 3D spine samples a
  // consecutive strip so all pinnae bend with their parent branch.
  for(let s of [-1,1]){
    for(let j=0;j<61;j++){
      const t=(j+.5*rand())/61
      const x=14+t*958,y=848
      const width=sin(PI*t)**.74*(121+rand()*33)
      const reach=(.32+rand()*.67)*width+36
      const curve=16+rand()*31
      const X=Math.min(1016,x+reach),Y=y+s*width
      const col=rand()
      const g=c.createLinearGradient(x,y,X,Y)
      g.addColorStop(0,'#405b29');g.addColorStop(.41,col<.2?'#668c39':'#427639')
      g.addColorStop(1,col<.2?'#a5b34c':col<.6?'#589446':'#87a445')
      c.beginPath();c.moveTo(x-7,y)
      c.quadraticCurveTo(x-10+curve*.25,y+s*width*.52,X,Y)
      c.quadraticCurveTo(x+curve*.31+17,y+s*width*.51,x+10,y)
      c.fillStyle=g;c.fill()
      c.beginPath();c.moveTo(x+2,y);c.quadraticCurveTo(x+curve*.24,y+s*width*.52,X,Y)
      c.lineWidth=2;c.strokeStyle='#edff9238';c.stroke()
    }
  }
  stroke(12,848,1004,848,9,'#75863a')
  stroke(12,846,1004,846,3,'#a1a451')
  const map=texture(c,false)
  map.anisotropy=2
  return map
}

function barkMap(makeCanvas,texture){
  const c=makeCanvas(128,256),rand=seeded(1565)
  c.fillStyle='#b89978';c.fillRect(0,0,128,256)
  for(let i=0;i<1700;i++){
    c.fillStyle=rand()<.58?'#49352e38':'#dfc4964f'
    const x=rand()*128,y=rand()*256,w=rand()*3,h=rand()*35
    c.fillRect(x,y,w,h)
    if(y+h>256)c.fillRect(x,y-256,w,h)
  }
  // Broken grey bark bands sit below the shell rings.
  for(let i=0;i<4;i++)for(let j=0;j<80;j++){
    const x=128*rand(),y=64*i+rand()*14
    c.fillStyle=rand()<.5?'#514c435e':'#f0e3c95a'
    c.fillRect(x,y,3+rand()*27,rand()*5)
  }
  return texture(c)
}

// Ocean gusts travel across the lawn in the same direction as the rain.
// Both render paths use the same envelope, even at low frame rates.
export function windStrength(mode,t){
  const pulse=.5+.5*sin(t*1.14+.8*sin(.43*t))
  return (mode==='rain'?1.95:mode==='night'?.85:1.13)*(.74+.78*pulse*pulse)
}

// Reuse one folded bract shape per hedge. The bounding volume is seeded at
// its full range of motion before the street batches are compacted.
function windblown(Batch,hedges,software){
  const flowers=new Batch(),count=software?7:13
  const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide})
  for(let i=0;i<count;i++){
    const p=[.3,.1,-3.7],q=[4.6,.12,4.6],r=[2,2.3,0]
    flowers.tri(p,q,r,i%2?0xff6997:0xff3965)
    flowers.tri(r,q,p,i%2?0xff9db8:0xd22765)
  }
  const petals=flowers.add('Drifting bougainvillea',mat,hedges,27)
  const pos=petals.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage)
  return (t,gust,color)=>{
    mat.color.copy(color)
    for(let i=0;i<count;i++){
      const f=(t*(.29+.038*sin(i*7))+.618*i)%1
      const phase=2*PI*f+i*8.3
      const r=.049*min(1,f*12,(1-f)*8)*(1+.23*cos(i*9))
      const flight=min(1,f*1.28),arc=4*flight*(1-flight)
      const x=.46+f*2.94+arc*(gust*.36+.17*sin(phase))
      const z=2.99*cos(i*8.3)+f*1.04+.23*sin(phase*2)
      const y=.04+(1-flight)*(.96+.13*sin(i*2))+arc*(.56+.19*sin(phase*3)+.069*gust)
      const spin=phase*3,dx=cos(spin)*r,dz=sin(spin)*r,tilt=arc*sin(phase*4),dy=r*tilt
      const span=.56*sqrt(Math.max(0,1-tilt*tilt))
      const a=i*6
      pos.setXYZ(a,x-dx,y,z-dz);pos.setXYZ(a+1,x+dx,y,z+dz)
      pos.setXYZ(a+2,x-dz*span,y+.24*r+dy,z+dx*span)
      pos.copyAt(a+3,pos,a);pos.copyAt(a+4,pos,a+1)
      pos.setXYZ(a+5,x+dz*span,y+.24*r-dy,z-dx*span)
    }
    pos.needsUpdate=true
  }
}

// The software renderer bypasses onBeforeCompile. Animate only upper vertices
// of nearby cards, once per source buffer, irrespective of instance count.
function softBreeze(groups){
  const blades=[]
  for(const mesh of groups){
    const {position,uv}=mesh.geometry.attributes
    for(let i=0;i<position.count;i++){
      const y=uv.getY(i),u=uv.getX(i)
      const flex=y<.346?u*u:y>.96||(y>.64&&y<.67)?1:0
      if(flex<.03)continue
      const x=position.getX(i),z=position.getZ(i)
      blades.push({mesh,i,x,z,flex:flex*(y<.346?.145:.043),phase:x*.83+z*.72})
    }
  }
  return (t,gust)=>{
    for(const {mesh,i,x,z,flex,phase} of blades){
      if(!mesh.count)continue
      const sway=flex*gust*(.42+.67*sin(t*2+phase)+.24*sin(t*3.7-phase))
      mesh.geometry.attributes.position.setX(i,x+sway).setZ(i,z+sway*.48)
    }
  }
}

export function buildGreenery({atlasSun,Batch,makeCanvas,texture,trees,palms,hedges,planters,verges,software}){
  const rand=seeded(198012)
  const tints=new Map()
  function tint(hex,f=1){
    let c=tints.get(hex)
    if(!c){c=new THREE.Color(hex);tints.set(hex,c)}
    return c.clone().multiplyScalar(f)
  }
  const wind={value:0},gust={value:1}
  const leaves=new THREE.MeshBasicMaterial({
    map:botany(makeCanvas,texture),side:THREE.DoubleSide,
    alphaTest:.31,alphaToCoverage:true
  })
  // Deform leaf tips only. The stem stays rooted to the branch.
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.gardenTime=wind
    shader.uniforms.gardenGust=gust
    shader.vertexShader='uniform float gardenTime; uniform float gardenGust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 tree = instanceMatrix[3].xyz;
      vec2 windDir = vec2(.91,.41);
      vec2 localWind = vec2(dot(instanceMatrix[0].xz,windDir),dot(instanceMatrix[2].xz,windDir));
      float breeze = gardenTime*1.9 - dot(tree.xz,vec2(0.13,0.29));
      float ripple = dot((mat3(instanceMatrix)*position).xz,vec2(0.86,0.72));
      float variation = sin(dot(tree.xz,vec2(3.1,2.4)));
      vColor.rgb *= vec3(.94+.15*variation,.96+.05*variation,1.-.15*variation);
      float blade = uv.y < .346 ? uv.x*uv.x : smoothstep(.05,.91,fract((uv.y-.344)*3.));
      float amount = gardenGust*blade*(.035+.012*min(8.,position.y));
      float shoot = step(0.34,uv.y)*step(uv.y,.66)*step(.66,uv.x);
      amount *= 1. + shoot*.66;
      if (uv.y<.346) {
        // Vary palm tip rise and twist without moving the woody leaf bases.
        transformed.y += uv.x*uv.x*(.39*variation+.2*sin(4.*ripple+variation));
      }
      float push=.44+.72*sin(breeze-ripple)+.28*sin(2.7*breeze-ripple);
      transformed.xz += amount*push*localWind;
      transformed.y += amount*(.29*cos(1.7*breeze+ripple)-.28*push*push);
    `)
  }
  const wood=new THREE.MeshLambertMaterial({map:barkMap(makeCanvas,texture)})
  const detail=new THREE.MeshLambertMaterial({side:THREE.DoubleSide})
  // Base layers span the avenues. The fine layers get a separate distance
  // cutoff so driving past a tree never replaces its entire silhouette.
  function sprig(batch,tile,x,y,z,w,h,az,slope,light=1,lean=0){
    const a=w*cos(az)*.5,b=w*sin(az)*.5
    const dx=-sin(az)*h*slope+a*lean,dz=cos(az)*h*slope+b*lean
    const u=(8+tile%3*336)/1024,v=1-(8+(tile/3|0)*336)/1024
    const lum=tint(0xfffefb,light)
    batch.quad([x-a,y,z-b],[x+a,y,z+b],[x+a+dx,y+h,z+b+dz],[x-a+dx,y+h,z-b+dz],lum,u+.3125,v,u,v-.3125)
  }
  // Stagger the transitions along an avenue. Distant crowns still use the
  // original leaf atlas and the same scale, orientation and anchor per tree.
  const thresholds=(rows,range)=>software?rows.map((_,i)=>(range+i*7%13)**2):null
  const banyanRange=thresholds(trees,48),palmRange=thresholds(palms,54),hedgeRange=thresholds(hedges,30)
  function layered(main,distant,name,material,rows,limit,distances){
    if(!software)return main.add(name,material,rows,limit)
    const near=main.add(name,material,rows,limit,{distances,near:true})
    distant.add(name+' • distant',material,rows,limit,{distances,near:false})
    return near
  }
  const trunk=new Batch(),canopy=new Batch(),twigs=new Batch(),fringe=new Batch()
  const bole=software&&new Batch(),crown=software&&new Batch()
  if(software){
    bole.rod([0,0,0],[.06,4.42,0],.25,.082,0xc8cbcb,4)
    for(const s of [-1,1])bole.rod([0,2.4,0],[s*1.62,4.34,s*.54],.105,.052,0xc8cbcb,3)
  }
  trunk.rod([0,0,0],[.04,1,0],.265,.194,0xc4c5c7,9)
  trunk.rod([.04,1,0],[-.09,2.12,.04],.194,.169,0xc8cbcb,9)
  trunk.rod([-.09,2.12,.04],[.08,3.75,-.05],.166,.106,0xced1ce,7)
  for(let i=0;i<9;i++){
    const a=i*2.4,x=cos(a),z=sin(a)
    const reach=1.77+rand()*.62-(i>=6?.87:0)
    const h=3.38+i*.31+rand()*.29
    const p=[x*.94,2.85+i*.19,z*.92]
    const q=[x*reach,h,z*reach]
    const bark=tint(0xdedaca,.8+rand()*.26)
    const origin=i>5?[.08,3.52,-.05]:[-.09,2.08+i*.18,.04]
    if(software)trunk.rod(origin,q,.112,.038,bark,4)
    else{
      trunk.rod(origin,p,.112,.068,bark,5)
      trunk.rod(p,q,.074,.038,bark,4)
    }
    sprig(canopy,i%3,q[0],q[1]-.65,q[2],3.15,2.39,a+.16,.1,.64+i*.047)
    sprig(canopy,(i+1)%3,q[0]*.83,q[1]-.5,q[2]*.83,3.07,2.29,a+1.76,-.25,.72+i*.04)
    if(software&&i<7)sprig(crown,i%3,q[0]*.85,q[1]-.65,q[2]*.85,3.8,2.85,a+1.76,-.22,.67+i*.047)
    for(const s of [-1,1]){
      const r=[q[0]+z*.72*s,h+.37+rand()*.33,q[2]-x*.72*s]
      const foot=q.map((v,j)=>software?origin[j]*.25+v*.75:(p[j]+v)*.5)
      twigs.rod(foot,r,.047,.015,bark,4)
      sprig(fringe,i%3,...r,1.73,1.48,a+1.57+.68*s,-.45,.68+i*.062,.32*s)
      sprig(fringe,(i+2)%3,...foot,2.03,1.84,a+.59*s,-.76,.46+i*.042,s*.14)
    }
  }
  for(let i=0;i<4;i++)sprig(canopy,i%2,.21,5.19,.06,3.61,2.55,i*1.54,.38,1.07)
  if(software)for(let i=0;i<2;i++)sprig(crown,i,.21,5,.06,4.13,2.72,i*1.54,.28,1.07)
  const trunkShadow=layered(trunk,bole,'Banyan bark',wood,trees,275,banyanRange)
  atlasSun?.cast(trunkShadow)
  twigs.add('Banyan twigs',wood,trees,software?21:41)
  const canopyShadow=layered(canopy,crown,'Banyan crowns',leaves,trees,285,banyanRange)
  atlasSun?.cast(canopyShadow)
  fringe.add('Banyan leaflets',leaves,trees,software?27:48)
  const feather=new Batch(),stem=new Batch(),scales=new Batch()
  const shaft=software&&new Batch(),spray=software&&new Batch()
  const heart=h=>[.53*(h/8)**2,h,.21*sin(h/3)]
  if(software){
    shaft.rod(heart(0),heart(4.5),.227,.168,0xe4e2cd,4)
    shaft.rod(heart(4.5),heart(7.86),.168,.205,0xe4e2cd,4)
  }
  // At software-renderer resolutions use a lighter curve tessellation.
  // Keep leaf dimensions, textured edges and positions across renderers.
  const stride=software?3:1,segments=software?4:6
  for(let j=0;j<9;j++){
    const h=j*.867,r=.217-.01*j
    if(j%stride===0)stem.rod(heart(h),heart(h+.867*stride),r,r-.01*stride,0xe4e2cd,7)
    for(let i=0;i<4;i++){
      const y=h+i*.2167,d=r-.01*i*.25
      const color=tint(0x98795a,.76+rand()*.56)
      if(!software||i%2===0)scales.rod(heart(y),heart(y+.017+.008*cos(y*4)),d+.013,d+.004,color,7)
    }
  }
  stem.rod(heart(7.14),heart(7.86),.16,.297,0x9dac64,7)
  for(let j=0;j<18;j++){
    const a=j*2.4,x=cos(a),z=sin(a)
    const reach=2.89+rand()*.86-.78*(j/18)**3
    const height=1.67+j*.23+.28*sin(j*3.78),drop=3.66-.72*(j/18)
    const col=tint(j<4?0xf7e095:0xfeffeb,(.62+.44*rand())*(.82+.023*j))
    // Alternate curving stems and rotate the pinnae plane down the spine.
    const point=(t,s)=>{
      const sweep=.25*sin(j*7.8)*t*t+s
      const fall=s*t*.61*cos(j*PI+t*1.33)
      return [.5+x*t*reach-z*sweep,7.82+height*t-drop*t*t+fall,.1+z*t*reach+x*sweep]
    }
    if(software&&j%2===0)for(const t of [0,.5]){
      const f=t+.5
      spray.quad(point(t,-.82),point(f,-.82),point(f,.82),point(t,.82),
        col,(8+f*1008)/1024,1-680/1024,(8+t*1008)/1024,1-1016/1024)
    }
    for(let i=0;i<segments;i++){
      const t=i/segments,f=(i+1)/segments,half=.615
      feather.quad(point(t,-half),point(f,-half),point(f,half),point(t,half),
        col,(8+f*1008)/1024,1-680/1024,(8+t*1008)/1024,1-1016/1024)
      if(t<.65)scales.rod(point(t,0),point(f,0),.048-.009*i,.038-.009*i,0x93a24a,4)
    }
    const y=7.46-.043*j
    scales.rod([.5,y+.33,.1],[.5+x*.19,y,.1+z*.19],.131,.052,tint(0x6d592c,.6+rand()),4)
  }
  const stemShadow=layered(stem,shaft,'Palm bark',wood,palms,280,palmRange)
  atlasSun?.cast(stemShadow)
  scales.add('Palm rings and ribs',detail,palms,software?19:29)
  const featherShadow=layered(feather,spray,'Palm fronds',leaves,palms,285,palmRange)
  atlasSun?.cast(featherShadow)
  const bush=new Batch(),petals=new Batch(),brush=new Batch()
  for(let i=0;i<8;i++){
    const z=(i-3.5)*.99,x=.17+rand()*.55
    const h=.82+rand()*.23
    for(let j=0;j<4;j++){
      const a=1.57*j+rand()*.65
      const flower=rand()<.46?3+(i%2):2
      if(!software||j!==2)sprig(bush,2,x+.22*sin(a),-.14,z-.25*cos(a),1.58,h*1.07,a,.43,.58,rand()*.47-.24)
      if(!software||j!==3)sprig(bush,flower,x,.24,z,1.43,h,a+.44,.63,.85+rand()*.35,rand()*.53-.2)
      const top=[x-.79*sin(a),h*.76,z+.69*cos(a)]
      brush.rod([x,.03,z],top,.023,.006,0x593e2a,3)
      sprig(petals,j===0?2:3+(i%2),...top,.72,.44+rand()*.26,a,rand()-.5,1.10,.19)
      sprig(petals,5,x+.68*sin(a),.02,z-.63*cos(a),.61,.22,a,-.25,.67)
    }
  }
  const lowBush=software&&new Batch()
  if(software)for(let i=0;i<6;i++){
    sprig(lowBush,i%3?2:3+(i%2),.36,-.07,(i-2.5)*1.29,2.25,1.35,1.1+i%2,.28,.98)
  }
  const bushShadow=layered(bush,lowBush,'Bougainvillea',leaves,hedges,135,hedgeRange)
  atlasSun?.cast(bushShadow)
  petals.add('Bougainvillea bracts',leaves,hedges,software?19:36)
  brush.add('Bougainvillea stems',detail,hedges,20)
  const beds=new Batch(),pasture=new Batch(),litter=new Batch()
  for(let i=0;i<34;i++){
    const x=.98*rand()-.49,z=(.42+rand()*1.22)*(i%2?1:-1)
    sprig(beds,i%3?5:2,x,.025,z,.46+rand()*.3,.22+rand()*.29,rand()*tau,rand()-.5,.74+rand()*.33)
  }
  for(let i=0;i<21;i++){
    const x=rand()*3-1.5,z=rand()*4-2,a=rand()*tau,r=.032+rand()*.057
    const dx=sin(a)*r,dz=cos(a)*r,y=.03
    litter.quad([x-dx,y,z-dz],[x+dz*.42,y+.011,z-dx*.42],
      [x+dx,y+.02,z+dz],[x-dz*.44,y+.007,z+dx*.44],tint(i%2?0xb98846:0xa99549,.55+rand()*.61))
  }
  for(let i=0;i<7;i++){
    const a=i*2.39
    litter.rod([0,.49,0],[cos(a)*.52,.02,sin(a)*.63],.091,.046,0x79604f,4)
  }
  beds.add('Tree well plants',leaves,planters,46)
  litter.add('Banyan roots and leaves',detail,planters,25)
  const contact=new Batch(),shade=makeCanvas(96,96)
  const g=shade.createRadialGradient(48,48,0,48,48,48)
  g.addColorStop(0,'#151b17da');g.addColorStop(.43,'#1c2519a9')
  g.addColorStop(1,'#1a230a00');shade.fillStyle=g;shade.fillRect(0,0,96,96)
  for(const [x,,z,k] of hedges){
    for(let j=-1;j<=1;j++)contact.plane(x+.32,.099,z+2.45*k*j,3.35*k,5.8*k)
  }
  for(const [x,,z,k] of palms){
    if(x>18)contact.plane(x,.099,z,2.65*k,2.5*k)
  }
  contact.add('Root shade',new THREE.MeshBasicMaterial({map:texture(shade,false),transparent:true,depthWrite:false,opacity:.78}))
  const turf=[]
  for(const [x,y,z,k,angle] of palms){
    if(x>18)turf.push([x,y,z,k,angle])
  }
  for(let i=0;i<43;i++){
    const a=rand()*tau,r=.18+rand()*.75
    const x=cos(a)*r,z=sin(a)*r
    const height=.18+rand()*.42*(1.18-r)
    sprig(pasture,5,x,.012,z,.24+rand()*.35,height,rand()*tau,.35,.52+rand()*.45)
  }
  const grass=pasture.add('Foreshore grass',leaves,turf,24)
  // Interleave upright blades, low grass and taller patches near the curb.
  // Share the cutout atlas and keep the finer silhouettes close to the path.
  const clumps=new Batch(),fringeGrass=new Batch()
  const green=new THREE.MeshBasicMaterial({side:THREE.DoubleSide})
  for(let i=0;i<(software?78:185);i++){
    const side=rand()<.5?-1:1
    const x=i%4===0?side*(3.7+rand()*.3):rand()*7.84-3.92
    const z=rand()*4.72-2.36
    const patch=(sin(x*2-z*4)+cos(x*2.3+z)*.6)*.5
    const h=(.103+.111*rand())*(1+patch*.52)*(Math.abs(x)>3.6?1.4:1)
    const a=rand()*tau
    const light=.72+rand()*.46
    sprig(fringeGrass,5,x,-.017,z,.16+rand()*.18,h,a,.35,light,.3)
    sprig(fringeGrass,5,x,-.018,z,.135+rand()*.15,h*.86,a+1.43,-.46,light,.54)
    if(i%3)continue
    for(let j=0;j<9;j++){
      const b=j*2.4,l=.14*rand(),u=x+l*cos(b),v=z+l*sin(b)
      const height=h*(.26+rand()*.54),dx=cos(b)*.008,dz=sin(b)*.008
      clumps.tri([u-dx,-.004,v-dz],[u+dx,-.004,v+dz],
        [u+dz*4+.017,height,v-dx*4],tint(j%4?0x587532:0xa8b54a,.6+rand()*.68))
    }
  }
  // A few taller stands break up the silhouette between the mown strips.
  for(let i=0;i<(software?17:37);i++){
    const a=i*2.4,r=.92*sqrt(rand())
    const x=(i%2?1.47:-3.21)+r*cos(a)*.74,z=(i%2?-1.24:.24)+r*sin(a)
    const h=.20+rand()*.21*(1.18-r)
    sprig(fringeGrass,5,x,-.01,z,.21+rand()*.15,h,rand()*tau,.47,.63+rand()*.45,.44)
  }
  const tufts=fringeGrass.add('Bay lawn tufts',leaves,verges,software?11:16)
  // Small, uneven clusters of yellow groundcover around palm roots.
  const flowers=new Batch()
  function fleabane(batch,x,z,height){
    const y=height+.02
    batch.tri([x-.006,.013,z],[x+.006,.013,z],[x+.04,y,z],0x547330)
    for(let j=0;j<6;j++){
      const a=j*PI/3,c=cos(a),s=sin(a)
      const pt=(r,w,h)=>[x+.04+r*c-w*s,y+h,z+r*s+w*c]
      if(j<3)batch.tri([x,.052,z],[x-.035*s,.073,z+.035*c],
        [x+.126*c,.117,z+.126*s],0x799637)
      batch.tri(pt(0,0,0),pt(.032,-.013,.006),pt(.033,.012,.009),j%2?0xf3b12e:0xffdb53)
    }
  }
  for(let i=0;i<(software?14:32);i++){
    const a=(i%3)*1.74+rand()*.85,r=.43+.84*rand()
    fleabane(flowers,cos(a)*r,sin(a)*r,.173+rand()*.183)
  }
  for(let i=0;i<(software?6:13);i++){
    const x=rand()*.88+1.06,z=rand()*.6-1.47
    fleabane(clumps,x,z,.165+.127*rand())
  }
  flowers.add('Palm groundcover',green,turf,software?10:16)
  green.onBeforeCompile=shader=>{
    shader.uniforms.gardenTime=wind
    shader.uniforms.gardenGust=gust
    shader.vertexShader='uniform float gardenTime; uniform float gardenGust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 world = (instanceMatrix*vec4(position,1.)).xyz;
      float breeze = gardenTime*2.3-dot(world.xz,vec2(.86,.72));
      vec2 localWind = vec2(dot(instanceMatrix[0].xz,vec2(.91,.41)),dot(instanceMatrix[2].xz,vec2(.91,.41)));
      transformed.xz += localWind*max(0.,position.y)*.135*gardenGust*(.4+.68*sin(breeze));
    `)
  }
  clumps.add('Lawn fringe',green,verges,software?10:14)
  atlasSun?.receive(green,.82,.0016)
  atlasSun?.receive(leaves,.62,.0029)
  atlasSun?.receive(wood,.68,.0023)
  const flutter=windblown(Batch,hedges,software)
  const bend=software?softBreeze([featherShadow,bushShadow,grass,tufts]):null
  let previousMode
  return function updateGarden(mode,t){
    wind.value=t
    gust.value=windStrength(mode,t)
    if(mode!==previousMode){
      previousMode=mode
      leaves.color.setHex(mode==='rain'?0x34485d:mode==='night'?0x3c5476:mode==='day'?0xffffff:0xe2c2ae)
      green.color.copy(leaves.color)
    }
    flutter(t,gust.value,leaves.color)
    bend?.(t,gust.value)
  }
}
