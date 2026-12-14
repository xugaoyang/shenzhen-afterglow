const assert=require('node:assert/strict')

async function jobs({act,key,hold,read,check,street,step}){
  const names=['追逐落日','最后一杯冰美式','海风来信','今晚的安可','鹏城环线']
  for(const [i,name] of names.entries()){
    await key('j')
    await check('panel',/城市委托/)
    await act('job-'+i,1)
    assert.equal(await read('qtitle'),name)
    if(i===0){
      await hold('w',5)
      assert.ok(Number((await read('speed')).replace(/\s/g,''))>0)
      await step(1,59000) // Even a long frame must count against the race clock.
      await check('panel',/挑战未完成/)
      await act('job-0',1)
    }
    if(i===1)await check('statusName',/咖啡余量/)
    if(i===2){
      await key('f',1)
      await street('walk')
      await key('f',1)
      await street('')
    }
    if(i===3)await check('statusName',/乘客好感/)
    if(i===4)await check('statusName',/漂移距离/)
    await key('Escape')
    await check('panel',/放弃挑战/)
    if(i===1){
      await act('retry',1)
      assert.equal(await read('qtitle'),name)
      await key('Escape')
    }
    await act('free',1)
    await check('qtitle',/自由漫游/)
  }
}

async function bay({page,act,key,touch,check,save}){
  await act('garage')
  await check('panel',/薄荷 S/)
  await act('auto-1')
  await act('trial-info')
  await act('trial-start',1)
  await check('guideTime',/^45/)
  await touch('gas',7)
  await check('guideTime',/^44/)
  await act('menu')
  await act('end-activity',1)
  await check('panel',/已归还/)

  await act('journal')
  await check('panel',/海湾手记/)
  await act('bird-start',9)
  await check('birdTip',/展翅/)
  await key('Space',1)
  await check('panel',/展翅瞬间/)
  assert.deepEqual((await save()).wingLights,['sunset'])
  await act('bird-keep')
  await act('album')
  // IndexedDB finishes independently of the simulation clock.
  await page.waitForFunction(()=>document.querySelector('#panel .shelf img'),null,{polling:20,timeout:5000})
  await check('panel',/海鸥/)
  await act('resume',1)

  await key('Escape')
  await act('journal')
  await act('pace-info')
  await act('pace-start',1)
  await check('guideTitle',/跟跑/)
  await touch('street-stick',78,-36)
  await check('panel',/抵达海鸥栈道/)
  assert.equal((await save()).paceBest,100)
  assert.equal((await save()).credits,200)
  await act('resume',1)
}

async function streetActions({act,key,hold,step,street,check,hidden}){
  await key('Escape')
  await act('streets')
  await act('try-duel',1)
  await street('walk')
  await hold('g',4)
  await street('duel')
  await hold('k')
  await key('q',1)
  await street('walk')

  await key('Escape')
  await act('streets')
  await act('try-car',1)
  await hold('f',5)
  await step(15)
  await check('street-ride',/出租车/)
  await key('r',1)
  assert.equal(await hidden('street-ride'),true)
}

module.exports=async function roam(game){
  const {act,key,hold,step,check,street,returnHome,takeErrand,save}=game
  await act('roam',1)
  await check('qtitle',/自由漫游/)
  await key('f',1)
  await street('walk')
  await key('v',1)
  await check('notice',/第三人称/)
  await key('v',1)
  await key('f',1)
  await street('')
  await check('notice',/已上车/)
  await key('Escape')
  await check('panel',/操作指南/)
  await act('help')
  await check('panel',/操作指南/)
  await act('resume',1)
  await key('m')
  await check('panel',/深圳湾地图/)
  await key('Escape',1)
  await jobs(game)
  await returnHome()

  await takeErrand()
  await hold('w',3)
  await key('Escape')
  await act('retry',1)
  await check('qtitle',/海边寻音/)
  await step(1,83000)
  await check('panel',/再次挑战/)
  assert.equal((await save()).credits||0,0)
  await act('resume',1)
  await returnHome()
  await bay(game)
  await streetActions(game)

  await key('Escape')
  await act('explore')
  await act('visit-home')
  await act('jump-home',1)
  await key('e',1)
  await check('qtitle',/公寓/)
  await key('f',1)
  await check('qtitle',/自由漫游/)
  assert.ok((await save()).visits.includes('home'))
  await returnHome()
}
