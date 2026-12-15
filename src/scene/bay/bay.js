import {weatherTint} from '../lighting/daylight.js'
import {SUN} from '../lighting/sky.js'
import {parkFurniture} from './waterfront.js'
import {buildCocoon} from './cocoon.js'
import * as THREE from 'three';
import {ferryTrack,commuterWake,shoreSpray} from './breakers.js'
import {swellTile,waterFragment} from './tide.js';

const TAU = Math.PI * 2;
const { sin, cos, PI, max, min, abs } = Math;
const lerp = (a, b, u) => a + (b - a) * u;
const mix = (a, b, u) => new THREE.Color(a).lerp(new THREE.Color(b), u);

// Bake small repeated details into a single buffer for each part of the bay.
function batch() {
  const vertices = [], colors = [], tint = new THREE.Color();
  const point = (p, color) => {
    vertices.push(...p);
    tint.set(color);
    colors.push(tint.r, tint.g, tint.b);
  };
  function quad(a, b, c, d, bottom, top = bottom) {
    point(a, bottom); point(b, bottom); point(c, top);
    point(a, bottom); point(c, top); point(d, top);
  }
  function block(x, y, z, w, h, d, color, top = color) {
    const l = x - w/2, r = x + w/2, f = z + d/2, k = z - d/2;
    const a = [l,y,f], b = [r,y,f], c = [r,y,k], e = [l,y,k];
    const A = [l,y+h,f], B = [r,y+h,f], C = [r,y+h,k], E = [l,y+h,k];
    quad(a,b,B,A,color,top); quad(b,c,C,B,color,top);
    quad(c,e,E,C,color,top); quad(e,a,A,E,color,top);
    quad(A,B,C,E,top); quad(e,c,b,a,color);
  }
  // Closed four-sided strut between arbitrary points.
  function strut(from, to, radius, color, endRadius = radius) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const n = new THREE.Vector3().subVectors(b, a).normalize();
    const u = new THREE.Vector3(0,1,0);
    if (abs(n.y) > .94) u.set(1,0,0);
    u.cross(n).normalize();
    const v = new THREE.Vector3().crossVectors(n,u);
    const corners = [u, v, u.clone().negate(), v.clone().negate()];
    const f = corners.map(k => a.clone().addScaledVector(k, radius).toArray());
    const t = corners.map(k => b.clone().addScaledVector(k, endRadius).toArray());
    for (let i=0; i<4; i++) {
      const j = (i+1) % 4;
      quad(f[i],f[j],t[j],t[i],color);
    }
  }
  function mesh(name, lit = false, fog = true) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const Material = lit ? THREE.MeshLambertMaterial : THREE.MeshBasicMaterial;
    if (lit) geo.computeVertexNormals();
    const object = new THREE.Mesh(geo, new Material({vertexColors:true, side:THREE.DoubleSide, fog}));
    object.name = name;
    return object;
  }
  return {quad, block, strut, mesh};
}

function water(scene) {
  const clock = {value:0};
  const waves=new THREE.DataTexture(swellTile(),256,256);
  waves.wrapS=waves.wrapT=THREE.RepeatWrapping;
  waves.magFilter=THREE.LinearFilter;
  waves.minFilter=THREE.LinearMipMapLinearFilter;
  waves.generateMipmaps=true;
  waves.anisotropy=2;
  waves.needsUpdate=true;
  const material = new THREE.ShaderMaterial({
    uniforms:{clock,ferry:{value:new THREE.Vector4()},waves:{value:waves},bayPeriod:{value:0},sun:{value:SUN}},
    vertexShader:`
      varying vec3 world;
      uniform float clock;
      uniform float bayPeriod;
      void main() {
        vec4 p = modelMatrix * vec4(position,1.);
        if(p.x<35.){
          float t=clock*(bayPeriod==3.?1.32:1.);
          float lift=.086*sin(t*2.46+p.z*.36+2.82)+.061*sin(p.z*.61-t*1.46+3.55);
          p.y+=lift;
        }
        world = p.xyz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }
    `,
    fragmentShader:waterFragment
  });
  scene.userData.bayWater=material;
  // Only the edge of the sheet moves. A narrow strip towards land lets
  // the swell run up the sloping stones without displacing distant boats.
  const pos=[],indices=[];
  const row=z=>{
    const i=pos.length/3;
    for(const x of [34,39.5,4534])pos.push(x,-1.1,z);
    if(i)for(const j of [i,i+1])indices.push(j-3,j,j-2,j-2,j,j+1);
  };
  row(-4500);
  if(!scene.userData.software)for(let z=-344;z<=344;z+=2)row(z);
  row(4500);
  const sheet=new THREE.BufferGeometry();
  sheet.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  sheet.setIndex(indices);
  const plane = new THREE.Mesh(sheet,material);
  plane.name = 'Shenzhen Bay • water';
  scene.add(plane);
  return clock;
}

