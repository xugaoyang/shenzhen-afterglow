const assert=require('node:assert/strict')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')

const entry=pathToFileURL(resolve(__dirname,'../../index.html')).href
const frameMs=200 // The simulation accepts at most 18 physics ticks per frame.

// Use the real software renderer, the same routes and a controllable clock.
// The tests interact through the browser, never through private game state.
function installClock(){
  const getContext=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(type,...args){
    return type==='webgl2'?null:getContext.call(this,type,...args)
  }
  let seed=17747,time=0,queue=[]
  Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  performance.now=()=>time
  window.requestAnimationFrame=fn=>queue.push(fn)
  window.advanceGameFrame=ms=>{
    time+=ms
    const callbacks=queue
    queue=[]
    callbacks.forEach(fn=>fn(time))
  }
}

async function openGame(page){
  const errors=[]
  page.on('pageerror',error=>errors.push(error.stack||error.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  const assertHealthy=()=>assert.deepEqual(errors,[])
  const cdp=await page.context().newCDPSession(page)
  await page.addInitScript(installClock)

  async function step(frames=1,ms=frameMs){
    await page.evaluate(([frames,ms])=>{
      for(let i=0;i<frames;i++)window.advanceGameFrame(ms)
    },[frames,ms])
    assertHealthy()
  }
  const read=id=>page.evaluate(id=>document.getElementById(id).innerText,id)
  const hidden=id=>page.evaluate(id=>document.getElementById(id).hidden,id)
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('afterglow-v1')||'{}'))
  const check=async(id,pattern)=>assert.match(await read(id),pattern)
  const street=async mode=>assert.equal(await page.getAttribute('#hud','data-street'),mode)
  async function boot(){
    await step()
    // Startup yields to timers and a texture worker before the first game RAF.
    await page.waitForFunction(()=>document.getElementById('loading').hidden||
      document.getElementById('loadmsg').textContent.includes('失败'),null,{polling:30})
    assertHealthy()
    assert.equal(await hidden('loading'),true)
    assert.equal(await hidden('welcome'),false)
  }
  async function reload(){
    await page.reload({waitUntil:'domcontentloaded'})
    await boot()
  }

  // The HUD, welcome screen and open panel can all contain the same action.
  // Use a real touch on the topmost button that passes hit testing.
  function position(selector){
    return page.evaluate(selector=>{
      for(const el of [...document.querySelectorAll(selector)].reverse()){
        if(!el.getClientRects().length)continue
        el.scrollIntoView({block:'center',behavior:'instant'})
        const box=el.getBoundingClientRect()
        const x=box.x+box.width/2,y=box.y+box.height/2
        if(el.contains(document.elementFromPoint(x,y)))return {x,y}
      }
      throw Error('No tappable '+selector+' on '+document.body.innerText.slice(-250))
    },selector)
  }
  async function act(action,frames=0){
    const {x,y}=await position('[data-act="'+action+'"]')
    await page.touchscreen.tap(x,y)
    if(frames)await step(frames)
  }
  async function touch(id,frames,dy=0){
    const {x,y}=await position('#'+id)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:y+dy}]})
    try{await step(frames)}
    finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  }
  async function key(code,frames=0){
    await page.keyboard.press(code)
    if(frames)await step(frames)
  }
  async function hold(code,frames=1,extraMs=0){
    await page.keyboard.down(code)
    try{
      await step(frames)
      if(extraMs)await step(1,extraMs)
    }finally{await page.keyboard.up(code)}
  }
  async function sprint(code,frames){
    await page.keyboard.down('Shift')
    try{await hold(code,frames)}
    finally{await page.keyboard.up('Shift')}
  }
  const turn90=code=>hold(code,3,123) // 2.18 rad/s for a quarter turn.
  async function returnHome(){
    await key('Escape')
    await act('title',1)
    assert.equal(await hidden('welcome'),false)
  }
  async function takeErrand(){
    await act('seaside',1)
    await check('panel',/阿泽/)
    const south=(await read('panel')).includes('往南')
    await act('take',1)
    await check('qtitle',/海边寻音/)
    await check('statusName',/耳机信号/)
    return south
  }

  await page.goto(entry,{waitUntil:'domcontentloaded'})
  await boot()
  return {page,assertHealthy,step,read,hidden,save,check,street,reload,
    act,touch,key,hold,sprint,turn90,returnHome,takeErrand}
}

module.exports={openGame}
