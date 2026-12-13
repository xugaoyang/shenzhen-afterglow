import {overlaps} from './game.js'

// Shared by movement and relocation. The public collision query tests
// scenery, bounds and traffic. The player's parked car is separate.
export function canStand(x,z,car,blocked,margin=0){
  return !blocked(x,z,.33+margin)&&!overlaps(x,z,.29+margin,car)
}

// A blocked doorway should place the player beside their car. Search nearby
// rings, preferring a spot with room to take a step in the intended direction.
export function findFootPoint({x,z,heading=0},car,blocked,accept=()=>true){
  const valid=p=>accept(p)&&canStand(p.x,p.z,car,blocked,.05)
  if(valid({x,z}))return {x,z}
  const dx=Math.sin(heading),dz=-Math.cos(heading)
  let fallback=null
  for(let r=.5;r<=5;r+=.5){
    for(const octant of [0,2,-2,1,-1,3,-3,4]){
      const a=heading+octant*Math.PI/4
      const p={x:x+Math.sin(a)*r,z:z-Math.cos(a)*r}
      if(!valid(p))continue
      if(canStand(p.x+dx*.35,p.z+dz*.35,car,blocked)&&
         canStand(p.x+dx*.7,p.z+dz*.7,car,blocked))return p
      fallback??=p
    }
  }
  return fallback
}
