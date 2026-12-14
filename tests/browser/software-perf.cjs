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

async function main(){
  assert.ok(Number.isInteger(frames)&&frames>0,'PERF_FRAMES must be a positive integer')
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,
    args:['--disable-gpu','--disable-webgl']})
  try{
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
