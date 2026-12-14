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

// Follow the turn to the audience before pushing in. Keep space over
// the lit star and on the waving side even on a narrow portrait screen.
export function frameFarewell(camera,guest,ratio){
  const p=guest.progress,u=p*p*(3-2*p)
  const narrow=Math.max(0,Math.min(1,(1.45-ratio)/.99))
  const radius=3.52-u*.39+narrow*.76
  const angle=.33+.06*u
  camera.position.set(guest.x+radius*Math.cos(angle),1.51+.04*u,guest.z+radius*Math.sin(angle))
  camera.lookAt(guest.x,1.44+.047*u-.27*narrow,guest.z)
  camera.fov=37+narrow*19+Math.min(18,Math.max(0,.47-ratio)*122)
  camera.setViewOffset(1000*ratio,1000,-(62+126*narrow)*ratio,0,1000*ratio,1000)
}
