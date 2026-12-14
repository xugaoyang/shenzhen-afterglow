import * as T from 'three'
import {onRoad} from '../../domain/game.js'

// A visual replay only. It never enters the traffic or collision lists.
export function buildGhost(scene) {
  const car = new T.Group()
  car.name = '个人最佳 · 虚影'
  car.visible = false
  scene.add(car)
  const sides = [-1,1], smooth = T.MathUtils.smoothstep

  // Each layer is one mesh. All rendering uses triangles and regular canvas
  // maps so the software rasterizer gets the same silhouette as WebGL.
  function layer(color, map = null, additive = false) {
    const material = new T.MeshBasicMaterial({
      color, map, transparent:true, depthWrite:false, side:T.DoubleSide,
      forceSinglePass:true, blending:additive ? T.AdditiveBlending : T.NormalBlending
    })
    const pos = [], uv = [], ix = []
    function quad(a,b,c,d) {
      const i = pos.length/3
      pos.push(...a,...b,...c,...d)
      ix.push(i,i+1,i+2,i,i+2,i+3)
      if (map) uv.push(0,0,1,0,1,1,0,1)
    }
    function finish() {
      const g = new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      if (map) g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setIndex(ix)
      const mesh = new T.Mesh(g,material)
      mesh.renderOrder = 10+car.children.length
      car.add(mesh)
      return mesh
    }
    return {quad,material,finish}
  }
  function texture(trail) {
    const canvas = document.createElement('canvas')
    canvas.width = 128
    canvas.height = 128
    const ctx = canvas.getContext('2d')
    if (trail) {
      const fade = ctx.createLinearGradient(0,0,0,128)
      fade.addColorStop(0,'#faffff')
      fade.addColorStop(.13,'#62ffe9cf')
      fade.addColorStop(.55,'#00faff47')
      fade.addColorStop(1,'#00ccff00')
      ctx.fillStyle = fade
      ctx.fillRect(0,0,128,128)
      const edge = ctx.createLinearGradient(0,0,128,0)
      edge.addColorStop(0,'transparent')
      edge.addColorStop(.45,'#fff8')
      edge.addColorStop(.5,'white')
      edge.addColorStop(.55,'#fff8')
      edge.addColorStop(1,'transparent')
      ctx.globalCompositeOperation = 'destination-in'
      ctx.fillStyle = edge
    } else {
      const halo = ctx.createRadialGradient(64,64,0,64,64,64)
      halo.addColorStop(0,'white')
      halo.addColorStop(.52,'#fff9')
      halo.addColorStop(1,'#fff0')
      ctx.fillStyle = halo
    }
    ctx.fillRect(0,0,128,128)
    const tex = new T.CanvasTexture(canvas)
    tex.colorSpace = T.SRGBColorSpace
    return tex
  }

  const halo = texture(false)
  const glow = layer(0x00ffce,halo,true), wake = layer(0xffffff,texture(true),true)
  const glass = layer(0x065973), shell = layer(0x00f5cd), lines = layer(0x99fff0)
  const lamps = layer(0x50ffec,halo,true)
  glow.quad([-1.9,.036,3],[1.9,.036,3],[1.9,.036,-3],[-1.9,.036,-3])
  glow.finish()
  for (const s of sides) {
    for (const [x,y,w,z] of [[.79,.35,.29,1],[.52,.17,.13,.74]]) {
      wake.quad([s*x-w*.16,.07,z],[s*x+w*.16,.07,z],[s*x+w,y,0],[s*x-w,y,0])
    }
  }
  const jets = wake.finish()
  jets.position.z = 2.13

  // [Z, half width, upper shoulder Y]. The nose points along local -Z.
  const stations = [[-2.31,.79,.48],[-1.48,1.02,.71],[-.87,.97,.74],
    [.46,.96,.74],[1.42,1.05,.81],[2.23,.91,.71]]
  const canopy = [[-1.06,.84,.71],[-.22,.64,1.18],[.52,.62,1.2],[1.58,.81,.79]]
  const point = ([z,x,y],s,dy=0) => [s*x,y+dy,z]
  for (const [row,body] of [[stations,shell],[canopy,glass]]) {
    const chassis = row===stations
    const base = ([z,x],s) => chassis ? [s*(x-.05),.17,z] : [s*.846,.72,z]
    for (let i=1;i<row.length;i++) {
      const a = row[i-1], b = row[i]
      if (!chassis || i<3 || i>4) body.quad(point(a,-1),point(a,1),point(b,1),point(b,-1))
      for (const s of sides) {
        body.quad(base(a,s),base(b,s),point(b,s),point(a,s))
        lines.quad(point(a,s,-.017),point(b,s,-.017),point(b,s,.017),point(a,s,.017))
        if (chassis) lines.quad(base(a,s),base(b,s),point(b,s,-b[2]+.21),point(a,s,-a[2]+.21))
      }
    }
    if (chassis) for (const end of [row[0],row.at(-1)]) {
      shell.quad(base(end,-1),base(end,1),point(end,1),point(end,-1))
    }
  }
  // Wraparound light bars and a pair of contrasting roof ribs.
  for (const k of [1,2]) {
    const a = canopy[k]
    lines.quad(point(a,-1),point(a,1),point(a,1,.031),point(a,-1,.031))
  }
  lines.quad([-.9,.62,2.24],[.9,.62,2.24],[.9,.69,2.24],[-.9,.69,2.24])
  lamps.quad([-1.38,.37,2.25],[1.38,.37,2.25],[1.38,.96,2.25],[-1.38,.96,2.25])
  for (const s of sides) {
    lines.quad([s*.29,.34,-2.32],[s*.78,.39,-2.32],[s*.78,.47,-2.32],[s*.29,.39,-2.32])
    lines.quad([s*.84,.43,2.24],[s*.91,.45,2.24],[s*.91,.69,2.24],[s*.78,.69,2.24])
    for (const z of [-1.43,1.43]) {
      const rim = (j,r,x) => [s*x,.36+r*Math.cos(j*Math.PI/8),z+r*Math.sin(j*Math.PI/8)]
      for (let j=0;j<16;j++) {
        glass.quad(rim(j,.355,.77),rim(j+1,.355,.77),rim(j+1,.355,1.035),rim(j,.355,1.035))
        lines.quad(rim(j,.25,1.04),rim(j+1,.25,1.04),rim(j+1,.31,1.04),rim(j,.31,1.04))
      }
    }
  }
  glass.finish()
  shell.finish()
  lines.finish()
  lamps.finish()

  return function update(model,t) {
    const g = model.ghost, p = model.player
    car.visible = false
    if (!g || model.framing) return
    const d = Math.hypot(g.x-p.x,g.z-p.z), first = p.firstPerson
    const fade = smooth(d,first?10:4,first?18:9)*(1-smooth(d,116,140))
    if (!(fade>0)) return
    car.visible = true
    car.position.set(g.x,onRoad(g)?0:.08,g.z)
    car.rotation.y = -g.heading
    const alpha = fade*(first?.55:1), pulse = .94+.06*Math.sin(t*5)
    const speed = smooth(Math.abs(g.speed),3,42)
    shell.material.opacity = .27*alpha
    glass.material.opacity = .34*alpha
    lines.material.opacity = .93*alpha
    lamps.material.opacity = .8*alpha*pulse
    glow.material.opacity = .34*alpha*pulse
    jets.visible = speed>.01 && g.speed>0
    jets.scale.z = .7+4.8*speed*(1+.04*Math.sin(t*27))
    wake.material.opacity = alpha*speed*.94
  }
}
