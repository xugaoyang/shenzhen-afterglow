import * as T from 'three';
import {passengerPlaces} from '../../domain/passenger.js';
import {installCabin} from './passenger.js';

// All dimensions are metres. The body is lofted over longitudinal stations.
// Local +Z is the tail, so steering and driving don't depend on camera angles.
export function makeCar(paint = 0xff582b) {
  const car = new T.Group();
  const {PI, cos, sin, abs, sqrt, max, pow} = Math;
  const {smoothstep, lerp} = T.MathUtils;
  const sides = [-1, 1];
  const vector = p => new T.Vector3(...p);
  const mix = (p,q,t) => p.map((a,i)=>lerp(a,q[i],t));
  const basic = color => new T.MeshBasicMaterial({color, side:T.DoubleSide});
  const phong = (color, specular=0x303030, shininess=35) =>
    new T.MeshPhongMaterial({color, specular, shininess, side:T.DoubleSide});

  // A cheap horizon reflection on the clear coat. Unlike a baked gradient
  // it moves across the bonnet and the windows when the car turns.
  function gloss(color, isGlass) {
    const material = phong(color, isGlass ? 0x888888 : 0x666666, 90);
    const role = isGlass ? 'glass' : 'paint';
    material.userData.carFinish = role;
    // The garage retains studio reflections. The outdoor fleet binds the
    // sky's live uniforms before compiling this same material.
    material.userData.coatLight = {
      sun: {value:new T.Vector3(.4,.23,-1).normalize()}, period: {value:0}
    };
    material.customProgramCacheKey = () => 'car-' + role;
    material.onBeforeCompile = shader => {
      const light = material.userData.coatLight;
      shader.uniforms.coatSun = light.sun;
      shader.uniforms.coatPeriod = light.period;
      shader.fragmentShader = 'uniform vec3 coatSun; uniform float coatPeriod;\n' +
        shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 eye = normalize(vViewPosition);
        vec3 r = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
        float h = r.y;
        float blocks = floor(atan(r.x, r.z)*9.0);
        float skyline = 0.035 + 0.22*fract(sin(blocks*7.03)*791.1);
        vec3 coat = mix(vec3(0.025,0.036,0.064), vec3(1.0,0.47,0.27),
                       smoothstep(skyline-0.04,skyline+0.04,h));
        coat = mix(coat,vec3(0.22,0.36,0.57),smoothstep(0.14,0.58,h));
        coat = mix(coat,vec3(0.035,0.062,0.132),smoothstep(0.51,0.93,h));
        float bands = r.z + .108*sin(18.*r.x+3.2*r.z) + .035*sin(37.*r.z-4.*r.x);
        coat += vec3(0.26,0.18,0.21)*smoothstep(.54,.89,h)*smoothstep(.25,.54,bands);
        coat += vec3(.3,.23,.15)*smoothstep(.8,.98,h)*smoothstep(.09,.41,-r.x);
        coat += vec3(.24,.21,.19)*smoothstep(-.26,-.22,h)*(1.-smoothstep(-.21,-.18,h));
        coat += vec3(1.0,0.78,0.55) * pow(max(0.0,dot(r,coatSun)),23.0);
        if(coatPeriod==1.)coat=coat*vec3(.52,1.12,1.8)+vec3(.025,.045,.066);
        if(coatPeriod>=2.){
          coat*=vec3(.105,.23,.49);
          float reflection=pow(max(0.,cos(39.*r.x+3.*r.z)),16.)
            *(1.-smoothstep(.09,.46,abs(h-.17)));
          coat+=mix(vec3(.05,.46,.84),vec3(.74,.046,.42),step(0.,sin(blocks)))*reflection;
        }
        float edge = pow(clamp(1.0 - dot(eye,normal),0.0,1.0),3.0);
        outgoingLight += diffuseColor.rgb * .095 + coat * ${isGlass ? '(0.28 + edge*0.64)' : '(0.072 + edge*0.44)'};
        #include <opaque_fragment>`);
    };
    return material;
  }
  const enamel = gloss(paint,false), glass = gloss(0x09131e,true);
  Object.assign(glass,{transparent:true,opacity:.51,depthWrite:false,forceSinglePass:true});
  const rubber = phong(0x171721,0x131315), carbon = phong(0x151821,0x353940);
  const recess = basic(0x090a10), chrome = phong(0xb7c4cb,0xcccccc,42);
  const gunmetal = phong(0x4a4c53), brake = phong(0xef3820);
  const tail = basic(0xff1935), hot = basic(0xff9888), glassRed = phong(0x8f0019);
  const ice = basic(0xeaffff), white = basic(0xffffff);

  // Batch all rigid patches of the same finish, retaining smooth vertex normals.
  const batches = new Map();
  function append(mat, geo) {
    let b = batches.get(mat);
    if (!b) batches.set(mat,b={p:[],n:[],uv:[],i:[]});
    const offset = b.p.length/3;
    const a = geo.attributes;
    for(let i=0;i<a.position.count;i++) {
      b.p.push(a.position.getX(i),a.position.getY(i),a.position.getZ(i));
      b.n.push(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i));
      b.uv.push(a.uv?.getX(i)||0,a.uv?.getY(i)||0);
    }
    const index = geo.index;
    for(let i=0;i<(index?.count||a.position.count);i++) b.i.push(offset+(index?index.getX(i):i));
    geo.dispose();
  }
  function flush(group) {
    batches.forEach((b,mat)=>{
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(b.p,3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(b.n,3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(b.uv,2));
      geo.setIndex(b.i);
      group.add(new T.Mesh(geo,mat));
    });
    batches.clear();
  }
  function patch(mat, cols, rows, fn) {
    const p=[],uv=[],index=[];
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const u=i/cols, v=j/rows;
      p.push(...fn(u,v));
      uv.push(u,v);
      if(i&&j) {
        const k=j*(cols+1)+i;
        index.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(index);
    g.computeVertexNormals();
    append(mat,g);
  }
  function line(mat, r, points, samples=Math.max(6,points.length)) {
    const curve = new T.CatmullRomCurve3(points.map(vector));
    append(mat,new T.TubeGeometry(curve,samples,r,5,false));
  }
  function box(mat, dims, pos, rot=[0,0,0]) {
    const g=new T.BoxGeometry(...dims);
    g.rotateX(rot[0]); g.rotateY(rot[1]); g.rotateZ(rot[2]);
    append(mat,g.translate(...pos));
  }
  function oval(mat,dims,pos) {
    append(mat,new T.SphereGeometry(1,16,8).scale(...dims).translate(...pos));
  }
  function graphic(w,h,paintCanvas) {
    const c=document.createElement('canvas');
    c.width=w; c.height=h;
    paintCanvas(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);
    t.colorSpace=T.SRGBColorSpace;
    return t;
  }
  const sample = (n,fn) => Array.from({length:n+1},(_,i)=>fn(i/n));
  // Cubic Hermite interpolation with slopes clamped at extrema.
  function profile(stations) {
    const d=stations.slice(1).map(([x,y],i)=>(y-stations[i][1])/(x-stations[i][0]));
    const slopes=stations.map((_,i)=>i===0?d[0]:i===d.length?d[i-1]:
      d[i-1]*d[i]<=0 ? 0 : 2*d[i-1]*d[i]/(d[i-1]+d[i]));
    return x=>{
      let i=0;
      while(i<d.length-1 && x>stations[i+1][0]) i++;
      const [a,p]=stations[i], [b,q]=stations[i+1];
      const t=T.MathUtils.clamp((x-a)/(b-a),0,1);
      return lerp(p,q,t*t*(3-2*t)) + (b-a)*t*(1-t)*((1-t)*slopes[i]-t*slopes[i+1]);
    };
  }
  const L=2.288, axle=1.435, tyreR=.357;
  const width=profile([[-L,.91],[-1.51,1.004],[-.6,.965],[.2,.958],[1.43,1.033],[L,.986]]);
  const deck=profile([[-L,.552],[-2,.607],[-1.1,.702],[-.7,.746],[.42,.791],[1.4,.812],[1.97,.827],[L,.863]]);
  const shoulder=profile([[-L,.545],[-1.82,.783],[-1.4,.858],[-.74,.816],[.02,.786],[.72,.865],[1.42,.924],[1.96,.861],[L,.829]]);
  const archZ=z=>abs(abs(z)-axle);
  const arch = z => {
    const d=archZ(z);
    return d<.405 ? tyreR+sqrt(.405**2-d*d) : lerp(tyreR,.146,smoothstep(d,.405,.424));
  };
  const corner=(z,u)=>z-Math.sign(z)*(.076*u*u+.139*pow(u,8))*smoothstep(abs(z),1.92,L);
  function top(z,u,dy=0) {
    const t=abs(u);
    return [width(z)*u,lerp(deck(z),shoulder(z),smoothstep(t,.45,.875))
      -.058*smoothstep(t,.906,1.028)+dy,corner(z,u)];
  }
  function flank(z,v,dx=0) {
    const [x,y,q]=top(z,1);
    const waist=1-smoothstep(abs(z),.52,1.04);
    const edge = .024*sin(v*PI) - .045*v**3*smoothstep(y-arch(z),.06,.51);
    return [x+dx+edge-waist*(.058*sin(v*PI)**2+.014*v),lerp(y,arch(z),v),q];
  }
  function mirror([x,y,z],s) { return [x*s,y,z]; }
  // Keep the shoulder on the door and remove the old solid deck below
  // the cabin. The edge of each patch is shared by both moving panels.
  const front=passengerPlaces[0].hingeZ,doorEnd=.59,sill=.86;
  const tailEdge=v=>doorEnd-.3*(v/sill)**1.5;
  const waist=(from,to,sign)=>patch(enamel,5,14,(u,v)=>
    top(lerp(from,to,v),sign*lerp(.796,1,u)));
  patch(enamel,44,20,(u,v)=>top(lerp(-L,front,v),u*2-1));
  patch(enamel,44,24,(u,v)=>top(lerp(doorEnd,L,v),u*2-1));
  patch(carbon,22,6,(u,v)=>top(lerp(-.965,front,v),u*1.39-.695,.005));
  patch(carbon,22,12,(u,v)=>top(lerp(doorEnd,1.411,v),u*1.32-.66,.006));
  waist(front,doorEnd,-1);
  box(recess,[1.5,.063,4.36],[0,.174,0]);
  for (const s of sides) {
    if(s<0)patch(enamel,144,7,(u,v)=>mirror(flank(lerp(-L,L,u),v),s));
    else{
      patch(enamel,48,7,(u,v)=>flank(lerp(-L,front,u),v));
      patch(enamel,18,7,(u,v)=>flank(lerp(tailEdge(Math.min(v,sill)),.862,u),v));
      patch(enamel,45,7,(u,v)=>flank(lerp(.862,L,u),v));
      patch(enamel,28,2,(u,v)=>flank(lerp(front,tailEdge(sill),u),lerp(sill,1,v)));
    }
    patch(recess,144,1,(u,v)=>{
      const z=lerp(-L,L,u),[x,y,q]=flank(z,1);
      return [s*lerp(x,.689,v),y,q];
    });
    for (const end of sides) {
      const z=end*axle;
      line(carbon,.009,sample(28,t=>{
        const q=z-.402*cos(PI*t);
        return mirror(flank(q,1,-.003),s);
      }));
      patch(recess,36,1,(u,v)=>{
        const q=z+(2*u-1)*.426;
        return [s*.694,lerp(.164,arch(q)+.017,v),q];
      });
    }
    // Side skirt, its undercut, door seams, handle and the rear brake intake.
    patch(carbon,28,4,(u,v)=>{
      const z=lerp(-1.019,1.019,u);
      return [s*(width(z)+.026*sin(v*PI)),.125+v*.068+.04*pow(2*u-1,4),z];
    });
    const sidePoint = (z,v,dx=.006)=>mirror(flank(z,v,dx),s);
    if(s<0){
      line(recess,.005,[[-.771,.01],[-.78,.13],[-.821,.27],[-.813,.53],[-.783,.76],[-.68,.876],[.221,.86],[.365,.67],[.613,.13],[.595,.02]].map(p=>sidePoint(...p)),24);
      line(chrome,.011,[sidePoint(.328,.135,.008),sidePoint(.49,.131,.008)]);
    }
    const scoop=(u,v)=>sidePoint(lerp(.402+.36*v,.937,u),lerp(.855-.06*u,.26-.162*u,v),.006);
    patch(recess,12,5,scoop);
    line(carbon,.015,sample(12,u=>scoop(u,1)));
    for (let i=0;i<3;i++) line(gunmetal,.007,sample(5,u=>scoop(.63+.118*i,u)));
    line(recess,.004,sample(16,u=>top(lerp(-2.214,-.798,u),s*lerp(.374,.634,u),.004)));
    // NACA inlets on the trailing edge of the front arches.
    for (let n=0;n<3;n++) {
      patch(carbon,5,1,(u,v)=>top(-1.463+n*.078+.062*u+.036*v,s*(.792+.111*v),.007));
    }
  }

  // Canopy: swept windscreen, wraparound glass, painted roof and flying buttresses.
  const roofH=profile([[-1.093,.698],[-.914,.839],[-.153,1.226],[.16,1.269],[.49,1.259],[.742,1.201],[1.42,.878],[1.557,.798]]);
  const roofW=profile([[-1.093,.737],[-.25,.603],[.242,.573],[.622,.581],[1.557,.675]]);
  function canopy(z,u,dy=0) {
    return [roofW(z)*u,roofH(z)-.047*pow(u,2)-.013*pow(u,6)+dy,
      z+(.13*smoothstep(-z,.15,1.094)-.08*smoothstep(z,.697,1.557))*u*u];
  }
  function baseWindow(z,s) {
    return top(z,.796*s,.012);
  }
  function sideWindow(s,z,v) {
    return mix(canopy(z,s),baseWindow(z,s),v);
  }
  for(const [a,b,m] of [[-1.093,-.157,glass],[-.157,.637,enamel],[.637,1.557,glass]]) {
    patch(m,22,18,(u,v)=>canopy(lerp(a,b,v),2*u-1));
  }
  for(const z of [-.98,-.16,.64,1.48]) line(carbon,.012,sample(16,t=>canopy(z,2*t-1,.004)));
  for(const s of sides) {
    if(s<0)patch(glass,28,5,(u,v)=>sideWindow(s,lerp(-.91,.577+.347*v,u),v));
    else{
      patch(glass,3,5,(u,v)=>sideWindow(s,lerp(-.91,front,u),v));
      patch(glass,6,5,(u,v)=>sideWindow(s,lerp(.47,.577+.347*v,u),v));
    }
    patch(enamel,22,5,(u,v)=>sideWindow(s,lerp(.577+.347*v,1.557,u),v));
    patch(enamel,10,3,(u,v)=>sideWindow(s,lerp(-1.093,-.91,u),v));
    line(enamel,.034,sample(24,t=>canopy(lerp(-.973,1.506,t),s)));
    if(s<0)line(carbon,.015,sample(20,t=>baseWindow(lerp(-.939,.924,t),s)));
    else{
      line(carbon,.015,sample(5,t=>baseWindow(lerp(-.939,front,t),s)));
      line(carbon,.015,sample(6,t=>baseWindow(lerp(doorEnd,.924,t),s)));
    }
    line(carbon,.021,[sideWindow(s,.463,.015),sideWindow(s,.494,1)]);
    line(carbon,.012,sample(6,v=>sideWindow(s,.577+.347*v,v)));
    if(s<0)mirrorCap(s);
    // Twin engine grilles in the deck below the glass.
    patch(recess,9,5,(u,v)=>top(lerp(1.58,2.067,v),s*(.055+u*(.551-.047*v)),.006));
    for(let i=0;i<6;i++) {
      patch(gunmetal,8,1,(u,v)=>top(1.611+i*.076+.027*v,s*(.068+u*(.528-.009*i)),.011+.008*v));
    }
    line(recess,.006,sample(12,u=>top(lerp(1.527,2.24,u),s*(.66-.08*u),.003)));
  }
  for(let i=0;i<10;i++) {
    line(gunmetal,.0019,sample(12,u=>canopy(.734+i*.069,u*1.91-.955,.001)));
  }
  line(tail,.012,sample(12,u=>canopy(.679,.78*u-.39,.007)));

  // The two bumpers share the same continuous corner radius as the sides.
  function face(end,u,y,lift=0) {
    const [x,h,z]=top(L*end,u);
    const v=(y-.146)/(h-.146);
    const t=1-v;
    const wrap=.024*sin(t*PI)-.045*t**3;
    const cove=.048*sin(PI*v)-.016*sin(3*PI*v)-.062*t**4;
    return [x+u*wrap,y,z+end*(lift+cove*(1-u*u))];
  }
  const rear=(u,y,lift=.008)=>face(1,u,y,lift);
  const nose=(u,y,lift=.008)=>face(-1,u,y,lift);
  for(const end of sides) {
    patch(enamel,44,15,(u,v)=>face(end,2*u-1,lerp(.146,top(end*L,2*u-1)[1],v)));
    patch(carbon,28,4,(u,v)=>{
      const x=2*u-1;
      return [width(end*L)*x*(1+.03*sin(PI*v)),.106+v*.075+.038*x*x,
        corner(end*L,x)+end*(.04+.03*sin(PI*v))];
    });
  }
  // Smoked full-width housing with two light guides and stepped corner lamps.
  patch(recess,44,5,(u,v)=>rear(u*1.884-.942,lerp(.593+.019*(2*u-1)**2,.782-.031*(2*u-1)**2,v)));
  line(carbon,.014,sample(24,t=>rear(1.858*t-.929,.769-.024*(2*t-1)**2,.017)));
  line(glassRed,.024,sample(32,t=>rear(1.796*t-.898,.706+.014*(2*t-1)**2,.017)));
  line(tail,.012,sample(32,t=>rear(1.805*t-.9025,.705+.012*(2*t-1)**2,.038)));
  line(hot,.0055,sample(32,t=>rear(1.77*t-.885,.709+.012*(2*t-1)**2,.048)));
  for(const s of sides) {
    const r=(x,y,k=.026)=>rear(s*x,y,k);
    line(tail,.016,[r(.889,.718,.036),r(.843,.658),r(.636,.642),r(.457,.651)]);
    line(hot,.006,[r(.884,.718,.051),r(.839,.662,.042),r(.64,.646,.04),r(.468,.655,.041)]);
    for(let i=0;i<5;i++) {
      const x=.47+i*.071;
      patch(tail,2,1,(u,v)=>r(x+u*.044+v*.022,.665+v*.02,.029));
    }
    // Outboard vents, reversing lights and rear fog reflectors.
    patch(carbon,10,5,(u,v)=>r(lerp(.385+.169*v,.919-.043*v,u),lerp(.305-.072*u,.535+.033*u,v),.011));
    patch(recess,10,5,(u,v)=>r(lerp(.429+.142*v,.881-.025*v,u),lerp(.326-.066*u,.517+.018*u,v),.021));
    for(let i=0;i<4;i++) {
      line(gunmetal,.008,sample(8,u=>r(lerp(.48+i*.031,.86,u),.35+i*.046+u*(i-2)*.015,.032)));
    }
    line(ice,.008,sample(5,u=>r(.57+u*.11,.556,.018)));
    line(glassRed,.015,sample(5,u=>r(.669+u*.162,.247-.023*u,.018)));
  }
  // Diffuser, exhaust tips and a thin carbon lip integrated into the deck.
  patch(carbon,32,5,(u,v)=>rear((2*u-1)*(.922-.56*v),.136+.18*v,.032));
  for(const x of [-.308,-.16,0,.16,.308]) box(recess,[.021,.159,.46],[x,.169,2.144],[-.09,0,0]);
  for(const s of sides) {
    const center=.477*s;
    for(const [radius,finish,offset] of [[.124,chrome,.112],[.109,recess,.117]]) {
      patch(finish,8,1,(u,v)=>rear(center+radius*cos(2*PI*u+PI/8)*v,.244+.675*radius*sin(2*PI*u+PI/8)*v,offset));
    }
    box(carbon,[.072,.086,.136],[s*.588,.857,2.151],[-.25,0,0]);
  }
  patch(gunmetal,32,5,(u,v)=>{
    const x=2*u-1;
    return [x*.908,.884+.036*x**4+.028*v,.927*L+.157*v-.095*x*x];
  });
  line(carbon,.015,sample(24,t=>[(2*t-1)*.908,.912+.036*(2*t-1)**4,2.276-.095*(2*t-1)**2]));

  // Local registration and badge, both generated with the browser's fonts.
  const plate=basic(0xffffff);
  plate.map=graphic(768,248,(ctx,w,h)=>{
    ctx.fillStyle='#0832a8'; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#fff'; ctx.lineWidth=6; ctx.strokeRect(9,9,w-18,h-18);
    ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font='bold 161px Arial,"PingFang SC","Noto Sans CJK SC",sans-serif';
    [...'粤B·AG617'].forEach((c,i)=>ctx.fillText(c,[83,186,246,316,410,510,608,700][i],139,88));
    ctx.fillStyle='#b4bada';
    for(const x of [156,612]) for(const y of [26,h-26]) {
      ctx.beginPath();ctx.arc(x,y,8,0,PI*2);ctx.fill();
    }
  });
  for(const end of sides) {
    const y=end>0 ? .432 : .307;
    box(recess,[.505,.183,.057],[0,y,end*2.342]);
    patch(plate,1,1,(u,v)=>[end*(u-.5)*.465,y+(v-.5)*.15,end*2.373]);
  }
  for(const s of sides) {
    patch(chrome,3,1,(u,v)=>rear(s*(u*.113+.014*v),.576+.049*u+.018*v,.03));
    // Angular projector housings on the shoulders of the nose.
    const lamp=(u,v,dy)=>top(-2.228+.215*u+v*(.166-.057*u),s*(.446+u*.472+.013*v),dy);
    patch(recess,14,4,(u,v)=>lamp(u,v,.012));
    line(ice,.014,sample(14,u=>lamp(u,.166,.023)));
    line(white,.007,sample(14,u=>lamp(u*.821+.158,.8,.024)));
    for(let i=0;i<3;i++) {
      patch(ice,4,1,(u,v)=>lamp(.43+i*.154+u*.096,.35+v*.22,.028));
    }
    patch(recess,14,4,(u,v)=>nose(s*lerp(.242+.111*v,.942-.073*v,u),lerp(.194,.433+.028*u,v),.012));
    for(let i=0;i<3;i++) {
      line(gunmetal,.008,sample(8,u=>nose(s*lerp(.372,.866,u),.244+i*.071,.023)));
    }
    line(ice,.013,[nose(s*.885,.441,.028),nose(s*.854,.361,.029),nose(s*.794,.283,.032)]);
  }

  function mirrorCap(s){
    line(carbon,.025,[[s*.778,.796,-.594],[s*.908,.892,-.61],[s*1.01,.899,-.584]]);
    oval(carbon,[.125,.065,.079],[s*1.012,.912,-.582]);
    oval(enamel,[.128,.048,.083],[s*1.017,.938,-.585]);
    oval(chrome,[.093,.042,.021],[s*1.014,.918,-.524]);
  }
  flush(car);
  const leaf=new T.Group();
  patch(enamel,28,7,(u,v)=>flank(lerp(front,tailEdge(v*sill),u),sill*v));
  waist(front,doorEnd,1);
  patch(glass,21,5,(u,v)=>sideWindow(1,lerp(front,.47,u),v));
  line(carbon,.015,sample(18,u=>baseWindow(lerp(front,doorEnd,u),1)));
  line(carbon,.009,sample(12,v=>sideWindow(1,.47,v)));
  line(recess,.006,sample(12,v=>flank(front,v*sill,.005)));
  line(recess,.006,sample(12,v=>flank(tailEdge(v*sill),v*sill,.005)));
  line(recess,.006,sample(12,u=>flank(lerp(front,tailEdge(sill),u),sill,.005)));
  line(chrome,.011,[flank(.328,.135,.008),flank(.49,.131,.008)]);
  mirrorCap(1);
  flush(leaf);
  installCabin(car,0,leaf);

  // Wheel hubs are separate from uprights so the calipers don't spin.
  const wheelModel = new T.Group();
  function revolve(mat,profile) {
    patch(mat,32,profile.length-1,(u,v)=>{
      const [x,r]=profile[Math.round(v*(profile.length-1))];
      return [x,r*cos(u*2*PI),r*sin(u*2*PI)];
    });
  }
  revolve(rubber,[[-.141,0],[-.141,.299],[-.13,.34],[-.107,.357],[.108,.357],[.132,.34],[.144,.299],[.144,.251]]);
  for(const x of [-.062,0,.062]) revolve(recess,[[x-.004,.358],[x+.004,.358]]);
  revolve(carbon,[[.14,.277],[.14,.252],[.061,.25],[.061,0]]);
  revolve(gunmetal,[[.084,0],[.084,.208],[.078,.214]]);
  revolve(carbon,[[.085,0],[.085,.11],[.085,.121]]);
  revolve(chrome,[[.146,.265],[.146,.252],[.134,.245]]);
  revolve(carbon,[[.145,.071],[.148,0]]);
  revolve(chrome,[[.15,.025],[.152,0]]);
  for (let i=0;i<5;i++) {
    const a=i*PI*.4;
    for(const s of sides) {
      const spoke=(u,v,depth)=>{
        const phi=a+s*(.084+.221*u)+(v-.5)*lerp(.412,.157,u);
        const radius=lerp(.048,.257,u);
        return [depth+.015*u,radius*cos(phi),radius*sin(phi)];
      };
      patch(carbon,3,1,(u,v)=>spoke(u,v,.127));
      patch(chrome,3,1,(u,v)=>spoke(u,.42+.58*v,.131));
    }
  }
  flush(wheelModel);
  const wheels=[];
  for(const end of sides) for(const s of sides) {
    const pivot=new T.Group(), rim=wheelModel.clone();
    pivot.position.set(.871*s,tyreR,end*axle);
    rim.rotation.y=s<0 ? PI : 0;
    pivot.add(rim); car.add(pivot);
    box(brake,[.035,.19,.079],[s*.104,0,-end*.166],[.16,0,0]);
    flush(pivot);
    wheels.push({pivot,rim,end});
  }

  function spriteTexture(shadow) {
    return graphic(128,128,(ctx,w,h)=>{
      const data=ctx.createImageData(w,h);
      for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
        const x=abs(i/64-1),y=abs(j/64-1),k=(j*w+i)*4;
        const falloff=shadow?1-smoothstep(pow(x**5+y**5,.2),.607,1):max(0,1-sqrt(x*x+y*y))**2.25;
        data.data.set([255,255,255,Math.round(255*falloff)],k);
      }
      ctx.putImageData(data,0,0);
    });
  }
  const ground=new T.Mesh(new T.PlaneGeometry(2.86,6.14),
    new T.MeshBasicMaterial({map:spriteTexture(true),color:0x080712,opacity:.86,
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
  ground.rotation.x=-PI/2; ground.position.y=.021;
  car.add(ground);
  const bloom=spriteTexture(false);
  const glowMat=new T.MeshBasicMaterial({color:0xff0825,map:bloom,transparent:true,opacity:.52,forceSinglePass:true,
    blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
  const jets=new T.Group();
  const plasma=new T.MeshBasicMaterial({color:0x53dfff,map:bloom,transparent:true,forceSinglePass:true,
    blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
  for(const s of sides) {
    const glow=new T.Mesh(new T.PlaneGeometry(1.17,.37),glowMat);
    glow.position.set(s*.636,.694,2.328);
    glow.rotation.y=.196*s;car.add(glow);
    for(const angle of [0,PI/2]) {
      const pulse=new T.Mesh(new T.PlaneGeometry(.415,1.81),plasma);
      pulse.rotation.order='ZXY'; pulse.rotation.x=PI/2; pulse.rotation.z=angle;
      pulse.position.set(s*.47,0,.22);
      jets.add(pulse);
    }
  }
  jets.position.set(0,.244,2.357);jets.visible=false;car.add(jets);
  let time=0;
  car.userData.finishes=()=>({paint:enamel,glass,shadow:ground,flame:jets.children[0]});
  car.userData.repaint=hex=>enamel.color.set(hex);
  car.userData.update=(dt,speed,steer,braking,boost)=>{
    time+=dt;
    for (const {pivot,rim,end} of wheels) {
      if(end<0) pivot.rotation.y=-.33*steer;
      rim.rotation.x-=speed*dt/tyreR;
    }
    hot.color.setHex(braking?0xfff2cf:0xff9784);
    tail.color.setHex(braking?0xff7754:0xff1630);
    glowMat.opacity=braking?1.4:.53;
    jets.visible=!!boost;
    jets.scale.z=.95+.26*sin(time*51)+.09*sin(time*99);
  };
  return car;
}
