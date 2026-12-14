import * as T from 'three'
import {figure} from '../actors/life.js'

const mint=0x70ffdd,pink=0xff6494,orange=0xff904a,ink=0x17233b
const {PI,sin,cos}=Math
const billboard=[0,330,576,894], marquee=[0,0,1536,320], pennant=[590,330,180,810]
const stopSign=[790,910,396,296]
const placard=i=>[790,330+i*150,396,138]
const halo=[1210,330,300,300],beam=[1210,652,300,560]

// A shared print sheet for the tour. Only standard canvas operations are
// used so the software and WebGL renderers see the same posters.
function artwork(){
  const c=document.createElement('canvas')
  c.width=1536;c.height=1240
  const p=c.getContext('2d')
  function region([x,y,w,h],draw){
    p.save();p.translate(x,y);p.beginPath();p.rect(0,0,w,h);p.clip()
    p.textBaseline='middle';p.textAlign='center'
    draw(w,h)
    p.restore()
  }
  const white='#fff9e1',cyan='#70ffdd',coral='#ff618f',night='#101c38'
  function txt(s,size,x,y,col=white,max=1600){
    p.font='900 '+size+'px Arial, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
    p.fillStyle=col;p.fillText(s,x,y,max)
  }
  function grad(w,h,a,b,d){
    const g=p.createLinearGradient(0,0,w*.32,h)
    g.addColorStop(0,a);g.addColorStop(.57,b);g.addColorStop(1,d)
    p.fillStyle=g;p.fillRect(0,0,w,h)
  }
  function flare(x,y,r,col){
    p.fillStyle=col;p.beginPath();p.moveTo(x,y-r)
    for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]])p.quadraticCurveTo(x,y,x+dx*r,y+dy*r)
    p.fill()
  }
  function sun(x,y,r){
    p.save();p.beginPath();p.arc(x,y,r,0,2*PI);p.clip()
    const g=p.createLinearGradient(0,y-r,0,y+r)
    g.addColorStop(0,'#fff798');g.addColorStop(.5,'#ff9147');g.addColorStop(1,'#ff407d')
    p.fillStyle=g;p.fillRect(x-r,y-r,r*2,r)
    for(let i=0;i<9;i++)p.fillRect(x-r,y+i*r/9,r*2,r/9*(1-i*.081))
    p.restore()
  }
  function wave(w,y,h,phase,fill){
    p.fillStyle=fill;p.beginPath();p.moveTo(0,y+h*2)
    for(let x=0;x<=w+8;x+=8)p.lineTo(x,y+h*sin(x/w*6.28+phase))
    p.lineTo(w,y+400);p.lineTo(0,y+400);p.fill()
  }
  region(billboard,(w,h)=>{
    grad(w,h,'#11224b','#255377','#ff5076')
    txt('S H E N Z H E N     /     T O U R',21,288,49,cyan)
    p.save();p.transform(1,-.074,-.12,1,27,7)
    txt('海风',226,288,210,white,494)
    txt('LIVE',176,288,395,cyan,495);p.restore()
    flare(496,291,46,coral);flare(60,348,19,white)
    sun(378,628,190)
    // A stylised bamboo-shoot tower and a band of oscillating sea traces.
    p.fillStyle=night;p.beginPath();p.moveTo(99,663)
    p.quadraticCurveTo(81,507,139,458);p.quadraticCurveTo(192,508,174,663);p.fill()
    for(let i=0;i<13;i++)p.fillRect(i*17,615+31*cos(i*2),16,92)
    wave(w,651,24,.34,cyan);wave(w,665,23,.34,'#096482')
    wave(w,677,22,.21,night)
    for(let i=0;i<6;i++)flare(38+96*i,568+32*sin(i*3.9),i%2?9:16,white)
    txt('深圳湾 · 春茧站',59,288,767,white,488)
    txt('SUNSET  TOUR    /    19:30',28,288,835,cyan)
  })
  region(marquee,(w,h)=>{
    grad(w,h,'#342756','#19234a','#094b5d')
    sun(157,187,120)
    wave(w,277,24,2.3,coral);wave(w,289,21,2.3,night)
    p.save();p.transform(1,0,-.125,1,20,0)
    txt('海风',196,546,145,white,420);txt('LIVE',203,956,154,cyan,418)
    p.restore()
    flare(290,85,52,cyan);flare(1148,67,29,coral)
    txt('深 圳 站',54,1345,108,white,253)
    txt('19 : 30',58,1345,188,coral)
  })
  region(pennant,(w,h)=>{
    grad(w,h,'#fe7868','#ed436a','#762057')
    flare(w/2,77,49,white)
    txt('海',125,90,223);txt('风',125,90,359)
    p.save();p.translate(90,609);p.rotate(PI/2)
    txt('LIVE',123,0,0,cyan,324);p.restore()
  })
  ;['海 风','安 可 !','LIVE','深 圳'].forEach((title,i)=>region(placard(i),(w,h)=>{
    p.fillStyle=night;p.fillRect(0,0,w,h)
    p.strokeStyle=i%2?coral:cyan;p.lineWidth=7;p.strokeRect(6,6,w-12,h-12)
    txt(title,91,w/2,h/2,i%2?'#ff95ae':cyan,316)
    flare(34,h/2,15,white);flare(w-34,h/2,15,white)
  }))
  region(stopSign,(w,h)=>{
    grad(w,h,'#103150','#242451','#77265a')
    p.fillStyle=cyan;p.fillRect(0,0,w,83)
    txt('海风  LIVE',58,198,43,night,348)
    txt('歌迷上车点',64,198,159,white,350)
    txt('春 茧 东 门  →',38,198,240,cyan)
  })
  region(halo,(w,h)=>{
    const g=p.createRadialGradient(150,150,0,150,150,150)
    g.addColorStop(0,'#ffffffff');g.addColorStop(.25,'#ffffff65');g.addColorStop(1,'#ffffff00')
    p.fillStyle=g;p.fillRect(0,0,w,h)
  })
  region(beam,(w,h)=>{
    const g=p.createLinearGradient(0,0,w,0)
    g.addColorStop(0,'#ffffff00');g.addColorStop(.5,'#ffffffa2');g.addColorStop(1,'#ffffff00')
    p.fillStyle=g;p.fillRect(0,0,w,h)
    p.globalCompositeOperation='destination-in'
    const fade=p.createLinearGradient(0,0,0,h)
    fade.addColorStop(0,'#ffffff00');fade.addColorStop(1,'#ffffffa0')
    p.fillStyle=fade;p.fillRect(0,0,w,h)
  })
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}