// The relief is baked at a much finer resolution than the silhouettes would
// permit with triangles. Three curved strips sit at different distances, so
// the nearer foothills occlude more distant peaks as the player travels.
function ridgeline(scene,layer,radius,peak,rand){
  const steps=108, pos=[],uv=[],width=3072,height=136;
  let map;
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'), image=ctx.createImageData(width,height), pixels=image.data;
    const field=new Float32Array(width+1);
    for(let i=0;i<field.length;i++)field[i]=rand()-.5;
    function noise(x){
      const k=Math.floor(x),f=x-k;
      return lerp(field[k%width],field[(k+1)%width],f*f*(3-2*f));
    }
    const line=new Float32Array(width);
    for(let i=0;i<width;i++){
      const a=PI*(1.2*i/width-.1), t=a+2.1*layer;
      const edge=min(1,i/180,(width-1-i)/180);
      const mass=.56+.21*sin(10*t)+.155*sin(23*t)+.07*sin(49*t);
      const detail=.11*noise(i/21)+.074*noise(i/9)+.035*noise(i/3)+.021*field[i];
      line[i]=edge*max(.09,min(.995,mass+detail));
    }
    // Windward folds, soft ridges, low coastal haze and treeline texture.
    for(let y=0;y<height;y++){
      const h=1-(y+.5)/height;
      for(let i=0;i<width;i++){
        if(h>line[i])continue;
        const x=i+23*(1-h)+5*noise(i/37+h*.8);
        const valley=abs(noise(x/44)+.45*noise(x/12)+.21*noise(x/6));
        const rib=.52*noise(x/13)+.33*noise(x/6)+.15*noise(x/2);
        const light=valley*.26+rib*.28+rand()*.045;
        const front=1-h/max(.025,line[i]);
        const tone=min(255,163+104*light+49*front**1.8+20*(1-h));
        const offset=(y*width+i)*4;
        pixels[offset]=tone+front*9;
        pixels[offset+1]=tone+front*5;
        pixels[offset+2]=tone+10;
        pixels[offset+3]=255;
      }
    }
    ctx.putImageData(image,0,0);
    map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
  }
  const angle=i=>PI*(1.2*i/steps-.1);
  function point(i,v){
    const a=angle(i),r=radius+18*sin(a*11)+14*cos(a*18);
    const h=map?peak:peak*(.52+.22*cos(a*11)+.12*sin(a*23));
    pos.push(34+r*sin(a),v?h:-4,-r*cos(a));
    uv.push(i/steps,.005+v*.99);
  }
  for(let i=0;i<steps;i++){
    point(i,0);point(i+1,0);point(i+1,1);
    point(i,0);point(i+1,1);point(i,1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const mat=new THREE.MeshBasicMaterial({fog:false,side:THREE.DoubleSide,alphaTest:.38,map:map||null});
  const object=new THREE.Mesh(geo,mat);
  object.name='Bay ridge '+layer;
  weatherTint(object,...[[0xb9d9ef,0x61537f,0x57678b,0xfcb5a9],[0x91bfd4,0x463e68,0x495571,0xd6969f],[0x6b98b0,0x292944,0x334264,0x9987a6]][layer]);
  scene.add(object);
}

function horizon(scene,rand){
  ridgeline(scene,0,1380,173,rand);
  ridgeline(scene,1,1040,113,rand);
  ridgeline(scene,2,823,76,rand);
  const land=batch(),windows=scene.userData.bayWindows=[];
  function tower(x,y,z,w,h,d,base,cap){
    land.block(x,y,z,w,h,d,base,cap);
    // Two inward-facing window strips, with the same orientation as the walls.
    if(h<7)return;
    const sign=z>0?-1:1;
    if(w>=5)windows.push({x:x-sign*w/2,y,z:z+sign*d*.505,w:sign*w,d:0,h});
    if(d>=5)windows.push({x:x-w/2,y,z:z-d/2,w:0,d,h});
  }
  function polar(a,r){return [34+r*sin(a),-r*cos(a)]}
  // Continuous narrow shoreline in front of the hills, with clusters of
  // high-rises, glass curtain walls, roofs and smaller outlying buildings.
  for(let i=-20;i<224;i++){
    const a=i*PI/204,b=(i+1)*PI/204;
    const point=(v,h)=>[34+622*sin(v),h,-622*cos(v)];
    land.quad(point(a,-3),point(b,-3),point(b,2+rand()*1.5),point(a,2+rand()*1.5),0x7d8fa0,0x8a929c);
  }
  for(const [start,count,rad] of [[.11,23,711],[.75,22,654],[1.1,36,730],[1.82,51,708],[2.68,25,695]]){
    for(let i=0;i<count;i++){
      const [x,z]=polar(start+i*.012,rad+rand()*44);
      const h=7+(12+49*rand()**2)*sin(i*PI/count);
      const w=5+rand()*10,d=w*(.72+rand()*.57);
      const tint=mix(0x667d99,0xc9c7bf,rand()*.84);
      tower(x,-2,z,w,h,d,0x8091a7,tint);
      const face=z>0?-1:1;
      const highlight=rand()<.37?0xcbdbc9:0xb9bec7;
      land.quad([x-w*.5,0,z+d*.505*face],[x+w*.5,0,z+d*.505*face],
        [x+w*.5,h-2,z+d*.505*face],[x-w*.5,h-2,z+d*.505*face],0x818e9c,highlight);
      if(h>25){
        tower(x-w*.4,-1,z,w*.15,h-2,d*1.06,0x8a918f,0xe7ded1);
        tower(x,h-2,z,w*.67,1.3+rand()*4.7,d*.71,tint,0xc6c3c0);
        if(rand()>.68)land.strut([x,h,z],[x,h+8,z],.41,0x928b9d,.27);
      }
    }
  }
  scene.add(weatherTint(land.mesh('Across the bay',false,false),0xc5f1ff,0x37476f,0x425677,0xffcfcc));
}

function bridge(scene) {
  const b = batch();
  const z = x => -355-.13*(x-34);
  const level = x => 12+5*sin(PI*min(1,(x-34)/430));
  const deck = (x, w, dy=0) => [x,level(x)+dy,z(x)+w];
  // Capstone, a salt-bleached ledge, and a darker band where the tide
  // rises over the footings. Use the deck batch so these cost no new draws.
  function footing(x,w,d,top){
    const l=x-w/2,r=x+w/2,front=z(x)+d/2,back=z(x)-d/2;
    const corners=[[l,front],[r,front],[r,back],[l,back]];
    const course=(y,h,base,rim)=>{
      for(let i=0;i<4;i++){
        const [a,c]=corners[i],[u,v]=corners[(i+1)%4];
        b.quad([a,y,c],[u,y,v],[u,h,v],[a,h,c],base,rim);
      }
    };
    course(-1.6,-.59,0x172d37,0x485456);
    course(-.59,top-.15,0x696478,0xa6a1a7);
    course(top-.15,top,0xb9a8a3,0xdbcdc2);
    b.quad([l,top,front],[r,top,front],[r,top,back],[l,top,back],0x9b92a6);
  }
  // The elevated approach curves behind the port, outside the driveable area.
  function ramp(d, w, dy=0) {
    const a=min(PI/2,d/30);
    return [34-(30+w)*sin(a), 12-.093*d+dy,
      -385+(30+w)*cos(a)+3.9*sin(a)-max(0,d-15*PI)];
  }
  for (let d=0; d<128; d+=4) {
    const e=d+4;
    b.quad(ramp(d,-6.5),ramp(e,-6.5),ramp(e,6.5),ramp(d,6.5),0x646686);
    b.quad(ramp(d,-5,-2.8),ramp(e,-5,-2.8),ramp(e,5,-2.8),ramp(d,5,-2.8),0x514e69);
    for (const s of [-1,1]) {
      b.quad(ramp(d,s*5,-2.8),ramp(e,s*5,-2.8),ramp(e,s*6.5),ramp(d,s*6.5),0x736581,0xcf9991);
      b.quad(ramp(d,s*6.5),ramp(e,s*6.5),ramp(e,s*6.5,1),ramp(d,s*6.5,1),0xffd8ae);
    }
    if (d%16===0 && d>0) {
      const [x,y,z] = ramp(d,0);
      b.block(x,-.5,z,4,y,4,0x605b78,0xb4939a);
    }
  }
  for (let x=34; x<850; x+=24) {
    const next = x+24;
    b.quad(deck(x,6.5),deck(next,6.5),deck(next,-6.5),deck(x,-6.5),0x646686);
    b.quad(deck(x,5,-2.8),deck(next,5,-2.8),deck(next,-5,-2.8),deck(x,-5,-2.8),0x514e69);
    for (const s of [-1,1]) {
      b.quad(deck(x,s*5,-2.8),deck(next,s*5,-2.8),deck(next,s*6.5),deck(x,s*6.5),0x736581,0xcf9991);
      b.quad(deck(x,s*6.5),deck(next,s*6.5),deck(next,s*6.5,1),deck(x,s*6.5,1),0xffd8ae);
      b.quad(deck(x,s*6.52,-.45),deck(next,s*6.52,-.45),
        deck(next,s*6.52,-.12),deck(x,s*6.52,-.12),0x68687a);
      b.strut(deck(x,s*6.5,1.56),deck(next,s*6.5,1.56),.115,0xeae2dc);
      for(let i=0;i<4;i++)
        b.strut(deck(x+i*6,s*6.5,.91),deck(x+i*6,s*6.5,1.6),.09,0x9c8a85);
      b.strut(deck(x,s*5,1),deck(x,s*5,4.6),.14,0xc5a19e);
      b.strut(deck(x,s*5,4.6),deck(x,s*3.6,4.6),.25,0xffebbc);
    }
    if (x<=82 || (x>=226 && x<=274) || x>=418) {
      const pier=z(x),h=level(x);
      footing(x,5.1,8.5,.1);
      b.block(x,-.1,pier,2.5,h-5.1,5.9,0x665d74,0xa198a4);
      for(const s of [-1,1]){
        b.strut([x+s*.48,h-7,pier+2],[x+s*3,h-3.15,pier+2.5],.92,0xa99b9e,1.46);
      }
      b.block(x-1.16,-.04,pier+2.92,.23,h-5,.18,0xc2afb8);
      b.block(x,h-3.98,pier,8.2,1.38,8.95,0x796e89,0x978799);
    }
  }
  // Inclined sculptural masts and mirrored cable fans.
  for (const [x,dir] of [[154,-1],[346,1]]) {
    const h = level(x);
    footing(x,13,21,1);
    for (const s of [-1,1]) {
      const base = [x,-.5,z(x)+s*7.5];
      const top = [x+dir*12,h+62,z(x)+s*1.4];
      const foot = [x,h+5,z(x)+s*7.5];
      b.strut(base,foot,4,0xc3a8a6,3.1);
      b.strut(foot,top,3.2,0xfde3c6,1.45);
      const toward=[foot[0]-1.43,foot[1],foot[2]+1.8];
      b.strut(toward,[top[0]-.76,top[1],top[2]+.86],.48,0xfff8df,.24);
      b.block(x,h+2.12,z(x)+s*7.5,6.34,.88,5.84,0xc4acac);
      b.strut([x-dir*1.7,h+4,z(x)+s*8.2],[top[0]-dir*.6,top[1],top[2]+s*.5],1.25,0xaea1b3,.6);
      if (s===1) {
        for (let j=1; j<=13; j++) {
          const u = .27+j*.052;
          const anchor = foot.map((v,i) => lerp(v,top[i],u));
          for (const side of [-1,1]){
            const end=deck(x+side*(8+6.5*j),6,1);
            b.strut(anchor,end,.28,0xffe6c9);
            const collar=end.map((v,i)=>lerp(v,anchor[i],.056));
            b.strut(end,collar,.43,0xa7a1a8,.32);
          }
        }
      }
    }
    b.block(x+dir*12,h+61.5,z(x),1.5,1.25,3,0xff7457);
  }
  scene.add(weatherTint(b.mesh('Shenzhen Bay Bridge'),0xebfaff,0x84a8ee,0x99b4d9));
}

function port(scene) {
  const b=batch();
  b.block(0,.071,-385,19,.02,151,0x5c5967);
  b.block(0,6,-336,27,.85,11,0x385270,0x97a6b8);
  b.block(0,5.88,-336,27.1,.13,11.1,0xffcb88);
  b.block(0,6.8,-336,24,.5,10,0x728698);
  b.block(0,6.1,-330.7,19,3.1,1,0x324562);
  sign(scene,0,7.64,-330.17,0,18.9,'深 圳 湾 口 岸','SHENZHEN  BAY  PORT',true);
  for (const x of [-10,-5,0,5,10]){
    b.block(x,.09,-336,.8,6,1.4,0x43415a,0xbcc6cd);
    b.block(x,.1,-334,1.3,2,3.7,0x306483,0x537594);
    b.block(x,2.1,-334,1.3,1.25,3.71,0x183145,0x648092);
    b.block(x,3.35,-334,1.5,.23,3.92,0xf8e4cf);
    b.block(x,.09,-313,.56,1.4,.5,0xf0c057);
  }
  for(let x=-7.5;x<9;x+=5) {
    b.block(x,4.75,-330.4,1.4,1.2,.32,0x1f2738);
    for (const side of [-1,1]) b.strut([x+.36,5.34+side*.36,-330.16],
      [x-.36,5.34-side*.36,-330.16],.115,0xff5642);
    for (let i=-4;i<=4;i++) b.block(x+i*.51,1.17,-313,.51,.23,.18,i%2?0xfff1ce:0xfc5342);
  }
  scene.add(weatherTint(b.mesh('Shenzhen Bay Port'),0xffffff,0x8f9acc,0x8aa4c5));
}

function sign(scene, x, y, z, yaw, width, primary, secondary, isPort=false) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#14283e';
  ctx.fillRect(0,0,1024,160);
  ctx.lineWidth = 4; ctx.strokeStyle = '#f8b28b';
  if (isPort) {
    ctx.beginPath();
    ctx.moveTo(40,117); ctx.lineTo(178,117);
    for(const s of [1,-1]) {
      ctx.moveTo(108+s*33,117); ctx.lineTo(108+s*38,38);
      ctx.lineTo(108+s*3,117); ctx.moveTo(108+s*38,38);
      ctx.lineTo(108+s*66,117);
    }
    ctx.stroke();
  } else {
    for (let i=-2; i<=2; i++) {
      ctx.beginPath();
      ctx.ellipse(112,80,63,25+i*3,i*.17,0,TAU); ctx.stroke();
    }
  }
  ctx.fillStyle = '#fff8e5';
  ctx.textAlign = 'center';
  ctx.font = 'bold 72px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(primary,584,90,765);
  ctx.fillStyle = '#ffcba3';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(secondary,584,135,755);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(width,width*160/1024),
    new THREE.MeshBasicMaterial({map:texture}));
  plate.name = primary;
  plate.position.set(x,y,z); plate.rotation.y = yaw;
  scene.add(plate);
}

