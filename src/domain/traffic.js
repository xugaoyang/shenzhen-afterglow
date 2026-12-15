// Traffic runs on the simulation clock. Route coordinates and stride phases
// remain valid even when a camera, the renderer or the whole street is absent.
import {trafficSignal,clamp,delta} from './game.js';

const {PI, sin, cos, min, max, abs, hypot} = Math;

// A pull-out next to Pengcheng Mart. The west lane's centre is at -6.75;
// the taxi fits beside it, with the driver's door opening onto the pavement.
export const streetTaxi=Object.freeze({x:-8.93,z:111,heading:0});

// A loop starts along its eastern edge. Integrate by arc length so that turning
// a corner doesn't change the vehicle's linear speed. Reverse for clockwise.
function circuit(left,right,top,bottom,r,reverse=false) {
  const lengths=[bottom-top-2*r,right-left-2*r], bend=r*PI/2;
  const length=2*(lengths[0]+lengths[1])+4*bend;
  const sx=[right,right-r,left,left+r],sz=[bottom-r,top,top+r,bottom];
  function sample(obj,s){
    let d=((reverse?-s:s)%length+length)%length;
    for(let i=0;i<4;i++){
      const straight=lengths[i%2];
      if(d>straight+bend && i<3){d-=straight+bend;continue;}
      const a=-i*PI/2, arc=max(0,d-straight)/r;
      const along=min(d,straight)+r*sin(arc), out=r*(1-cos(arc));
      obj.x=sx[i]+along*sin(a)-out*cos(a);
      obj.z=sz[i]-along*cos(a)-out*sin(a);
      obj.heading=a-arc+(reverse?PI:0);
      return;
    }
  }
  // Project onto each straight. The corner arcs are short enough to
  // approach via their ends. This avoids scanning kilometres of pavement.
  function joins(p,candidates){
    const along=[sz[0]-p.z,sx[1]-p.x,p.z-sz[2],p.x-sx[3]];
    let s=0;
    for(let i=0;i<4;i++){
      const d=lengths[i%2],near=clamp(along[i],0,d);
      const gap=i%2?abs(p.z-sz[i]):abs(p.x-sx[i]);
      if(hypot(gap,near-along[i])<32){
        for(const off of [0,2,-2,5,-5]){
          const arc=s+clamp(near+off,0,d);
          const item={s:reverse?length-arc:arc};
          sample(item,item.s);
          item.distance=hypot(item.x-p.x,item.z-p.z);
          candidates.push(item);
        }
      }
      s+=d+bend;
    }
  }
  return {sample,length,joins};
}

function fleet() {
  const vehicles=[];
  function route(left,right,top,bottom,lane,r,speed,specs,crossLane=lane){
    const road=circuit(left-lane,right+lane,top-crossLane,bottom+crossLane,r,lane<0);
    specs.forEach(([s,style,paint])=>{
      const bus=style==='bus';
      const v={road,s:(s+road.length)%road.length,cruise:speed,speed,style,paint,
        length:bus?8.86:4.47,width:bus?2.51:1.896};
      road.sample(v,v.s);
      vehicles.push(v);
    });
  }
  const taxi=0x17ae9d, bus=0x118996, grey=0x8493a6, ivory=0xf6eee9, red=0xbf3946, azure=0x3773ad, navy=0x25375d;
  // Concentric routes never cross. Leave the middle lane of the coastal
  // boulevard free for the first sprint, with passing traffic on either side.
  route(-360,0,-300,300,6.75,15,11.2,[
    [185,'taxi',taxi],[383,'suv',ivory],[699,'car',navy],
    [1004,'suv',red],[1426,'taxi',taxi],[1743,'car',grey]
  ]);
  route(-360,0,-300,300,-2.85,9,10.2,[
    [-224,'car',azure],[-452,'bus',bus],[115,'taxi',taxi],
    [395,'car',red],[860,'car',grey],[1200,'suv',ivory]
  ]);
  route(-360,0,-180,180,-6.75,5,8.9,[
    [-39,'suv',ivory],[-364,'car',grey],[205,'taxi',taxi],[531,'suv',navy],[892,'car',red]
  ],-2.85);
  route(-240,-120,-180,180,-2.85,8,10.2,[
    [-84,'taxi',taxi],[166,'car',ivory],[475,'bus',bus],[652,'car',azure]
  ],-6.75);
  route(-240,-120,-60,60,-6.75,5,8.3,[
    [25,'suv',red],[163,'car',ivory],[324,'taxi',taxi]
  ]);
  Object.assign(vehicles[4],streetTaxi,{rank:true,speed:0,target:0});
  return vehicles;
}

