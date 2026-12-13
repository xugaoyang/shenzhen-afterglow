import * as THREE from 'three';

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
  const material = new THREE.ShaderMaterial({
    uniforms:{clock},
    vertexShader:`
      varying vec3 world;
      void main() {
        vec4 p = modelMatrix * vec4(position,1.);
        world = p.xyz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }
    `,
    fragmentShader:`
      varying vec3 world;
      uniform float clock;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(.1031,.11369,.13787));
        q += dot(q, q.yzx + 19.19);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
      }
      void main() {
        vec3 delta = world-cameraPosition;
        float dist = length(delta);
        vec2 view = normalize(delta.xz+vec2(.001));
        vec2 sun = normalize(vec2(.47,-.88));
        float light = max(dot(sun,view),0.);
        vec2 p = vec2(dot(world.xz,vec2(-sun.y,sun.x)),dot(world.xz,sun));
        // Reduce ripple frequency at grazing angles to keep the highlights stable.
        vec2 uv = p * vec2(.26,1.8);
        float swell = noise(uv*.33 + vec2(.07,-.31)*clock);
        vec2 small = uv + vec2(.24,.72)*clock + vec2(1.8,2.5)*swell;
        float detail = 1.-smoothstep(.6,4.,length(fwidth(small)));
        float ripple = mix(swell, noise(small), .65*detail);
        float n = ripple-.5;
        float facing = dot(view,vec2(-sun.y,sun.x)) + n*.14;
        float amber = exp(-6.*facing*facing)*light;
        float shine = exp(-125.*facing*facing)*light;
        float foam = smoothstep(.62,.86,ripple);
        float distanceTint = smoothstep(.0,1.,dist/420.);
        vec3 rgb = mix(vec3(.075,.37,.46), vec3(.58,.61,.75),sqrt(distanceTint));
        rgb += n * vec3(.22,.24,.22) + .09*foam;
        rgb = mix(rgb,vec3(.98,.57,.51), amber*(.22+.39*distanceTint+.37*n));
        rgb = mix(rgb,vec3(1.,.74,.47),shine*(.4+.45*ripple));
        rgb += vec3(1.,.81,.52)*smoothstep(.26,.45,n+.34*shine+.11*amber)
               *(.3+.93*shine)*(.28+.72*detail);
        // Dark water under the viaduct and glints at the stone seawall.
        float bridge = abs(world.z+355.+.13*(world.x-34.)-n*3.);
        rgb *= .80+.20*smoothstep(5.,13.,bridge);
        float coast = world.x-34.+n*.8;
        rgb *= .68+.32*smoothstep(.0,2.,coast);
        rgb += vec3(.42,.58,.58)*(1.-smoothstep(.0,.6,coast))*foam;
        rgb = mix(rgb,vec3(.97,.72,.66),smoothstep(300.,1450.,dist));
        gl_FragColor = vec4(pow(clamp(rgb,0.,1.),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }
    `
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(4500,9000),material);
  plane.rotation.x = -PI/2;
  plane.position.set(34+2250,-1.1,0);
  plane.name = 'Shenzhen Bay • water';
  scene.add(plane);
  return clock;
}