// Frames, LEDs and printed artwork are combined by material.
class Batch {
  points=[]; colors=[]; uv=[]; indices=[]
  quad(a,b,c,d,hex,rect=[0,0,1,1]){
    const n=this.points.length/3,col=new T.Color(hex)
    this.points.push(...a,...b,...c,...d)
    for(let i=0;i<4;i++)this.colors.push(col.r,col.g,col.b)
    this.indices.push(n,n+1,n+2,n,n+2,n+3)
    const [x,y,w,h]=rect,l=(x+1)/1536,r=(x+w-1)/1536,t=1-(y+1)/1240,k=1-(y+h-1)/1240
    this.uv.push(l,k,r,k,r,t,l,t)
  }
  box(x,y,z,w,h,d,hex){
    const a=x-w/2,b=x+w/2,k=z-d/2,l=z+d/2,u=y+h/2,v=y-h/2
    this.quad([a,v,l],[b,v,l],[b,u,l],[a,u,l],hex)
    this.quad([b,v,k],[a,v,k],[a,u,k],[b,u,k],hex)
    this.quad([a,v,k],[a,v,l],[a,u,l],[a,u,k],hex)
    this.quad([b,v,l],[b,v,k],[b,u,k],[b,u,l],hex)
    this.quad([a,u,l],[b,u,l],[b,u,k],[a,u,k],hex)
    this.quad([a,v,k],[b,v,k],[b,v,l],[a,v,l],hex)
  }
  build(scene,name,options={}){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    if(options.map)geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    geo.setIndex(this.indices)
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,...options}))
    mesh.name=name;scene.add(mesh)
    return mesh
  }
}
function panel(batch,x,y,z,angle,w,h,rect,color=0xffffff){
  const dx=.5*w*cos(angle),dz=-.5*w*sin(angle),a=y-h*.5,b=y+h*.5
  batch.quad([x-dx,a,z-dz],[x+dx,a,z+dz],[x+dx,b,z+dz],[x-dx,b,z-dz],color,rect)
}

