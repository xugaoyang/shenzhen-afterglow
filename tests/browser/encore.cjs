const assert=require('node:assert/strict')

// Drive the two complete routes in the packaged build. No teleport or
// private scene state. Brake inside each stop and wait for the passenger.
module.exports=async function encore({act,key,hold,check,step,save,hidden,reload,page}){
  // React to visible lane guidance instead of assuming a specific traffic
  // schedule. A tap selects the bend. No access to the simulation's pose.
  const stop=async(turn=true,tap=false)=>{
    let armed=false,park=false
    await page.keyboard.down('w')
    try{
      for(let frame=0;frame<280;frame++){
        const hint=await page.locator('#prompt').textContent()
        if(turn&&!armed&&hint.includes('辅助掉头')){
          armed=true
          if(tap)await page.locator('#turns [data-key=KeyA]').tap()
          else await hold('ArrowLeft',1)
        }
        if(hint.includes('车已入位')){park=true;break}
        await step()
      }
    }finally{await page.keyboard.up('w')}
    assert.equal(armed,turn)
    assert.ok(park,'Did not reach the right curb: '+await page.locator('#prompt').textContent())
    await hold('s',6)
    await step(24)
  }
  await act('streets')
  await act('try-car',1)
  await check('use',/司机/)
  await key('e',1)
  await check('panel',/灯棒/)
  await act('encore-start',1)
  await check('forecast',/雨夜/)
  await key('Escape')
  await act('recover',1)
  await check('qtitle',/春茧东门/)
  await stop()
  await check('panel',/往哪边走/)
  await key('Escape',1)
  await act('encore-photo',1)
  await stop(true,true)
  await check('use',/拍照/)
  await act('interact',1)
  await check('panel',/收入影集/)
  await key('Escape',1)
  await act('view',1)
  await act('encore-wave',4)
  await check('afterFocus',/星桥同框/)
  await act('interact',1)
  await check('panel',/星桥同框/)
  assert.ok(await page.locator('.afterPicture').isVisible())
  await act('encore-keep',1)
  await stop()
  await check('panel',/海风合影/)
  assert.equal((await save()).credits,450)
  await check('forecast',/落日/)
  await act('encore-again',1)
  await check('panel',/手机壁纸/)
  await act('encore-direct',1)
  await stop(false)
  await check('panel',/末班灯火/)
  const profile=await save()
  assert.deepEqual(profile.encore.endings,['photo','direct'])
  assert.equal(profile.credits,750)
  assert.equal(profile.encore.tickets.photo.special,true)
  await check('panel',/湾区唱片/)
  await act('vinyl',1)
  await check('qtitle',/湾区唱片/)
  assert.equal(profile.weather,'sunset')
  await reload()
  await check('storyCount',/2\/2/)
  assert.equal((await save()).encore.tickets.photo.special,true)
  await act('journal',1)
  await act('encore',1)
  await check('panel',/烈橙 GT/)
  await act('encore-start',1)
  await key('Escape')
  await act('free',1)
  assert.equal(await hidden('swap'),false)
  await check('forecast',/落日/)
  await key('Escape')
  await act('album',1)
  await check('panel',/散场以后/)
}