function horizon(scene, rand) {
  const land = batch();
  // Several distinct ridgelines. The colors include aerial perspective.
  function polar(a, r, y) { return [34+r*sin(a),y,-r*cos(a)]; }
  const coast = [
    [1450,159,0xd996a3,0xffc6a1],
    [1070,105,0x9e83a8,0xe3a3a4],
    [825,70,0x746f96,0xb693a4]
  ];
  coast.forEach(([radius, peak, upper, lower], k) => {
    let last;
    for (let i=-27; i<=297; i++) {
      const a = i*PI/270, t = a+2.1*k;
      const r = radius + 24*sin(t*14) + 14*cos(t*23);
      const fade = min(1, (i+27)/27, (297-i)/27);
      const h = fade*peak*max(.08,.64 + .23*sin(10*t)+.16*sin(23*t)+.09*sin(49*t)+.09*rand());
      const pts = [polar(a,r-72,-3),polar(a,r,h)];
      if (last) {
        const warm = Math.exp(-((a-.57)**2)*11);
        const tint = mix(upper,0xffb088,warm*.38+rand()*.04);
        land.quad(last[0],pts[0],pts[1],last[1],lower,tint);
      }
      last = pts;
    }
  });

  // A narrow strip of distant buildings, interrupted by the hills.
  for (const [start, count, rad] of [[.08,22,705],[.76,16,660],[1.18,25,704],[1.94,31,673],[2.68,20,688]]) {
    for (let i=0; i<count; i++) {
      const [x,,z] = polar(start+i*.011,rad+rand()*42,0);
      const height = 5 + (8 + 47*rand()**2)*sin(i*PI/count);
      const w = 6+rand()*12, color = mix(0x635e84,0xc68f9a,rand()*.72);
      land.block(x,-2,z,w,height,w,0xb396a3,color);
      if (height>22) {
        land.block(x-w*.43,1,z,w*.15,height-3,w*1.025,0xd99c90,0xf6b28e);
        land.block(x,height-2,z,w*.55,2.3,w*.6,color);
      }
    }
  }
  scene.add(land.mesh('Across the bay',false,false));
}

function bridge(scene) {
  const b = batch();
  const z = x => -355-.13*(x-34);
  const level = x => 12+5*sin(PI*min(1,(x-34)/430));
  const deck = (x, w, dy=0) => [x,level(x)+dy,z(x)+w];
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
      b.strut(deck(x,s*5,1),deck(x,s*5,4.6),.14,0xc5a19e);
      b.strut(deck(x,s*5,4.6),deck(x,s*3.6,4.6),.25,0xffebbc);
    }
    if (x<=82 || (x>=226 && x<=274) || x>=418) {
      b.block(x,-2,z(x),2.5,level(x),6,0x605b78,0xb4939a);
      b.block(x,level(x)-4.4,z(x),5,1.8,9,0x796e89);
    }
  }
  // Inclined sculptural masts and mirrored cable fans.
  for (const [x,dir] of [[154,-1],[346,1]]) {
    const h = level(x);
    b.block(x,-2,z(x),13,3,21,0x827a93);
    for (const s of [-1,1]) {
      const base = [x,-.5,z(x)+s*7.5];
      const top = [x+dir*12,h+62,z(x)+s*1.4];
      const foot = [x,h+5,z(x)+s*7.5];
      b.strut(base,foot,4,0xc3a8a6,3.1);
      b.strut(foot,top,3.2,0xfde3c6,1.45);
      b.strut([x-dir*1.7,h+4,z(x)+s*8.2],[top[0]-dir*.6,top[1],top[2]+s*.5],1.25,0xaea1b3,.6);
      if (s===1) {
        for (let j=1; j<=13; j++) {
          const u = .27+j*.052;
          const anchor = foot.map((v,i) => lerp(v,top[i],u));
          for (const side of [-1,1]) b.strut(anchor,deck(x+side*(8+6.5*j),6,1),.30,0xffe2c0);
        }
      }
    }
    b.block(x+dir*12,h+61.5,z(x),1.5,1.25,3,0xff7457);
  }
  scene.add(b.mesh('Shenzhen Bay Bridge'));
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
  scene.add(b.mesh('Shenzhen Bay Port'));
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