// Print both sides with correct reading direction.
function print(batch,x,y,z,angle,w,h,rect){
  panel(batch,x,y,z,angle,w,h,rect)
  panel(batch,x,y,z,angle+PI,w,h,rect)
}

function pickup(scene,map){
  // The pickup is on the western side of Houhai Avenue. The sign sits
  // behind the curb, clear of the passenger at z=206 and tree at z=204.
  const base=new Batch(),label=new Batch(),x=-250.73,z=197.68,theta=.82
  base.box(x,.21,z,.54,.29,.54,ink)
  base.box(x,.84,z,.145,1.41,.145,ink)
  base.box(x,1.24,z,.16,.25,.16,mint)
  for(const edge of [-1,1]) {
    const dx=edge*1.036*cos(theta),dz=-edge*1.036*sin(theta)
    base.box(x+dx,2.3,z+dz,.068,1.62,.068,ink)
    panel(base,x,2.3+edge*.798,z,theta,2.1,.055,undefined,edge>0?mint:pink)
  }
  print(label,x,2.3,z,theta,2.04,1.55,stopSign)
  base.build(scene,'Live tour • pickup pole')
  label.build(scene,'海风 LIVE • 歌迷上车点',{map,side:T.FrontSide})
}

function entrance(scene,map){
  const frame=new Batch(),prints=new Batch(),led=new Batch(),glow=new Batch()
  const x=-24.95,z=-120
  // The existing lobby sign tops out at 7.31 m; leave its wording visible.
  frame.box(x,9.82,z,.65,4.53,22.3,ink)
  panel(prints,x+.34,9.82,z,PI/2,22,4.42,marquee)
  for(const s of [-1,1]){
    const neon=s>0?pink:mint,side=z+s*11.35
    for(const dz of [-.39,.39])frame.box(x,6.05,side+dz,.28,12,.12,ink)
    frame.box(x,.33,side,.94,.54,1.25,ink)
    for(let j=0;j<12;j++){
      const a=side+.35*(j%2?1:-1),b=2*side-a
      frame.quad([x,.14+j,a],[x,1.14+j,b],[x,1.26+j,b],[x,.26+j,a],0x324459)
      led.box(x+.16,1+j,side,.13,.10,.73,j%3?neon:0xffedc3)
    }
    led.box(x+.25,6.05,side+s*.53,.14,12,.13,neon)
    led.box(x+.4,9.82+s*2.28,z,.1,.11,22.45,neon)
    led.box(x+.38,3.72,z+s*8.52,.12,.12,3.6,neon)
    for(let n=0;n<5;n++) {
      const zz=z+s*(1.08+2.26*n)
      frame.box(x,12.27,zz,.47,.47,.58,ink)
      led.box(x+.27,12.27,zz,.12,.26,.38,n%2?mint:orange)
      panel(glow,x+.39,12.27,zz,PI/2,2.2,2.2,halo,n%2?mint:orange)
    }
    // Diagonal poster towers face the approaching lanes in both directions.
    const theta=PI/2-s*.79,px=-25.3,pz=z+s*28
    print(prints,px,8.54,pz,theta,8.7,13.5,billboard)
    for (const v of [-1,1]){
      const a=px+v*4.47*cos(theta),b=pz-v*4.47*sin(theta)
      frame.box(a,7.74,b,.29,15.41,.29,ink)
      frame.box(a,.32,b,.95,.51,.95,ink)
      led.box(a+.15,8.54,b,.115,13.62,.115,neon)
      panel(glow,a+.28,15.3,b,theta,1.65,1.65,halo,neon)
      panel(led,px,8.54+6.76*v,pz,theta,8.94,.106,undefined,neon)
    }
    for (const edge of [-1,1]){
      const zx=px+edge*4.47*cos(theta),zz=pz-edge*4.47*sin(theta)
      glow.quad([zx-1.45,.091,zz+1.45],[zx+1.45,.091,zz+1.45],[zx+1.45,.091,zz-1.45],[zx-1.45,.091,zz-1.45],neon,halo)
    }
    for (let j=0;j<3;j++){
      const ax=-16.2-3.22*j,bz=z+s*(6.75+.75*j)
      frame.box(ax,2.98,bz,.08,5.81,.08,ink)
      const a=PI/2-s*.46
      print(prints,ax+.55*cos(a),3.51,bz-.55*sin(a),a,1.1,4.68,pennant)
      led.box(ax,5.98,bz,.12,.29,.12,neon)
    }
    // Light strips on the plaza, outside the central pedestrian route.
    for(let j=0;j<8;j++)led.box(-24.13+j*1.18,.089,z+s*2.22,.9,.01,.099,neon)
  }
  frame.quad([-25.59,.081,-122.4],[-15.31,.081,-122.4],[-15.31,.081,-117.6],[-25.59,.081,-117.6],0x253358)
  frame.build(scene,'Spring Cocoon • tour rig')
  prints.build(scene,'海风 LIVE • 深圳站',{map,side:T.FrontSide})
  const pulse=led.build(scene,'Marquee LEDs')
  glow.build(scene,'Stage light haloes',{map,blending:T.AdditiveBlending,transparent:true,depthWrite:false,forceSinglePass:true})
  // The cones taper into the sunset. Move their tops to sweep through
  // a small arc while keeping each foot fixed on the fixture.
  const lights=new Batch()
  for(const s of [-1,1])for(const offset of [0,1]){
    const zz=z+s*(7.86+offset*2.26)
    lights.quad([x,12.37,zz+.12],[x,12.37,zz-.12],[x+1,24,zz-2],[x+1,24,zz+2],offset?pink:mint,beam)
  }
  const beams=lights.build(scene,'Sunset stage lighting',{map,blending:T.AdditiveBlending,transparent:true,depthWrite:false,forceSinglePass:true})
  beams.frustumCulled=false
  const p=beams.geometry.attributes.position
  return (t,distance)=>{
    pulse.material.color.setScalar(.87+.115*cos(4.36*t))
    beams.visible=distance<142
    if(!beams.visible)return
    for(let j=0;j<4;j++){
      const offset=j%2,s=j<2?-1:1
      const dest=z+s*(7.86+offset*2.26+(offset?3:-4)+3*sin(.93*t+offset*2.31))
      p.setZ(4*j+2,dest-2.26);p.setZ(4*j+3,dest+2.26)
    }
    p.needsUpdate=true
  }
}

