import * as THREE from 'three';
import {createTraffic} from '../../domain/traffic.js';
import {coats,alternateCoats,figure,animatePortrait} from './citizens.js';
import {poseAction,resetAction,firstPersonArms,holdCanopy,prepareWitness} from './pose.js';
import {poseGuest} from './guest.js';
import {actorLighting} from './light.js';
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

// One instanced canopy pass in rain. The shaft meets the bent right arm.
function rainCanopy(){
  const fabric=new Parts()
  const point=(i,r)=>{
    const a=i*PI/16,fold=cos(i*PI/2)
    return [.145+r*cos(a),2.125-.78*r*r-.016*r*fold,-.16+r*sin(a)]
  }
  const bands=[0,.18,.35,.509,.535,.57]
  for(let i=0;i<32;i++)for(let k=1;k<bands.length;k++){
    const a=bands[k-1],b=bands[k]
    const dye=k===4?0xfffde8:i%4===0?0x99a8bb:i%4===3?0xc2ccda:0xf7f9ff
    fabric.quad(point(i,a),point(i+1,a),point(i+1,b),point(i,b),dye)
  }
  fabric.box(0x929ba8,.145,1.565,-.16,.014,1.2,.014)
  fabric.box(0x403b4d,.145,1.024,-.16,.035,.22,.031)
  fabric.box(0x2e3244,.145,2.141,-.16,.031,.05,.031)
  return fabric.finish()
}

