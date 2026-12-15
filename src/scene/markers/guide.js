import * as T from 'three'
import {dist,onRoad} from '../../domain/game.js'
import {stops} from '../../domain/curb.js'

// Fixed-size batches. Even the fading roadside sign is prepared on load.
function batch(scene,name,opacity,capacity){
  const geo=new T.BufferGeometry()
  const buffer=()=>new T.BufferAttribute(new Float32Array(capacity*18),3).setUsage(T.DynamicDrawUsage)
  const pos=buffer(),color=buffer()
  geo.setAttribute('position',pos)
  geo.setAttribute('color',color)
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,
    transparent:opacity<1,depthWrite:opacity===1,opacity,fog:false})
  mat.forceSinglePass=true
  const mesh=new T.Mesh(geo,mat)
  mesh.name=name
  mesh.visible=false
  mesh.frustumCulled=false
  // The CPU renderer still tests the sphere, even for dynamic meshes.
  geo.boundingSphere=new T.Sphere(new T.Vector3(),Infinity)
  scene.add(mesh)
  return {
    count:0,pos,color,mat,
    flush(){
      mesh.visible=this.count>0
      geo.setDrawRange(0,this.count)
      if(mesh.visible) {
        pos.needsUpdate=true
        color.needsUpdate=true
      }
      this.count=0
    }
  }
}

const navy=new T.Color(0x112638),mint=new T.Color(0x28efcf),ice=new T.Color(0xd7fff4)
const yellow=new T.Color(0xffdb39),amber=new T.Color(0xffa028),red=new T.Color(0xff603c)
const white=new T.Color(0xfffadc)
const right=(d)=>({x:-d.z,z:d.x})
const between=(a,b,f)=>({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f})
function direction(a,b){
  const n=dist(a,b)||1
  return {x:(b.x-a.x)/n,z:(b.z-a.z)/n}
}

// Measure distances backwards from the active gate. Anchoring marks to the
// intersection, rather than to the vehicle, keeps them stationary on asphalt.
function approach(player,path,goal){
  const points=[player]
  let best=Infinity,cut=0
  for(const p of path||[]){
    if(dist(p,points.at(-1))>.1)points.push(p)
  }
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    const u=((goal.x-a.x)*(b.x-a.x)+(goal.z-a.z)*(b.z-a.z))/dist(a,b)**2
    const gap=dist(between(a,b,Math.max(0,Math.min(1,u))),goal)
    if(gap<best){best=gap;cut=i}
  }
  if(best<6)points.length=cut
  while(points.length>1&&dist(points.at(-1),goal)<5)points.pop()
  points.push(goal)
  const stations=[0]
  points.reverse()
  for(let i=1;i<points.length;i++)stations.push(stations[i-1]+dist(points[i-1],points[i]))
  const length=stations.at(-1)
  function sample(d){
    if(d<=0)return goal
    if(d>=length)return player
    let i=1
    while(stations[i]<d)i++
    return between(points[i-1],points[i],(d-stations[i-1])/(stations[i]-stations[i-1]))
  }
  return {length,sample}
}

