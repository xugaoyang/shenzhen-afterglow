const assert=require('node:assert/strict')

module.exports=async function story(game){
  const {act,key,hold,sprint,turn90,check,save,hidden,takeErrand,returnHome,reload}=game
  // The two possible bench locations are 24 m south and 41 m north.
  const south=await takeErrand()
  const distance=south?15:26
  await sprint('w',7)
  await turn90(south?'d':'a')
  await sprint('w',distance)
  await check('statusName',/找到耳机/)
  await sprint('s',distance)
  await turn90(south?'a':'d')
  await sprint('s',7)
  assert.equal(await hidden('returnCase'),false)
  await key('Escape',1)
  await check('panel',/还好有你/)
  assert.equal((await save()).credits,420)

  await act('stroll')
  for(const [index,balance] of [500,580,800].entries()){
    await act('near-'+index,1)
    await act('interact',1)
    await act('skip',1)
    const profile=await save()
    assert.equal(profile.credits,balance)
    assert.equal(profile.stamps.length,index+1)
    if(index<2)await act('stroll')
  }

  await act('trial-info')
  await act('trial-start',1)
  await hold('w',4)
  await act('end-activity',1)
  assert.equal((await save()).spent,0)
  assert.equal((await save()).vehicle,0)
  await act('auto-1')
  await act('buy-1')
  const bought=await save()
  assert.equal(bought.spent,800)
  assert.equal(bought.vehicle,1)
  await act('resume',1)
  await returnHome()
  await check('carLabel',/薄荷 S/)
  await reload()
  await check('carLabel',/薄荷 S/)
  assert.deepEqual(await save(),bought)
}
