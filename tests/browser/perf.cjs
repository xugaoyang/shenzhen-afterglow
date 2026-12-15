// Desktop first-use probe. The test bundle and session hooks stay in memory.
// CPU runs skip 3D submission only. --webgl measures real GL resource calls.
// PERF_FRAMES=300 adds a separate, unthrottled rAF drive to --webgl.
const {chromium}=require('playwright')
const {build}=require('esbuild')
const {readFile}=require('node:fs/promises')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
const root=resolve(__dirname,'../..')
const webgl=process.argv.includes('--webgl')
const frames=Number(process.env.PERF_FRAMES||0)
const soak=process.argv.includes('--soak')
const runs=webgl||soak?1:Number(process.env.PERF_RUNS||5)
const url='https://afterglow.test/'

async function instrument(){
  const probe={name:'desktop-probe',setup(builder){
    builder.onLoad({filter:/[\\/]src[\\/](main|scene[\\/]world)\.js$/},async({path})=>{
      let contents=await readFile(path,'utf8')
      if(path.endsWith('main.js')){
        const start='requestAnimationFrame(animate)'
        assert.ok(contents.includes(start),'Update probe for new frame scheduler')
        contents=contents.replaceAll(start,'window.game={session,model,command,teleport,street,frame}')
      }else if(!webgl){
        const start='scene.userData.software=!gl'
        assert.ok(contents.includes(start),'Update probe for new renderer')
        contents=contents.replace(start,`
          renderer.render=()=>{}
          renderer.initTexture=()=>{}
          renderer.compileAsync=async()=>{}
          renderer.prepareScenes=undefined
          ${start}`)
      }
      return {contents}
    })
  }}
  const bundle=await build({absWorkingDir:root,entryPoints:['src/main.js'],bundle:true,
    write:false,minify:true,charset:'utf8',target:'es2020',format:'iife',plugins:[probe]})
  const ui=file=>readFile(resolve(root,'src/ui',file),'utf8')
  const [html,...styles]=await Promise.all(['shell.html','style.css','street.css','baybook.css','grades.css','garage.css','encore.css'].map(ui))
  return html.replace('/*STYLE*/',()=>styles.join('\n'))
    .replace('/*GAME*/',()=>bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
}

function install(countGL){
  let seed=17747
  Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  if(!countGL)return
  const proto=WebGL2RenderingContext.prototype,originals={}
  const tracked=['compileShader','linkProgram','createTexture','texSubImage2D','texImage2D','texStorage2D','createBuffer','bufferData','createVertexArray']
  const counts=Object.fromEntries([...tracked,'bufferBytes'].map(key=>[key,0]))
  for(const key of tracked){
    const original=originals[key]=proto[key]
    proto[key]=function(...args){
      counts[key]++
      if(key==='bufferData')counts.bufferBytes+=typeof args[1]==='number'?args[1]:args[1]?.byteLength||0
      return original.apply(this,args)
    }
  }
  window.restoreGL=()=>Object.assign(proto,originals)
  window.takeCounts=()=>{
    const snapshot={...counts}
    for(const key in counts)counts[key]=0
    return snapshot
  }
}

async function route(glMode){
  const {command,session,model,teleport,street,frame}=window.game
  const gl=document.getElementById('screen').getContext('webgl2')
  if(!gl||gl.isContextLost())throw Error('WebGL2 unavailable, try --swiftshader for software GL')
  const debug=gl.getExtension('WEBGL_debug_renderer_info')
  const renderer=gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)
  const next=()=>frame(session.prevTime+1000/60)
  // GL probes count all draws from the trigger through the named pose.
  // Advance the production loop in bounded 18-tick slices. These synthetic
  // intervals are never included in the separate rAF or CPU measurements.
  const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
  function until(ready){
    for(let i=0;i<30&&!ready()&&!session.mode;i++)frame(session.prevTime+200)
    if(!ready())throw Error('Unreached probe state '+ready+' (mode '+session.mode+')')
  }
  function hold(code,ready){
    key(code,true)
    try{until(ready)}finally{key(code,false)}
  }
  const rows=[]
  const spawn=()=>{command('roam');teleport({x:3,z:160,heading:0})}
  command('roam')
  if(!glMode)for(let i=0;i<18;i++)next()
  for(const pass of ['first','repeat']){
    async function measure(action,trigger,valid,mode=''){
      await new Promise(done=>setTimeout(done,15))
      if(glMode)window.takeCounts()
      const start=performance.now()
      trigger()
      next()
      const ms=performance.now()-start
      if(!valid()||session.mode!==mode||gl.isContextLost())throw Error(action+' did not complete')
      rows.push(glMode?{action,pass,...window.takeCounts()}:{action,pass,ms})
    }
    if(glMode){
      for(const [name,z,heading] of [['spawn',160,0],['coast',80,0],['bay',0,0],['cocoon',-105,-Math.PI/2]]){
        await measure(name,()=>teleport({x:3,z,heading}),()=>model.player.driving)
      }
    }
    for(const kind of ['duel','car']){
      await measure(kind,()=>command('try-'+kind),()=>street.selection()?.kind===kind)
      if(glMode&&kind==='duel'){
        await measure('punch',()=>{
          hold('KeyG',()=>street.duel.active)
          key('KeyJ',true);key('KeyJ',false)
          frame(session.prevTime+200)
          frame(session.prevTime+45)
        },()=>street.duel.active&&model.player.action==='punch'&&model.player.progress>.55)
        command('stop-street')
      }else if(glMode){
        const target=street.selection().ref
        await measure('driver-exit',()=>{
          hold('KeyF',()=>street.ride.busy)
          until(()=>street.ride.progress>.4)
        },()=>street.ride.subject===target&&street.ride.door>0&&!!street.ride.driver)
        await measure('takeover',()=>until(()=>model.player.driving),
          ()=>street.ride.vehicle===target&&!street.ride.busy)
      }
      spawn();next()
    }
    for(const id of ['garage','shop','home']){
      command('jump-'+id);next()
      await measure(id,()=>command('interact'),()=>model.room?.id===id)
      command('swap');next()
    }
    spawn();next()
    await measure('cockpit',()=>command('view'),()=>!document.getElementById('cockpit').hidden)
    command('view');next()
    await measure('rain',()=>command('sky-rain'),()=>model.weather==='rain')
    command('sky-sunset');next()
    if(glMode){
      // Skip only the road mileage. Parking, walking, boarding, lens
      // changes and the JPEG shutter use the live mission and renderer.
      const park=(x,z,heading)=>teleport({x,z,heading})
      await measure('rain-pickup',()=>{
        command('encore');command('encore-start')
        park(-7.25,-120,Math.PI)
        until(()=>model.guest?.phase==='boarding')
      },()=>model.weather==='rain'&&model.guest?.phase==='boarding')
      await measure('passenger-seated',()=>until(()=>session.mode==='encore-choice'),
        ()=>model.guest?.phase==='riding','encore-choice')
      await measure('portrait',()=>{
        command('encore-photo')
        park(7.25,33,0)
        until(()=>model.encore?.stage==='portrait')
      },()=>model.encore?.stage==='portrait'&&!model.player.driving)
      await measure('portrait-wide',()=>command('view'),()=>model.encore.wide)
      await measure('wave',()=>{
        command('encore-wave')
        until(()=>model.guest?.pose>.96)
        frame(session.prevTime+200)
      },()=>model.guest.pose>.95&&model.encore.framed)
      await measure('shutter',()=>command('shoot'),
        ()=>model.encore.photo?.special&&model.encore.photo.src.startsWith('data:image/jpeg;base64,'),'encore-picture')
      await measure('drop-off',()=>{
        command('encore-keep')
        park(-7.25,103,Math.PI)
        until(()=>model.guest?.phase==='leaving')
      },()=>model.guest?.phase==='leaving')
      await measure('trip-end',()=>until(()=>session.mode==='encore-result'),
        ()=>!model.encore&&model.save.encore.tickets.photo?.special,'encore-result')
      command('free');spawn();next()
    }
  }
  if(glMode)window.restoreGL()
  return {renderer,rows}
}

