// Same shipped game, fixed seed, input and simulation timestamps. Only the
// browser's WebAssembly capability differs between the two software runs.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {openGame}=require('./driver.cjs')

async function capture(browser,enabled){
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,hasTouch:true})
  try{
    const warnings=[]
    page.on('console',m=>{
      if(m.type()==='warning'&&m.text().includes('Software acceleration unavailable'))warnings.push(m.text())
    })
    if(!enabled)await page.addInitScript(()=>{delete globalThis.WebAssembly})
    const {assertHealthy,act,key,step,hold,check,street,read,returnHome}=await openGame(page)
    assert.equal(await page.evaluate(()=>typeof WebAssembly==='object'),enabled)
    await page.locator('#welcome [data-display-open]').evaluate(b=>b.click())
    assert.ok(await page.isVisible('#displayBackend'))
    const backend=await read('displayBackend')
    assert.match(backend,/软件/)
    assert.equal(/Wasm/i.test(backend),enabled,'Unexpected backend '+backend)
    // Lock resolution so that the two rasters can be compared pixel by pixel.
    await page.locator('[data-quality="high"]').evaluate(b=>b.click())
    await page.locator('#displaySettings .done').evaluate(b=>b.click())
    const shots={}
    async function snapshot(name){
      assertHealthy()
      const {width,height,rgba}=await page.evaluate(()=>{
        const screen=document.getElementById('screen')
        const {width,height}=screen
        const {data}=screen.getContext('2d').getImageData(0,0,width,height)
        let bytes=''
        for(let i=0;i<data.length;i+=16384)bytes+=String.fromCharCode(...data.subarray(i,i+16384))
        return {width,height,rgba:btoa(bytes)}
      })
      shots[name]={width,height,pixels:Buffer.from(rgba,'base64')}
    }
    await step(1,50)
    await snapshot('title')
    await act('roam',1)
    await hold('w',5)
    assert.ok(Number(await read('speed'))>0)
    await snapshot('driving')
    await returnHome()
    await act('sky-rain',1)
    await act('streets')
    await act('try-duel',1)
    await hold('g',4)
    await street('duel')
    await check('forecast',/雨夜/)
    await snapshot('rain-duel')
    await key('q',1)
    await key('Escape')
    await act('explore')
    await act('visit-home')
    await act('jump-home',1)
    await key('e',1)
    await check('qtitle',/公寓/)
    await snapshot('room')
    await returnHome()
    await act('sky-day',1)
    await act('journal')
    await act('bird-start',9)
    await check('birdTip',/展翅/)
    await snapshot('gull-photo')
    await key('Space',1)
    await check('panel',/收入影集/)
    assertHealthy()
    assert.deepEqual(warnings,[])
    return shots
  }finally{await page.close()}
}

function compare(scene,a,b){
  assert.deepEqual([a.width,a.height],[b.width,b.height],scene+' dimensions')
  const size=a.width*a.height
  let sum=0,outliers=0
  const min=[255,255],max=[0,0]
  for(let i=0;i<size*4;i+=4){
    let peak=0,lumaA=0,lumaB=0
    for(let j=i;j<i+3;j++){
      const d=Math.abs(a.pixels[j]-b.pixels[j])
      sum+=d
      peak=Math.max(peak,d)
      lumaA+=a.pixels[j]
      lumaB+=b.pixels[j]
    }
    if(peak>12)outliers++
    min[0]=Math.min(min[0],lumaA);max[0]=Math.max(max[0],lumaA)
    min[1]=Math.min(min[1],lumaB);max[1]=Math.max(max[1],lumaB)
  }
  const mean=sum/(size*3),percent=100*outliers/size
  const blank=max.some((value,i)=>value-min[i]<36)
  return {scene,size:a.width+'×'+a.height,meanRGB:+mean.toFixed(6),over12Pct:+percent.toFixed(6),
    blank,ok:!blank&&mean<.5&&percent<.3}
}

async function main(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,
    args:['--disable-gpu','--disable-webgl']})
  try{
    const js=await capture(browser,false)
    const wasm=await capture(browser,true)
    const results=Object.keys(js).map(name=>compare(name,js[name],wasm[name]))
    console.table(results)
    assert.ok(results.every(r=>r.ok),'Blank image or software renderers outside RGB tolerance')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