function runner(scene,light,style=0,variant=0) {
  const materials={face:clothing.clone(),coat:clothing.clone(),hand:clothing.clone(),leg:clothing.clone()};
  const fan=style===5,street=!fan&&style!==0,pacer=variant===2;
  const [body,face,thigh,calf,sleeve,wrist]=figure(style,true,street&&!pacer,variant);
  const root=new THREE.Group(); scene.add(root);
  root.visible=false;
  root.name=fan?'Encore • guest':pacer?'Bay • pacer':street?'Pedestrian':'Player';
  function joint(parent,geo,x,y,z,material=materials.coat){
    const m = new THREE.Mesh(geo,material); m.position.set(x,y,z); parent.add(m);
    return m;
  }
  const torso=joint(root,body,0,.863,0), head=joint(torso,face,0,.555,-.03,materials.face);
  // Allocate the actor's private, animated face before its first GPU upload.
  animatePortrait(head,0)
  const limbs=[-1,1].map(s=>{
    const hip=joint(root,thigh,s*.094,.863,0,materials.leg), shoulder=joint(torso,sleeve,s*.211,.434,-.014);
    shoulder.rotation.z=s*.108;
    return {s,hip,knee:joint(hip,calf,0,-.397,0,materials.leg),shoulder,elbow:joint(shoulder,s>0?wrist.userData.opposite:wrist,0,-.274,0,materials.hand)};
  });
  if(fan){
    root.scale.set(.91,.963,.94);
    // Keep the grip, translucent-looking facets, rim and star in the same
    // unlit draw. The narrow handle passes through the centre of the fist.
    const stick=new Parts(),x=-.011,z=-.008
    const band=(tone,a,b,w,d)=>stick.loft(tone,[[a,w,d,z,x],[b,w,d,z,x]],10,.86)
    band(0x542557,-.343,-.243,.035,.039)
    band(0xfbd5ad,-.371,-.343,.056,.053)
    band(0xff4e96,-.564,-.371,.06,.061)
    band(0xfff9de,-.562,-.376,.031,.065)
    band(0xffce55,-.592,-.561,.064,.067)
    const point=(i,border,depth)=>{
      const theta=PI*i/5,r=(i%2?.072:.149)*border
      return [x+sin(theta)*r,-.672-cos(theta)*r,z+depth]
    }
    for(let i=0;i<10;i++){
      const next=i+1
      stick.quad(point(i,1,-.015),point(next,1,-.015),point(next,1,.015),point(i,1,.015),0xe57646)
      for(const s of [-1,1]){
        stick.quad(point(i,1,.015*s),point(next,1,.015*s),point(next,.71,.021*s),point(i,.71,.021*s),0xffbd35)
        stick.triangle(point(i,.71,.021*s),point(next,.71,.021*s),[x,-.672,z+.041*s],i%2?0xffe984:0xfffade)
      }
    }
    const wand=new THREE.Mesh(stick.finish(),glow);
    wand.name='Encore • star'
    limbs[1].elbow.geometry=limbs[1].elbow.geometry.userData.grip
    limbs[1].elbow.add(wand);
  }
  const rig={torso,head,limbs}
  const expression={}
  if(street&&!pacer)prepareWitness(rig)
  let posed=false
  Object.assign(root.userData,rig);
  root.userData.pose=(t,p,phase,viewer,car)=>{
    root.visible=!!p&&!p.hidden && (fan?p.phase!=='riding':!p.driving&&!p.firstPerson);
    if(!root.visible)return;
    light(materials,p,viewer,fan)
    if(posed)resetAction(rig)
    posed=!fan&&!!p.action
    root.position.set(p.x,0,p.z); root.rotation.y=-p.heading-(p.action?0:p.watch||0)*1.34;
    const speed=abs((street?p.stride:p.speed)||0)
    const walk=p.doorPose?.walk??min(speed/1.24,1)
    const run=fan&&p.doorPose?0:min(1,max(0,(speed-2)/4));
    if(street)root.scale.set(p.height*p.width,p.height,p.height)
    // A glance starts in the eyes and then carries through the head. Fade
    // it when the viewer is behind the walker instead of snapping at ±π.
    const seed=street?p.width*23.9+p.height*9:fan?1.21:.62
    let gaze=0,attention=0,smile=0
    const target=street&&!posed&&!pacer&&!p.watch&&viewer&&!viewer.driving
    if(target){
      const dx=viewer.x-p.x,dz=viewer.z-p.z,d=hypot(dx,dz)
      const yaw=Math.atan2(dx,-dz)-p.heading
      attention=min(1,max(0,(4.8-d)*.52))*min(1,max(0,(cos(yaw)+.31)*2.2))
      gaze=sin(yaw)*attention
      smile=attention*.31
    }
    const pulse=sin(t*(1.98+.14*cos(seed)+.65*run)+seed)
    const weight=posed?0:-.026*cos(phase)*walk+.014*sin(t*.95+seed)*(1-walk)
    torso.position.x=weight
    torso.scale.set(1,1+pulse*.004,1+pulse*.017)
    for(const limb of limbs)limb.hip.position.x=limb.s*.094+weight

    const reach=sin(phase)*walk;
    let ground=0;
    torso.rotation.set(-.036-.163*run-.012*pulse,-.134*reach,.013*pulse+.022*reach+weight*.84);
    head.rotation.set(.036+run*.09-.025*pulse+.023*walk*cos(phase*2),
      -torso.rotation.y+.11*sin(1.25*t+seed)*(1-attention)-.55*gaze,-torso.rotation.z*.74)
    for(const {s,hip,knee,shoulder,elbow} of limbs){
      const swing=reach*s,lift=max(0,s*cos(phase))*walk;
      if(fan)hip.rotation.order='XYZ'
      hip.rotation.x=swing*(.414+.243*run)+.054+lift*.349+run*.18;
      hip.rotation.z=.024*s-weight*1.13;
      knee.rotation.x=-.112-lift*(.659+run*.68);
      // Project heel and toe through both joint rotations. Use the support
      // foot to solve pelvis height so the sole stays clear of the paving.
      const thigh=hip.rotation.x,shin=thigh+knee.rotation.x;
      const foot=.47*cos(shin)+max(.065*sin(shin),-.178*sin(shin));
      ground=max(ground,.397*cos(thigh)+foot);
      shoulder.rotation.y=elbow.rotation.y=0;
      shoulder.rotation.x=-swing*(.397+.265*run)-.135+.028*pulse+.045*walk*s*cos(phase);
      shoulder.rotation.z=s*(.098+.035*walk+.036*run+.012*sin(t*1.77+seed));
      elbow.rotation.x=.268+walk*.29+run*.683+.139*max(0,-swing);
      elbow.rotation.z=-s*(.023+.119*run);
    }
    ground=max(.867-.022*run,ground)+.033*run*reach*reach;
    torso.position.y=ground+.004*pulse;
    for(const limb of limbs)limb.hip.position.y=ground;
    const rain=street&&!pacer&&!posed&&!p.engaged&&scene.userData.weather==='rain'
    if(street)holdCanopy(rig,rain)
    if(posed){
      poseAction(rig,p,t,phase)
    }else if(!rain&&p.watch){
      const {shoulder,elbow}=limbs[1]
      shoulder.rotation.x+=p.watch*1.16
      elbow.rotation.x+=p.watch*1.87
      shoulder.rotation.z+=p.watch*.24
      head.rotation.y-=.22*p.watch
    }
    expression.seed=seed
    expression.gaze=gaze
    expression.smile=smile
    expression.focus=0
    expression.tension=(p.action==='hit'||p.action==='protest'?1:posed&&p.action!=='phone'?.73:0)*(1-(p.recovery||0))
    expression.blink=p.action==='hit'?sin((p.progress||0)*PI):0
    if(fan)poseGuest(rig,p,t,walk,ground,expression,car)
    animatePortrait(head,t,expression)
  };
  return root;
}