// Projections on both vehicles' local axes, including the swept corner of a bus.
function conflict(a,b,pad=0) {
  const dx=b.x-a.x, dz=b.z-a.z;
  const h=a.heading, k=b.heading||0;
  const u=abs(cos(h-k)), v=abs(sin(h-k));
  const sx=sin(h), cx=cos(h), sy=sin(k), cy=cos(k);
  const aw=a.width*.5, al=a.length*.5, bw=b.width*.5, bl=b.length*.5;
  return abs(dx*cx+dz*sx)<aw+bw*u+bl*v+pad &&
    abs(dx*sx-dz*cx)<al+bl*u+bw*v+pad &&
    abs(dx*cy+dz*sy)<bw+aw*u+al*v+pad &&
    abs(dx*sy-dz*cy)<bl+al*u+aw*v+pad;
}

function vehicleAt(p){
  return {x:p.x,z:p.z,heading:p.heading||0,width:2.04,length:4.68};
}

// Secure a short stretch at a mission start, including the run-up needed to
// brake. Reassign only conflicting vehicles to open gaps on their own loops.
function reserve(vehicles,pos){
  const spawn=vehicleAt(pos), probe={};
  for(const v of vehicles){
    if(v.rank||v.claimed||v.boarding||hypot(v.x-pos.x,v.z-pos.z)>27)continue;
    const road=v.road;
    probe.width=v.width;probe.length=v.length;
    let occupied=false;
    for(let d=-4; d<=17; d+=1){
      road.sample(probe,v.s+d);
      if(conflict(probe,spawn,.85)){occupied=true;break;}
    }
    if(!occupied)continue;
    for(let jump=45;jump<road.length;jump+=9){
      const s=(v.s+jump)%road.length;
      road.sample(probe,s);
      if(hypot(probe.x-pos.x,probe.z-pos.z)<30)continue;
      if(vehicles.some(b=>b!==v && !b.claimed && (b.road===road&&!b.rank ?
        min(abs(b.s-s),road.length-abs(b.s-s))<24 : conflict(probe,b,.28))))continue;
      v.s=s; v.speed=v.cruise; v.target=v.cruise;
      road.sample(v,s);
      break;
    }
  }
}

// The white stop lines are 16.4 m from the centre. Test the front bumper
// while still on the approach. Once past it, finish the turn even if the
// lights change or the outgoing lane happens to face another red signal.
function signalRoom(v,t,stoppedAhead){
  const x=120*Math.round(v.x/120)||0;
  const z=120*Math.round((v.z+60)/120)-60;
  const dx=sin(v.heading),dz=-cos(v.heading);
  const vertical=abs(dz)>abs(dx);
  const ahead=vertical?(z-v.z)*Math.sign(dz):(x-v.x)*Math.sign(dx);
  const gap=ahead-16.75-v.length/2;
  if(gap<-.001 || gap>22)return Infinity;
  const signal=trafficSignal(x,z,t,vertical?'z':'x');
  // A late amber is safer to clear than an abrupt stop. Keep the junction
  // open if the tail of a stationary queue is still blocking the exit.
  if(signal==='red'||(signal==='amber'&&gap>=v.speed*v.speed/13-.001)||
     stoppedAhead<gap+32+v.length)return max(0,gap);
  return Infinity;
}

