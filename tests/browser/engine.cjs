// Run the packaged game twice. ENGINE=three or ENGINE=playcanvas limits the run.
// ENGINE_SHOTS=path saves unoccluded 3D frames for visual comparison.
const assert=require('node:assert/strict')
const {mkdir,writeFile}=require('node:fs/promises')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

const shots=process.env.ENGINE_SHOTS
const backends={three:/Three\.js/i,playcanvas:/PlayCanvas/i}

function instrument(){
  let seed=17747,draws=0,triangles=0
  Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const proto=WebGL2RenderingContext.prototype
  const triangleCount=(mode,n)=>mode===4?Math.floor(n/3):mode===5||mode===6?Math.max(0,n-2):0
  for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    const original=proto[name],arrays=name.includes('Arrays'),instanced=name.endsWith('Instanced')
    proto[name]=function(...args){
      if(this.canvas.id==='screen'){
        const count=args[arrays?2:1],instances=instanced?args[arrays?3:4]:1
        draws++
        triangles+=instances*triangleCount(args[0],count)
      }
      return original.apply(this,args)
    }
  }
  // One WebGL submission can contain multiple independent primitive ranges.
  // Both engines may request the same extension object more than once.
  const getExtension=proto.getExtension,wrapped=new WeakSet()
  proto.getExtension=function(name){
    const ext=getExtension.call(this,name)
    if(!ext||String(name).toLowerCase()!=='webgl_multi_draw'||wrapped.has(ext))return ext
    wrapped.add(ext)
    const canvas=this.canvas
    for(const method of ['multiDrawArraysWEBGL','multiDrawElementsWEBGL',
      'multiDrawArraysInstancedWEBGL','multiDrawElementsInstancedWEBGL']){
      const original=ext[method]
      if(!original)continue
      const countsIndex=method.includes('Arrays')?3:1,instanced=method.includes('Instanced')
      ext[method]=function(...args){
        if(canvas.id==='screen'){
          draws++
          const counts=args[countsIndex],offset=args[countsIndex+1],ranges=args.at(-1)
          const instanceCounts=args.at(-3),instanceOffset=args.at(-2)
          for(let i=0;i<ranges;i++){
            const instances=instanced?instanceCounts[instanceOffset+i]:1
            triangles+=instances*triangleCount(args[0],counts[offset+i])
          }
        }
        return original.apply(this,args)
      }
    }
    return ext
  }
  window.addEventListener('webglcontextlost',()=>console.error('Lost WebGL context'),true)

  // Allow normal asynchronous boot, then advance the simulation by the same
  // amount on each browser frame. Measure real RAF gaps, never synthetic time.
  const raf=window.requestAnimationFrame.bind(window)
  let queue=[],time
  window.requestAnimationFrame=fn=>{
    if(!document.getElementById('loading')?.hidden)return raf(fn)
    time??=performance.now()
    return queue.push(fn)
  }
  window.runScene=({frames,save})=>new Promise((resolve,reject)=>{
    const canvas=document.getElementById('screen'),gl=canvas.getContext('webgl2')
    const gaps=[]
    let previous,maxDraws=0,maxTriangles=0
    function run(now){
      try{
        if(previous!==undefined)gaps.push(now-previous)
        previous=now
        draws=triangles=0
        const callbacks=queue
        queue=[]
        time+=200
        for(const fn of callbacks)fn(time)
        maxDraws=Math.max(maxDraws,draws)
        maxTriangles=Math.max(maxTriangles,triangles)
        if(--frames>0)return raf(run)

        // Read before compositing clears the drawing buffer. The readback and
        // optional PNG encoding are outside every measured RAF interval.
        if(!draws||!triangles)throw Error('Missing 3D draw calls')
        const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,pixels=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        const error=gl.getError()
        if(error||gl.isContextLost())throw Error('WebGL error '+error)
        let min=765,max=0,hash=0
        const colors=new Set()
        for(let i=0;i<pixels.length;i+=4*7){
          const r=pixels[i],g=pixels[i+1],b=pixels[i+2]
          const color=r<<16|g<<8|b
          min=Math.min(min,r+g+b)
          max=Math.max(max,r+g+b)
          colors.add(color)
          hash=Math.imul(hash^color,16777619)
        }
        if(max-min<36||colors.size<32)throw Error('Blank 3D frame')
        resolve({size:w+'×'+h,draws:maxDraws,triangles:maxTriangles,gaps:gaps.length,
          over50:gaps.filter(ms=>ms>50).length,maxMs:+Math.max(0,...gaps).toFixed(1),
          hash,png:save?canvas.toDataURL('image/png').split(',')[1]:null})
      }catch(e){reject(e)}
    }
    raf(run)
  })
}

