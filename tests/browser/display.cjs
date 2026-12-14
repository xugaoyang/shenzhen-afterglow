const assert=require('node:assert/strict')

module.exports=async function display({page,step,key,act,read,hidden,reload}){
  // The test driver controls RAF, so use DOM hit testing for real touch input.
  async function tap(selector){
    const {x,y}=await page.evaluate(sel=>{
      const node=document.querySelector(sel)
      const rect=node.getBoundingClientRect()
      const x=rect.x+rect.width/2,y=rect.y+rect.height/2
      if(!node.contains(document.elementFromPoint(x,y)))throw Error('Blocked: '+sel)
      return {x,y}
    },selector)
    await page.touchscreen.tap(x,y)
  }
  const width=()=>page.evaluate(()=>document.querySelector('#screen').width)
  assert.equal(await width(),844)
  await tap('#welcome [data-display-open]')
  await tap('#showStats')
  await tap('[data-quality=low]')
  await tap('#displaySettings .done')
  await step()
  assert.equal(await width(),Math.round(844*.65))
  await act('roam',5)
  assert.equal(await read('frameRate'),'5 FPS') // Deterministic 200 ms steps
  await key('Escape',1)
  assert.equal(await hidden('performanceStats'),true)
  assert.ok((await read('panel')).includes(require('../../package.json').version))
  await tap('#panel [data-display-open]')
  await tap('[data-quality=ultra]')
  await key('Escape',1)
  assert.equal(await hidden('overlay'),false)
  assert.equal(await width(),Math.round(844*1.25))
  await key('Escape',5)
  assert.equal(await hidden('performanceStats'),false)
  await reload()
  assert.equal(await width(),Math.round(844*1.25))
}
