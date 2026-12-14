// Automatic levels use render intervals, independent of the fixed simulation
// clocks. Manual settings never participate in the feedback loop.
const levels={low:.65,medium:.83,high:1,ultra:1.25}
export function resolution(apply,software=false){
  const floor=software?.65:.7
  let selected='auto',scale=1,pending=1
  let frames=0,duration=0,peak=0,last=0,stable=0
  function clearWindow(){
    frames=duration=peak=0
  }
  function reset(){
    clearWindow()
    last=stable=0
    pending=scale
  }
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
    reset()
    set(id==='auto'?1:levels[id])
  }
  function adapt(next){
    if(selected!=='auto')return
    if(next>scale&&next!==pending){pending=next;return}
    set(next)
  }
  function change(points){
    const target=(Math.round(scale*100)+points)/100
    adapt(Math.max(floor,Math.min(target,1)))
  }
  function sample(ms){
    if(selected!=='auto')return
    if(!Number.isFinite(ms)||ms<=0){reset();return}

    // A lone upload or GC pause must not lower quality. Two consecutive
    // slow frames are enough to intervene, even on very slow CPU rendering.
    const pair=Math.min(last,ms)
    if(pair>=32){
      reset()
      change(pair>=120?-20:-15)
      return
    }
    last=ms
    peak=Math.max(peak,ms)
    duration+=ms
    if(++frames<6)return

    // Trim the longest frame to distinguish sustained load from a one-off
    // spike. Two consecutive healthy seconds buy just one 5-point upgrade.
    const mean=(duration-peak)/(frames-1)
    if(mean>22){
      reset()
      change(mean>=27?-10:-5)
      return
    }
    if(mean<=18.5&&peak<36&&scale<1){
      stable+=duration
      if(stable>=1000){
        change(5)
        stable=0
      }
    }else{
      stable=0
      pending=scale
    }
    clearWindow()
  }
  return {select,adapt,sample,get scale(){return scale}}
}
