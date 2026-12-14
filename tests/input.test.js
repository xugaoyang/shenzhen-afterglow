import test from 'node:test'
import assert from 'node:assert/strict'
import {createInput} from '../src/platform/input.js'

function target(){
  const events=new Map()
  return {
    addEventListener(name,fn){
      if(!events.has(name))events.set(name,new Set())
      events.get(name).add(fn)
    },
    removeEventListener(name,fn){events.get(name).delete(fn)},
    fire(name,details={}){
      const event={preventDefault(){this.prevented=true},...details}
      events.get(name)?.forEach(fn=>fn(event))
      return event
    }
  }
}
function rig(){
  const doc=target()
  const host={...target(),innerWidth:325,innerHeight:185,document:doc,performance:{now:()=>345}}
  const model={player:{driving:true,heading:0},pitch:0}
  const session={model,mode:'',time:7,steerLook:0,resetLook:0,radarTime:9}
  const commands=[],pulses=[],holds=[],photos=[]
  const street={ride:{},duel:{},resetInput(){}}
  const input=createInput({
    session,street,streetUI:{reset(){}},audio:{unlock(){}},outside:()=>true,
    command(action){
      commands.push(action)
      if(action==='free'||action==='resume')session.mode=''
    },
    streetInput:(pressed,kind)=>{holds.push([pressed,kind]);return street.near},
    streetPulse:action=>pulses.push(action),
    adjustPhoto:(...delta)=>photos.push(delta),
    menu:()=>commands.push('menu')
  })
  input.bind(host)
  return {input,model,session,street,host,doc,commands,pulses,holds,photos}
}

test('Keyboard movement starts immediately from title, while overlays and blur clear controls',()=>{
  const {input,host,session,commands}=rig()
  session.mode='title'
  host.fire('keydown',{code:'KeyW'})
  host.fire('keydown',{code:'ArrowRight'})
  assert.deepEqual(commands,['free'])
  assert.deepEqual(input.read(),{gas:true,brake:false,turn:1,hand:false,boost:false})
  host.fire('keyup',{code:'KeyW'})
  host.fire('keydown',{code:'ShiftLeft'})
  assert.equal(input.read().gas,false)
  assert.ok(input.read().boost)
  host.fire('blur')
  assert.deepEqual(input.read(),{gas:false,brake:false,turn:0,hand:false,boost:false})
  session.mode='trip'
  host.fire('keydown',{code:'Escape'})
  session.mode='jobs'
  host.fire('keydown',{code:'KeyJ'})
  assert.deepEqual(commands,['free','resume'])
})

test('Street holds, duel guards and gull shutter take priority over regular shortcuts',()=>{
  const {input,host,model,street,commands,pulses,holds}=rig()
  const press=code=>host.fire('keydown',{code})
  press('KeyF')
  street.near=true
  press('KeyF')
  host.fire('keyup',{code:'KeyF'})
  assert.deepEqual(holds,[[true,'car'],[true,'car'],[false,undefined]])
  street.duel.active=true
  press('KeyK');press('KeyJ');press('Space')
  host.fire('keydown',{code:'KeyJ',repeat:true})
  assert.equal(input.down('KeyK'),true)
  assert.equal(input.read().hand,false)
  assert.deepEqual(pulses,['punch','dodge'])
  input.release()
  assert.equal(input.down('KeyK'),false)
  street.duel.active=false
  model.outing={id:'gulls'}
  press('Space');press('Escape')
  assert.deepEqual(commands,['swap','bird-shoot','skip'])
})

test('Simultaneous touches slide only within their control group and cancel independently',()=>{
  const {input,host,doc}=rig()
  const pad=(key,parentElement)=>({
    dataset:{key},parentElement,classList:new Set(),setPointerCapture(){},closest(){return this}
  })
  const left=pad('KeyA',1),right=pad('KeyD',1),boost=pad('ShiftLeft',2)
  for(const pad of [left,right,boost])pad.classList.remove=pad.classList.delete
  doc.fire('pointerdown',{pointerId:1,target:left})
  doc.fire('pointerdown',{pointerId:2,target:boost})
  assert.deepEqual(input.read(),{gas:true,brake:false,turn:-1,hand:false,boost:true})
  const slide=target=>{
    doc.elementFromPoint=()=>target
    host.fire('pointermove',{pointerId:1,pointerType:'touch'})
  }
  slide(boost)
  assert.equal(input.read().turn,-1)
  slide(right)
  assert.equal(input.read().turn,1)
  assert.ok(!left.classList.has('held')&&right.classList.has('held'))
  host.fire('pointercancel',{pointerId:2})
  assert.equal(input.read().gas,false)
  assert.equal(input.read().turn,1)
  host.fire('lostpointercapture',{pointerId:1})
  assert.equal(input.read().turn,0)
})

test('Camera drag is isolated from photo framing and can be cancelled on scene changes',()=>{
  const {input,host,doc,session,model,photos}=rig()
  const target={id:'screen',setPointerCapture(){},closest(){}}
  doc.fire('pointerdown',{target,pointerId:3,clientX:0,clientY:0})
  host.fire('pointermove',{pointerId:3,clientX:100,clientY:-100})
  assert.equal(session.steerLook,1)
  assert.equal(model.pitch,.55)
  model.framing=true
  host.fire('pointermove',{pointerId:3,clientX:200,clientY:0})
  assert.deepEqual(photos,[[.47,-.47]])
  host.fire('pointerup',{pointerId:3})
  assert.equal(session.resetLook,8.3)
  doc.fire('pointerdown',{target,pointerId:4})
  assert.equal(input.dragging,true)
  input.resetCamera()
  assert.deepEqual([input.dragging,session.steerLook,session.resetLook],[false,0,0])
})

test('Binding twice and restarting keeps one listener per event with fresh state',()=>{
  const {input,host,doc,session,commands}=rig()
  const off=input.bind(host)
  doc.hidden=true
  doc.fire('visibilitychange')
  assert.equal(session.prevTime,345)
  host.fire('keydown',{code:'KeyW'})
  host.fire('resize')
  assert.equal(session.radarTime,0)
  assert.ok(session.dirty)
  off();input.unbind()
  assert.equal(input.read().gas,false)
  doc.fire('visibilitychange')
  host.fire('keydown',{code:'KeyM'})
  input.bind(host)
  host.fire('keydown',{code:'KeyM'})
  assert.deepEqual(commands,['menu','map'])
})
