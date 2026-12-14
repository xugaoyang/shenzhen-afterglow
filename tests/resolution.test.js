import {test} from 'node:test'
import assert from 'node:assert/strict'
import {resolution} from '../src/scene/resolution.js'
import {createFrame} from '../src/app/frame.js'
import {createSession} from '../src/app/session.js'
import {simulation} from '../src/domain/simulation.js'

function harness(software=false){
  const changes=[]
  const quality=resolution(()=>changes.push(quality.scale),software)
  const feed=(ms,frames=1)=>{
    for(let i=0;i<frames;i++)quality.sample(ms)
  }
  return {changes,quality,feed}
}

test('Slow pairs reach the renderer floor within six frames without redundant allocations',()=>{
  for(const software of [false,true]){
    const {quality,changes,feed}=harness(software)
    feed(40,6)
    assert.deepEqual(changes,software?[.85,.7,.65]:[.85,.7])
    assert.equal(quality.scale,software?.65:.7)
    feed(300,20)
    assert.equal(changes.length,software?3:2)
  }
})

test('Automatic quality filters isolated stalls and reacts to persistent moderate load',()=>{
  const {feed,changes}=harness()
  feed(16,4);feed(560);feed(16,7)
  assert.deepEqual(changes,[])
  feed(25,6)
  assert.deepEqual(changes,[.95])
  feed(20,120)
  assert.deepEqual(changes,[.95])
  for(let i=0;i<3;i++){feed(16);feed(33)}
  assert.deepEqual(changes,[.95,.9])
})

test('Recovery is rate-limited and interrupted by load, pauses and manual selection',()=>{
  const {quality,changes,feed}=harness()
  feed(150,2)
  assert.equal(quality.scale,.8)
  feed(16,120)
  assert.equal(quality.scale,.8)
  quality.sample()
  feed(16,120)
  assert.equal(quality.scale,.8)
  feed(20,6)
  feed(16,120)
  assert.equal(quality.scale,.8)
  feed(16,12)
  assert.deepEqual(changes,[.8,.85])
  quality.select('ultra')
  feed(250,20);feed(16,600)
  assert.deepEqual(changes,[.8,.85,1.25])
  quality.select('auto')
  feed(16,600)
  assert.equal(quality.scale,1)
  assert.equal(changes.length,4)
})

test('Frame sampling preserves full wall time, ignores menu gaps and resets on a result tick',()=>{
  const session=createSession(),samples=[]
  session.model.showcase=false
  let finish=false
  const frame=createFrame({
    session,clock:simulation(),street:{ride:{},duel:{}},bay:{},
    input:{read:()=>({})},audio:{update(){}},outside:()=>true,hud(){},
    step(){if(finish)session.mode='result'},
    world:{tick(){},render(){},adjustQuality:ms=>samples.push(ms)}
  })
  frame(16);frame(266)
  session.mode='menu';frame(300);frame(900)
  session.mode='';frame(1900);frame(2025)
  finish=true;frame(2039)
  assert.deepEqual(samples,[250,undefined,125,undefined])
})
