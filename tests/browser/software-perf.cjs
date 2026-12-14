// Exercise the shipped page. The driver supplies a fixed game clock and
// disables WebGL. Measure only callbacks that actually paint the 2D screen.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {openGame}=require('./driver.cjs')

const frames=Number(process.env.PERF_FRAMES||20)

async function measure(count){
  const canvas=document.getElementById('screen')
  const ctx=canvas.getContext('2d')
  if(!ctx)throw Error('No software screen')
  const now=Performance.prototype.now.bind(performance) // bypass the game clock
  const samples=[],sizes=new Set()
  let paints=0,skips=0
  const methods=['putImageData','drawImage']
  for(const key of methods){
    const original=ctx[key]
    ctx[key]=function(...args){
      original.apply(this,args)
      paints++
    }
  }
  try{
    while(samples.length<=count){
      await new Promise(done=>setTimeout(done,0))
      const before=paints,start=now()
      window.advanceGameFrame(1000/60)
      const ms=now()-start
      if(paints===before){
        if(++skips>count*10)throw Error('Main canvas stopped drawing')
        continue
      }
      samples.push(ms)
      sizes.add(canvas.width+'×'+canvas.height)
    }
  }finally{
    for(const key of methods)delete ctx[key]
  }
  const first=samples.shift()
  samples.sort((a,b)=>a-b)
  const mid=Math.floor(count/2)
  const median=count%2?samples[mid]:(samples[mid-1]+samples[mid])/2
  const round=n=>Math.round(n*10)/10
  return {first:round(first),median:round(median),p95:round(samples[Math.ceil(.95*count)-1]),
    skips,buffer:[...sizes].join(', ')}
}

// Native RAF intervals, not the deterministic 60 Hz clock used by measure().
// Drive for a fixed wall duration. Keep the first second and the slow tail.
async function realtime(browser){
  const {pathToFileURL}=require('node:url')
  const {resolve}=require('node:path')
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',m=>{
    if(m.type()==='error'||m.text().includes('Software acceleration unavailable'))errors.push(m.text())
  })
  await page.addInitScript(()=>{
    let seed=17747
    Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
    localStorage.setItem('afterglow-display-v1',JSON.stringify({quality:'auto',enabled:true}))
  })
  const file=process.env.PERF_HTML||resolve(__dirname,'../../index.html')
  await page.goto(pathToFileURL(resolve(file)).href)
  await page.waitForFunction(()=>document.getElementById('loading').hidden)
  await page.evaluate(()=>document.querySelector('#welcome [data-act="roam"]').click())
  await page.keyboard.down('KeyW')
  const result=await page.evaluate(async()=>{
    const tick=()=>new Promise(requestAnimationFrame)
    const samples=[]
    const start=await tick()
    let prev=start
    while(prev-start<6000){
      const now=await tick()
      samples.push(now-prev)
      prev=now
    }
    const screen=document.getElementById('screen')
    samples.sort((a,b)=>a-b)
    const tail=samples.slice(-Math.ceil(samples.length*.01))
    return {title:document.title,frames:samples.length,seconds:(prev-start)/1000,
      fps:+(1000*samples.length/(prev-start)).toFixed(1),
      low:+(1000*tail.length/tail.reduce((a,b)=>a+b)).toFixed(1),
      long:samples.filter(t=>t>50).length,p95:samples[Math.ceil(.95*samples.length)-1],
      buffer:screen.width+'×'+screen.height,backend:document.getElementById('frameResources').textContent,
      speed:Number(document.getElementById('speed').textContent)}
  })
  await page.keyboard.up('KeyW')
  console.log(result)
  assert.deepEqual(errors,[])
  assert.ok(result.speed>0&&result.frames>=2)
  assert.match(result.backend,/软件/)
  if(process.env.PERF_MIN_FPS)assert.ok(result.fps>=Number(process.env.PERF_MIN_FPS),'Below target FPS')
}

async function main(){
  assert.ok(Number.isInteger(frames)&&frames>0,'PERF_FRAMES must be a positive integer')
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,
    args:['--disable-gpu','--disable-webgl']})
  try{
    if(process.argv.includes('--realtime'))return await realtime(browser)
    const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
    const game=await openGame(page)
    const rows=[]
    async function sample(scene){
      rows.push({scene,...await page.evaluate(measure,frames)})
      game.assertHealthy()
    }
    const click=act=>page.evaluate(act=>document.querySelector('#panel [data-act="'+act+'"]').click(),act)
    console.log(await page.title(),'1280×720 software, ms per painted game callback, first +',frames,'samples')
    await game.key('Enter')
    await sample('parked')
    assert.equal(Number(await game.read('speed')),0)
    await page.keyboard.down('KeyW')
    await game.step(1,99) // Approach the moving-camera threshold.
    await sample('driving')
    assert.ok(Number(await game.read('speed'))>0)
    await game.key('v')
    await sample('cockpit')
    assert.equal(await game.hidden('cockpit'),false)
    await page.keyboard.up('KeyW')
    await game.key('Escape')
    await click('streets')
    await click('try-duel')
    await game.step()
    await game.hold('g',3) // Start the duel, then sample its active view.
    await sample('duel')
    await game.street('duel')
    console.table(rows)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
