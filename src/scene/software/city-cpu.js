import {skies,sunVector} from '../lighting/daylight.js'
// Bake WebGL city textures into a single atlas for the CPU renderer.
// Upper half: lettering. Lower half: two glass tints and shop interiors.
const atlases = new WeakMap()
function cityAtlas(material, weather) {
  // Share one active atlas across every district, releasing the old weather
  // image when the renderer switches to avoid retaining four full copies.
  const cached = atlases.get(material)
  if (cached && cached.weather===weather) return cached.atlas
  const day=weather==='day', rain=weather==='rain', dark=rain||weather==='night'
  const {panes, signs, displays, environmentCard} = material.uniforms
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = 2048
  const ctx = atlas.getContext('2d')
  ctx.drawImage(signs.value.image, 0, 0)
  ctx.drawImage(displays.value.image, 1024, 1024)
  // A low-opacity skyline over the rear wall, behind the physical
  // jambs. Bake once per weather to keep the per-pixel draw loop light.
  ctx.globalAlpha=dark?.06:.135
  for(let i=0;i<4;i++)ctx.drawImage(environmentCard.value.image,0,109,1024,147,1024,1024+i*256,1024,256)
  ctx.globalAlpha=1
  if(dark){
    ctx.globalCompositeOperation='lighter'
    ctx.globalAlpha=.14
    ctx.drawImage(signs.value.image,0,0)
    ctx.globalAlpha=.29
    ctx.drawImage(displays.value.image,1024,1024)
    ctx.globalAlpha=1
    ctx.globalCompositeOperation='source-over'
  }
  ctx.drawImage(environmentCard.value.image,0,67,1024,151,0,1024,512,512)
  const reflected=ctx.getImageData(0,1024,512,512).data
  ctx.drawImage(panes.value.image, 0, 1024, 512, 512)
  const pixels = ctx.getImageData(0,1024,512,512)
  const data = pixels.data, source = data.slice()
  for (let side=0;side<2;side++) {
    // R: pane transmission, G: interior lighting, B: metallic frame.
    for (let i=0;i<data.length;i+=4) {
      const r = source[i]/255, g = source[i+1]/255, b = source[i+2]/255
      if(dark){
        const office=g<.05&&r>.792?1:0
        data[i]   = 12+18*r+8*side+432*g+(rain?36:67)*office
        data[i+1] = 19+23*r+12*side+306*g+89*office
        data[i+2] = 33+37*r+14*side+16*b+138*g+134*office
        continue
      }
      if(day){
        data[i]   = 19+77*r+57*g+32*b+31*side+reflected[i]*.23
        data[i+1] = 56+102*r+49*g+19*b+20*side+reflected[i+1]*.23
        data[i+2] = 87+99*r+29*g+13*b+13*side+reflected[i+2]*.23
        continue
      }
      data[i]   = 27 + 82*r + 197*g + 29*b + 44*side + reflected[i]*.274
      data[i+1] = 56 + 79*r + 108*g + 24*b + 24*side + reflected[i+1]*.195
      data[i+2] = 79 + 83*r +  37*g + 21*b + 9*side + reflected[i+2]*.18
    }
    ctx.putImageData(pixels,side*512,1024)
    ctx.putImageData(pixels,side*512,1536)
  }
  ctx.fillStyle = 'white'
  ctx.fillRect(2044,2044,4,4)
  atlases.set(material,{weather,atlas})
  return atlas
}

const byte = x => Math.round(Math.min(1,Math.max(0,x))*255)
const pack = (r,g,b) => (byte(r)<<16)|(byte(g)<<8)|byte(b)
const srgb = x => x<=.0031308 ? 12.92*x : 1.055*x**(1/2.4)-.055

export function prepareCityShader(mesh,weather='sunset') {
  const day=weather==='day',rain=weather==='rain',dark=rain||weather==='night'
  const a = mesh.geometry.attributes
  const src = a.uv.array, uv = new Float32Array(src.length)
  const n = a.normal.array, c = a.color.array, p = a.position.array
  const colors = new Uint32Array(a.kind.count/4)
  const [sx,sy,sz]=sunVector(skies[weather]??skies.sunset)
  const inv=1/Math.hypot(sx,sy,sz)
  // Block.face emits four independent vertices per quad. Precompute once.
  for (let i=0;i<a.kind.count;i+=4) {
    const k = a.kind.array[i], j=i*3, q=i*2
    const direct = Math.max(0,(sx*n[j]+sy*n[j+1]+sz*n[j+2])*inv)
    const up = Math.min(1,Math.max(0,(p[j+1]+p[j+7])/50))
    let color = 0xffffff
    if (k===1) {
      const sunlit = direct>.34 ? 1 : 0
      const light = (p[j+1]<1?.65:.82)+.2*up
      color = pack(light*(.88+.45*c[j]),light*(.86+.4*c[j+1]),light*(.85+.39*c[j+2]))
      // Keep whole panes, offset each facade and avoid crossing atlas seams.
      const cols = Math.min(16,16*(src[q+2]-src[q]))
      const rows = Math.min(32,16*(src[q+5]-src[q+1]))
      const x = 16*sunlit + Math.abs(16*src[q])%(17-cols)
      const y = Math.abs(16*src[q+1])%(33-rows)
      for (let v=0;v<4;v++) {
        uv[q+2*v] = (x+(v===1||v===2?cols-.02:.02))/64
        uv[q+2*v+1] = (y+(v>=2?rows-.02:.02))/64
      }
    } else if (k===3 || k===4) {
      for (let t=q;t<q+8;t+=2) {
        uv[t] = k===3 ? src[t] : .5+.5*src[t]
        uv[t+1] = .5*src[t+1]+(k===3?.5:0)
      }
    } else {
      const ambient = .77+.28*up, top = Math.max(0,n[j+1])*.05
      const channel = (x,base,warm,scale) => srgb(k===2?x:(x*(base*ambient+warm*direct)+top)*(dark?scale:day?1.18:1))
      color = pack(channel(c[j],.51,.76,rain?.042:.082),channel(c[j+1],.57,.51,.092),channel(c[j+2],.76,.31,rain?.16:.21))
      for (let t=q;t<q+8;t+=2) {
        uv[t] = 2046/2048
        uv[t+1] = 2/2048
      }
    }
    colors[i>>2] = color
  }
  const shadeCity = i => colors[i>>2]
  shadeCity.uv = uv
  shadeCity.colors = colors
  shadeCity.texture = cityAtlas(mesh.material,weather)
  return shadeCity
}
