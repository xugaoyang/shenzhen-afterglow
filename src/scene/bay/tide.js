// Shared wind-wave spectrum. Integer wave numbers keep the sample tile
// seamless, so the GPU can filter distant crests and the software renderer
// can scroll the same height field without running a per-pixel simulation.
let cached
export function swellTile(){
  if(cached)return cached
  const edge=256, count=edge*edge
  const height=new Float32Array(count), sine=new Float32Array(edge)
  for(let i=0;i<edge;i++)sine[i]=Math.sin(i*Math.PI/128)
  let seed=0x25e80
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=0;i<48;i++){
    // Windward, crossing and capillary waves, with less energy at fine scales.
    const frequency=3.5*Math.pow(13,i/48)
    const angle=(random()-.5)*2.5+.33
    const a=Math.round(frequency*Math.cos(angle)),b=Math.round(frequency*Math.sin(angle))
    const phase=random()*256|0, amplitude=1/Math.pow(frequency,1.19)
    for(let y=0;y<edge;y++)for(let x=0;x<edge;x++){
      height[y*edge+x]+=amplitude*sine[(a*x+b*y+phase)&255]
    }
  }
  const tile=new Uint8Array(count*4)
  const component=x=>Math.min(255,Math.max(0,128+x*127))
  for(let y=0;y<edge;y++)for(let x=0;x<edge;x++){
    const i=y*edge+x
    tile[4*i]=component(3.5*(height[y*edge+((x+1)&255)]-height[y*edge+((x-1)&255)]))
    tile[4*i+1]=component(3.5*(height[((y+1)&255)*edge+x]-height[((y-1)&255)*edge+x]))
    tile[4*i+2]=component(height[i]*.84)
    tile[4*i+3]=255
  }
  return cached=tile
}