// Distant fans keep the same joint origins so their placards and light sticks
// follow the very same animated matrices as the near figures.
function distantFan(index){
  const [shirt,pants,hair]=[
    [0xff6b22,0x213451,0x2a2027],[0xf3e6d4,0x51636e,0x4f5059],
    [0xffbf36,0x654252,0x542e29],[0x456b95,0x28334b,0x211e32]
  ][index]
  const skin=0xffbe92
  function form(rows){
    const b=new Batch()
    let previous
    for(const [y,rx,rz,z,color] of rows){
      const ring=Array.from({length:6},(_,i)=>[rx*cos(i*PI/3),y,z+rz*sin(i*PI/3)])
      if(previous)for(let j=0;j<6;j++){
        const k=(j+1)%6
        b.quad(previous[j],ring[j],ring[k],previous[k],color)
      }
      previous=ring
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(b.points,3))
    g.setAttribute('color',new T.Float32BufferAttribute(b.colors,3))
    g.setIndex(b.indices)
    g.computeVertexNormals()
    return g
  }
  return [
    form([[-.06,.17,.12,0],[.1,.18,.13,0,pants],[.45,.216,.13,0,shirt],
      [.53,.079,.077,-.015,shirt],[.61,.1,.13,-.039,skin],[.728,.102,.14,-.031,skin],
      [.81,.081,.115,-.025,hair],[.847,0,0,-.025,hair]]),
    form([[-.86,.077,.165,-.05],[-.785,.071,.157,-.045,0xfffaf1],
      [-.73,.054,.065,0,pants],[0,.092,.107,0,pants]]),
    form([[-.613,0,0,0],[-.56,.049,.059,0,skin],[-.243,.055,.069,0,skin],
      [0,.072,.084,0,shirt],[.052,0,0,0,shirt]])
  ]
}

