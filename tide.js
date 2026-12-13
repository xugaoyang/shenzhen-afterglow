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
  uniform sampler2D waves;

  float band(float x,float radius,float edge){
    return 1.-smoothstep(radius,radius+edge,abs(x));
  }

  vec3 viaduct(vec3 rgb,vec3 r,float haze, bool night){
    // Same curved deck elevation and tower stations as bridge() in bay.js.
    float dz=r.z+.13*r.x;
    float z=world.z+355.+.13*(world.x-34.);
    float u=-z/min(-.001,dz);
    if(dz>-.01||u<0.||u>1150.)return rgb;
    float x=world.x+r.x*u;
    if(x<33.||x>850.)return rgb;
    float h=12.+5.*sin(3.14159*min(1.,(x-34.)/430.));
    float y=world.y+r.y*u;
    float blur=.38+.0045*u;
    float deck=band(y-h+.88,1.62,blur);
    float station=abs(x-250.)-96.;
    float pierY=smoothstep(-3.,.1,y)*(1.-smoothstep(h-1.,h+.5,y));
    float pillars=0.;
    if(x<88.||x>410.||abs(x-250.)<30.)
      pillars=band(mod(x-22.,24.)-12.,1.55,blur);
    float mast=band(station-12.*clamp((y-h-4.)/58.,0.,1.),2.,blur)*
      smoothstep(-4.,1.,y)*(1.-smoothstep(h+61.,h+65.,y));
    float bridge=max(mast,max(deck,pillars*pierY));
    vec3 color=night?vec3(.031,.046,.107):vec3(.175,.25,.336);
    rgb=mix(rgb,color,bridge*mix(.8,.5,haze));
    if(night){
      float pin=band(mod(x-22.,24.)-12.,.87,blur+.65);
      float bulbs=band(y-h-4.5,.64,blur)*pin;
      rgb+=vec3(.21,.54,.94)*(deck*.48+.57*mast)+vec3(.96,.69,.27)*bulbs;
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
    vec3 longwave=texture2D(waves,(p+vec2(1.04,.20)*t)/31.,-.7).rgb*2.-1.;
    vec3 chop=texture2D(waves,rot1*(p+vec2(.52,-.27)*t)/10.+.21,-.48).rgb*2.-1.;
    vec3 ripple=texture2D(waves,rot2*(p+vec2(.14,.28)*t)/3.31).rgb*2.-1.;
    vec3 fine=texture2D(waves,(p+vec2(.18,-.06)*t)/1.06).rgb*2.-1.;
    float crest=longwave.z+.44*chop.z+.15*ripple.z;
    vec2 slope=longwave.xy*.065+(chop.xy*rot1)*.088+
               (ripple.xy*rot2)*.073+fine.xy*(rain?.12:.05);
    slope*=rain?1.28:1.;
    vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
    vec3 r=reflect(incident,N);
    vec3 sun=normalize(vec3(.47,day?.32:sunset?.145:.228,-.88));
    vec2 look=normalize(incident.xz+vec2(.00001));
    float az=dot(look,vec2(.882,.471));
    float along=max(0.,dot(look,vec2(.471,-.882)));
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
    float land=1.-smoothstep(hill-.073,hill+.067,r.y);
    vec3 reflected=mix(sky,ridge,.78*land);
    reflected=viaduct(reflected,r,haze,dark);
    if(!dark&&r.y>0.&&r.y<.72&&p.x<172.){
      float cloth=regatta(r,vec2(106.,70.),1.16)+regatta(r,vec2(168.,-84.),1.38)
                 +regatta(r,vec2(142.,262.),.94);
      reflected=mix(reflected,vec3(.95,.786,.566),min(.6,cloth*.52));
    }
    float shade=.93+crest*.14+clamp(dot(slope,look)*2.,-.25,.25);
    vec3 rgb=mix(deep*shade,reflected,fresnel);
    rgb=mix(rgb,ridge,.31*haze);
    if(dark){
      float lane=az*33.+dot(slope,vec2(1.3,2.7))+crest*.22;
      float column=pow(.5+.5*cos(lane*1.8),6.);
      float city=column*smoothstep(-.10,.02,r.y)*(1.-smoothstep(.024,.095,r.y));
      rgb+=mix(vec3(.66,.26,.36),vec3(.32,.59,.86),.5+.5*cos(lane))*city*(rain?.32:.52);
    }

    // Only near-normal facets see the disc. Gradually integrate highlights
    // into a low-contrast streak towards the horizon as waves subpixel-filter.
    float miss2=dot(r-sun,r-sun);
    float spec=exp(-miss2*(day?1550.:1040.));
    float glow=exp(-miss2*19.)*.23+exp(-miss2*151.)*.44;
    float distant=smoothstep(32.,260.,d)*exp(-az*az*335.)*along;
    vec3 light=sunset?vec3(1.,.708,.378):day?vec3(.85,.97,1.):vec3(.61,.838,1.);
    rgb+=light*(rain?.088:dark?.67:1.)*(spec*1.62+glow+distant*.47);
    rgb*=.70+.30*smoothstep(4.,15.,abs(p.y+355.+.13*(p.x-34.)+crest*1.9));

    // Waterline moves independently from the ripples. The edge fades to
    // shadow beneath the stone sill, with a thin interrupted foam collar.
    float shore=p.x-34.;
    float front=.66+.20*sin(t*2.1+p.y*1.55)+.32*crest;
    float breaker=band(shore-front,.048,.24)*smoothstep(-.34,.26,chop.z+fine.z);
    float froth=(1.-smoothstep(.15,1.55,shore))*smoothstep(.15,.68,fine.z+.43*ripple.y+.42*crest);
    rgb*=.71+.29*smoothstep(.025,1.5,shore);
    rgb+=vec3(.445,.544,.552)*(breaker+.8*froth)*(dark?.39:.94);
    gl_FragColor=vec4(clamp(rgb,0.,1.),1.);
  }`
