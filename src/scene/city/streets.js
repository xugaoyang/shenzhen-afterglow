import {buildGreenery} from './greenery.js'
import {addNoise,rainSurface} from './roadGrain.js'
import {trafficSignal} from '../../domain/game.js'
import {buildNightLights} from './afterdark.js'
import * as THREE from 'three';

// Units are metres. Geometry is batched by material rather than by street.
// The boulevard is the easternmost road, with the bay on its east side.
export function buildStreets(scene, solids, atlasSun, sky) {
  const xs = [-360,-240,-120,0], zs = [-300,-180,-60,60,180,300];
  const root = new THREE.Group();
  root.name = '滨海大道';
  scene.add(root);
  let seed = 6471;
  const random = () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
  const {cos,sin,PI} = Math, tau = 2*PI;
  const basic = options => new THREE.MeshBasicMaterial(options);
  const lit = options => new THREE.MeshLambertMaterial(options);
  const makeCanvas = (w,h,options) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d',options);
  };
  function texture(ctx, repeat=true) {
    const map = new THREE.CanvasTexture(ctx.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
    return map;
  }
  const cache = new Map();
  function color(hex) {
    if (typeof hex !== 'number') return hex;
    if (!cache.has(hex)) cache.set(hex,new THREE.Color(hex));
    return cache.get(hex);
  }
  const batches=[];
  class Batch {
    constructor() { this.p=[]; this.c=[]; this.uv=[]; this.ix=[]; }
    vertex(p,hex,u,v) {
      const c=color(hex);
      this.p.push(...p); this.c.push(c.r,c.g,c.b); this.uv.push(u,v);
    }
    tri(a,b,c,hex) {
      const n=this.p.length/3;
      this.vertex(a,hex,0,0); this.vertex(b,hex,1,0); this.vertex(c,hex,1,1);
      this.ix.push(n,n+1,n+2);
    }
    quad(a,b,c,d,hex,u=1,v=1,u0=0,v0=0) {
      const n=this.p.length/3;
      this.vertex(a,hex,u0,v0); this.vertex(b,hex,u,v0);
      this.vertex(c,hex,u,v); this.vertex(d,hex,u0,v);
      this.ix.push(n,n+1,n+2,n,n+2,n+3);
    }
    plane(x,y,z,w,d,hex=0xffffff,u=1,v=1,rotate=false) {
      const xl=x-w/2, xr=x+w/2, zn=z+d/2, zf=z-d/2;
      if (rotate) this.quad([xl,y,zf],[xl,y,zn],[xr,y,zn],[xr,y,zf],hex,u,v);
      else this.quad([xl,y,zn],[xr,y,zn],[xr,y,zf],[xl,y,zf],hex,u,v);
    }
    box(x,y,z,w,h,d,col,bottom=false) {
      const l=x-w/2, r=x+w/2, b=y-h/2, t=y+h/2, f=z+d/2, k=z-d/2;
      this.quad([l,b,f],[r,b,f],[r,t,f],[l,t,f],col);
      this.quad([r,b,k],[l,b,k],[l,t,k],[r,t,k],col);
      this.quad([l,b,k],[l,b,f],[l,t,f],[l,t,k],col);
      this.quad([r,b,f],[r,b,k],[r,t,k],[r,t,f],col);
      this.plane(x,t,z,w,d,col);
      if (bottom) this.plane(x,b,z,w,-d,col);
    }
    // Tapered sections also form trunks, twigs and lighting masts.
    rod(a,b,r1,r2,hex,segments=6) {
      const axis=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      const basis = Math.abs(axis.y)<.95 ? new THREE.Vector3(0,1,0) : new THREE.Vector3(1,0,0);
      const ax = basis.cross(axis).normalize(), az = axis.clone().cross(ax);
      let ap,bp;
      for (let j=0;j<=segments;j++){
        const ang=tau*j/segments;
        const dir=ax.clone().multiplyScalar(cos(ang)).addScaledVector(az,sin(ang));
        const p=[a[0]+r1*dir.x,a[1]+r1*dir.y,a[2]+r1*dir.z];
        const q=[b[0]+r2*dir.x,b[1]+r2*dir.y,b[2]+r2*dir.z];
        if (j) this.quad(ap,p,q,bp,hex);
        ap=p; bp=q;
      }
    }
    add(name,mat,instances,maxDistance=Infinity,lod=null) {
      if (!this.ix.length) return;
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));
      if (mat.map) g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
      g.setIndex(this.ix);
      if (!mat.isMeshBasicMaterial) g.computeVertexNormals();
      mat.vertexColors=true;
      let m;
      if (instances) {
        m=new THREE.InstancedMesh(g,mat,instances.length);
        g.computeBoundingSphere();
        const bounds=[];
        instances.forEach(([x,y,z,scale=1,angle=0],i)=>{
          const mat4=new THREE.Matrix4().makeRotationY(angle).scale(new THREE.Vector3(scale,scale,scale));
          m.setMatrixAt(i,mat4.setPosition(x,y,z));
          bounds.push(g.boundingSphere.clone().applyMatrix4(mat4));
        });
        // Keep the immutable transforms apart from the compact draw buffer.
        m.frustumCulled=false;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        batches.push({mesh:m,bounds,maxDistSq:maxDistance*maxDistance,lod,source:m.instanceMatrix.array.slice(),order:instances.map((_,i)=>i)});
      } else m=new THREE.Mesh(g,mat);
      m.name=name;
      root.add(m);
      this.p=this.c=this.ix=this.uv=null;
      return m;
    }
  }
  const aggregate=(ctx,levels)=>addNoise(ctx,levels,makeCanvas,random);
  const roadCtx=makeCanvas(768,768);
  roadCtx.fillStyle='#45475a'; roadCtx.fillRect(0,0,768,768);
  aggregate(roadCtx,[[12,.045],[69,.035],[320,.063],[768,.14]]);
  for(let i=0;i<2350;i++){
    roadCtx.fillStyle=random()<.5?'#ffe5ca0c':'#14132c13';
    roadCtx.fillRect(768*random(),768*random(),random()*2,random()*5);
  }
  // Smooth tyre wear along both tracks of all four lanes.
  for(const x of [105,286,482,663]) for(const dx of [-32,32]){
    const grad=roadCtx.createLinearGradient(x+dx-28,0,x+dx+28,0);
    grad.addColorStop(0,'#1b182800'); grad.addColorStop(.5,'#1b182830'); grad.addColorStop(1,'#1b182800');
    roadCtx.fillStyle=grad;
    roadCtx.fillRect(x+dx-28,0,56,768);
  }
  for(let n=0;n<12;n++){
    let x=random()*728+20, y=random()*600+30;
    roadCtx.beginPath(); roadCtx.moveTo(x,y);
    for(let j=0;j<14;j++){
      x+=random()*14-7; y+=random()*7;
      roadCtx.lineTo(x,y);
    }
    roadCtx.lineWidth=.5+random(); roadCtx.strokeStyle='#211d2960'; roadCtx.stroke();
  }
  const pavingCtx=makeCanvas(512,512);
  pavingCtx.fillStyle='#968a8a'; pavingCtx.fillRect(0,0,512,512);
  for (let x=0;x<8;x++) for(let y=0;y<8;y++){
    pavingCtx.fillStyle=['#bbb4ad','#bab1ae','#c2b7b1','#bcb3b2'][Math.floor(random()*4)];
    pavingCtx.fillRect(x*64+1,y*64+1,63,63);
    pavingCtx.fillStyle='#e3d9ca80'; pavingCtx.fillRect(x*64+1,y*64+1,63,1);
  }
  aggregate(pavingCtx,[[32,.055],[512,.12]]);
  // A fine underlayer stays visible between short, wind-bent tufts.
  // Keep the same number of random samples as the original lawn so that
  // every tree, street prop and collision point keeps its original position.
  const lawnCtx=makeCanvas(512,512);
  lawnCtx.fillStyle='#6d9147'; lawnCtx.fillRect(0,0,512,512);
  aggregate(lawnCtx,[[8,.115],[48,.085],[256,.076]]);
  for(let i=0;i<2800;i++){
    lawnCtx.fillStyle=random()<.5?'#314e2380':'#c6b35a80';
    lawnCtx.fillRect(random()*512,random()*512,1,3);
  }
  const layoutSeed=seed;
  // Lay down fine strokes in patches, varying their direction and colour
  // with the ground. One path per tint keeps canvas setup cost low.
  for(const hue of ['#233e20a0','#a5b84d85','#45583490','#e6d78179','#799249b3']){
    lawnCtx.strokeStyle=hue;
    lawnCtx.lineWidth=.9+random()*.41;
    lawnCtx.beginPath();
    for(let i=0;i<6800;i++){
      const x=random()*512,y=random()*512;
      const lean=sin(x*.035+y*.056)*1.63+random()*5-2;
      lawnCtx.moveTo(x,y);
      lawnCtx.lineTo(x+lean,y+1.5+random()*4.3);
    }
    lawnCtx.stroke();
  }
  seed=layoutSeed;
  const asphalt=new Batch(), paving=new Batch(), grass=new Batch(), paint=new Batch(), props=new Batch();
  const asphaltMat=basic({map:texture(roadCtx)});
  const skyLight={value:0};
  // Broad reflection of the warm sky in the low-angle asphalt roughness.
  asphaltMat.onBeforeCompile = shader=>{
    shader.uniforms.skyLight=skyLight;
    shader.uniforms.keyDirection=sky?.material.uniforms.sun||{value:new THREE.Vector3(.47,.145,-.88).normalize()};
    shader.vertexShader='varying vec3 vStreetPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vStreetPos = (modelMatrix * vec4(position,1.0)).xyz;');
    shader.fragmentShader='varying vec3 vStreetPos; uniform float skyLight; uniform vec3 keyDirection;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eyeRay = normalize(vStreetPos - cameraPosition);
      float horizon = pow(1.0-abs(eyeRay.y), 4.0);
      float sunlight = pow(max(dot(eyeRay, keyDirection*vec3(1.,-1.,1.)),0.0),18.0);
      if(skyLight>1.5) {
        float puddles = smoothstep(.014,.037,diffuseColor.b);
        outgoingLight += (skyLight>2.5?vec3(.012,.037,.067)*puddles:vec3(.006,.006,.02))*horizon;
      } else if(skyLight>.5) {
        outgoingLight+=vec3(.05,.076,.097)*horizon;
      } else outgoingLight += vec3(0.043,0.037,0.062) * horizon +
        vec3(0.38,0.183,0.063)*sunlight*(0.18+diffuseColor.r*3.1);
      #include <opaque_fragment>
    `);
  };
  const curbCol=0xc5b8b0, stripe=0xf4ebd5, yellow=0xffc345;
  function sidewalk(x,z,w,d) {paving.plane(x,.07,z,w,d,0xffffff,w/5.6,d/5.6)}
  function lawn(x,z,w,d){
    // Interpolate broad, asymmetric patches and cooler edges across a
    // continuous UV field to hide repetition in the tile.
    const rows=Math.ceil(d/2.65),cols=5;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const X=x+w*(i/cols-.5),Z=z+d*(j/rows-.5);
      const patch=.55*cos(X*1.41+Z*.67)+.45*sin(Z*1.18-X);
      const edge=i===0||i===cols;
      const c=new THREE.Color(edge?0xb2d1ca:0xffffff);
      c.multiplyScalar(.925+.21*patch);
      c.r*=1+.20*patch;
      grass.vertex([X,.085,Z],c,X/4.1,-Z/4.1);
      if(i&&j){
        const v=grass.p.length/3-1;
        grass.ix.push(v-cols-2,v-1,v,v-cols-2,v,v-cols-1);
      }
    }
  }
  function grid(x,z,rot) {
    // Local positive t means along the travel direction, negative z or positive x.
    return {
      point:(s,y,t)=>rot?[x+t,y,z+s]:[x+s,y,z-t],
      mark:(s,t,w,d,col=stripe)=>paint.plane(rot?x+t:x+s,.009,rot?z+s:z-t,rot?d:w,rot?w:d,col),
      block:(s,y,t,w,h,d,col)=>props.box(rot?x+t:x+s,y,rot?z+s:z-t,rot?d:w,h,rot?w:d,col)
    };
  }
  function laneArrow(p,side,t,dir,left,turn) {
    const v=(dx,dt)=>p.point(side+dir*dx,.011,t+dir*dt);
    if(turn) {
      paint.quad(v(-.135,-2.8),v(.135,-2.8),v(.135,.77),v(-.135,.77),stripe);
      const leftEdge=Math.min(0,.91*turn),rightEdge=Math.max(0,.91*turn);
      paint.quad(v(leftEdge,.44),v(rightEdge,.44),v(rightEdge,.77),v(leftEdge,.77),stripe);
      const a=v(.65*turn,-.18),b=v(.65*turn,1.4),c=v(1.7*turn,.6);
      if (turn>0) paint.tri(a,c,b,stripe); else paint.tri(a,b,c,stripe);
      return;
    }
    paint.quad(v(-.135,-2.8),v(.135,-2.8),v(.135,1.22),v(-.135,1.22),stripe);
    paint.tri(v(-.63,.8),v(.63,.8),v(0,2.85),stripe);
    if(left) {
      paint.quad(v(0,-1.85),v(0,-1.25),v(-.73,-.24),v(-.73,-.84),stripe);
      paint.tri(v(-.63,-1.33),v(-.63,.14),v(-1.52,-.19),stripe);
    }
  }
  const lampPositions=[], trees=[], palms=[], planters=[], hedges=[];
  const software=scene.userData.software
  // Kerb markings are narrow bands at the corners of intersections. A
  // single city-wide mesh forces every stripe through the software path.
  const corners=new Map()
  const shade=new Batch(), tactile=new Batch();
  const fittings=new Batch(),drain=makeCanvas(512,256);
  // Cast-iron grilles at the gutter and round service covers in the road.
  drain.fillStyle='#4a4950';drain.fillRect(3,3,250,250);
  drain.strokeStyle='#787a7c';drain.lineWidth=4;drain.strokeRect(10,10,236,236);
  drain.fillStyle='#1a202a';
  for(let i=0;i<9;i++)for(const r of [23,136]){
    drain.fillRect(r,23+i*25,97,13);
    drain.fillStyle='#6a6a6d';drain.fillRect(r,36+i*25,97,3);drain.fillStyle='#1a202a';
  }
  drain.beginPath();drain.arc(384,128,124,0,tau);drain.fill();
  for (const r of [114,105,84,67,50,38]){
    drain.strokeStyle=r===114?'#64616a':'#514e53';
    drain.lineWidth=r===114?13:6;drain.beginPath();drain.arc(384,128,r,0,tau);drain.stroke();
  }
  for(let k=0;k<36;k++){
    const a=k*tau/36;
    drain.beginPath();drain.moveTo(384+46*cos(a),128+46*sin(a));
    drain.lineTo(384+105*cos(a),128+105*sin(a));drain.lineWidth=3.6;drain.stroke();
  }
  drain.fillStyle='#9a8f7e';drain.textAlign='center';drain.textBaseline='middle';
  drain.font='bold 29px sans-serif';drain.fillText('雨水',384,128);

  function shadowLine(x,z,tx,tz,w) {
    const radius=w*.5/Math.hypot(tx-x,tz-z),dx=(tz-z)*radius,dz=(x-tx)*radius;
    shade.quad([x+dx,.092,z+dz],[tx+dx,.092,tz+dz],[tx-dx,.092,tz-dz],[x-dx,.092,z-dz],0x252339);
  }
  const postAt=(x,z,r=.18)=>solids.push({x,z,w:2*r,d:2*r});
  function roadSection(x,z,rot) {
    const p=grid(x,z,rot);
    const coastal=x===0 && !rot;
    if(rot) asphalt.plane(x,0,z,101,19,0xffffff,1,101/19,true);
    for(const sign of [-1,1]) {
      p.mark(.15*sign,0,.115,89,yellow);
      p.mark(9.08*sign,0,.15,100.9);
      p.mark(4.67*sign,sign*30.55,.135,26.5);
      for(let t=-40;t<=15;t+=8) p.mark(4.67*sign,sign*t,.145,3.2);
      p.mark(4.66*sign,43.6*sign,8.88,.36);
      for(let s=-8.34;s<=8.4;s+=.81) p.mark(s,47.02*sign,.468,3.65);
      for(const center of [2.45,6.87]){
        const terminal=rot?(x+60*sign===0||x+60*sign===-360):Math.abs(z-60*sign)===300;
        const edge=rot?(z===-300?1:z===300?-1:0):(x===-360?1:x===0?-1:0);
        const turn=terminal?(edge*sign || (center<3?-1:1)):0;
        for(const t of [34.8,-7]) laneArrow(p,sign*center,t*sign,sign,center<3&&edge*sign!==1,turn);
      }
      p.block(9.57*sign,.025,0,.14,.13,101,curbCol);
      for(const t of [-38,-12,14,38]){
        const s=9.335*sign,pt=(dx,dz)=>p.point(s+dx,.012,t+dz);
        fittings.quad(pt(-.14,-.43),pt(.14,-.43),pt(.14,.43),pt(-.14,.43),0xffffff,.498,.999,.001,.001);
      }
      const hatch=(dx,dz)=>p.point(sign*5.58+dx,.012,sign*23+dz);
      fittings.quad(hatch(-.4,-.4),hatch(.4,-.4),hatch(.4,.4),hatch(-.4,.4),0xffffff,1,1,.5,0);

      const [mx,,mz]=p.point(13.26*sign,0,0);
      tactile.plane(mx,.08,mz,rot?101:.42,rot?.42:101,0xffffff,1,230,rot);
      // Yellow-black warning strips near junction corners.
      for (let i=0;i<9;i++) {
        for(const dir of [-1,1]) {
          const t=dir*(44+i*.7), col=i%2?0x383b46:0xffbf37;
          const a=p.point(9.48*sign,.11,t-.35*sign), b=p.point(9.48*sign,.11,t+.35*sign);
          let band=props
          if(software){
            const id=Math.round(a[0]/120)+8*Math.round((a[2]-60)/120)
            if(!corners.has(id))corners.set(id,new Batch())
            band=corners.get(id)
          }
          band.quad(b,a,p.point(9.64*sign,.11,t-.35*sign),p.point(9.64*sign,.11,t+.35*sign),col);
          band.quad(b,p.point(9.48*sign,0,t+.35*sign),p.point(9.48*sign,0,t-.35*sign),a,col);
        }
      }
      for(const t of [-33,10,39]) {
        const [sx,,sz]=p.point(10.45*sign,0,t);
        const angle = (rot?-PI/2:0)+(sign<0?PI:0);
        if((t!==39 || coastal) && !(t===10 && sign===-1)) lampPositions.push([sx,0,coastal && z===120 && sign===1 && t===-33 ? sz+4 : sz,1,angle]);
      }
      const spots = coastal ? [-41,-20,2,23,43] : [-36,-12,12,36];
      for(let i=0;i<spots.length;i++){
        // Keep a clear sightline between the seaside photo point and the tower.
        const t=coastal && z===120 && sign===1 && i===3 ? 31 : spots[i];
        const [px,,pz]=p.point(sign*(coastal?11.76:11.32),0,t);
        const clear=px>0 && (Math.abs(pz-120)<6 || Math.abs(pz+216)<6);
        if (clear) continue;
        // Preserve the stadium entrance and keep the downstream tree seed stable.
        if (coastal && px<0 && z===-120 && i===2) {random();random();continue;}
        // High palm crowns open the view of the entrance and the corner
        // shop without moving the wells, collision posts or adjacent lights.
        const entryPalm=(coastal&&sign<0&&(z===-120||(z===120&&i===3)))||
          (rot&&x===-60&&z===-60&&sign<0&&i===3);
        if (entryPalm || (coastal && (sign===1||i%2===0))) {
          const height=entryPalm?1.18+random()*.13:.88+random()*.36;
          palms.push([px,.07,pz,height,random()*tau]);
        } else trees.push([px,.07,pz,.82+random()*.32,random()*tau]);
        planters.push([px,.07,pz,1,rot?PI/2:0]);
        postAt(px,pz,.23);
      }
    }
  }
  // The four continuous avenues run through the junctions. Cross streets
  // only fill the space between them, so there is no depth fighting.
  for(const x of xs) {
    asphalt.plane(x,0,0,19,619,0xffffff,1,619/19);
    for(let i=0;i<5;i++) roadSection(x,zs[i]+60,false);
  }
  for(const z of zs) for(let i=0;i<3;i++)roadSection(xs[i]+60,z,true);
  for(let i=0;i<3;i++) for(let j=0;j<5;j++) sidewalk(xs[i]+60,zs[j]+60,101,101);
  sidewalk(-484.75,0,230.5,619);
  sidewalk(21.75,0,24.5,619);
  sidewalk(-283,414.75,634,210.5);
  sidewalk(-283,-414.75,634,210.5);
  for (const d of [-1,1]) {
    props.box(-180,.04,309.59*d,379,.16,.18,curbCol);
    paint.plane(-180,.009,309.05*d,379,.12,stripe);
  }
  props.box(-369.59,.04,0,.18,.16,619,curbCol);
  paint.plane(-369.05,.009,0,.12,619,stripe);
  props.box(9.59,.04,0,.18,.16,619,curbCol);
  paint.plane(9.05,.009,0,.12,619,stripe);
  asphalt.add('Asphalt',asphaltMat);
  const drains=fittings.add('Storm drains',basic({map:texture(drain,false),alphaTest:.45,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  const footpaths=paving.add('Granite footpaths',basic({map:texture(pavingCtx)}));
  const roadPaint=paint.add('Lane guidance',basic({polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  const position=roadPaint.geometry.attributes.position
  const uv=new THREE.BufferAttribute(new Float32Array(position.count*2),2)
  // Match the rotated UVs of the 19 m wide roads.
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i)
    const dx=x-120*Math.round(x/120)
    if(Math.abs(dx)<=9.5)uv.setXY(i,.5+dx/19,(309.5-z)/19)
    else uv.setXY(i,.5+(z-60-120*Math.round((z-60)/120))/19,(x-120*Math.floor(x/120)-9.5)/19)
  }
  roadPaint.geometry.setAttribute('uv',uv)

  const tile=makeCanvas(64,64);
  tile.fillStyle='#a58456';tile.fillRect(0,0,64,64);
  tile.fillStyle='#d9ae64';tile.fillRect(0,1,63,62);
  for(let i=0;i<4;i++){
    tile.fillStyle='#be8a43';tile.fillRect(6+i*14,6,7,54);
    tile.fillStyle='#ebc179';tile.fillRect(7+i*14,5,6,52);
  }
  const tactileTiles=tactile.add('Tactile paving',basic({map:texture(tile)}));

  // Long narrow waterfront gardens are broken by paths to the sea.
  const breaks = [-325,-276,-240,-216,-180,-120,-60,0,60,120,180,240,300,325];
  const seats=[],verges=[];
  for(let i=1;i<breaks.length;i++) {
    const a=breaks[i-1]+5, b=breaks[i]-5, mid=(a+b)/2;
    lawn(19.37,mid,8.7,b-a);
    for(let f=a+2.43;f<b-2.4;f+=5)verges.push([19.37,.085,f,1,verges.length%2?PI:0]);
    props.box(15.08,.09,mid,.16,.14,b-a,0xd6c2a6);
    props.box(23.64,.09,mid,.16,.14,b-a,0xd6c2a6);
    for(let z=a+3;z<b-1;z+=15) {
      const palmAt=[21+random()*1.1,.07,z===158?z+5:z,.69+random()*.24,random()*tau];
      if (Math.abs(z-113)>2) {
        palms.push(palmAt);
        postAt(palmAt[0],palmAt[2],.2);
      }
      hedges.push([16.35+.15*sin(z*.31),.07,z,.8+random()*.27,.068*cos(z*.14)]);
    }
    if (b-a>15) seats.push([24.8,.07,mid,1,0],[24.8,.07,mid+5,1,0]);
  }
  const lawns=grass.add('Seaside lawns',basic({map:texture(lawnCtx)}));
  // Shared street furniture.
  const dark=0x3a4859, metal=0x778b95;
  const lamp=new Batch(), lampLED=new Batch();
  lamp.rod([0,0,0],[0,8,0],.115,.062,metal);
  lamp.rod([0,0,0],[0,.82,0],.21,.156,dark);
  lamp.rod([0,7.6,0],[-1,8.28,0],.068,.058,metal);
  lamp.rod([-1,8.28,0],[-2.2,8.53,0],.061,.045,metal);
  lamp.box(-2.51,8.54,0,1.15,.116,.35,dark,true);
  lampLED.box(-2.51,8.469,0,1.04,.045,.31,0xffefb0,true);
  for (const [x,,z,,angle] of lampPositions) {
    const px=x-6.33,pz=z+11.85;
    shadowLine(x,z,px,pz,.145);
    shadowLine(px,pz,px-2.7*cos(angle),pz+2.7*sin(angle),.16);
  }
  lamp.add('Lighting masts',lit(),lampPositions);
  const leds=lampLED.add('Street lights',basic(),lampPositions);
  const seat=new Batch();
  for(let n=0;n<5;n++) seat.box(.08+n*.129,.45,0,.12,.069,2.36,0xae6142);
  for(let n=0;n<3;n++) seat.box(-.03*n,.625+n*.14,0,.068,.122,2.36,0xbf7957);
  for(const end of [-.94,.94]){
    seat.box(.32,.24,end,.47,.43,.095,dark);
    seat.rod([.47,.47,end],[.46,.685,end],.029,.031,metal,6);
    seat.rod([.46,.685,end],[.413,.726,end],.031,.029,metal,6);
    seat.rod([.413,.726,end],[.007,.726,end],.029,.029,metal,6);
    for(let j=0;j<5;j++)seat.box(.08+j*.129,.487,end,.018,.01,.018,metal);
    seat.box(.32,.102,end,.51,.057,.176,metal);
    seat.box(-.026,.64,end,.074,.65,.09,dark);
  }
  for (const [x,,z] of seats) shadowLine(x+.21,z,x-.44,z+1.24,2.19);

  seat.add('Waterfront seating',lit(),seats,114);
  const planter=new Batch();
  planter.plane(0,.016,0,1.57,3.85,0xcac4bb);
  planter.plane(0,.022,0,1.38,3.64,0x564b42);
  planter.add('Tree wells',lit(),planters);
  const updateGarden=buildGreenery({atlasSun,Batch,makeCanvas,texture,trees,palms,hedges,planters,verges,software:scene.userData.software});
  // Project the silhouettes farther at sunset. Switching daylight only
  // touches these two buffers, not the individual trees or shadow textures.
  const treeShadows=[];
  const swayTime={value:0};
  function shadowTexture(isPalm) {
    const ctx=makeCanvas(512,512);
    ctx.fillStyle='#18182d'; ctx.strokeStyle='#18182d';
    ctx.translate(256,256);
    if(isPalm) {
      ctx.beginPath();ctx.arc(0,0,24,0,tau);ctx.fill();
      for(let i=0;i<18;i++){
        ctx.rotate(2.4);
        const r=128+random()*104;
        ctx.lineWidth=4;
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(r,0);ctx.stroke();
        for(let j=0;j<31;j++) {
          const a=j/31, w=sin(a*PI)**.69*(27+random()*9);
          for (const side of [-1,1]) {
            ctx.beginPath();ctx.moveTo(r*a,0);ctx.lineTo(r*a+w*.76,side*w);
            ctx.lineTo(r*a+7,0);ctx.fill();
          }
        }
      }
    } else {
      for(let i=0;i<65;i++){
        const t=random()*tau,r=Math.sqrt(random())*191,x=r*cos(t),y=r*sin(t);
        ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(x,y);ctx.stroke();
        for(let j=0;j<51;j++){
          const a=random()*tau,d=random()*50;
          ctx.beginPath();ctx.ellipse(x+d*cos(a),y+d*sin(a),5+random()*9,3+random()*6,a,0,tau);ctx.fill();
        }
      }
    }
    return texture(ctx,false);
  }
  function castShadows(instances,isPalm) {
    const crowns=new Batch(), trunks=new Batch();
    const opts={transparent:true,opacity:.37,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true};
    const surface=basic({...opts,map:shadowTexture(isPalm)});
    surface.onBeforeCompile=shader=>{
      shader.uniforms.swayTime=swayTime;
      shader.vertexShader='uniform float swayTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed.x += .044*sin(swayTime*1.9+position.z*.59);
        transformed.z += .038*cos(swayTime*1.3+position.x*.8);`);
    };
    for(const [x,,z,scale] of instances){
      const dx=-.47*scale,dz=.88*scale,l=isPalm?13.3:8.5;
      const p=(a,b)=>[x+dx*a+dz*b,.093,z+dz*a-dx*b];
      const w=isPalm?4.5:3.79;
      crowns.quad(p(l+w*1.7,-w),p(l+w*1.7,w),p(l-w*1.7,w),p(l-w*1.7,-w),0xffffff);
      trunks.quad(p(0,-.22),p(0,.22),p(l,.12),p(l,-.12),0x262438);
    }
    const crown=crowns.add('Leaf shadows',surface),trunk=trunks.add('Trunk shadows',basic(opts));
    for(const m of [crown,trunk]){
      atlasSun?.receive(m.material,1,.0013,true);
      const pos=m.geometry.attributes.position;
      const sunset=pos.array.slice(),day=sunset.slice();
      for(let i=0;i<instances.length;i++){
        const [x,,z]=instances[i];
        for(let k=0;k<4;k++){
          const j=i*12+k*3,a=(day[j]-x)*(-.47)+(day[j+2]-z)*.88;
          day[j]+=a*.47*.39;day[j+2]-=a*.88*.39;
        }
      }
      treeShadows.push(noon=>{pos.array.set(noon?day:sunset);pos.needsUpdate=true});
      m.frustumCulled=false;
    }
  }
  castShadows(trees,false); castShadows(palms,true);
  const pier=new Batch(),rails=[];
  for(let i=-130;i<130;i++) rails.push([33.6,.07,i*3.2]);
  pier.box(0,.51,0,.105,1.02,.118,0x6c818f);
  props.box(33.6,1.06,0,.13,.105,832,0xc2c7be);
  for (let j=0;j<3;j++) props.box(33.6,.29+.24*j,0,.037,.042,832,0x8999a5);
  pier.add('Seawall railing',lit(),rails);
  props.box(33.86,-.71,0,.28,1.81,1040,0xb4a8a2);
  props.box(33.35,-1.4,0,1.3,2.83,1040,0x88849a);

  // One canvas atlas for all bilingual gantry panels.
  const labels=[
    ['春茧体育场','SPRING COCOON',0], ['深圳湾公园','SHENZHEN BAY PARK',0],
    ['南山大道','NANSHAN AVE',-1], ['深圳湾口岸','SHENZHEN BAY PORT',0],
    ['科技园','HI-TECH PARK',0], ['后海大道','HOUHAI AVE',1],
    ['海岸城','COASTAL CITY',0], ['滨海大道','BINHAI AVE',1],
    ['人才公园','TALENT PARK',-1], ['市民中心','CIVIC CENTER',0]
  ];
  const signs=new Batch(), atlas=makeCanvas(1536,5*320), signLights=[];
  const font='Arial, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  labels.forEach(([cn,en,turn],i)=>{
    atlas.save(); atlas.translate(i%2*768,Math.floor(i/2)*320);
    atlas.fillStyle=i%2?'#007564':'#0665a5'; atlas.fillRect(0,0,768,320);
    atlas.lineWidth=6;atlas.strokeStyle='#fffef3';atlas.strokeRect(10,10,748,300);
    atlas.fillStyle='#fffef3';atlas.textAlign='center';atlas.textBaseline='middle';
    atlas.font='bold 111px '+font; atlas.fillText(cn,379,91,700);
    atlas.font='bold 42px '+font; atlas.fillText(en,379,180,700);
    atlas.translate(384,253);atlas.rotate(turn*.5*PI);
    atlas.beginPath();atlas.moveTo(-12,39);atlas.lineTo(12,39);
    atlas.lineTo(12,0);atlas.lineTo(36,0);atlas.lineTo(0,-39);
    atlas.lineTo(-36,0);atlas.lineTo(-12,0);atlas.fill();
    atlas.restore();
  });
  function gantry(x,z,angle,first,second){
    const pt=(s,y,t)=>[x+s*cos(angle)+sin(angle)*t,y,z-s*sin(angle)+cos(angle)*t];
    props.rod(pt(10.48,0,0),pt(10.48,8.12,0),.19,.134,metal,8);
    props.rod(pt(10.48,0,0),pt(10.48,.68,0),.30,.24,dark);
    for(const y of [6.12,7.64]) props.rod(pt(10.48,y,0),pt(-.33,y,0),.091,.088,metal);
    for(let i=0;i<8;i++){
      props.rod(pt(10.48-1.33*i,i%2===0?6.12:7.64,0),
        pt(10.48-1.33*(i+1),i%2===0?7.64:6.12,0),.049,.049,dark,4);
    }
    for(let i=0;i<2;i++){
      const id=i?second:first, l=-.59+i*5.26, r=l+5.15;
      signLights.push([...pt((l+r)*.5,6.89,.26),angle,id]);
      const u=(id%2)*.5,v=1-Math.floor(id/2)*.2;
      const y0=5.77,y1=8.01;
      props.quad(pt(r,y0,.1),pt(l,y0,.1),pt(l,y1,.1),pt(r,y1,.1),0x81959d);
      props.quad(pt(l,y0,.1),pt(r,y0,.1),pt(r,y0,.19),pt(l,y0,.19),dark);
      signs.quad(pt(l,y0,.19),pt(r,y0,.19),pt(r,y1,.19),pt(l,y1,.19),
        0xffffff,u+.499,v-.001,u+.001,v-.199);
    }
    const [px,,pz]=pt(10.48,0,0); postAt(px,pz,.24);
    shadowLine(px,pz,px-6.12,pz+11.4,.28);
    const corners=[[0,5.77],[0,8.01],[9.8,8.01],[9.8,5.77]].map(([s,y])=>{
      const [x,,z]=pt(s,0,0);
      return [x-y*.75,.092,z+y*1.41];
    });
    shade.quad(...corners,0x353045);
  }
  gantry(0,144,0,0,1);gantry(0,-30,0,2,3);gantry(0,-189,PI,6,8);
  gantry(-120,105,0,4,5);gantry(-120,-135,PI,6,7);
  gantry(-240,252,0,9,4);gantry(-360,-258,PI,6,7);
  gantry(-194,60,-PI/2,8,7);gantry(-312,180,-PI/2,6,7);
  gantry(-45,-60,PI/2,2,4);gantry(-48,-180,PI/2,9,4);
  signs.add('Direction signs',basic({map:texture(atlas,false)}));
  const lights=new Batch(), poles=[];
  const lamps=['red','amber','green'].map((name,i)=>({name,geo:new Batch(),color:[0xff304b,0xffbd34,0x36ffbb][i]}));
  lights.rod([10.53,0,0],[10.53,6.42,0],.124,.079,metal);
  lights.rod([10.53,6.12,0],[1.91,6.12,0],.084,.067,metal);
  lights.rod([10.53,5.04,0],[7.46,6.12,0],.062,.053,metal,4);
  for(const x of [2.52,6.88]){
    lights.box(x,5.98,.125,1.34,.57,.25,0x202837,true);
    lights.box(x,6.3,.264,1.42,.069,.44,0x334352,true);
    for (let i=-1;i<=1;i++){
      const cx=x+.41*i;
      const off=i===1?0x224444:i===-1?0x552438:0x51402d;
      for(let q=0;q<8;q++){
        const a=tau*q/8,b=tau*(q+1)/8;
        for(const lamp of lamps)lamp.geo.tri([cx,5.98,.26],[cx+.169*cos(a),5.98+.169*sin(a),.26],
          [cx+.169*cos(b),5.98+.169*sin(b),.26],lamp===lamps[i+1]?lamp.color:off);
      }
    }
  }
  for (const x of xs) for (const z of zs){
    if(Math.abs(z)<300)poles.push([x,0,z-10.9,1,0],[x,0,z+10.9,1,PI]);
    if(x<0 && x>-360)poles.push([x-10.9,0,z,1,PI/2],[x+10.9,0,z,1,-PI/2]);
  }
  lights.add('Signal posts',lit(),poles);
  for(const lamp of lamps){
    lamp.geo.add('Traffic signals '+lamp.name,basic(),poles);
    batches.at(-1).signal=lamp.name;
  }
  const phases=poles.map(([px,,pz,,angle])=>({
    x:Math.round(px/120)*120,z:Math.round((pz-60)/120)*120+60,
    axis:Math.abs(sin(angle))>.5?'x':'z'
  }));
  // Reflective guardrails at the ends of the playable street grid.
  const guard=new Batch(),chevrons=new Batch(),barriers=[];
  guard.box(0,.53,0,18.7,.39,.2,0xcac2b4);
  for(let i=-4;i<=4;i++) guard.box(2.22*i,.4,0,.15,.8,.16,dark);
  for(const sign of [-1,1]) {
    const x=sign*3.9;
    guard.box(x,1.09,0,.1,1.35,.14,dark);
    guard.box(x,1.53,0,2.12,.92,.1,0x273b48);
    for(let i=-1;i<=1;i++) {
      const p=(dx,dy)=>[x+sign*(i*.63+dx),1.53+dy,.061];
      for (const side of [-1,1]) {
        chevrons.quad(p(-.08,0),p(.2,0),p(-.04,side*.38),p(-.34,side*.38),0xffcf42);
      }
    }
  }
  for(const x of xs) {
    if(x!==0)barriers.push([x,0,-311,1,0]);
    barriers.push([x,0,311,1,PI]);
  }
  for(const z of zs) barriers.push([-371,0,z,1,PI/2],[10.04,0,z,1,-PI/2]);
  for(const z of zs) solids.push({x:10.04,z,w:.2,d:18.7});
  guard.add('Guard rails',lit(),barriers);
  chevrons.add('Reflective panels',basic({side:THREE.DoubleSide}),barriers);
  const furniture=lit()
  props.add('Street furniture',furniture);
  const bands=Array.from(corners.values(),batch=>batch.add('Kerb markings',furniture))
  for(const mesh of bands)mesh.geometry.computeBoundingSphere()
  shade.add('Furniture shadows',basic({side:THREE.DoubleSide,transparent:true,opacity:.26,depthWrite:false,forceSinglePass:true}));

  // Fork only after all scenery has consumed its random samples. The spare
  // material can be compiled without temporarily applying rain to the city.
  const dryPaint=roadPaint.material;
  const rainPaint=new THREE.Mesh(roadPaint.geometry,dryPaint.clone());
  rainPaint.material.color.setHex(0xa5c9eb);
  const {prepareRain,prepareRainAsync}=rainSurface(seed,makeCanvas,texture,rainPaint.material);
  for(const mat of [asphaltMat,drains.material,footpaths.material,dryPaint,rainPaint.material,tactileTiles.material,lawns.material])atlasSun?.receive(mat,.94,.00132)
  const dry=asphaltMat.map;
  const shadows=root.children.filter(m=>m.name.endsWith('shadows'));
  const nightLights=buildNightLights(scene,root,lampPositions,signLights,poles,phases);
  let weather;
  function lighting(mode){
    if(mode===weather)return;
    weather=mode;
    const rain=mode==='rain',dark=mode==='night'||rain,day=mode==='day';
    skyLight.value=rain?3:dark?2:day?1:0;
    asphaltMat.map=rain?prepareRain():dry;
    asphaltMat.color.setHex(rain?0x4b6483:dark?0x6a738e:0xffffff);
    roadPaint.material=rain?rainPaint.material:dryPaint;
    dryPaint.color.setHex(dark?0xa1a8db:0xffffff);
    footpaths.material.color.setHex(rain?0x384e67:dark?0x454e72:0xffffff);
    tactileTiles.material.color.copy(footpaths.material.color);
    if(rain)drains.material.color.setHex(0x91b0cf);
    else drains.material.color.copy(dryPaint.color);
    lawns.material.color.setHex(dark?0x395b80:day?0xfafffa:0xe5c8af);
    leds.material.color.setHex(day?0x9a9ba9:0xffffff);
    for(const shadow of shadows)shadow.visible=!dark;
    if(!dark)for(const apply of treeShadows)apply(day);
  }

  // A single instanced mesh spans the entire district. Cull each instance
  // on view changes so mobile GPUs don't process foliage behind the player.
  const frustum=new THREE.Frustum(), projectionView=new THREE.Matrix4();
  function updateStreets(camera,t=0) {
    lighting(scene.userData.weather||'sunset');
    updateGarden(weather,t);
    swayTime.value=t;
    camera.updateMatrixWorld();
    projectionView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projectionView);
    for(const p of phases)p.state=trafficSignal(p.x,p.z,t,p.axis);
    nightLights(camera,weather==='night'||weather==='rain',t);
    for(const mesh of bands){
      mesh.visible=mesh.geometry.boundingSphere.center.distanceToSquared(camera.position)<125*125
    }
    for(const {mesh,bounds,source,order,signal,maxDistSq,lod} of batches) {
      let n=0,changed=false;
      const out=mesh.instanceMatrix.array;
      for(let i=0;i<bounds.length;i++) {
        if((signal&&phases[i].state!==signal)||!frustum.intersectsSphere(bounds[i])||
          bounds[i].center.distanceToSquared(camera.position)>maxDistSq) continue;
        // Both LODs use the exact same trunk base, regardless of the
        // different sizes of the twig and canopy bounding spheres.
        if(lod){
          const dx=source[16*i+12]-camera.position.x,dz=source[16*i+14]-camera.position.z
          if((dx*dx+dz*dz<lod.distances[i])!==lod.near)continue
        }
        if(order[n]!==i) {
          changed=true;
          for(let k=0;k<16;k++) out[n*16+k]=source[i*16+k];
          order[n]=i;
        }
        n++;
      }
      mesh.count=n;
      mesh.visible=n!==0;
      if(changed)mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return Object.assign(updateStreets,{prepareRain,prepareRainAsync,rainPaint});
}