export function buildGuide(scene){
  const paint=batch(scene,'Route • markers',1,192)
  const glow=batch(scene,'Route • light spill',.23,64)
  const sign=batch(scene,'Route • parking sign',.98,20)
  const tint=new T.Color()
  // x is right across the lane, y is either forward on the surface or upright.
  let origin,forward,base,standing,offset
  function frame(p,d,height,vertical=false){
    origin=p;forward=d;base=height;standing=vertical;offset=0
  }
  function vertex(b,c,x,y){
    const v=standing?offset:y
    const i=b.count++
    b.pos.setXYZ(i,origin.x-forward.z*x+forward.x*v,
      standing?base+y:base+offset,origin.z+forward.x*x+forward.z*v)
    b.color.setXYZ(i,c.r,c.g,c.b)
  }
  function quad(b,c,x0,y0,x1,y1,x2,y2,x3,y3){
    vertex(b,c,x0,y0);vertex(b,c,x1,y1);vertex(b,c,x2,y2)
    vertex(b,c,x0,y0);vertex(b,c,x2,y2);vertex(b,c,x3,y3)
  }
  function rect(b,c,x,y,w,h){
    quad(b,c,x,y,x+w,y,x+w,y+h,x,y+h)
  }
  function chevron(b,c,w,l,thickness){
    for(const side of [-1,1]){
      const x=w*side
      quad(b,c,x,-l,x,-l+thickness,0,l+thickness,0,l)
    }
  }
  function arrow(p,d,size,c,pulse){
    frame(p,d,onRoad(p)?.061:.142)
    const w=size*(.98+.09*pulse),l=.56*size
    chevron(glow,c,w*1.18,l*1.1,size*1.01)
    offset=.007
    chevron(paint,tint.copy(c).lerp(ice,pulse*.65),w,l,.64*size)
    offset=.012
    chevron(paint,c,w,l,.16*size)
  }
  function edgeFace(x0,y0,x1,y1,c){
    offset=0
    vertex(paint,c,x0,y0);vertex(paint,c,x1,y1)
    offset=.18
    vertex(paint,c,x1,y1);vertex(paint,c,x1,y1);vertex(paint,c,x0,y0)
    offset=0
    vertex(paint,c,x0,y0)
  }
  function flags(goal,d,turn,t){
    const stop=turn==='stop',finish=turn==='finish'
    const bend=turn==='left'||turn==='right'
    const pulse=.5+.5*Math.sin(t*5)
    const edge=stop?amber:yellow
    const accent=tint.copy(edge).lerp(white,.34*pulse)
    // Keep the turn exit clear instead of putting a board on the driving line.
    frame(bend?{x:goal.x+4.4*d.x,z:goal.z+4.4*d.z}:goal,d,.08,true)
    for(const side of [-1,1]){
      const x=(stop?4.85:bend?6:6.8)*side
      offset=.03
      rect(glow,edge,x-.89,.5,1.78,3.93)
      offset=0
      rect(paint,navy,x-.12,0,.24,2.35)
      rect(paint,navy,x-.47,0,.94,.19)
      quad(paint,accent,x-.72,1.2,x+.72,1.2,x+.72,4.12+side*.24,x-.72,4.12-side*.24)
      edgeFace(x-.72,1.2,x-.72,4.12-side*.24,navy)
      edgeFace(x+.72,1.2,x+.72,4.12+side*.24,navy)
      edgeFace(x-.72,4.12-side*.24,x+.72,4.12+side*.24,amber)
      edgeFace(x-.72,1.2,x+.72,1.2,navy)
      offset=.18
      quad(paint,navy,x-.72,1.2,x+.72,1.2,x+.72,4.12+side*.24,x-.72,4.12-side*.24)
      offset=-.012
      quad(paint,navy,x-.62,1.43,x+.62,1.43,x+.62,3.91+side*.24,x-.62,3.91-side*.24)
      rect(paint,accent,x-.055,.18,.11,1.1)
      offset=-.028
      if(finish){
        for(let i=0;i<4;i++)for(let j=0;j<7;j++)if((i+j)%2===0)
          rect(paint,white,x-.58+.29*i,1.59+.3*j,.29,.3)
      }else if(stop){
        // A parking 'P' and two amber braking stripes.
        rect(paint,white,x-.4,2.24,.19,1.2)
        rect(paint,white,x-.4,3.25,.78,.19)
        rect(paint,white,x+.214,2.74,.19,.59)
        rect(paint,white,x-.4,2.64,.8,.19)
        for(let i=0;i<2;i++)rect(paint,i?accent:red,x-.48,1.65+i*.25,.96,.13)
      }else if(bend){
        const sign=turn==='left'?-1:1
        const a=x+sign*(-.46+pulse*.14),b=a+sign*.58
        for(const s of [-1,1])
          quad(paint,accent,a,2.65+s*.94,a+.28*sign,2.65+s*.94,b+.28*sign,2.65,b,2.65)
      }else{
        for(let i=0;i<3;i++){
          const y=1.76+i*.58+pulse*.13
          for(const s of [-1,1])
            quad(paint,i===1?white:accent,x+s*.47,y,x+s*.47,y+.26,x,y+.64,x,y+.38)
        }
      }
    }
  }
  // Unlike a checkpoint, the kerb is fixed to the street. Never swing the
  // bay or its painted direction around when the driver reverses back in.
  function parking(goal,player,seconds){
    const d={x:Math.sin(goal.heading),z:-Math.cos(goal.heading)}
    const approach=(goal.x-player.x)*d.x+(goal.z-player.z)*d.z
    const fill=Math.min(1,seconds/.6)
    const c=fill>0?mint:yellow
    frame(goal,d,.069)
    for(const side of [-1,1]){
      const x=side*1.77
      rect(glow,c,x-.17,-4,.34,8)
      rect(paint,c,x-.08,-4,.16,8)
      const start=side<0?-1.69:.98
      rect(paint,c,start,-4,.71,.17)
      rect(paint,c,start,3.83,.71,.17)
      if(fill>0)rect(paint,ice,x-side*.21-.07,-4,.14,8*fill)
    }
    if(fill>0){
      for(let i=0;i<6;i++)rect(paint,i<fill*6?ice:navy,-.89+.30*i,-4,.27,.17)
    }else{
      for(const side of [-1,1]){
        const x=side*.65
        quad(paint,c,x,2.35,x,2.62,0,3.19,0,2.92)
      }
    }
    // One plate on the pavement, not a pair flanking the driving line.
    // Fade over the approach and remove the entire upright at eight metres.
    if(approach<=8)return
    sign.mat.opacity=.98*T.MathUtils.smoothstep(approach,8,21)
    frame(goal,d,.085,true)
    offset=3.3
    const x=2.55
    rect(sign,navy,x-.07,0,.14,1.57)
    rect(sign,amber,x-.72,1.56,1.44,1.92)
    rect(sign,navy,x-.62,1.66,1.24,1.72)
    rect(sign,white,x-.37,1.99,.19,1.14)
    rect(sign,white,x-.18,2.94,.56,.19)
    rect(sign,white,x+.19,2.61,.19,.33)
    rect(sign,white,x-.18,2.42,.56,.19)
  }
  // Before the turn, preview the full loop. Once the driver commits,
  // anchor to the actual entry lane and only show the remaining arc.
  function uturn(goal,player,ride,t){
    const {arc,armed,yielding}=ride
    const sign=arc?.sign??Math.cos(goal.heading)
    const exit=stops[ride.stage].x
    const x=arc?.x??(armed&&(player.x-exit)*sign>=6?player.x:goal.x)
    const z=arc?.z??goal.z,r=arc?.radius??(x-exit)*sign*.5
    const accent=yielding?red:armed||arc?mint:yellow
    const n=r>6?6:4
    for(let i=0;i<=n;i++){
      const angle=i*Math.PI/n
      if(arc&&angle<arc.angle)continue
      const c=Math.cos(angle),s=Math.sin(angle)
      const p={x:x+sign*r*(c-1),z:z-sign*r*s}
      arrow(p,{x:-sign*s,z:-sign*c},.92,accent,(.5+.5*Math.cos(i*1.27-t*5))**2)
    }
    for(const y of [6,13])arrow({x:exit,z:z+sign*y},{x:0,z:sign},.9,mint,.26)
  }
  let previous=null,heading=null
  return function update(model,t=0){
    const {goal,player,path}=model
    if(!goal||model.framing){
      previous=null
      paint.flush();glow.flush();sign.flush();return
    }
    const turn=goal.kind==='stop'?'stop':model.turn
    const turning=turn==='left'||turn==='right',stop=turn==='stop',photo=goal.kind==='photo'
    const curb=stop&&goal.curb
    const {sample,length}=approach(player,path,goal)
    const drive=player.driving
    const speed=drive?Math.abs(model.car?.speed??player.speed??0):0
    const warn=(stop||turning)?Math.max(stop?33:26,8+speed*.45+speed*speed/46):0
    const step=drive?8:4
    const keep=drive?4:1.8
    const first=drive?(turning&&!goal.uturn?13:stop?10:7):3
    const end=Math.min(length-keep,drive?98:40)
    const start=first+Math.max(0,Math.ceil((length-end-first)/step))*step
    for(let s=start;!model.encore?.arc&&s<=length-keep;s+=step){
      const p=sample(s)
      if(photo&&drive&&!onRoad(p))continue
      const d=direction(sample(s+1.7),sample(s-1.7))
      const pulse=(.5+.5*Math.cos(s*.185+t*4.4))**3
      const c=stop&&s<22?red:s<warn?amber:mint
      arrow(p,d,drive?1.08:.55,c,pulse)
    }
    if(drive&&!photo&&turn&&length<215){
      if(goal!==previous||!heading||length>8){
        const d=direction(sample(Math.min(14,length)),goal)
        if(Math.abs(d.x)>.9)heading={x:Math.sign(d.x),z:0}
        else if(Math.abs(d.z)>.9)heading={x:0,z:Math.sign(d.z)}
        else heading=length>.3?d:{x:Math.sin(player.heading||0),z:-Math.cos(player.heading||0)}
      }
      const d=heading
      if(goal.uturn){
        uturn(goal,player,model.encore,t)
      }else if(turning){
        // Round the corner inside the existing eight-metre checkpoint.
        const r=right(d),sign=turn==='left'?-1:1
        const exit={x:r.x*sign,z:r.z*sign}
        const curve=u=>({x:goal.x+9*(exit.x*u*u-d.x*(1-u)**2),
          z:goal.z+9*(exit.z*u*u-d.z*(1-u)**2)})
        for(let i=0;i<=4;i++){
          const u=i/4
          arrow(curve(u),direction(curve(u-.01),curve(u+.01)),1.03,yellow,
            (.5+.5*Math.cos(i*1.26-t*5))**2)
        }
        for(const s of [16,24,32])
          arrow({x:goal.x+s*exit.x,z:goal.z+s*exit.z},exit,.99,mint,.12)
      }else if(curb){
        parking(goal,player,model.encore?.park??0)
      }else if(stop){
        frame(goal,d,.068)
        for(const s of [-8,-6.8,-5.6]){
          rect(paint,s===-8?amber:red,-1.84,s,3.68,.48)
        }
        for(const side of [-1,1]){
          rect(paint,yellow,side*2.1-.09,-3.4,.18,6.8)
          rect(paint,yellow,side*2.1-(side<0?.09:.92),3.2,1.01,.2)
        }
      }else if(turn==='finish'){
        frame(goal,d,.064)
        for(let i=0;i<14;i++)for(let j=0;j<3;j++)
          rect(paint,(i+j)%2?white:navy,(i-7)*.74,(j-1.5)*.74,.74,.74)
      }
      if(!curb&&!goal.uturn)flags(goal,d,turn,t)
    }
    previous=goal
    paint.flush();glow.flush();sign.flush()
  }
}
