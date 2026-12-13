import * as THREE from 'three';
import {trafficSignal} from './game.js';
import {coats,figure} from './citizens.js';
export {figure};

// The traffic fleet and pedestrians share a few small, vertex-painted meshes.
// Coordinates within each model: +y up, nose toward -z, wheel contact at y=0.
const PI = Math.PI, { sin, cos, min, max, abs, hypot } = Math;
const trim = 0x192438, glass = 0x233b55, sky = 0x537c92, chrome = 0xb4c5cd;
const matte = new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide });
const clothing=matte.clone();
clothing.userData.smoothCPU=true;
const shine = new THREE.MeshPhongMaterial({ vertexColors:true, side:THREE.DoubleSide, shininess:42, specular:0x4b4956 });
const glow = new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.DoubleSide });
const color = new THREE.Color();
const transform = new THREE.Object3D();
const boxGeo = new THREE.BoxGeometry();
const frontGeo = new THREE.PlaneGeometry();

class Parts {
  positions = []; colors = []; uv = [];
  triangle(a,b,c,paint) {
    this.positions.push(...a,...b,...c);
    color.setHex(paint);
    for (let i=0; i<3; i++) this.colors.push(color.r,color.g,color.b);
  }
  quad(a,b,c,d,paint) {
    this.triangle(a,b,c,paint); this.triangle(a,c,d,paint);
  }
  add(geo,paint,x,y,z,w,h,d,ax=0,ay=0,az=0) {
    transform.position.set(x,y,z); transform.rotation.set(ax,ay,az);
    transform.scale.set(w,h,d); transform.updateMatrix();
    const {position} = geo.attributes, vec = new THREE.Vector3();
    color.setHex(paint);
    for(let i=0; i<geo.index.count; i++){
      vec.fromBufferAttribute(position,geo.index.getX(i)).applyMatrix4(transform.matrix);
      this.positions.push(vec.x,vec.y,vec.z);
      this.colors.push(color.r,color.g,color.b);
    }
  }
  box(...args) { this.add(boxGeo,...args); }
  // Each loft is a stack of rounded cross sections [y, width, depth, z, x].
  loft(paint,rings,n=10,exponent=.66) {
    const pow = v=>Math.sign(v)*Math.pow(abs(v),exponent);
    this.shell(rings.map(([y,w,d,z=0,x=0])=>
      Array.from({length:n},(_,i)=>{
        const a=2*PI*(i+.5)/n;
        return [x+w/2*pow(cos(a)), y, z+d/2*pow(sin(a))];
      })
    ),paint);
  }
  shell(rings,paint) {
    const n=rings[0].length, first=rings[0], last=rings.at(-1);
    for (let j=1; j<rings.length; j++) {
      const a=rings[j-1], b=rings[j];
      for(let i=0;i<n;i++) {
        const k=(i+1)%n;
        this.quad(a[i],a[k],b[k],b[i],paint);
      }
    }
    for(let i=2; i<n; i++) {
      this.triangle(first[0],first[i],first[i-1],paint);
      this.triangle(last[0],last[i-1],last[i],paint);
    }
  }
  label(y0,y1,x,y,z,w,h,ay=0) {
    this.add(frontGeo,0xffffff,x,y,z,w,h,1,0,ay);
    for(let i=0; i<6; i++){
      const a=frontGeo.index.getX(i),uv=frontGeo.attributes.uv;
      this.uv.push(uv.getX(a),1-(y1-uv.getY(a)*(y1-y0))/512);
    }
  }
  finish() {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    if(this.uv.length) g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    g.computeVertexNormals();
    return g;
  }
}

function lettering() {
  if (typeof document==='undefined') return glow;
  const c=document.createElement('canvas'); c.width=c.height=512;
  const g=c.getContext('2d');
  const line=(y,h,bg,fg,txt,size)=>{
    g.fillStyle=bg; g.fillRect(0,y,c.width,h);
    g.textAlign='center'; g.textBaseline='middle';
    g.font='bold '+size+'px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillStyle=fg; g.fillText(txt,256,y+h*.525,491);
  };
  line(0,128,'#1853b7','#fffcf3','粤B·37K86',103);
  line(128,96,'#132232','#ffbe52','湾区线  深圳湾公园',55);
  line(224,96,'#e7fff4','#006764','出 租   TAXI',72);
  line(320,90,'#087985','#ffffff','深 圳 公 交',72);
  line(410,102,'#142e46','#e9fffc','湾 区 快 线',72);
  const texture=new THREE.CanvasTexture(c);
  texture.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map:texture});
}