async function exercise(browser,engine){
  assert.ok(Object.hasOwn(backends,engine),'Unknown ENGINE '+engine)
  const url=pathToFileURL(resolve(process.env.PERF_HTML||resolve(__dirname,'../../index.html')))
  url.searchParams.set('engine',engine)
  const page=await browser.newPage({viewport:{width:800,height:450},deviceScaleFactor:1})
  const errors=[],results=[],hashes=new Set()
  page.on('pageerror',e=>errors.push(e.stack||e.message))
  page.on('console',msg=>{
    if(msg.type()==='error'||/GL_INVALID_|WebGL: INVALID_/.test(msg.text()))errors.push(msg.text())
  })
  const read=id=>page.locator('#'+id).innerText()
  const click=selector=>page.evaluate(selector=>{
    const button=[...document.querySelectorAll(selector)].reverse().find(el=>el.getClientRects().length)
    if(!button)throw Error('Missing button '+selector)
    button.click()
  },selector)
  const act=id=>click('[data-act="'+id+'"]')
  const key=code=>page.keyboard.press(code)
  async function scene(name,frames=2,held){
    if(held)await page.keyboard.down(held)
    try{
      const {png,hash,...stats}=await page.evaluate(opts=>window.runScene(opts),{frames,save:!!shots})
      assert.deepEqual(errors,[])
      assert.ok(!hashes.has(hash),engine+' repeated frame in '+name)
      hashes.add(hash)
      results.push({scene:name,...stats})
      if(shots)await writeFile(resolve(shots,engine+'-'+name+'.png'),Buffer.from(png,'base64'))
    }finally{if(held)await page.keyboard.up(held)}
  }
  try{
    await page.addInitScript(instrument)
    await page.goto(url.href,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>document.getElementById('loading').hidden||
      document.getElementById('loadmsg').textContent.includes('失败'),null,{polling:50,timeout:120000})
    assert.deepEqual(errors,[])
    assert.ok(await page.isHidden('#loading'))
    await click('#welcome [data-display-open]')
    assert.ok(await page.isVisible('#displayBackend'))
    const backend=await read('displayBackend')
    assert.match(backend,backends[engine])
    const renderer=await page.evaluate(()=>{
      const gl=document.getElementById('screen').getContext('webgl2')
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)
    })
    console.log(engine,backend,renderer)
    assert.match(renderer,/SwiftShader/i)
    await click('[data-quality="high"]')
    await click('#displaySettings .done')
    await act('roam')
    await scene('roam')
    assert.match(await read('qtitle'),/自由漫游/)
    await scene('driving',6,'w')
    assert.ok(Number(await read('speed'))>0)
    await key('v')
    await scene('cockpit')
    assert.ok(await page.isVisible('#cockpit'))
    await key('v')

    await key('Escape')
    await act('title')
    await act('sky-rain')
    await act('roam')
    await scene('rain')
    assert.match(await read('forecast'),/雨夜/)
    await key('Escape')
    await act('streets')
    await act('try-duel')
    await scene('street')
    await scene('duel',4,'g')
    assert.equal(await page.getAttribute('#hud','data-street'),'duel')
    await key('q')
    await scene('walk')

    await key('Escape')
    await act('streets')
    await act('try-car')
    await scene('taxi')
    await scene('boarding',5,'f')
    await scene('taxi-drive',15)
    assert.match(await read('street-ride'),/出租车/)
    await key('r')
    await scene('recover')
    await key('Escape')
    await act('explore')
    await act('visit-home')
    await act('jump-home')
    await scene('door')
    await key('e')
    await scene('room')
    assert.match(await read('qtitle'),/公寓/)
    assert.deepEqual(errors,[])
  }finally{
    console.table(results)
    await page.close()
  }
}

async function main(){
  if(shots)await mkdir(shots,{recursive:true})
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle','--disable-features=Vulkan']})
  try{
    for(const engine of process.env.ENGINE?[process.env.ENGINE]:Object.keys(backends))await exercise(browser,engine)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
