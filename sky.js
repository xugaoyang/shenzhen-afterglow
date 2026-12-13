import * as T from 'three'
export const SUN = new T.Vector3(.47,.145,-.88).normalize()
export function buildSky(scene){
  scene.fog=new T.FogExp2(0xffc2a0,0.0016)
  const light=new T.DirectionalLight(0xffdfad,2.15)
  light.position.copy(SUN).multiplyScalar(120)
  scene.add(light,new T.HemisphereLight(0xfff5f1,0x8e889c,1.74))
  // Procedural sunset rendered last among opaque objects for early depth rejection.
  const sky=new T.Mesh(new T.SphereGeometry(1600,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{sun:{value:SUN}},
    vertexShader:`varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec3 v; uniform vec3 sun;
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
        gl_FragColor=vec4(color,1.);
      }`
  }))
  sky.renderOrder=1000
  scene.add(sky)
  return sky
}