const cylinders=new THREE.CylinderGeometry(1,1,1,12);
function wheels(parts,width,axles,radius=.335) {
  for (const s of [-1,1]) for (const z of axles) {
    const disk=(paint,x,r,d)=>parts.add(cylinders,paint,s*x,radius,z,r,d,r,0,0,PI/2);
    disk(0x151c26,width-.09,radius,.214);
    disk(0x7b8694,width+.02,radius*.68,.02);
    disk(0x253448,width+.034,radius*.56,.012);
    for(let i=0;i<3;i++) parts.box(chrome,s*(width+.044),radius,z,.012,radius*1.18,radius*.116,i*PI/3);
  }
}

function motor(style) {
  const paint=new Parts(), body=new Parts(), lights=new Parts(), signs=new Parts();
  const layers=[ [paint,shine], [body,matte], [lights,glow], [signs,null] ];
  if(style==='bus'){
    paint.box(0xffffff,0,1.5,0,2.47,2.43,8.76);
    body.box(0xd7e9e9,0,2.59,0,2.49,.43,8.83);
    body.box(0xd8e5e9,0,2.9,0,1.8,.22,4.5);
    body.box(0x122b46,0,1.84,0,2.5,1.17,8.81);
    body.box(glass,0,1.7,-4.41,2.34,1.25,.025);
    body.box(0x249795,0,.34,0,2.46,.19,8.85);
    body.box(0xf1f5e2,0,1.13,0,2.49,.13,8.79);
    body.box(trim,0,.76,4.39,2.3,.43,.09);
    for (const s of [-1,1]) {
      for(let i=0;i<8;i++) {
        body.box(i%3?glass:0x365572,s*1.254,1.85,i*1.05-3.675,.015,.975,.994);
        body.box(0x496481,s*1.264,2.179,i*1.05-3.675,.014,.24,.994);
      }
      body.box(trim,s*1.352,1.98,-4.215,.225,.413,.16);
      lights.box(0xffefd6,s*.872,.725,-4.422,.455,.14,.05);
      lights.box(0xff4840,s*1.09,.82,4.44,.164,.51,.049);
      signs.label(323,407,s*1.244,.803,0,2.37,.395,s*PI/2);
      signs.label(130,222,0,2.56,s*4.428,2.06,.364,s<0? PI:0);
      signs.label(2,126,0,.545,s*4.441,.615,.145,s<0? PI:0);
    }
    for(const z of [-3.51, 1.585]){
      for (const s of [-1,1]) {
        body.box(trim,1.271,1.35,z+s*.286,.018,1.94,.557);
        body.box(0x385270,1.284,1.38,z+s*.286,.014,1.79,.456);
      }
    }
    for(let h=.687;h<1;h+=.065) body.box(0x65788c,0,h,4.442,1.7,.016,.012);
    wheels(body,1.221,[-2.414,2.522],.445);
    return layers;
  }
  const suv=style==='suv', taxi=style==='taxi', w=suv ? .93 : .891, y=suv?1.067:.925;
  // Belt line, bonnet and trunk, with a dark lower sill.
  paint.shell([[-2.197,.94,y-.116],[-1.92,1,y-.04],[-1.19,1,y],[1.406,1,y+.04],[1.96,.99,y+.04],[2.197,.944,y-.045]]
    .map(([z,ratio,h])=>{
      const r=ratio*w;
      return [[-r*.93,.255,z],[-r,.373,z],[-r,h-.174,z],[-r*.877,h-.049,z],[-r*.62,h,z],
        [r*.62,h,z],[r*.877,h-.049,z],[r,h-.174,z],[r,.373,z],[r*.93,.255,z]];
    }),0xffffff);
  const roof=y+(suv ? .591 : .507), back=suv?1.615:1.052, slope=suv?1.923:1.748;
  body.shell([[-1.192,.826,y-.04],[-.41,.681,roof], [back,.675,roof], [slope,.82,y]]
    .map(([z,r,h])=>[[-.817,y-.09,z],[-r,h,z],[r,h,z],[.817,y-.09,z]]),glass);
  paint.box(0xffffff,0,roof+.008,(back-.41)/2,1.37,.065,back+.44);
  for(const s of [-1,1]) {
    const x=s*w;
    body.box(trim,x*.976,.273,0,.054,.102,3.876);
    body.box(trim,x*1.083,y+.03,-.792,.239,.125,.195);
    paint.box(0xffffff,x*1.095,y+.061,-.807,.238,.061,.164);
    paint.quad([s*.834,y,-1.226],[s*.69,roof+.036,-.436],[s*.69,roof+.036,-.319],[s*.831,y,-1.109],0xffffff);
    paint.quad([s*.688,roof+.041,back-.116],[s*.696,roof+.025,back+.049],[s*.858,y,slope+.131],[s*.837,y,slope-.13],0xffffff);
    body.quad([s*.823,y,.28],[s*.697,roof,.28],[s*.697,roof,.189],[s*.823,y,.189],trim);
    body.quad([s*.717,roof-.071,-.425],[s*.717,roof-.071,back],[s*.698,roof,back],[s*.698,roof,-.425],sky);
    for(const z of [-.052,1.032]) body.box(chrome,x*.997,y-.189,z,.025,.037,.17);
    if(suv) body.box(trim,x*.615,roof+.058,.508,.068,.058,1.847);
    lights.box(0xfffbec,s*.562,y-.265,-2.201,.47,.128,.024);
    lights.box(0xff433f,s*.575,y-.206,2.207,.487,.13,.022);
    lights.box(0xffb447,s*.769,y-.289,-2.214,.066,.082,.024);
    signs.label(2,126,0,y-.431,s*2.236,.476,.116,s<0?PI:0);
  }
  body.quad([-.531,roof,-.419],[.65,roof,-.419],[.81,y,-1.154],[.244,y,-1.154],0x395570);
  body.box(trim,0,y-.314,-2.21,.69,.233,.047);
  body.box(trim,0,.382,-2.209,1.35,.094,.036);
  body.box(trim,0,.304,2.2,1.57,.137,.049);
  body.box(chrome,0,y-.205,2.2,.686,.039,.034);
  if(taxi) {
    body.box(0xccefe3,0,roof+.136,.15,.638,.196,.226);
    for(const s of [-1,1]){
      signs.label(226,318,0,roof+.136,.15+s*.115,.621,.161,s===1?0:PI);
      body.box(0xeff8ec,w*s,.606,0,.016,.27,2.131);
      body.box(0x173c5b,w*s,.74,0,.023,.049,2.229);
    }
  }
  wheels(body,w,[-1.39,1.372],suv ? .374 : .335);
  return layers;
}

