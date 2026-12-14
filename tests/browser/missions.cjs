const assert=require('node:assert/strict')

async function passenger({act,key,hold,step,check}){
  for(const route of ['coast','live']){
    await act('job-3',1)
    await check('qtitle',/今晚的安可/)
    // Approach the passenger, stop inside the pickup zone and wait for boarding.
    await hold('w',17)
    await hold('s',7)
    await check('meters',/停车/)
    await step(19)
    await check('panel',/赶上今晚的安可/)
    await key('Escape',1)
    await check('panel',/赶上今晚的安可/)
    await act('trip-'+route,1)
    await check('qtitle',/今晚的安可/)
    await check('statusName',/乘客好感/)
    await key('Escape')
    await act('jobs')
  }
}

async function capture({hidden,hold,check,key,act},aim,subject){
  assert.equal(await hidden('snap'),false)
  await hold(aim,3)
  await hold('w')
  await check('focusText',/居中/)
  await key('e',1)
  await check('panel',subject)
  await check('panel',/收入影集并继续/)
  await act('accept',1)
}

module.exports=async function missions(game){
  const {act,key,hold,sprint,turn90,street,hidden,check,save}=game
  await act('jobs')
  await passenger(game)
  await act('job-2',1)
  await key('f',1)
  await street('walk')
  await sprint('w',22)
  await turn90('d')
  await sprint('w',13)
  await capture(game,'a',/春笋/)
  await check('qtitle',/海风来信/)

  // From the first picture, turn north and follow the 336 m promenade.
  // Test the actual framing trigger so a missed photo zone cannot hang CI.
  await hold('d',1,34)
  for(let i=0;i<12&&await hidden('snap');i++)await sprint('w',30)
  await capture(game,'d',/深圳湾大桥/)
  await check('panel',/委托完成/)
  const profile=await save()
  assert.equal(profile.grades[2],3)
  assert.ok(profile.credits>=1100)
  await act('free',1)
  await check('qtitle',/自由漫游/)
}