async function drive(count){
  const {frame,session,model}=window.game
  const gl=document.getElementById('screen').getContext('webgl2')
  gl.finish() // Drain probe draws before counting animation frames.
  const intervals=[]
  let moved=false
  const tick=()=>new Promise(requestAnimationFrame)
  let last=session.prevTime=await tick()
  for(let i=0;i<count;i++){
    const now=await tick()
    frame(now)
    moved||=Math.abs(model.car.speed)>.1
    intervals.push(now-last)
    last=now
  }
  if(!moved||gl.isContextLost())throw Error('Drive failed to move or lost its WebGL context')
  const fps=list=>Math.round(list.length*10000/list.reduce((a,b)=>a+b))/10
  intervals.sort((a,b)=>b-a)
  return {frames:count,fps:fps(intervals),low1:fps(intervals.slice(0,Math.ceil(count*.01))),
    p95ms:Math.round(intervals[Math.floor(intervals.length*.05)]*10)/10,
    over50ms:intervals.filter(ms=>ms>50).length}
}

// 30 minutes on the simulation clock. No wall-time or real GPU FPS claims.
// Each cycle takes the same trip, revisits all rooms and returns to the bay.
// Force collection *between* checkpoints only to compare retained heaps.
async function endurance(page){
  const cdp=await page.context().newCDPSession(page)
  const checkpoints=[]
  for(let minute=1;minute<=30;minute++){
    const cpu=await page.evaluate(()=>{
      const {frame,session,model,command,teleport}=window.game
      const time=session.time,start=performance.now()
      const advance=n=>{for(let i=0;i<n;i++)frame(session.prevTime+1000/60)}
      const key=down=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:'KeyW'}))
      for(const [x,z,heading,weather] of [[3,254,0,'sunset'],[-123,-250,Math.PI,'rain'],[-330,57,Math.PI/2,'day']]){
        command('roam');teleport({x,z,heading});command('sky-'+weather)
        key(true);advance(900);key(false)
        if(!Number.isFinite(model.player.x+model.player.z))throw Error('Invalid position')
      }
      for(const id of ['garage','shop','home']){
        command('jump-'+id);advance(60);command('interact')
        if(model.room?.id!==id)throw Error('Failed to revisit '+id)
        advance(180);command('swap');advance(60)
      }
      if(Math.abs(session.time-time-60)>.02||session.mode)throw Error('Simulation interrupted')
      return (performance.now()-start)/3600
    })
    if(minute===1||minute%5===0){
      await cdp.send('HeapProfiler.collectGarbage')
      const {usedSize,backingStorageSize}=await cdp.send('Runtime.getHeapUsage')
      const row={minute,cpuMs:+cpu.toFixed(3),heapMB:+(usedSize/1e6).toFixed(2),
        arraysMB:+(backingStorageSize/1e6).toFixed(2)}
      console.log(row)
      checkpoints.push(row)
    }
  }
  const initial=checkpoints[1],final=checkpoints.at(-1)
  assert.ok(final.heapMB+final.arraysMB<initial.heapMB+initial.arraysMB+5,'Retained memory grew by 5 MB or more')
}