// Polished tubular handrail, foot plates and a few rescue stations. Share
// geometry along the seawall. Only posts near the player draw their fittings.
function promenade(scene){
  const rail=batch(),mount=batch(),ring=batch();
  const chrome=[0xd6e6ee,0xe2efed,0xbad9e6,0x97c4de,0x90b6d0,0xaccddc,0xe3efef,
    0xfff9ea,0x8da3ad,0x617a8b,0x577387,0x698393,0x7c93a2,0x99a69e,0xb5bdb4,0x7b8e97];
  function tube(a,z){return [33.6+.099*cos(a),1.062+.084*sin(a),z]}
  for(let i=0;i<chrome.length;i++){
    const a=TAU*i/chrome.length,b=TAU*(i+1)/chrome.length;
    for(let z=-360;z<360;z+=40)
      rail.quad(tube(a,z),tube(a,z+40),tube(b,z+40),tube(b,z),chrome[i],chrome[(i+1)%chrome.length]);
  }
  scene.add(weatherTint(rail.mesh('Bay chrome'),0xe4f6ff,0x6676aa,0x68728a,0xf7e1cd));
  mount.block(0,.08,0,.28,.062,.26,0x344556,0x7b8d9d);
  mount.block(0,.142,0,.15,.08,.17,0x667684,0xbcc5c7);
  mount.block(0,.92,0,.148,.084,.162,0x647988,0x9ba8b2);
  for(const s of [-1,1]){
    mount.block(-.094,.142,s*.082,.038,.018,.038,0xb8c2c7);
    mount.block(-.063,.933,s*.038,.019,.023,.02,0x39445a);
  }
  const fitting=mount.mesh('Rail fittings',true);
  const posts=new THREE.InstancedMesh(fitting.geometry,fitting.material,30);
  posts.frustumCulled=false;scene.add(posts);

  function donut(a,b){
    const r=.29+.077*cos(b);
    return [-.23+.077*sin(b),.617+r*cos(a),r*sin(a)];
  }
  for(let i=0;i<72;i++){
    const a=(i-.5)*TAU/72,b=(i+.5)*TAU/72;
    const pigment=(i+2)%18<5?0xfff6df:0xff4a10;
    for(let j=0;j<18;j++){
      const c=TAU*j/18,d=TAU*(j+1)/18;
      ring.quad(donut(a,c),donut(a,d),donut(b,d),donut(b,c),pigment);
    }
    const rope=k=>[-.257-.026*sin(k*4)**2,.615+(.37+.038*sin(k*4)**2)*cos(k),(.37+.038*sin(k*4)**2)*sin(k)];
    ring.strut(rope(a),rope(b),.013,i%2?0xd89e64:0xf3d5a7);
    if(i%18===0){
      for(const d of [-.035,.035])ring.strut(donut(a+d,4.7),rope(a+d),.014,0x956036);
      ring.strut(rope(a-.05),rope(a+.05),.019,0xffeab7);
    }
  }
  ring.block(-.11,.275,0,.06,.67,.17,0x39566b,0xeff8fa);
  ring.block(-.148,.255,0,.36,.038,.22,0x426789);
  ring.block(-.144,.981,0,.30,.041,.072,0x8498ac);
  const saver=ring.mesh('Lifebuoys',true);
  const rings=new THREE.InstancedMesh(saver.geometry,saver.material,3);
  rings.frustumCulled=false;scene.add(rings);
  const matrix=new THREE.Matrix4();
  let previous;
  return camera=>{
    if(!camera)return;
    const {x,z}=camera.position;
    const section=Math.round(z/3.2);
    const show=x>-28;
    posts.visible=rings.visible=show;
    if(!show||previous===section)return;
    previous=section;
    for(let i=0;i<30;i++)posts.setMatrixAt(i,matrix.makeTranslation(33.6,0,(section-15+i)*3.2));
    for(let j=0;j<3;j++)rings.setMatrixAt(j,matrix.makeTranslation(33.6,0,1.6+64*(Math.round(section/20)-1+j)));
    posts.instanceMatrix.needsUpdate=rings.instanceMatrix.needsUpdate=true;
  }
}