function trafficStep(vehicles,dt,t,car,player,guest,people){
  const probe={}, stops=[vehicleAt(car)];
  if(!player.driving){
    stops.push({x:player.x,z:player.z,width:.78,length:.78});
  }
  // Keep nearby lanes clear for the entire exchange, including the moment
  // when both people are outside. The selected vehicle remains in its queue.
  for(const v of vehicles)if(v.boarding){
    stops.push({x:v.x-1.94*cos(v.heading),z:v.z-1.94*sin(v.heading),
      heading:v.heading,width:1.96,length:3.25});
  }else if(v.onFoot){
    stops.push({x:v.onFoot.x,z:v.onFoot.z,width:.78,length:.78});
  }
  for(const p of people)if(p.engaged||p.resumeOffset){
    stops.push({x:p.x,z:p.z,width:.8,length:.8});
  }
  // Reserve the walking path from the pavement as the car pulls in. Extend
  // this protection from the door to the far curb when the passenger exits.
  if(guest && guest.phase!=='riding'&&!(guest.curbside&&guest.phase==='waiting')){
    if(guest.phase==='leaving'){
      const h=guest.heading, d=8*(1-(guest.progress||0));
      stops.push({x:guest.x+sin(h)*d,z:guest.z-cos(h)*d,heading:h,width:2.25,length:2*d+1});
    } else {
      const x=car.x-guest.x,z=car.z-guest.z;
      if(guest.phase==='boarding'||(abs(car.speed)<11 && hypot(x,z)<23)){
        stops.push({x:guest.x+x/2,z:guest.z+z/2,heading:Math.atan2(x,-z),width:2.25,length:hypot(x,z)+1});
      }
    }
  }
  for(const v of vehicles){
    if(v.rank||v.claimed||v.boarding)continue;
    // A stopped driver waits for a pedestrian at their door. A walk past
    // a moving car never arrests its motion. Buses are not selectable.
    if(!player.driving && v.style!=='bus' && v.speed<.45 &&
       hypot(player.x-v.x,player.z-v.z)<3.6 &&
       (player.x-v.x)*cos(v.heading)+(player.z-v.z)*sin(v.heading)<-.98){
      v.target=0;v.clearance=0;continue;
    }
    let room=40,stoppedAhead=Infinity;
    for(const b of vehicles){
      if(v===b||b.claimed||b.rank||v.road!==b.road)continue;
      const gap=(b.s-v.s+v.road.length)%v.road.length;
      const space=gap-(v.length+b.length)*.5-2;
      room=min(room,space);
      if(b.speed<.8)stoppedAhead=min(stoppedAhead,space);
    }
    probe.width=v.width;probe.length=v.length;
    for(const b of stops){
      const parked=b===stops[0] && abs(car.speed)<1.5;
      // Look through the entire intersection for a car parked across its
      // exit. A normal braking-distance probe sees that blockage too late.
      const reach=parked?62:22;
      if(abs(b.x-v.x)>reach+20 || abs(b.z-v.z)>reach+20)continue;
      // If already inside a newly requested pedestrian crossing, clear it
      // rather than stopping in its centre. The car itself stays protected.
      if(b.length>5 && conflict(v,b))continue;
      // A car nosing up to the rear bumper overlaps our safety margin.
      // Keep checking the future lane, but allow driving out of that margin.
      let separating=b===stops[0]&&(b.x-v.x)*sin(v.heading)-(b.z-v.z)*cos(v.heading)<0&&conflict(v,b,.28)
      const gap=b===stops[0] ? (abs(car.speed)<3 ? 2.7 : 1.68) : 1.9;
      for(let d=.2;d<(parked?reach:min(room+gap,reach));d+=.8){
        v.road.sample(probe,v.s+d);
        if(separating){
          if(conflict(probe,b,.28))continue
          separating=false
        }
        if(conflict(probe,b,.28)){
          if(parked)stoppedAhead=min(stoppedAhead,d-gap);
          room=min(room,d-gap);break;
        }
      }
    }
    v.clearance=max(0,min(room,signalRoom(v,t,stoppedAhead)));
    v.target=min(v.cruise,Math.sqrt(9*v.clearance));
  }
  for(const v of vehicles){
    if(v.rank||v.claimed||v.boarding)continue;
    v.speed=max(0,min(v.speed+dt*3.3,max(v.target,v.speed-dt*10)));
    // The hard cap also handles a player braking suddenly on a slow frame.
    if(dt>0)v.speed=min(v.speed,v.clearance/dt);
    v.s=(v.s+v.speed*dt)%v.road.length;
    v.road.sample(v,v.s);
  }
}

// Regular pedestrians and drivers leaving their vehicles use the same
// pavements. Only the arc-length cursor belongs to an individual walker.
const sidewalks=[];
{
  const stroll=(path,count,seed)=>sidewalks.push([path,count,seed]);
  for(let j=0;j<5;j++) for(let i=0;i<3;i++){
    const x=-360+i*120,z=-300+j*120;
    stroll(circuit(x+13.21,x+106.79,z+13.21,z+106.79,1.05),i===2?8:4,i*23+j);
  }
  stroll(circuit(26.61,30.16,-293,294,1.62),35,12);
  stroll(circuit(12.74,14.08,-287,291,.65,true),31,7);
}

