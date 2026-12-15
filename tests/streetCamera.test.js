import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {frameStreet,smoothBack} from '../src/scene/camera/streetCamera.js'

const clear=()=>false
const left=x=>x<=-1
function fixture(){
 const camera=new PerspectiveCamera()
 const model={player:{x:0,z:1,heading:0},car:{vehicle:0},street:{busy:false},
  duel:{active:true,foe:{x:0,z:-1}},pitch:0}
 const frame=(blocked=clear,dt=1/60)=>frameStreet(camera,model,16/9,blocked,dt)
 return {model,camera,frame}
}

test('Camera pulls in on the very first blocked frame and eases back independent of refresh rate',()=>{
 const lengths=[]
 for(const hz of [30,60,120,144]){
  const {model,camera}=fixture()
  model.duel.active=false
  const travel=(r,dt=1/hz)=>smoothBack(camera,model,r,dt)
  assert.equal(travel(4.1),4.1)
  assert.equal(travel(1.2,0),1.2)
  assert.equal(travel(4.1,0),1.2)
  let r
  for(let i=0;i<hz/6;i++)r=travel(4.1)
  assert.ok(r>3.5&&r<4)
  lengths.push(r)
  assert.equal(travel(.4),.4)
  model.player.x=22
  assert.equal(travel(4.1),4.1)
  assert.equal(travel(.7),.7)
  model.player.driving=true
  assert.equal(travel(7.25),7.25)
  assert.equal(travel(7.26),7.26)
 }
 assert.ok(Math.max(...lengths)-Math.min(...lengths)<1e-6)
})

test('A momentary obstruction cannot swap shoulders or bounce the camera out',()=>{
 const {camera,frame}=fixture()
 frame()
 const start=camera.position.x
 frame(left)
 const clipped=camera.position.x
 assert.ok(start<-3&&clipped>-1&&clipped<0)
 frame(clear,0)
 assert.equal(camera.position.x,clipped)
 frame()
 assert.equal(camera.position.x,clipped)
 for(let i=0;i<20;i++)frame()
 assert.ok(Math.abs(camera.position.x-start)<.05)
})

test('Sustained occlusion shifts across the clear centre and holds the new shoulder',()=>{
 const {camera,frame}=fixture()
 frame()
 for(let i=0;i<7;i++)frame(left)
 assert.ok(camera.position.x<0)
 for(let i=0;i<50;i++){
  const x=camera.position.x
  frame(left)
  assert.ok(camera.position.x>-1&&Math.abs(camera.position.x-x)<.6)
 }
 assert.ok(camera.position.x>3)
 frame()
 assert.ok(camera.position.x>3)
})

test('Boarding tests the full ray, holds on pause, and clears history on a new vehicle',()=>{
 const {camera,frame,model}=fixture()
 model.street={busy:true,progress:.25,subject:{x:0,z:0,heading:0}}
 frame()
 const start=camera.position.x
 frame((x)=>x<start+.005)
 const clipped=camera.position.x
 assert.ok(clipped>start+.15)
 frame(clear,0)
 assert.equal(camera.position.x,clipped)
 frame()
 assert.equal(camera.position.x,clipped)
 model.street.subject={...model.street.subject}
 frame()
 assert.equal(camera.position.x,start)
})