function boats(scene) {
  const sails=batch(),wash=batch();
  function sailboat(x,z,k,flip){
    const p=(u,h,v=0)=>[x+u*k*flip,-1.08+h*k,z+v*k];
    const base=flip===1?0xf27948:0x127ba0;
    // Hull contact and a narrow wake, shared by both renderers.
    wash.quad(p(-5,.016,-1.3),p(5.5,.016,-.26),p(5.5,.016,.26),p(-5,.016,1.3),0x192f4a);
    for(let j=0;j<9;j++){
      const side=j%2?1:-1;
      const r=side*(.75+.19*j);
      const x=3.4-1.6*j;
      wash.quad(p(x-.95,.04,r),p(x+2,.04,r-side*.25),
        p(x+1.43,.04,r-side*.02),p(x-1.25,.04,r+side*.19),0xc5e6ed);
    }
    for(const s of [-1,1]){
      const hullAt=(u,h)=>p(-4.5+u*9.55+h*(u-.42),h,
        (.9+.47*sin(u*PI)-.89*u**4)*s*(.8+.2*h));
      for(let j=0;j<8;j++){
        const a=j/8,b=(j+1)/8;
        const strip=(l,u,c,d=c)=>sails.quad(hullAt(a,l),hullAt(b,l),hullAt(b,u),hullAt(a,u),c,d);
        strip(-.18,.2,0x21374a,0x365e76);
        strip(.2,.88,0x969fac,0xfff4d9);
        strip(.88,1.04,0x364864);
        strip(1.04,1.18,0xfff5dc);
      }
      sails.quad(p(-2.35,1.17,.83*s),p(1.35,1.17,.83*s),p(.47,1.60,.68*s),p(-1.9,1.60,.68*s),0x4a5564);
      sails.strut(p(-2,1.63,.66*s),p(.55,1.63,.66*s),.076*k,0xf8eed2);
    }
    sails.strut(p(0,1),p(0,13.85),.095*k,0x493d4b);
    sails.strut(p(-4.7,2),p(0,2),.068*k,0x746755);
    sails.strut(p(-4.62,1.1),p(0,12.97),.026*k,0xf9e1c6);
    sails.strut(p(0,11.94),p(5.13,1.01),.026*k,0xffead9);
    sails.quad(p(0,13.1),p(-1.55,13.44),p(-1.52,13.54),p(0,13.87),0xf7493a);
    // Two curved cloth panels with a reef stripe and an asymmetric belly.
    for(const s of [-1,1]){
      const panel=(u,v)=>p(s*(.13+u*(4.32*(1-v)+.49*sin(v*PI))),
        2.1+v*(s<0?10.7:9.5),.85*sin(u*PI)*sin(v*2.18+1)*(1-v*.66));
      for(let i=0;i<5;i++)for(let j=0;j<10;j++){
        const a=i*.2,b=(i+1)*.2,c=j*.1,d=(j+1)*.1;
        const tint=s<0?(j===0||j===6?base:0xfcd9a2):0xfaefdb;
        const shade=.04+.2*i/4-.038*sin(j*2.0);
        sails.quad(panel(a,c),panel(b,c),panel(b,d),panel(a,d),mix(tint,0x2e4d77,shade),mix(tint,0x2e4d77,shade*.73));
      }
    }
  }
  sailboat(106,70,1.16,1);
  sailboat(168,-84,1.38,-1);
  sailboat(142,262,.94,-1);
  sailboat(331,-212,1.55,1);
  sailboat(376,364,1.23,-1);
  const wake=weatherTint(wash.mesh('Sail wake'),0xffffff,0x507293,0x586985,0xf5e3d9);
  wake.material.transparent=true;
  wake.material.depthWrite=false;
  wake.material.opacity=.44;
  wake.material.forceSinglePass=true;
  scene.add(weatherTint(sails.mesh('Bay regatta'),0xeaffff,0x8baff5,0x87a5c0),wake);

  const hull=batch();
  for(const side of [-1,1]){
    const z=side*1.75;
    hull.quad([-7,-.48,z],[4,-.48,z],[7.6,1.48,z*.18],[-7,1.48,z],0x34475d,0x738498);
    hull.quad([-7,.76,z*1.01],[6.45,.88,z*.49],[7.6,1.48,z*.18],[-7,1.48,z*1.01],0xf2e0cf);
    hull.quad([-7,1.48,z],[7.6,1.48,z*.18],[7.6,1.48,0],[-7,1.48,0],0xffe9c8);
    hull.quad([-2.8,1.48,z*.76],[3,1.48,z*.76],[1.2,3.15,z*.64],[-3.9,3.15,z*.64],0x203452,0x597688);
    // Teal livery, glazing mullions, aft rails and a sloping windscreen.
    hull.quad([-7,.41,z*1.015],[5.85,.46,z*.62],[6.45,.89,z*.50],[-7,.89,z*1.015],0x008a92);
    hull.quad([-4.13,1.44,z*.79],[-2.75,1.44,z*.79],[-3.85,3.18,z*.67],[-4.13,3.18,z*.67],0xfcecd6);
    for(let j=0;j<5;j++){
      const x=-2.79+j*1.42;
      hull.strut([x,1.48,z*.78],[x-1.1-j*.177,3.15,z*.66],.053,0xffead8);
    }
    for(const x of [-6.83,-5.62,-4.41])hull.strut([x,1.42,z],[x,2.22,z],.041,0xffeedb);
    hull.strut([-6.83,2.22,z],[-4.1,2.22,z],.048,0xffeedb);
    hull.block(-4.88,1.47,z*.52,.63,.72,.68,0xe2744e,0xffb46b);
    hull.block(.71,3.42,z*.72,.26,.17,.22,side>0?0x43ffbd:0xff573a);
  }
  hull.quad([3,1.48,-1.33],[3,1.48,1.33],[1.2,3.15,1.12],[1.2,3.15,-1.12],0x26334b,0x87aabc);
  hull.strut([3.03,1.48,0],[1.23,3.15,0],.055,0xf9e0ca);
  // Carry the hull stripes around the transom. The boarding recess, deck
  // rails and life ring share the moving hull's buffer on all three paths.
  const aft=(x,y,z,w,h,color,top=color)=>hull.quad(
    [x,y,z-w/2],[x,y,z+w/2],[x,y+h,z+w/2],[x,y+h,z-w/2],color,top);
  aft(-7,-.48,0,3.5,.89,0x162938,0x445566);
  aft(-7,.41,0,3.5,.48,0x0b6165,0x008a92);
  aft(-7,.89,0,3.5,.59,0xbaada2,0xf2e0cf);
  aft(-7.015,.97,0,1.24,.51,0x314658,0x49606c);
  for(let i=0;i<3;i++)aft(-7.03,1.03+.16*i,0,1.07,.044,0xdbd7c5);
  hull.block(-7.08,.53,0,.47,.13,1.46,0x263745,0xb1a094);
  for(const side of [-1,1]){
    const z=side*1.75;
    hull.strut([-6.83,2.22,z],[-6.83,2.22,z*.34],.048,0xffeedb);
    hull.strut([-6.83,1.48,z*.34],[-6.83,2.22,z*.34],.041,0xffeedb);
    hull.strut([-6.83,1.79,z],[-6.83,1.79,z*.34],.034,0xaeb6b8);
    hull.strut([-6.83,1.79,z],[-4.1,1.79,z],.034,0xbcc1c1);
    hull.block(-6.98,.78,z*.89,.19,.39,.19,0x1a3346);
    hull.block(-5.54,.93,z*1.018,.24,.49,.15,0x29374c,0x586a79);
    hull.strut([3,1.56,z*.87],[5.92,1.65,z*.42],.041,0xe5d5bf);
    hull.strut([5.92,1.65,z*.42],[7.46,1.61,z*.16],.041,0xe5d5bf);
  }
  const buoy=(a,r,x)=>[x,1.91+r*cos(a),1.15+r*sin(a)];
  for(let j=0;j<16;j++){
    const a=j*TAU/16,b=(j+1)*TAU/16,col=j%4?0xff5a22:0xffeedc;
    hull.quad(buoy(a,.22,-7),buoy(b,.22,-7),buoy(b,.38,-7),buoy(a,.38,-7),col);
    hull.quad(buoy(a,.38,-7),buoy(b,.38,-7),buoy(b,.38,-6.86),buoy(a,.38,-6.86),col,0xa8462e);
  }
  hull.block(-4.13,1.48,0,.1,1.67,2.39,0x365477,0x7387a3);
  aft(-4.19,1.48,0,1.02,1.63,0xf6e6d1);
  aft(-4.2,1.54,0,.89,1.54,0x304357,0x17283a);
  for(const side of [-1,1])aft(-4.19,2.32,side*.86,.54,.72,0x102437,0x304e69);
  hull.block(-1.5,3.15,0,5.74,.26,2.8,0xf9e0ca);
  hull.block(-.36,3.25,0,.1,1.44,.1,0x3f445b);
  hull.block(-.36,4.67,0,.5,.17,.32,0xff9951);
  const boat=weatherTint(hull.mesh('Bay commuter'),0xffffff,0x989beb,0x91abc2);
  scene.add(boat);
  const station=scene.userData.bayWater.uniforms.ferry.value;
  const stern=commuterWake(scene);
  return t => {
    ferryTrack(t,station);
    const roll=scene.userData.period===3?1.8:1;
    boat.position.set(station.x,-1.1+.065*roll*sin(t*2.6),station.y);
    boat.rotation.set(.026*roll*sin(t*1.41),-Math.atan2(station.w,station.z),.018*roll*sin(t*2.3),'YZX');
    stern(t,station);
  };
}