// On handover, consider the nearest entry points first. Try a little
// farther along the pavement when a parked vehicle blocks the direct path.
export function joinSidewalk(p,accessible){
  const options=[];
  for(const [route] of sidewalks){
    const start=options.length;
    route.joins(p,options);
    for(let i=start;i<options.length;i++)options[i].route=route;
  }
  options.sort((a,b)=>a.distance-b.distance);
  return options.find(accessible)||null;
}

function crowd() {
  const people=[];
  function stroll(route,count,seed){
    const base=people.length;
    for(let i=0;i<count;i++){
      const a=(i+seed)*1.39;
      people.push({route,s:route.length*(i+.33+.18*sin(a))/count,next:base+(i+1)%count,
        height:.985+.069*cos(a),width:1+.082*sin(a*.75),style:(people.length*7+seed)%4,
        runner:seed===12&&i%5===0,rest:seed===12&&i%5===2,
        speed:seed===12&&i%5===0?3.15:1.17+.12*cos(a*2),phase:seed+i*.9});
    }
  }
  for(const [route,count,seed] of sidewalks)stroll(route,count,seed);
  return people;
}

export function createTraffic(){
  const vehicles=fleet(), people=crowd();
  const gait={player:0,guest:0};
  for(const p of people){
    p.route.sample(p,p.s);
    p.stride=p.speed;
  }

  function advance(dt,t,car,player,guest=null){
    if(!(dt>0))return;
    trafficStep(vehicles,dt,t,car,player,guest,people);
    const viewer=player.driving?car:player;
    const onFoot=guest&&guest.phase!=='riding';
    if(!player.driving)gait.player+=dt*min(17,abs(player.speed||0)*4.27);
    if(onFoot)gait.guest+=dt*min(17,abs(guest.speed||0)*4.27);
    const tangent={};
    for(const p of people){
      if(p.engaged)continue;
      if(p.waiting){p.stride=0;p.heading=p.waitingHeading??p.heading;continue;}
      // Hold the route coordinate until an interrupted walker has covered
      // the actual distance back to the pavement. Never warp to the circuit.
      if(p.resumeOffset){
        const d=p.resumeOffset,r=hypot(d.x,d.z),travel=min(r,dt*1.8);
        if(r>1e-5){
          const toRoute=Math.atan2(-d.x,d.z);
          p.heading+=clamp(delta(toRoute,p.heading),-9*dt,9*dt);
          p.x-=d.x*travel/r;p.z-=d.z*travel/r;
          d.x*=1-travel/r;d.z*=1-travel/r;
          p.stride=travel/dt;p.phase+=travel*4.27;
        }
        if(r<=travel+1e-5){
          p.resumeOffset=null;
          p.route.sample(tangent,p.s);
          p.reorient=tangent.heading;
        }
        continue;
      }
      if(p.reorient!==undefined){
        const turn=delta(p.reorient,p.heading);
        p.heading+=clamp(turn,-7*dt,7*dt);
        p.stride=0;
        if(abs(turn)>7*dt)continue;
        p.reorient=undefined;
      }
      const gap=(people[p.next].s-p.s+p.route.length)%p.route.length;
      const blocked=hypot(p.x-viewer.x,p.z-viewer.z)<1.15 ||
        hypot(p.x-car.x,p.z-car.z)<3 ||
        (onFoot && hypot(p.x-guest.x,p.z-guest.z)<1.03);
      // A few walkers pause toward the water. Keep route heading separate
      // from their upper-body pose so walkers behind them slow naturally.
      const chance=p.rest&&p.x>29?Math.max(0,sin(t*.58+p.height*150)-.66):0
      p.watch=min(1,chance*5)
      p.stride=blocked?0:min(p.speed*(1-p.watch),max(0,gap-.96));
      p.s=(p.s+dt*p.stride)%p.route.length;
      p.phase+=dt*p.stride*4.27;
      p.route.sample(p,p.s);
    }
  }
  return {vehicles,people,gait,advance,reserveSpawn:pos=>reserve(vehicles,pos)};
}