// The bay lies to the east (+X) of the promenade. A single surface draws
// underwater tint, reflected sky, an analytic image of the bridge and glints.
// No render target or second scene traversal is required.
export const waterFragment=`
  varying vec3 world;
  uniform float clock;
  uniform float bayPeriod;
  uniform vec3 sun;
  uniform vec4 ferry;
  uniform sampler2D waves;

  float band(float x,float radius,float edge){
    return 1.-smoothstep(radius,radius+edge,abs(x));
  }

  vec3 viaduct(vec3 rgb,vec3 r,float haze,bool night,float crest){
    // Same curved deck elevation and tower stations as bridge() in bay.js.
    float dz=r.z+.13*r.x;
    float z=world.z+355.+.13*(world.x-34.);
    float u=-z/min(-.001,dz);
    if(dz>-.01||u<0.||u>1150.)return rgb;
    // Broken vertical reflections spread across the short, oblique chop.
    float x=world.x+r.x*u+crest*min(2.2,.021*u);
    if(x<33.||x>850.)return rgb;
    float h=12.+5.*sin(3.14159*min(1.,(x-34.)/430.));
    float y=world.y+r.y*u;
    float blur=.38+.0045*u;
    float deck=band(y-h+.88,1.62,blur);
    float station=abs(x-250.)-96.;
    float pierY=smoothstep(-5.,-.5,y)*(1.-smoothstep(h-1.,h+.5,y));
    float skirt=1.-smoothstep(-.4,2.,y);
    float pillars=0.;
    if(x<88.||x>410.||abs(x-250.)<30.)
      pillars=band(mod(x-22.,24.)-12.,1.35+1.35*skirt,blur);
    pillars=max(pillars,band(station,3.4+3.1*skirt,blur));
    float mast=band(station-12.*clamp((y-h-4.)/58.,0.,1.),2.,blur)*
      smoothstep(-4.,1.,y)*(1.-smoothstep(h+61.,h+65.,y));
    float bridge=max(mast,max(deck,pillars*pierY));
    vec3 color=night?vec3(.031,.046,.107):vec3(.175,.25,.336);
    rgb=mix(rgb,color,bridge*mix(.84,.58,haze));
    float column=band(station,3.6,blur)*pierY;
    rgb*=1.-.24*max(column,pillars*pierY);
    if(!night)rgb+=vec3(.21,.19,.16)*deck*.35;
    if(night){
      float pin=band(mod(x-22.,24.)-12.,.87,blur+.65);
      float bulbs=band(y-h-4.5,.64,blur)*pin;
      float rim=band(abs(station)-3.8,.76,blur)*pierY;
      rgb+=vec3(.21,.54,.94)*(deck*.5+.53*mast+.52*rim)+vec3(.96,.69,.27)*bulbs;
    }
    return rgb;
  }

  // Project the nearest sails onto the moving wave normals. The pennants
  // stay in geometry; only the two curved panels and hull affect the water.
  float regatta(vec3 r, vec2 station, float size){
    vec2 delta=station-world.xz;
    float u=max(0.,dot(delta,r.xz));
    float crosswind=dot(delta,vec2(-r.z,r.x));
    float h=u*r.y/size;
    float beam=(1.15+4.*abs(r.z))*size;
    float width=beam*clamp(1.-.069*h,.12,1.);
    float profile=band(crosswind,width,.5+u*.005);
    return profile*smoothstep(-.3,.45,h)*(1.-smoothstep(10.,13.,h))*step(.01,u);
  }

  void main(){
    bool sunset=bayPeriod==0., day=bayPeriod==1., rain=bayPeriod==3.;
    bool dark=bayPeriod>=2.;
    float t=clock*(rain?1.32:1.);
    vec2 p=world.xz;
    vec3 incident=normalize(world-cameraPosition);
    float d=length(world-cameraPosition);
    float haze=smoothstep(28.,530.,d);
    // Independently moving wave fronts; transform the sampled gradients back
    // into world space before summation. The velocities are in metres/second.
    const mat2 rot1=mat2(.8,.6,-.6,.8);
    const mat2 rot2=mat2(.28,-.96,.96,.28);
    // Broad wind patches deform the shorter waves, breaking up the tile
    // repeats. Their different group velocities leave calmer troughs.
    float shore=p.x-34.;
    float shoal=1.-smoothstep(.7,11.,shore);
    vec3 swell=texture2D(waves,(p*vec2(1.22,.77)+vec2(1.82,.41)*t)/84.).rgb*2.-1.;
    float wind=smoothstep(-.53,.65,swell.z+.27*swell.x);
    vec3 longwave=texture2D(waves,(p+swell.xy*.42+vec2(1.04,.20)*t)/31.,-.36).rgb*2.-1.;
    vec3 chop=texture2D(waves,rot1*(p+.18*longwave.z+vec2(.52,-.27)*t)/9.7+.21,-.24).rgb*2.-1.;
    vec3 ripple=texture2D(waves,rot2*(p+.078*chop.xy+vec2(.14,.28)*t)/3.31).rgb*2.-1.;
    vec3 fine=texture2D(waves,(p+vec2(.18,-.06)*t)/1.06).rgb*2.-1.;
    float crest=.56*swell.z+longwave.z+.46*chop.z+.21*ripple.z;
    vec2 slope=swell.xy*.036+longwave.xy*.071+(chop.xy*rot1)*.074+
               (ripple.xy*rot2)*.071+fine.xy*(rain?.115:.042);
    // Attenuate sub-pixel ripples instead of flickering on distant rows.
    float footprint=max(length(dFdx(p)),length(dFdy(p)));
    float detail=1.-smoothstep(.12,1.65,footprint);
    slope=mix(swell.xy*.041+longwave.xy*.062+chop.xy*.026,slope,.38+.62*detail);
    slope*=.69+.71*wind;
    // At grazing angles a screen row can span many metres. In daylight
    // resolve only the broad wind patches there, especially across the
    // horizon line. Reuse the filtered swell instead of a new noise pass.
    float offshore=day?smoothstep(38.,192.,d)*smoothstep(.4,4.,footprint):0.;
    slope=mix(slope,swell.xy*(.018+.016*wind),.74*offshore);
    crest=mix(crest,swell.z,.67*offshore);

    // Wind waves run into the sloping toe, turn and meet the backwash.
    float surge=sin(shore*1.77+t*2.46+p.y*.36+.94*longwave.z+.45*swell.y);
    float returnFlow=sin(shore*2.23-t*1.46+p.y*.61+longwave.y);
    slope.x+=shoal*(.062*surge+.046*returnFlow);
    slope.y+=shoal*.049*sin(shore*.91+t*1.68+p.y*1.12+chop.y);
    slope+=vec2(slope.y,-slope.x)*swell.x*.32;
    slope*=rain?1.28:1.;
    // Close to the railing, short-lived rings break up the rain reflection.
    // Fade before a ripple falls below pixel size. The same wave tile and
    // clock supply the jitter, so changing weather adds no extra pass.
    if(rain&&d<22.&&footprint<.29){
      vec2 tile=p*1.96;
      vec2 cell=floor(tile);
      vec3 seed=fract(cell.xyx*vec3(.1031,.1030,.0973));
      seed+=dot(seed,seed.yzx+33.33);
      seed=fract((seed.xxy+seed.yzz)*seed.zyx);
      float age=fract(t*.91+seed.z);
      vec2 q=fract(tile)-.5+(seed.xy-.5)*.28;
      float dist=length(q);
      float edge=dist-.34*age;
      float energy=(1.-smoothstep(.015,.29,footprint))*(1.-smoothstep(10.,22.,d));
      float ring=band(edge,.01,.058)-band(edge-.063,.01,.05);
      slope+=q*(ring*(1.-age)*energy*.145/max(.04,dist));
    }
    vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
    vec3 r=reflect(incident,N);
    vec2 heading=normalize(sun.xz);
    vec2 look=normalize(incident.xz+vec2(.00001));
    float az=dot(look,vec2(-heading.y,heading.x));
    float along=max(0.,dot(look,heading));
    float toward=along*exp(-4.1*az*az);
    float incidence=clamp(-dot(incident,N),0.,1.);
    float fresnel=.085+.87*pow(1.-incidence,3.65);

    // Angle-dependent reflected mountains, air and sky against transmitted
    // light in the water. Negative reflected elevations see the next wave.
    vec3 deep,sky,ridge;
    float high=smoothstep(.02,.57,r.y);
    if(day){
      deep=vec3(.027,.367,.401);
      sky=mix(vec3(.75,.886,.924),vec3(.18,.594,.82),high);
      ridge=vec3(.213,.412,.536);
    }else if(sunset){
      deep=vec3(.052,.255,.302);
      sky=mix(vec3(.905,.57,.521),vec3(.296,.488,.66),high);
      sky=mix(sky,vec3(1.,.806,.553),toward*(.83-.55*high));
      ridge=vec3(.291,.293,.429);
    }else{
      deep=rain?vec3(.059,.108,.152):vec3(.032,.081,.142);
      sky=rain?mix(vec3(.31,.389,.456),vec3(.053,.104,.172),high)
              :mix(vec3(.421,.261,.491),vec3(.065,.14,.332),smoothstep(.02,.23,r.y));
      ridge=vec3(.058,.09,.178);
    }
    float hill=.056+.011*sin(r.x*52.)+.015*cos(r.z*28.);
    float blur=.072*offshore;
    float land=1.-smoothstep(hill-.073-blur,hill+.067+blur,r.y);
    vec3 reflected=mix(sky,ridge,.78*land);
    reflected=viaduct(reflected,r,haze,dark,crest);
    if(!dark&&r.y>0.&&r.y<.72&&p.x<172.){
      float cloth=regatta(r,vec2(106.,70.),1.16)+regatta(r,vec2(168.,-84.),1.38)
                 +regatta(r,vec2(142.,262.),.94);
      reflected=mix(reflected,vec3(.95,.786,.566),min(.6,cloth*.52));
    }
    // Project the moving hull and cabin onto ripples in their actual bearing.
    // The contact shadow stays at the waterline even when a crest rolls over.
    vec2 toBoat=ferry.xy-p;
    if(dot(toBoat,toBoat)<19600.) {
      vec2 across=vec2(-ferry.w,ferry.z);
      float dx=dot(toBoat,ferry.zw),dz=dot(toBoat,across);
      float contact=band(dx,6.4,2.1)*band(dz,1.52,1.5);
      float u=max(0.,dot(toBoat,r.xz));
      vec2 projected=r.xz*u-toBoat;
      float height=u*r.y+.048*crest;
      float side=abs(dot(projected,across));
      float panel=dot(projected,ferry.zw);
      float cabin=smoothstep(1.3,1.7,height);
      float silhouette=band(side,mix(1.75,1.28,cabin),.36+u*.009)*
        band(panel+.78*cabin,mix(7.,3.2,cabin),.46+u*.016)*
        smoothstep(-.42,.24,height)*(1.-smoothstep(3.,3.64,height));
      vec3 paint=mix(vec3(.023,.327,.386),vec3(.067,.153,.206),cabin);
      paint+=vec3(.66,.6,.49)*(band(height-1.16,.28,.23)+band(height-3.16,.13,.28));
      reflected=mix(reflected,paint*(dark?.51:1.),silhouette*.71);
      reflected*=1.-.68*contact;
    }
    float shade=.96+crest*.15+clamp(dot(slope,look)*2.3,-.32,.32);
    float body=smoothstep(.5,2.6,shore)*shoal;
    vec3 through=day?vec3(.098,.49,.476):sunset?vec3(.139,.354,.365):vec3(.04,.155,.225);
    deep=mix(deep,through,body*clamp(.62+.28*crest+.19*surge,0.,.94));
    vec3 rgb=mix(deep*shade,reflected,fresnel);
    rgb=mix(rgb,ridge,.31*haze);
    if(dark){
      float lane=az+.043*dot(slope,vec2(.9,1.7))+.009*crest;
      vec2 lights=texture2D(waves,vec2(lane*.85+.07,.316)).xz;
      float column=smoothstep(.49,.83,lights.x*.55+lights.y*.45);
      float city=column*smoothstep(-.10,.02,r.y)*(1.-smoothstep(.024,.095,r.y));
      rgb+=mix(vec3(.66,.26,.36),vec3(.32,.59,.86),lights.y)*city*(rain?.28:.40);
    }

    // Only near-normal facets see the disc. Gradually integrate highlights
    // into a low-contrast streak towards the horizon as waves subpixel-filter.
    float miss2=dot(r-sun,r-sun);
    // Broaden subpixel glints and reduce their peaks to avoid strobing.
    float scatter=1.+min(3.9,15.*length(fwidth(r)))+1.25*(1.-detail);
    float spec=exp(-miss2*(day?1260.:950.)/scatter)/scatter;
    float glow=exp(-miss2*19.)*.23+exp(-miss2*151.)*.44;
    float distant=smoothstep(32.,260.,d)*exp(-az*az*335.)*along;
    vec3 light=sunset?vec3(1.,.708,.378):day?vec3(.85,.97,1.):vec3(.61,.838,1.);
    rgb+=light*(rain?.088:dark?.67:1.)*(spec*1.43+glow+distant*.38);
    // Compute the distance to the closest rectangular bridge footing
    // only under the deck. The station spacing matches bridge() in bay.js.
    float deckOffset=p.y+355.+.13*(p.x-34.);
    rgb*=.69+.31*smoothstep(5.,16.,abs(deckOffset+crest*1.9));
    if(abs(deckOffset)<19.){
      float dx=mod(p.x-22.,24.)-12.;
      float center=p.x-dx;
      bool tower=abs(abs(center-250.)-96.)<1.;
      if(tower||center<=82.1||center>=417.9||abs(center-250.)<25.){
        vec2 edge=abs(vec2(dx,deckOffset-.13*dx))-(tower?vec2(6.5,10.5):vec2(2.55,4.25));
        float margin=length(max(vec2(0.),edge));
        float ring=margin-.31*crest-.21*chop.z;
        rgb*=.43+.57*smoothstep(.12,4.8,ring);
        float foam=band(ring-.46,.21,.83)*smoothstep(-.5,.43,longwave.z+ripple.x);
        rgb=mix(rgb,dark?vec3(.21,.35,.51):vec3(.74,.81,.82),foam*.52);
      }
    }

    // Damp granite blocks cut the sky reflection. Entrained air lingers
    // at the toe while short, broken fronts peel away from the seawall.
    if(shore<9.){
      float toe=shore-1.59;
      float line=toe-.22-.13*crest-.13*chop.y;
      float lace=.52*chop.z+.47*ripple.z+.48*fine.z+.26*fine.x;
      float contact=band(line,.085,.50)*smoothstep(-.62,.33,lace+.26*surge);
      float backwash=smoothstep(.56,1.05,surge+.23*returnFlow+.26*chop.z);
      float cells=smoothstep(-.26,.42,lace+.14*crest);
      float aeration=(1.-smoothstep(.62,4.8,toe))*smoothstep(.03,.65,lace+.2*chop.x);
      float broken=backwash*cells*(1.-smoothstep(1.8,7.5,toe))*(.25+.75*wind);
      // Let detached pockets of foam fan out into the following trough.
      float pocket=toe+.48*chop.z+.17*ripple.z-.32*swell.z-.32*sin(p.y*1.35+t*1.3);
      float vein=band(pocket-1.76-.42*returnFlow,.09,.33)*smoothstep(-.28,.27,lace);
      float foam=clamp(contact*.72+broken*.55+aeration*.35+
        vein*(.18+.4*wind)*(rain?1.34:1.),0.,.87);
      rgb*=.51+.49*smoothstep(-.3,1.48,line);
      vec3 white=day?vec3(.81,.94,.95):sunset?vec3(.96,.82,.72):vec3(.39,.51,.66);
      rgb=mix(rgb,white,foam);
    }
    gl_FragColor=vec4(clamp(rgb,0.,1.),1.);
  }`