function birds(scene) {
  const n=14, data=new Float32Array(n*18);
  const geo=new THREE.BufferGeometry();
  const attr=new THREE.BufferAttribute(data,3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position',attr);
  const flock=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x53415d,side:THREE.DoubleSide}));
  flock.name='Black-winged stilts';
  flock.frustumCulled=false;
  scene.add(flock);
  return t => {
    let index=0;
    for(let i=0;i<n;i++){
      const j=i%7, group=i<7 ? 1 : -1;
      const a=t*.059+group*.12;
      const k=(j%2===0 ? -1 : 1)*j;
      const x=97+55*sin(a)+k*4;
      const y=24+group*5+1.75*sin(t*.63+i*3.3)+.54*j;
      const z=-52+group*108+64*cos(a)+abs(k)*3.26;
      const lift=.24+.37*sin(t*4.8+i*7.24);
      for(const dir of [-1,1]){
        data[index++]=x+.43; data[index++]=y; data[index++]=z;
        data[index++]=x-.24; data[index++]=y; data[index++]=z;
        data[index++]=x-.37-dir*.66;data[index++]=y+lift;data[index++]=z+dir*1.06;
      }
    }
    attr.needsUpdate=true;
  };
}

export function buildBay(scene, solids) {
  let seed=617;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const time=water(scene);
  horizon(scene,rand);
  bridge(scene);
  port(scene);
  const fixtures=parkFurniture(scene,solids,batch);
  const hall=buildCocoon(scene,solids,batch,sign);
  const moveBoat=boats(scene), spray=shoreSpray(scene), fly=birds(scene),updatePromenade=promenade(scene);
  function updateBay(t,camera) {
    if(camera)fixtures(camera);
    hall(camera);
    updatePromenade(camera);
    time.value=t;
    moveBoat(t);
    spray(t,camera);
    fly(t);
  }
  updateBay(0);
  return updateBay;
}