function stadium(scene, solids) {
  const framework = batch(), skin = batch();
  // The oval opening sits off-center within the longer outer shell.
  const rim = (a,t,offset=0) => {
    const b = cos(t*PI*.5), r = sin(t*PI*.5), side = cos(a);
    const x = (14 + 17.5*b + offset)*side*(1-.07*sin(a));
    const z = (16 + 26*b + offset)*sin(a) - 8*(1-b);
    const y = 2.25+side*side*2.45 + r*(12.95-1.5*side*side) + 1.3*sin(a);
    return [x-60,y,z-120];
  };
  const footprint = (a,h,k) => [-60+31.5*cos(a)*(1-.07*sin(a))*k,h,-120+42*sin(a)*k];
  const panels=64, step=TAU/panels;
  const ring = (a, h, w=0) => [-60+(14+w)*cos(a),h,-128+(16+w)*sin(a)];
  for(let i=0; i<panels; i++) {
    const a=i*step, b=a+step;
    const f=(angle,h,k) => footprint(angle,h,k);
    const low = (angle,k) => {
      const p=f(angle,0,k); p[1]=rim(angle,0)[1]+1.7; return p;
    };
    // Glazed lobby, bright eaves and a tiered plinth.
    const glass = i%7===2 || i%7===3 ? 0xd68a59 : 0x52738b;
    skin.quad(f(a,.24,.926),f(b,.24,.926),low(b,.926),low(a,.926),glass,0x19314d);
    skin.quad(f(a,.05,1.06),f(b,.05,1.06),f(b,.25,.926),f(a,.25,.926),0xa99e9e,0xe4d0ba);
    framework.strut(f(a,.26,.927),low(a,.927),.095,0x778493);
    if (i%2===0 && i>2 && i<panels-2) {
      framework.strut(f(a,.26,.96),rim(a,0),.24,0xbec8d3,.34);
    }
    for(let j=0;j<3;j++){
      const angle = a+j*step/3;
      framework.strut(f(angle,.22,.927),low(angle,.927),.042,0xc6c9cb);
    }
    framework.strut(rim(a,0),rim(b,0),.28,0xfff3d8);
    framework.strut(rim(a,1),rim(b,1),.42,0xf1ebe1);
    skin.quad(ring(a,.1),ring(b,.1),rim(b,1),rim(a,1),0x132139,0x5d7085);

    // Offset alternate courses by half a panel for a continuous diagrid.
    const rows = 10;
    for(let j=0; j<rows; j++) {
      const t=j/rows, u=(j+1)/rows;
      const tint = mix(0x3b5b76,0xe9e6de,Math.min(1,t*1.27));
      const end = mix(0x4c6885,0xeeece8,Math.min(1,u*1.27));
      const surface=(angle,v) => {
        const p=rim(angle,v,-.29);
        p[1]-=.16+.15*v; return p;
      };
      skin.quad(surface(a,t),surface(b,t),surface(b,u),surface(a,u),tint,end);
      const angle = a + (j%2)*step/2;
      for (const side of [-1,1]) {
        framework.strut(rim(angle,t),rim(angle+side*step/2,u),.145,0xfffcf2);
      }
    }
  }
  for(let i=0;i<14;i++){
    const dz=(i+.5)*6-42;
    const r=Math.sqrt(1-(dz/42)**2);
    solids.push({x:-60,z:-120+dz,w:62*r*(1-.07*dz/42),d:6});
  }
  for (const s of [-1,1]) {
    framework.block(-26.6,0,-120+9*s,.36,4.2,.48,0x59697c);
    framework.block(-60+6*s,0,-77,.42,3.35,.42,0x59697c);
    solids.push({x:-26.6,z:-120+9*s,w:.36,d:.48},{x:-60+6*s,z:-77,w:.42,d:.42});
  }
  framework.block(-28.1,3.85,-120,5.6,.45,20.5,0xd8d9d7);
  skin.block(-31.4,.2,-120,2.2,3.48,18,0x252c42);
  skin.block(-28,.15,-120,4.8,.13,17.9,0x8d8691);
  for (let i=-4; i<4; i++) {
    const z=-120+(i+.5)*2.1;
    skin.block(-30.24,.28,z,.18,2.85,2.01,0x39506b,0x85969e);
    skin.block(-30.12,1.65,z,.08,.116,2.01,0xffbc78);
    framework.block(-30.08,.94,z+(i%2===0?.83:-.83),.1,.8,.075,0xbec8d3);
    skin.block(-30.24,3.2,z,.2,.14,1.77,0xffd096);
  }
  skin.block(-28.1,3.68,-120,5.64,.17,20.55,0xffc782);
  framework.block(-26.3,4.26,-120,.38,3.05,18.9,0xa0aab6);
  sign(scene,-26.08,5.78,-120,PI/2,18.8,'深 圳 湾 体 育 中 心','SHENZHEN  BAY  SPORTS  CENTER');
  framework.block(-60,3,-78.4,14.2,.36,5.5,0xb8c4c8);
  skin.block(-60,2.91,-78.4,14.3,.1,5.55,0xffc782);
  framework.block(-60,3.3,-76.45,13,2.13,.4,0xa0aab6);
  sign(scene,-60,4.35,-76.22,0,12.95,'春  茧   ·   南  门','SPRING COCOON    /    SOUTH GATE');
  scene.add(skin.mesh('Spring Cocoon • glass'), framework.mesh('Spring Cocoon • lattice',true));
}