function report(samples){
  const median=values=>{
    values.sort((a,b)=>a-b)
    const i=Math.floor(values.length/2)
    return values.length%2?values[i]:(values[i-1]+values[i])/2
  }
  const report=samples[0].filter(row=>row.pass==='first').map(({action})=>{
    const values=pass=>samples.map(rows=>rows.find(r=>r.action===action&&r.pass===pass).ms)
    const first=values('first'),repeat=values('repeat')
    const extra=median(first.map((ms,i)=>ms-repeat[i]))
    const round=n=>Math.round(n*100)/100
    return {action,first:round(median(first)),repeat:round(median(repeat)),pairedExtra:round(extra),ok:extra<=10}
  })
  console.log('CPU ms, command + one simulation, scene and HUD update, excluding 3D submission.')
  console.table(report)
  assert.ok(report.every(row=>row.ok),'Median paired first-use overhead exceeds 10 ms')
}

async function main(){
  assert.ok(!(webgl&&soak),'--soak requires CPU mode')
  assert.ok(webgl||soak||Number.isInteger(runs)&&runs>=5,'PERF_RUNS must be at least 5')
  assert.ok(!frames||webgl&&Number.isInteger(frames)&&frames>=100,'Use PERF_FRAMES >= 100 with --webgl')
  const html=await instrument()
  const args=process.argv.includes('--swiftshader')?
    ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle','--disable-features=Vulkan']:[]
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args})
  const samples=[]
  try{
    for(let i=0;i<runs;i++){
      const page=await browser.newPage({viewport:{width:1280,height:720}})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      await page.route('**/*',r=>r.request().url()===url?
        r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.fulfill({status:204}))
      await page.addInitScript(install,webgl)
      await page.goto(url)
      await page.waitForFunction(()=>window.game||document.getElementById('loadmsg').textContent.includes('失败'),
        null,{polling:50,timeout:120000})
      assert.deepEqual(errors,[])
      const {rows,renderer}=await page.evaluate(route,webgl)
      if(!i)console.log(renderer,'1280×720',runs,'independent page(s)')
      if(webgl){
        console.table(rows)
        for(const row of rows){
          assert.equal(row.compileShader+row.linkProgram,0,row.action+' compiled a shader during play')
          assert.equal(row.createTexture+row.texImage2D+row.texSubImage2D+row.texStorage2D,0,row.action+' prepared a texture during play')
          assert.ok(row.bufferBytes<65536,row.action+' allocated at least 64 KiB during the probe')
        }
      }
      else samples.push(rows)
      if(soak)await endurance(page)
      if(frames){
        await page.keyboard.down('KeyW')
        console.log(await page.evaluate(drive,frames))
        await page.keyboard.up('KeyW')
      }
      assert.deepEqual(errors,[])
      await page.close()
    }
    if(!webgl&&!soak)report(samples)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
