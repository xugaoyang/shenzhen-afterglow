// Manual levels are fixed. In auto mode wait for a sustained change in
// demand before reallocating the drawing buffer, especially after a cut.
const levels={low:.65,medium:.83,high:1,ultra:1.25}
export function resolution(apply){
  let selected='auto',scale=1,pending=1
  function set(next){
    pending=next
    if(scale===next)return
    scale=next
    apply()
  }
  function select(id){
    if(id!=='auto'&&!Object.hasOwn(levels,id))return
    if(id===selected)return
    selected=id
    set(id==='auto'?1:levels[id])
  }
  function adapt(next){
    if(selected!=='auto')return
    if(next>scale&&next!==pending){pending=next;return}
    set(next)
  }
  return {select,adapt,get scale(){return scale}}
}
