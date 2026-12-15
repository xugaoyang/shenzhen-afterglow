import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {makeFleet} from '../src/scene/vehicles/fleet.js'
import {passengerPlaces} from '../src/domain/passenger.js'

function canvas(t){
  const ctx={fillRect(){},strokeRect(){},fillText(){},beginPath(){},arc(){},fill(){},putImageData(){},
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})}
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  t.after(()=>{delete globalThis.document})
}

function visibleHits(car,y,z){
  const parts=[]
  car.updateMatrixWorld(true)
  car.traverseVisible(o=>{if(o.isMesh)parts.push(o)})
  const ray=new Raycaster(new Vector3(3,y,z),new Vector3(-1,0,0))
  return ray.intersectObjects(parts,false)
}

test('All three passenger doors move the painted shell and window off a real aperture',t=>{
  canvas(t)
  const fleet=makeFleet()
  const {prepare,select,repaint,passenger}=fleet.userData
  for(const [id,p] of passengerPlaces.entries()){
    select(id)
    const car=prepare(id),door=car.getObjectByName('Passenger door')
    const guest=car.getObjectByName('Seated passenger'),driver=car.getObjectByName('Seated driver')
    assert.equal(door.position.x,p.hingeX)
    assert.equal(door.position.z,p.hingeZ)
    assert.equal(guest.position.x,p.seatX)
    assert.equal(guest.position.z,p.seatZ)
    assert.equal(guest.position.y,p.seatY+.06)
    assert.ok(!guest.visible && !driver.visible)
    repaint(0xdd8360)
    const throughDoor=()=>visibleHits(car,p.handleY-.12,p.seatZ)
    const throughWindow=()=>visibleHits(car,p.seatY+.72,p.seatZ)
    const outer=throughDoor()[0].object
    assert.equal(outer.material.userData.carFinish,'paint')
    assert.equal(outer.material.color.getHex(),0xdd8360)
    assert.ok(door.getObjectById(outer.id))
    const pane=throughWindow()[0].object
    assert.equal(pane.material.userData.carFinish,'glass')
    assert.ok(pane.material.transparent && pane.material.opacity<1)
    assert.ok(door.getObjectById(pane.id))
    passenger(1,false,true)
    assert.ok(door.rotation.y>1 && !guest.visible && driver.visible)
    assert.ok(throughDoor()[0].point.x<p.hingeX-.14,'painted body still obscures the open door '+id)
    assert.ok(!throughWindow().some(hit=>hit.object===pane))
    passenger(0,true,true)
    assert.equal(door.rotation.y,0)
    assert.ok(guest.visible && driver.visible)
    assert.ok(throughWindow().some(hit=>hit.object===guest))
    passenger()
  }
})

test('Door playback, repaint and car swaps do not leak passenger state or allocate models',t=>{
  canvas(t)
  const fleet=makeFleet(),showroom=makeFleet()
  const {prepare,select,passenger}=fleet.userData
  for(let i=0;i<3;i++){
    prepare(i)
    showroom.userData.prepare(i)
  }
  function resources(root){
    const all=[]
    root.traverse(o=>{all.push(o.id,o.material?.id,o.geometry?.id)})
    return all
  }
  const before=resources(fleet)
  for(let i=0;i<3;i++){
    select(i)
    for(let k=0;k<=30;k++)passenger(k/30,k>20,true)
    const car=prepare(i)
    assert.ok(car.getObjectByName('Seated passenger').visible)
    select((i+1)%3)
    assert.equal(car.getObjectByName('Passenger door').rotation.y,0)
    assert.ok(!car.getObjectByName('Seated passenger').visible)
    assert.ok(!car.getObjectByName('Seated driver').visible)
    const display=showroom.userData.prepare(i)
    assert.equal(display.getObjectByName('Passenger door').rotation.y,0)
    assert.ok(!display.getObjectByName('Seated passenger').visible)
  }
  assert.deepEqual(resources(fleet),before)
})