function pavement(p){
  const dx=abs(p.x-min(0,max(-360,120*Math.round(p.x/120))));
  const dz=abs(p.z-min(300,max(-300,120*Math.round((p.z+60)/120)-60)));
  return (min(dx,dz)>9.5 || p.x>9.5 || p.x<-369.5 || abs(p.z)>309.5) ? .07 : 0;
}

export function buildLife(scene){
  const {vehicles,people,gait,advance,reserveSpawn}=createTraffic();
  const light=actorLighting(scene)
  const avatar=runner(scene,light), fan=runner(scene,light,5), labels=lettering();
  const hands=firstPersonArms(scene,clothing,light)
  // Recycle articulated bodies for nearby pedestrians. The two coarser
  // levels stay instanced, including on the software-rendered path.
  const nearby=Array.from({length:8},()=>[]),used=new Uint16Array(8)
  const outfit=p=>p.style+(p.height<.984?4:0)
  let paceActor
  // Preload a second face and joint set for simultaneous same-outfit
  // encounters. All static data, phone parts and closed fists stay shared.
  function actorAt(style,index){
    return nearby[style][index]??=runner(scene,light,1+style%4,style>>2)
  }
  function prepareActor(style,index=0){
    if(style===8)return paceActor??=runner(scene,light,1,2)
    const actor=actorAt(style,index)
    if(index===0)actorAt(style,1)
    return actor
  }
  const resident=scene.getObjectByName('Street commissions');
  const batches=[];
  function batch(geo,mat,count){
    if(!geo.boundingSphere)geo.computeBoundingSphere();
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
  const umbrellas=batch(rainCanopy(),matte,people.length)
  umbrellas.name='Rain canopies'
  const dyes=[0x66d7d9,0xe38c58,0xffc353,0xd97691]
  const figures=nearby.map((_,i)=>{
    const capacity=people.filter(p=>outfit(p)===i).length
    return figure(1+i%4,false,true,i>>2).map((g,i)=>batch(g,matte,capacity*(i===0?1:2)));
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
  // Material variants must see the same instance-color layout at warm-up
  // as on the first frame containing umbrellas or a distant pedestrian.
  for(const mesh of [umbrellas,distant[0],...Object.values(motors).map(layers=>layers[0])]){
    mesh.setColorAt(0,color.setHex(0xffffff))
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage)
  }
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
  const shadows=batch(plane,shade(.59),vehicles.length+(people.length+vehicles.length+3)*5);
  shadows.name='Contact shadows'
  const cast=batch(plane,shade(.285),(people.length+vehicles.length+3)*6);
  const root=new THREE.Matrix4(), bone=new THREE.Matrix4();
  function matrix(target,x,y,z,ry,rx=0,w=1,h=w,l=w){
    transform.position.set(x,y,z); transform.rotation.set(rx,ry,0,'YXZ');
    transform.scale.set(w,h,l); transform.updateMatrix();
    return target.copy(transform.matrix);
  }
  function shadow(p,y,w,d){
    shadows.setMatrixAt(shadows.count++,matrix(bone,p.x-.056,y+.024,p.z+.072,-p.heading,0,w,1,d));
  }
  const from=new THREE.Vector3(),to=new THREE.Vector3();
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
    actor.updateMatrixWorld(true)
    const {torso,head,limbs}=actor.userData
    function project(out,node,ey=0,ez=0){
      out.set(0,ey,ez).applyMatrix4(node.matrixWorld)
      out.x+=dx*(out.y-y)-p.x
      out.z+=dz*(out.y-y)-p.z
    }
    if(sun){
      project(from,torso);project(to,head,.11)
      segment(from.x,from.z,to.x,to.z,.31*scale)
      segment(to.x,to.z,to.x,to.z,.16*scale)
    }
    if(torso.matrixWorld.elements[13]<y+.47){
      from.set(0,0,0).applyMatrix4(torso.matrixWorld)
      to.set(0,.554,0).applyMatrix4(torso.matrixWorld)
      shadows.setMatrixAt(shadows.count++,matrix(bone,(from.x+to.x)*.5,y+.024,(from.z+to.z)*.5,-p.heading,0,.4,1,.782))
    }
    for(const {knee,hip,shoulder,elbow} of limbs){
      // Project the part of each sole actually bearing the load. As the
      // heel rises, move towards the toe and tighten the contact patch.
      const pitch=knee.matrixWorld.elements[9]/scale
      const tip=min(1,max(-1,4*pitch))
      from.set(0,-.465,-.055-.106*tip).applyMatrix4(knee.matrixWorld)
      const height=max(0,from.y-y-.014)
      const weight=scale*max(.19,1-height*6.1)
      const length=.258-.092*abs(tip)
      shadows.setMatrixAt(shadows.count++,matrix(bone,from.x,y+.024,from.z,actor.rotation.y,0,.154*weight,1,length*weight))
      // A smaller, darker contact patch stays below the loaded part of a
      // shoe. It disappears as the ankle lifts instead of following the leg.
      const support=scale*max(0,1-height*16)
      if(support>0){
        from.set(0,-.465,-.023-.116*tip).applyMatrix4(knee.matrixWorld)
        shadows.setMatrixAt(shadows.count++,matrix(bone,from.x,y+.022,from.z,actor.rotation.y,0,.081*support,1,.139*support))
      }
      if(sun){
        project(from,knee,-.459,-.05);project(to,hip)
        segment(from.x,from.z,to.x,to.z,.15*scale)
        project(from,shoulder);project(to,elbow,-.29)
        segment(from.x,from.z,to.x,to.z,.109*scale)
      }
    }
  }
  const frustum=new THREE.Frustum(),clip=new THREE.Matrix4(),bounds=new THREE.Sphere();
  // Keep the in-frustum prefix dense and stable. All instance transforms
  // are in world coordinates, including the individual contact shadows.
  function cullInstances(batch){
    const shape=batch.geometry.boundingSphere;
    let kept=0;
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,root);
      if(!frustum.intersectsSphere(bounds.copy(shape).applyMatrix4(root)))continue;
      if(i!==kept){
        batch.setMatrixAt(kept,root);
        const color=batch.instanceColor;
        if(color)color.array.copyWithin(kept*3,i*3,i*3+3);
      }
      kept++;
    }
    batch.count=kept;
  }
  // Roster ordering survives interpolation. Use separate enter/leave bands
  // so turning or a slight step back cannot alternate between silhouettes.
  const detail=new Uint8Array(people.length)
  function present(dt,t,car,player,guest=null,camera,view){
    const stride=view?.gait??gait
    for(const b of batches)b.count=0;
    const viewer=player.driving?car:player;
    if(camera){
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    for(let i=0;i<vehicles.length;i++){
      // The detailed flag is set by streetCars after poses are sampled.
      const source=vehicles[i],v=view?.vehicles?.[i]??source
      if(source.claimed||source.detailed||source===car||hypot(v.x-viewer.x,v.z-viewer.z)>335)continue;
      shadow(v,0,v.width*.62,v.length*.577);
      matrix(root,v.x,0,v.z,-v.heading);
      const layers=motors[v.style];
      for(const mesh of layers)mesh.setMatrixAt(mesh.count++,root);
      layers[0].setColorAt(layers[0].count-1,color.setHex(v.paint));
    }
    hands(camera,player,t)
    avatar.userData.pose(t,player,stride.player);
    if(avatar.visible){
      avatar.position.y=pavement(player);
      contact(avatar,player);
    }
    fan.userData.pose(t,guest,stride.guest,viewer,car);
    if(fan.visible){
      fan.position.y=pavement(guest);
      contact(fan,guest);
    }
    used.fill(0);
    function nearbyActor(p){
      const style=outfit(p)
      const actor=actorAt(style,used[style]++)
      actor.userData.pose(t,p,p.phase||0,viewer)
      actor.position.y=pavement(p)
      contact(actor,p)
    }
    const street=scene.userData.street
    if(street){
      const drivers=street.drivers||(street.driver?[street.driver]:[])
      for(const driver of drivers){
        if(!driver.hidden&&hypot(driver.x-viewer.x,driver.z-viewer.z)<116)nearbyActor(driver)
      }
    }
    const pacer=scene.userData.pacer
    if(pacer&&!pacer.hidden&&hypot(pacer.x-viewer.x,pacer.z-viewer.z)<100){
      prepareActor(8)
      paceActor.userData.pose(t,pacer,pacer.phase||0,viewer)
      paceActor.position.y=pavement(pacer)
      contact(paceActor,pacer)
    }else if(paceActor)paceActor.visible=false
    const walkers=view?.people??people
    for(let i=0;i<walkers.length;i++){
      const walker=walkers[i],previous=detail[i]
      let p=walker;
      // Sidestep the visible resident without writing back into the patrol route.
      if(resident?.visible&&!p.engaged){
        const dx=p.x-resident.position.x,dz=p.z-resident.position.z;
        const shift=1-hypot(dx,dz)/3.6;
        if(shift>0){
          p={...walker};
          if(abs(cos(p.heading))>.7)p.x+=(dx<0?-1:1)*shift;
          else p.z+=(dz<0?-1:1)*shift;
        }
      }
      const close=hypot(p.x-viewer.x,p.z-viewer.z);
      if(close>116||close<.53&&!p.engaged){detail[i]=0;continue}
      const near=scene.userData.software?6.5:9
      const articulated=close<near+(previous&1?1:0)||p.engaged
      const mid=close<=28+(previous&2?2:0)
      const rain=scene.userData.weather==='rain'&&close<38+(previous&4?2:0)&&!p.action&&!p.engaged
      detail[i]=(articulated?1:0)|(mid?2:0)|(rain?4:0)
      if(rain){
        matrix(root,p.x,.07,p.z,-p.heading-(p.watch||0)*1.34,0,p.height*p.width,p.height,p.height)
        umbrellas.setMatrixAt(umbrellas.count,root)
        umbrellas.setColorAt(umbrellas.count++,tint.setHex(dyes[p.style]))
      }
      if(articulated){
        nearbyActor(p);
        continue;
      }
      const swing=p.stride ? .419*sin(p.phase)*min(1,abs(p.stride)/1.24) : 0;
      matrix(root,p.x,.07,p.z,-p.heading-(p.watch||0)*1.34,0,p.height*p.width,p.height,p.height);
      const hip=.867*cos(swing)+.152*abs(sin(swing));
      function part(mesh,x,y,z,angle){
        matrix(bone,x,y,z,0,angle).premultiply(root);
        mesh.setMatrixAt(mesh.count++,bone);
      }
      if(!mid){
        const [coat,head,legs]=distant;
        coat.setColorAt(coat.count,tint.setHex((outfit(p)>=4?alternateCoats:coats)[p.style+1]));
        part(coat,0,hip,0,-.045);
        part(head,0,hip,0,-.045);
        for(const side of [-1,1])part(legs,side*.094,hip,0,side*swing);
      } else {
        const [body,legs,arms]=figures[outfit(p)];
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
      if(camera)cullInstances(b);
      b.visible=b.count>0;
      if(!b.visible)continue;
      for(const attr of [b.instanceMatrix,b.instanceColor]){
        if(!attr)continue;
        attr.clearUpdateRanges(); attr.addUpdateRange(0,b.count*attr.itemSize);
        attr.needsUpdate=true;
      }
    }
  }
  function update(dt,t,car,player,guest=null,camera){
    advance(dt,t,car,player,guest);
    present(dt,t,car,player,guest,camera);
  }
  return {advance,present,update,vehicles,people,avatar,gait,reserveSpawn,prepareActor};
}