// Stage fans use the same body proportions, outfits and facial geometry
// as the district's pedestrians. All instances share three draw calls per
// outfit. Only the waving arm and its attached light stick move each frame.
function audience(scene,map){
  const crowd=new T.Group()
  crowd.name='Spring Cocoon • fans'
  scene.add(crowd)
  const signs=new Batch(),shadows=new Batch(),walkers=[]
  const matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  matte.userData.smoothCPU=true
  const software=!!scene.userData.software
  function instances(g,m,count){
    const mesh=new T.InstancedMesh(g,m,count)
    mesh.frustumCulled=software
    crowd.add(mesh)
    return mesh
  }
  const outfits=[1,2,3,4].map(style=>figure(style).map((geo,i)=>instances(geo,matte,i?10:5)))
  const tiers=software&&outfits.map((parts,i)=>({
    full:parts.map(mesh=>mesh.geometry),small:distantFan(i),distant:false
  }))
  const colors=[mint,pink,orange,0xfff0ac]
  const wands=instances(new T.BoxGeometry(.048,.46,.048),new T.MeshBasicMaterial(),16)
  const groupCounts=[0,0,0,0],V=new T.Vector3(),R=new T.Euler(),Q=new T.Quaternion()
  const joint=new T.Matrix4(),stick=new T.Matrix4().makeTranslation(0,-.803,0)
  function pose(x,y,z,rx,rz){
    Q.setFromEuler(R.set(rx,0,rz,'ZXY'))
    return joint.makeRotationFromQuaternion(Q).setPosition(x,y,z)
  }
  // x, z, yaw from east, outfit, placard or raised hand. Keep the 5 m
  // welcome lane and the walking route at x=-13.21 completely free.
  const fans=[
    [-10.77,-116.3,.42,1,0],[-10.88,-114.67,.53,2,-1],
    [-10.8,-125.45,-.08,3,-1],[-10.91,-126.81,-.39,0,1],
    [-15.27,-115.81,.32,2,2],[-16.52,-116.59,-.68,0,-1],
    [-17.41,-115.28,-.56,1,-1],[-18.69,-114.29,1.03,3,-1],
    // Keep the farewell camera clear as it moves in from the east.
    [-19.94,-113.92,-.28,2,0],[-21.84,-113.66,-.38,1,-1],
    [-15.72,-124.39,.42,3,3],[-17.08,-123.61,.71,2,-1],
    [-17.84,-125.24,.39,0,-1],[-20.07,-124.25,.72,1,1],
    [-21.16,-124.91,-.31,3,-1],[-22.37,-124.16,.82,0,-1]
  ]
  let n=0
  for(const [x,z,angle,style,label] of fans){
    const [body,legs,arms]=outfits[style],index=groupCounts[style]++
    const scale=.944+.072*cos(2.31*n+angle),yaw=-PI/2+angle
    const root=new T.Matrix4().makeRotationY(yaw).scale(V.setScalar(scale)).setPosition(x,.073,z)
    const apply=(part,slot,local)=>part.setMatrixAt(slot,local.premultiply(root))
    apply(body,index,pose(0,.87,0,0,0))
    for(const s of [-1,1]){
      const slot=2*index+(s>0?1:0)
      apply(legs,slot,pose(.094*s,.87,0,0,s*.066))
      if(label>=0) apply(arms,slot,pose(.239*s,1.303,-.034,2.69,-s*.044))
      else if(s===(n%2?1:-1)) apply(arms,slot,pose(s*.239,1.303,-.034,.16,s*.098))
      else {
        wands.setColorAt(walkers.length,new T.Color(colors[(n+1)%4]))
        walkers.push({slot,arms,root,s,phase:n*1.73})
      }
    }
    if(label>=0){
      const pos=V.set(0,1.95,-.311).applyMatrix4(root)
      print(signs,pos.x,pos.y,pos.z,yaw+PI,.91*scale,.321*scale,placard(label))
    }
    shadows.quad([x-.22,.083,z-.23],[x+.29,.083,z+.01],[x-.57,.083,z+1.75],[x-1.02,.083,z+1.49],0x272235)
    n++
  }
  for(let j=0;j<4;j++)outfits[j].forEach((m,i)=>m.count=groupCounts[j]*(i?2:1))
  wands.count=walkers.length
  signs.build(crowd,'Concert placards',{map,side:T.FrontSide})
  shadows.build(crowd,'Fan shadows',{transparent:true,opacity:.36,depthWrite:false,forceSinglePass:true})
  const stageBounds=new T.Sphere(new T.Vector3(-18.5,1.15,-120),7.9)
  const frustum=new T.Frustum(),view=new T.Matrix4()
  return function cheer(distance,t,camera,encore){
    if(camera){
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    }
    crowd.visible=distance<78&&(!camera||frustum.intersectsSphere(stageBounds))
    if(!crowd.visible)return
    if(tiers){
      const range=camera?camera.position.distanceTo(stageBounds.center):distance
      for(let i=0;i<tiers.length;i++){
        const tier=tiers[i],distant=range>(tier.distant?15:17)+i
        if(tier.distant===distant)continue
        tier.distant=distant
        const kit=distant?tier.small:tier.full
        outfits[i].forEach((mesh,j)=>mesh.geometry=kit[j])
      }
    }
    for(let i=0;i<walkers.length;i++){
      const {root,s,phase,slot,arms}=walkers[i]
      const offset=phase*(1-encore*.94)
      const swing=sin(4.36*t+offset),lift=cos(2.18*t+offset)
      const mat=pose(.239*s,1.303,-.034,2.42+.24*lift,-s*(.51+.38*swing)).premultiply(root)
      arms.setMatrixAt(slot,mat)
      wands.setMatrixAt(i,mat.multiply(stick))
    }
    for(const [,,arms] of outfits)arms.instanceMatrix.needsUpdate=true
    wands.instanceMatrix.needsUpdate=true
  }
}