function runner(scene,style=0) {
  const fan=style===5,street=!fan&&style!==0;
  const [body,face,thigh,calf,sleeve,wrist]=figure(style,true,street);
  const root=new THREE.Group(); scene.add(root);
  root.visible=false;
  root.name=fan?'Encore • guest':street?'Pedestrian':'Player';
  function joint(parent,geo,x,y,z){
    const m = new THREE.Mesh(geo,clothing); m.position.set(x,y,z); parent.add(m);
    return m;
  }
  const torso=joint(root,body,0,.863,0), head=joint(torso,face,0,.555,-.03);
  const limbs=[-1,1].map(s=>{
    const hip=joint(root,thigh,s*.094,.863,0), shoulder=joint(torso,sleeve,s*.211,.434,-.014);
    shoulder.rotation.z=s*.108;
    return {s,hip,knee:joint(hip,calf,0,-.397,0),shoulder,elbow:joint(shoulder,s>0?wrist.userData.opposite:wrist,0,-.274,0)};
  });
  if(fan){
    root.scale.set(.91,.963,.94);
    // The light stick is actual unlit geometry for both renderers.
    const stick=new Parts();
    stick.box(0x663090,0,-.281,-.006,.069,.21,.069);
    stick.box(0xff498d,0,-.507,-.006,.089,.316,.089);
    stick.box(0xfff8dc,0,-.51,-.006,.047,.295,.094);
    for(let i=0;i<5;i++){
      const a=2*PI*i/5;
      const v=(theta,r)=>[sin(theta)*r,-.703-cos(theta)*r,-.006];
      stick.quad([0,-.703,-.006],v(a-.63,.078),v(a,.169),v(a+.63,.078),0xffcf39);
    }
    const wand=new THREE.Mesh(stick.finish(),glow);
    limbs[1].elbow.add(wand);
  }
  root.userData.limbs=limbs;
  let phase=0;
  root.userData.pose=(dt,t,p)=>{
    root.visible=!!p && (fan?p.phase!=='riding':!p.driving&&!p.firstPerson);
    if(!root.visible)return;
    root.position.set(p.x,0,p.z); root.rotation.y=-p.heading;
    const speed=abs(street?p.stride:p.speed||0),walk=min(speed/1.24,1),run=min(1,max(0,(speed-2)/4));
    if(street){
      phase=p.phase;
      root.scale.set(p.height*p.width,p.height,p.height);
    }else phase+=dt*min(17,speed*4.27);
    const pulse=sin(t*2.31+(street?p.width*11:0));
    const reach=sin(phase)*walk;
    let ground=0;
    torso.rotation.set(-.036-.163*run,-.134*reach,.018*pulse+.035*reach);
    head.rotation.set(.036+run*.09-.03*pulse,-torso.rotation.y+.113*sin(1.25*t+(street?p.width*27:0)),-torso.rotation.z*.74);
    for(const {s,hip,knee,shoulder,elbow} of limbs){
      const swing=reach*s,lift=max(0,s*cos(phase))*walk;
      hip.rotation.x=swing*(.414+.243*run)+.054+lift*.349+run*.18;
      hip.rotation.z=.024*s;
      knee.rotation.x=-.112-lift*(.659+run*.68);
      // Project heel and toe through both joint rotations. Use the support
      // foot to solve pelvis height so the sole stays clear of the paving.
      const thigh=hip.rotation.x,shin=thigh+knee.rotation.x;
      const foot=.47*cos(shin)+max(.065*sin(shin),-.178*sin(shin));
      ground=max(ground,.397*cos(thigh)+foot);
      shoulder.rotation.x=-swing*(.397+.265*run)-.135+.028*pulse;
      shoulder.rotation.z=s*(.098+.035*walk+.036*run);
      elbow.rotation.x=.268+walk*.29+run*.683+.139*max(0,-swing);
      elbow.rotation.z=-s*(.023+.119*run);
    }
    ground=max(.867-.022*run,ground)+.033*run*reach*reach;
    torso.position.y=ground+.004*pulse;
    for(const limb of limbs)limb.hip.position.y=ground;
    if(fan){
      const {shoulder,elbow}=limbs[1], progress=min(1,max(0,p.progress||0));
      const wave=p.phase==='waiting'?1:p.phase==='boarding'?max(0,1-progress*6):0;
      // Lower the light stick when walking, lift it again for a goodbye.
      const raise=p.phase==='leaving'?max(0,1-abs(progress-.64)*3):wave;
      shoulder.rotation.z=.22+raise*(1.95+.31*sin(t*6));
      shoulder.rotation.x*=1-raise;
      elbow.rotation.z=raise*(.68+.23*sin(t*6+.68));
      elbow.rotation.x=(1-raise)*(.97+walk*.27)+raise*.12;
      const duck=p.phase==='boarding'?max(0,(progress-.86)/.14):
        p.phase==='leaving'?max(0,1-progress*7):0;
      torso.rotation.x-=duck*.51;
      head.rotation.x+=duck*.15;
      torso.position.y-=duck*.169;
      for(const {hip,knee} of limbs){
        hip.position.y-=duck*.169;
        hip.rotation.x+=duck*.59;
        knee.rotation.x-=duck*1.12;
      }
    }
  };
  return root;
}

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
  return {sample,length};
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
    if(hypot(v.x-pos.x,v.z-pos.z)>27)continue;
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
      if(vehicles.some(b=>b!==v && (b.road===road ?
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

function trafficStep(vehicles,dt,t,car,player,guest){
  const probe={}, stops=[vehicleAt(car)];
  if(!player.driving){
    stops.push({x:player.x,z:player.z,width:.78,length:.78});
  }
  // Reserve the walking path from the pavement as the car pulls in. Extend
  // this protection from the door to the far curb when the passenger exits.
  if(guest && guest.phase!=='riding'){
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
    let room=40,stoppedAhead=Infinity;
    for(const b of vehicles){
      if(v===b||v.road!==b.road)continue;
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
      const gap=b===stops[0] ? (abs(car.speed)<3 ? 2.7 : 1.68) : 1.9;
      for(let d=.2;d<(parked?reach:min(room+gap,reach));d+=.8){
        v.road.sample(probe,v.s+d);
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
    v.speed=max(0,min(v.speed+dt*3.3,max(v.target,v.speed-dt*10)));
    // The hard cap also handles a player braking suddenly on a slow frame.
    if(dt>0)v.speed=min(v.speed,v.clearance/dt);
    v.s=(v.s+v.speed*dt)%v.road.length;
    v.road.sample(v,v.s);
  }
}

function crowd() {
  const people=[];
  function stroll(route,count,seed){
    const base=people.length;
    for(let i=0;i<count;i++){
      const a=(i+seed)*1.39;
      people.push({route,s:route.length*(i+.33+.18*sin(a))/count,next:base+(i+1)%count,
        height:.985+.069*cos(a),width:1+.082*sin(a*.75),style:(people.length*7+seed)%4,
        speed:1.17+.12*cos(a*2),phase:seed+i*.9});
    }
  }
  for(let j=0;j<5;j++) for(let i=0;i<3;i++){
    const x=-360+i*120,z=-300+j*120;
    stroll(circuit(x+13.21,x+106.79,z+13.21,z+106.79,1.05),i===2?8:4,i*23+j);
  }
  stroll(circuit(26.61,30.16,-293,294,1.62),35,12);
  stroll(circuit(12.74,14.08,-287,291,.65,true),31,7);
  return people;
}

function pavement(p){
  const dx=abs(p.x-min(0,max(-360,120*Math.round(p.x/120))));
  const dz=abs(p.z-min(300,max(-300,120*Math.round((p.z+60)/120)-60)));
  return (min(dx,dz)>9.5 || p.x>9.5 || p.x<-369.5 || abs(p.z)>309.5) ? .07 : 0;
}

export function buildLife(scene){
  const avatar=runner(scene), fan=runner(scene,5), vehicles=fleet(), people=crowd(), labels=lettering();
  // Recycle articulated bodies for nearby pedestrians. The two coarser
  // levels stay instanced, including on the software-rendered path.
  const nearby=[[],[],[],[]],used=[0,0,0,0];
  const resident=scene.getObjectByName('Street commissions');
  const batches=[];
  function batch(geo,mat,count){
    const mesh=new THREE.InstancedMesh(geo,mat,count);
    mesh.count=0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled=false;
    scene.add(mesh); batches.push(mesh);
    return mesh;
  }
  const motors={};
  for(const style of ['bus','suv','car','taxi']){
    const capacity=vehicles.filter(v=>v.style===style).length;
    motors[style]=motor(style).map(([p,m])=>batch(p.finish(),m||labels,capacity));
  }
  const figures=[1,2,3,4].map(style=>{
    const capacity=people.filter(p=>p.style===style-1).length;
    return figure(style,false,true).map((g,i)=>batch(g,matte,capacity*(i===0?1:2)));
  });
  // Keep the characteristic stride at distance with three shared draw calls.
  const jacket=new Parts(), head=new Parts(), stride=new Parts();
  jacket.loft(0xffffff,[[0,.353,.248],[.174,.324,.237],[.403,.444,.271],[.499,.21,.177]],6,.76);
  for(const side of [-1,1])jacket.loft(0xffffff,[[-.093,.088,.081,-.06,side*.257],[.145,.113,.109,-.038,side*.241],[.377,.14,.154,0,side*.213],[.456,.106,.117,0,side*.192]],6);
  head.loft(0xe4ad7a,[[.473,.11,.127],[.561,.133,.131,-.061],[.67,.194,.209,-.025],[.76,.177,.187,-.021]],6,.9);
  head.loft(0x272637,[[.614,.185,.148,.02],[.733,.204,.217,-.024],[.783,.17,.189,-.017],[.822,.079,.063,-.006]],6);
  stride.loft(0x25384d,[[-.816,.11,.112],[-.524,.124,.157,.007],[-.397,.124,.127],[-.141,.169,.183],[.058,.178,.206]],6);
  stride.loft(0xe0dacc,[[-.866,.126,.236,-.052],[-.802,.125,.225,-.052],[-.773,.099,.128,-.01]],6);
  const distant=[jacket,head,stride].map((parts,i)=>batch(parts.finish(),matte,people.length*(i===2?2:1)));
  const tint=new THREE.Color();
  // White falloff multiplied by the shadow colour. Planes are shared by
  // shoes and tyres. A second batch projects limbs in the sun direction.
  let map=null;
  if(typeof document!=='undefined'){
    const sheet=document.createElement('canvas');sheet.width=sheet.height=64;
    const ctx=sheet.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,'#ffffff');gradient.addColorStop(.45,'#ffffff9a');gradient.addColorStop(1,'#ffffff00');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);map=new THREE.CanvasTexture(sheet);
  }
  const plane=new THREE.PlaneGeometry(2,2).rotateX(-PI/2);
  const shade=opacity=>new THREE.MeshBasicMaterial({map,transparent:true,opacity,color:0x101528,depthWrite:false});
  const shadows=batch(plane,shade(.59),vehicles.length+(people.length+2)*3);
  const cast=batch(plane,shade(.285),(people.length+2)*6);
  const root=new THREE.Matrix4(), bone=new THREE.Matrix4();
  function matrix(target,x,y,z,ry,rx=0,w=1,h=w,l=w){
    transform.position.set(x,y,z); transform.rotation.set(rx,ry,0,'YXZ');
    transform.scale.set(w,h,l); transform.updateMatrix();
    return target.copy(transform.matrix);
  }
  function shadow(p,y,w,d){
    shadows.setMatrixAt(shadows.count++,matrix(bone,p.x-.056,y+.024,p.z+.072,-p.heading,0,w,1,d));
  }
  function contact(actor,p){
    const y=actor.position.y,scale=actor.scale.y;
    const sun=scene.userData.weather==='day' ? .69 : scene.userData.weather==='sunset' ? 1 : 0;
    // Orthographic projection of current shoulder, wrist and shoe positions
    // keeps the ground silhouette moving through the walk cycle.
    const dx=-1.08*sun,dz=2.01*sun;
    function segment(ax,az,bx,bz,width){
      const x=p.x+(ax+bx)*.5,z=p.z+(az+bz)*.5;
      const length=hypot(bx-ax,bz-az)*.5+width;
      cast.setMatrixAt(cast.count++,matrix(bone,x,y+.021,z,Math.atan2(bx-ax,bz-az),0,width,1,length));
    }
    if(sun){
      segment(dx*.79,dz*.79,dx*1.34,dz*1.34,.343*scale);
      segment(dx*1.42,dz*1.42,dx*1.55,dz*1.55,.154*scale);
    }
    const c=cos(p.heading),s=sin(p.heading);
    for(const {s:side,hip,knee,shoulder} of actor.userData.limbs){
      const thigh=hip.rotation.x,shin=thigh+knee.rotation.x;
      const local=side*.115*actor.scale.x;
      const toe=(-.397*sin(thigh)-.45*sin(shin)-.039)*scale;
      const x=local*c-toe*s,z=local*s+toe*c;
      shadows.setMatrixAt(shadows.count++,matrix(bone,p.x+x,y+.024,p.z+z,-p.heading,0,.148,1,.246));
      if(sun){
        segment(x,z,dx*.91+local*c,dz*.91+local*s,.143);
        const hand=-.519*sin(shoulder.rotation.x);
        segment(dx*.712+local*2.4*c-hand*s,dz*.712+local*2.4*s+hand*c,dx*1.26+local*2*c,dz*1.26+local*2*s,.114);
      }
    }
  }
  function update(dt,t,car,player,guest=null) {
    for(const b of batches)b.count=0;
    const viewer=player.driving?car:player;
    trafficStep(vehicles,dt,t,car,player,guest);
    for(const v of vehicles){
      if(hypot(v.x-viewer.x,v.z-viewer.z)>335)continue;
      matrix(root,v.x,0,v.z,-v.heading);
      const layers=motors[v.style];
      for(const mesh of layers)mesh.setMatrixAt(mesh.count++,root);
      layers[0].setColorAt(layers[0].count-1,color.setHex(v.paint));
      shadow(v,0,v.width*.62,v.length*.577);
    }
    avatar.userData.pose(dt,t,player);
    if(avatar.visible){
      avatar.position.y=pavement(player);
      contact(avatar,player);
    }
    fan.userData.pose(dt,t,guest);
    if(fan.visible){
      fan.position.y=pavement(guest);
      contact(fan,guest);
    }
    used.fill(0);
    for(const p of people){
      p.route.sample(p,p.s);
      if(resident?.visible){
        const dx=p.x-resident.position.x,dz=p.z-resident.position.z;
        // Pass alongside a waiting resident.
        const shift=max(0,1-hypot(dx,dz)/3.6);
        if(abs(cos(p.heading))>.7)p.x+=(dx<0?-1:1)*shift;
        else p.z+=(dz<0?-1:1)*shift;
      }
      const close=hypot(p.x-viewer.x,p.z-viewer.z);
      const gap=(people[p.next].s-p.s+p.route.length)%p.route.length;
      const nearFan=fan.visible && hypot(p.x-guest.x,p.z-guest.z)<1.03;
      const step=close<1.15 || nearFan || hypot(p.x-car.x,p.z-car.z)<3 ? 0 : min(p.speed,max(0,gap-.96));
      p.s=(p.s+dt*step)%p.route.length;
      p.phase+=dt*step*4.27;
      if(close>116||close<.53) continue;
      if(close<(scene.userData.software?6.5:9)){
        const pool=nearby[p.style],index=used[p.style]++;
        const actor=pool[index]??(pool[index]=runner(scene,p.style+1));
        p.stride=step;
        actor.userData.pose(dt,t,p);actor.position.y=.07;
        contact(actor,p);
        continue;
      }
      const swing=step ? .419*sin(p.phase) : 0;
      matrix(root,p.x,.07,p.z,-p.heading,0,p.height*p.width,p.height,p.height);
      const hip=.867*cos(swing)+.152*abs(sin(swing));
      function part(mesh,x,y,z,angle){
        matrix(bone,x,y,z,0,angle).premultiply(root);
        mesh.setMatrixAt(mesh.count++,bone);
      }
      if(close>28){
        const [coat,head,legs]=distant;
        coat.setColorAt(coat.count,tint.setHex(coats[p.style+1]));
        part(coat,0,hip,0,-.045);
        part(head,0,hip,0,-.045);
        for(const side of [-1,1])part(legs,side*.094,hip,0,side*swing);
      } else {
        const [body,legs,arms]=figures[p.style];
        part(body,0,hip,0,-.045);
        for(const side of [-1,1]){
          part(legs,side*.094,hip,0,side*swing);
          part(arms,side*.211,hip+.433,-.034,-.79*side*swing+.105);
        }
      }
      shadow(p,.07,.328,.279);
    }
    for(let i=0;i<nearby.length;i++){
      for(let j=used[i];j<nearby[i].length;j++)nearby[i][j].visible=false;
    }
    for(const b of batches){
      b.visible=b.count>0;
      if(!b.visible)continue;
      for(const attr of [b.instanceMatrix,b.instanceColor]){
        if(!attr)continue;
        attr.clearUpdateRanges(); attr.addUpdateRange(0,b.count*attr.itemSize);
        attr.needsUpdate=true;
      }
    }
  }
  const reserveSpawn=pos=>reserve(vehicles,pos);
  return {update,vehicles,avatar,reserveSpawn};
}
