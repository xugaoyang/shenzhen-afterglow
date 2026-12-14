import * as T from 'three'
export const SUN = new T.Vector3(.47,.145,-.88).normalize()
export function buildSky(scene){
  scene.fog=new T.FogExp2(0xffc2a0,0.0016)
  const light=new T.DirectionalLight(0xffdfad,2.15)
  light.position.copy(SUN).multiplyScalar(120)
  const fill=new T.HemisphereLight(0xfff5f1,0x8e889c,1.74)
  scene.add(light,fill)
  scene.userData.lighting={light,fill}
  // Procedural sunset rendered last among opaque objects for early depth rejection.
  const sky=new T.Mesh(new T.SphereGeometry(1600,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{sun:{value:SUN.clone()},period:{value:0}},
    vertexShader:`varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec3 v; uniform vec3 sun; uniform float period;
      float hash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
        q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),f.x),f.y);
      }
      float fbm(vec2 p) {
        float a=.52,y=0.;
        for(int i=0;i<6;i++){y+=a*noise(p);p=mat2(1.68,-1.16,1.16,1.68)*p+3.2;a*=.49;}
        return y;
      }
      void main(){
        vec3 d=normalize(v); float h=max(0.,d.y);float r=length(d-sun);
        vec3 color=mix(vec3(1.,.69,.59),vec3(1.,.61,.56),smoothstep(.0,.13,h));
        color=mix(color,vec3(.41,.68,.84),smoothstep(.07,.4,h));
        color=mix(color,vec3(.073,.39,.66),smoothstep(.32,.82,h));
        float pr=1./(.14+h);
        vec2 uv=d.xz*pr*vec2(1.7,3.2)+vec2(1.4,4.);
        float field = fbm(uv);
        float cl=smoothstep(.50,.685,field)*smoothstep(.005,.085,h)*(1.-.8*smoothstep(.45,.85,h));
        vec3 underside = mix(vec3(.77,.44,.54),vec3(.95,.81,.86),smoothstep(.08,.43,h));
        vec3 cloud=mix(vec3(1.,.865,.69),underside,smoothstep(.51,.65,field));
        color=mix(color,cloud,cl*.8);
        color=mix(color,vec3(1.,.73,.445),.68*exp(-r*3.7));
        color+=vec3(.37,.285,.125)*exp(-r*9.)+vec3(.5,.32,.19)*exp(-r*35.);
        color=mix(color,vec3(1.,1.,.885),1.-smoothstep(.036,.038,r));
        if(period==1.){
          vec3 blue=mix(vec3(.78,.94,1.),vec3(.24,.66,.96),smoothstep(.015,.43,h));
          blue=mix(blue,vec3(.068,.31,.7),smoothstep(.32,.99,h));
          vec3 white=mix(vec3(1.,.998,.96),vec3(.7,.85,.98),smoothstep(.57,.77,field));
          color=mix(blue,white,cl*.93);
          color+=vec3(.33,.26,.15)*exp(-r*4.2)+vec3(.59,.52,.3)*exp(-r*30.);
          color=mix(color,vec3(1.),1.-smoothstep(.023,.026,r));
        }else if(period>=2.){
          // City glow at the horizon, thinning into a clear indigo sky.
          bool rain=period>2.5;
          vec3 base=mix(vec3(.53,.28,.57),vec3(.105,.185,.435),smoothstep(.0,.225,h));
          base=mix(base,vec3(.012,.027,.105),smoothstep(.09,.63,h));
          float mist=exp(-r*7.);
          if(rain){
            base=mix(vec3(.37,.43,.56),vec3(.045,.09,.18),smoothstep(.01,.42,h));
            color=mix(base,vec3(.06,.075,.144),.76*smoothstep(.26,.72,field));
            color+=vec3(.16,.195,.24)*mist;
          }else{
            color=mix(base,vec3(.29,.25,.47),cl*.32);
            color+=vec3(.18,.34,.46)*mist+vec3(.29,.44,.49)*exp(-r*28.);
            float detail=noise(d.xz*202.+3.);
            vec3 moon=mix(vec3(.79,.89,1.),vec3(1.),.34+.66*detail);
            color=mix(color,moon,1.-smoothstep(.029,.031,r));
          }
        }
        gl_FragColor=vec4(color,1.);
      }`
  }))
  sky.renderOrder=1000
  scene.add(sky)
  return sky
}