// A warm pool of light around the ticket gates, stronger on the face
// and raised arm. Tint the guest's materials only. This works on the
// software path and avoids adding a per-pixel lamp to the whole city.
function gateLighting(scene){
  const fan=scene.getObjectByName('Encore • guest')
  if(!fan)return ()=>{}
  const {head,limbs}=fan.userData
  const body=head.material.clone(),face=body.clone(),hand=body.clone()
  fan.traverse(m=>{if(m.material===head.material&&m!==head)m.material=body})
  head.material=face
  limbs[1].elbow.material=hand
  let previous=0
  return g=>{
    const dark=scene.userData.weather==='night'||scene.userData.weather==='rain'
    const distance=g?Math.hypot(g.x+24,g.z+120):100
    const k=(dark?1:scene.userData.weather==='sunset'?.24:.09)*
      (1-T.MathUtils.smoothstep(distance,4.1,9.8))
    if(previous===k)return
    previous=k
    // The entrance key is peach, with cooler ambient light in the folds.
    body.color.setRGB(1+1.27*k,1+.63*k,1+.14*k)
    face.color.setRGB(1+2.84*k,1+1.45*k,1+.34*k)
    hand.color.setRGB(1+2.28*k,1+1.06*k,1+.25*k)
  }
}

export function buildConcert(scene){
  const map=artwork(),pulse=entrance(scene,map),cheer=audience(scene,map)
  const light=gateLighting(scene)
  pickup(scene,map)
  return function update(model,t,camera){
    const {x,z}=model.player
    const distance=Math.hypot(x+18,z+120)
    pulse(t,distance)
    light(model.guest)
    cheer(distance,t,camera,model.guest?.phase==='thanks'?Math.min(1,model.guest.progress*3):0)
  }
}
