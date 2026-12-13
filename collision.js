import {hitsSolid} from './game.js'

// Outdoor obstacles are immutable after scene assembly. Index their complete
// footprints. Moving vehicles stay out of this grid, as do small indoor sets.
export function staticCollisions(solids){
  const grid=new Map(),empty=[]
  const cell=x=>Math.floor(x/24)
  const key=(x,z)=>x*65536+z
  for(const box of solids){
    const left=cell(box.x-box.w/2),right=cell(box.x+box.w/2)
    const top=cell(box.z-box.d/2),bottom=cell(box.z+box.d/2)
    for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
      const k=key(i,j)
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(box)
    }
  }
  return (x,z,r)=>{
    // Keep the boundary and strict face-contact rules in one place.
    if(hitsSolid(x,z,r,empty))return true
    const left=cell(x-r),right=cell(x+r),top=cell(z-r),bottom=cell(z+r)
    for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
      const group=grid.get(key(i,j))
      if(group&&hitsSolid(x,z,r,group))return true
    }
    return false
  }
}
