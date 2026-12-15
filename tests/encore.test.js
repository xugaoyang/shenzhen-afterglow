import {test} from 'node:test'
import assert from 'node:assert/strict'
import {earnTicket,greeting} from '../src/domain/encore.js'
import {restoreProfile} from '../src/domain/profile.js'
import {createSession,isFreeRoam} from '../src/app/session.js'

test('Two rain tickets have distinct one-time fares, retain the original vehicle, and never contain photos',()=>{
  const save=restoreProfile({owned:[0,2],credits:5000,weather:'day'})
  assert.deepEqual(save.encore.endings,[])
  assert.equal(earnTicket(save,'invalid'),0)
  assert.equal(earnTicket(save,'direct'),300)
  assert.match(greeting(save),/热饭团/)
  save.vehicle=2
  assert.equal(earnTicket(save,'photo'),450)
  assert.match(greeting(save),/两张车票/)
  assert.equal(earnTicket(save,'direct'),0)
  assert.equal(save.credits,5750)
  assert.deepEqual(restoreProfile(save).encore.tickets,{
    direct:{vehicle:0,weather:'rain'},photo:{vehicle:2,weather:'rain'}
  })
  assert.equal(save.weather,'day')
})

test('A malformed ticket cannot supply markup, unknown cars, duplicate fare or invalid routes',()=>{
  const save=restoreProfile({encore:{endings:['bad','photo','photo'],tickets:{photo:{vehicle:99,src:'bad',weather:'bad'}}}})
  assert.deepEqual(save.encore,{endings:['photo'],tickets:{photo:{vehicle:0,weather:'rain'}}})
  assert.equal(earnTicket(save,'photo'),0)
  const session=createSession(save)
  session.model.showcase=false
  assert.equal(isFreeRoam(session,{}),true)
  session.model.encore={stage:'pickup'}
  assert.equal(isFreeRoam(session,{}),false)
})
