import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCommands} from '../src/app/commands.js'
import {createSession} from '../src/app/session.js'

function setup(){
  const session=createSession()
  const calls=[]
  const street={ride:{busy:false},duel:{active:false}}
  const feature={command:()=>false}
  const menus={menu:()=>calls.push('menu'),listJobs:()=>calls.push('jobs')}
  const movement={changeView:()=>calls.push('view')}
  const flow={stopStreet:()=>calls.push('stop'),resume:()=>calls.push('resume')}
  const missions={command:a=>{
    if(!['trip-live','interact'].includes(a))return false
    calls.push(a);return true
  }}
  const command=createCommands({session,street,menus,movement,flow,missions,
    bay:feature,photos:feature,garage:feature,exploration:feature})
  return {session,street,calls,command}
}

test('Cinematic, route and shop actions cannot leak into free roam',()=>{
  const {session,calls,command}=setup()
  session.mode='kiosk'
  command('menu')
  session.mode='trip'
  command('jobs');command('resume');command('trip-live')
  session.mode=''
  session.run={motion:{}}
  command('view')
  session.model.guest={phase:'thanks'}
  command('interact')
  assert.deepEqual(calls,['trip-live','interact'])
})

test('Boarding locks the camera until a duel or cancellation',()=>{
  const {street,calls,command}=setup()
  street.ride.busy=true
  command('view');command('garage');command('stop-street')
  street.ride.busy=false
  street.duel.active=true
  command('jobs');command('view');command('stop-street')
  assert.deepEqual(calls,['stop','view','stop'])
})