function boats(scene) {
  const sails = batch();
  function sailboat(x,z,k,flip) {
    const p=(u,h,v=0) => [x+u*k*flip,-.86+h*k,z+v*k];
    for (const s of [-1,1]) {
      sails.quad(p(-4,-.4,s),p(3,-.4,s),p(5.2,.87,s),p(-4.6,.87,s),0x314864,0xe8ddd9);
      sails.quad(p(-4.6,.87,s),p(5.2,.87,s),p(4.8,1.1,s),p(-4.6,1.1,s),0xffebce);
    }
    sails.quad(p(-4.6,1.1,-1),p(-4.6,1.1,1),p(5,1.1,1),p(5,1.1,-1),0xb88876);
    sails.strut(p(0,1),p(0,13),.088*k,0x6e5266);
    sails.quad(p(-4.9,1.8),p(-.23,1.8),p(-.23,12.5),p(-3.6,6.2,.4),0xf6a478,0xfff1c2);
    sails.quad(p(.16,1.5),p(4.2,1.6),p(1.8,7.4,.48),p(.16,11.8),0xd8d0d8,0xfff5d8);
    sails.quad(p(-4.9,1.8,.02),p(-.23,1.8,.02),p(-.23,2.5,.02),p(-4.7,2.5,.09),0xe47657);
  }
  sailboat(106,70,1.16,1);
  sailboat(168,-84,1.38,-1);
  sailboat(142,262,.94,-1);
  sailboat(331,-212,1.55,1);
  sailboat(376,364,1.23,-1);
  scene.add(sails.mesh('Bay regatta'));

  const hull=batch();
  for(const side of [-1,1]){
    const z=side*1.75;
    hull.quad([-7,-.48,z],[4,-.48,z],[7.6,1.48,z*.18],[-7,1.48,z],0x34475d,0x738498);
    hull.quad([-7,.76,z*1.01],[6.45,.88,z*.49],[7.6,1.48,z*.18],[-7,1.48,z*1.01],0xf2e0cf);
    hull.quad([-7,1.48,z],[7.6,1.48,z*.18],[7.6,1.48,0],[-7,1.48,0],0xffe9c8);
    hull.quad([-2.8,1.48,z*.76],[3,1.48,z*.76],[1.2,3.15,z*.64],[-3.9,3.15,z*.64],0x203452,0x597688);
    hull.quad([-7,.065,z*.9],[-4,.065,z*.98],[-21,.065,z*2.7],[-17,.065,z*1.81],0xc0dada,0x84b8c2);
  }
  hull.block(-1.5,3.15,0,5.5,.26,2.8,0xf9e0ca);
  hull.block(-.36,3.25,0,.1,1.44,.1,0x3f445b);
  hull.block(-.36,4.67,0,.5,.17,.32,0xff9951);
  const boat=hull.mesh('Bay commuter');
  scene.add(boat);
  return t => {
    const a=t*.042;
    boat.position.set(217+149*sin(a),-1.1+.065*sin(t*2.6),49-173*cos(a));
    boat.rotation.y=-Math.atan2(173*sin(a),149*cos(a));
    boat.rotation.z=.018*sin(t*2.3);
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
  stadium(scene,solids);
  const moveBoat=boats(scene), fly=birds(scene);
  function updateBay(t) {
    time.value=t;
    moveBoat(t);
    fly(t);
  }
  updateBay(0);
  return updateBay;
}
