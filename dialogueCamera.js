// Shot framing is independent of the pose rig and the game state. The
// focus lands at the left third on a phone in landscape, above the card
// in portrait. Always start on the pedestrian side of the pavement.
export function frameResident(camera,npc,ratio){
  const wide=ratio>=1.14
  const direction=npc.dialogueSide??1
  const range=wide?1.65:1.98
  const x=npc.x+direction*range,z=npc.z+range*.15
  camera.position.set(x,1.57,z)
  camera.lookAt(npc.x,wide?1.36:1.32,npc.z)
  camera.fov=wide?38:49
  camera.setViewOffset(1000*ratio,1000,wide?185*ratio:0,wide?0:176,1000*ratio,1000)
  return camera.position
}
