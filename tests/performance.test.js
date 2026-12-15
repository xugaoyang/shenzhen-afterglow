import test from 'node:test'
import assert from 'node:assert/strict'
import {frameStats,displayPreferences} from '../src/platform/performance.js'

test('Display preferences use an independent key and tolerate missing or invalid storage',()=>{
  const defaults={quality:'auto',enabled:false}
  for(const read of [()=>'{',()=>null,()=>{throw Error('Access denied')},()=>'{"quality":"toString","enabled":"yes"}']){
    assert.deepEqual(displayPreferences(read),defaults)
  }
  for(const quality of ['auto','low','medium','high','ultra']){
    const prefs={quality,enabled:true}
    assert.deepEqual(displayPreferences(()=>JSON.stringify(prefs)),prefs)
  }
})

test('Frame meter samples actual intervals, omits paused time, and waits 100 frames before showing 1% low',()=>{
  const meter=frameStats()
  meter.sample(0)
  for(let i=1;i<50;i++)assert.equal(meter.sample(i*10),undefined)
  assert.deepEqual(meter.sample(500),{fps:100,low:null,long:0,p95:null})
  meter.suspend()
  assert.equal(meter.sample(50500),undefined)
  for(let i=1;i<50;i++)meter.sample(50500+i*10)
  assert.deepEqual(meter.sample(51000),{fps:100,low:100,long:0,p95:10})
})

test('Frame meter averages the slowest one percent and forgets stalls outside the 600-frame window',()=>{
  const meter=frameStats()
  meter.sample(0)
  for(let i=1;i<=198;i++)meter.sample(i*10)
  meter.sample(2030) // Exactly 50ms is not a long frame. This emits a report.
  const r=meter.sample(2580)
  assert.deepEqual(r,{fps:2,low:3,long:1,p95:10}) // (50 + 550) / 2 milliseconds
  for(let i=1;i<600;i++)meter.sample(2580+i*10)
  assert.deepEqual(meter.sample(8580),{fps:100,low:100,long:0,p95:10})
})
