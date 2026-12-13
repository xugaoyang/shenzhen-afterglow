// A single clock for the moving city and the playable world. Both clocks
// freeze on menus. Keep race time even when we bound the simulation cost.
export function simulation(){
  const quantum=1/90, trafficStep=1/30
  let remainder=0,phase=0
  return {
    reset(){remainder=0;phase=0},
    frame(seconds,update,traffic){
      if(!Number.isFinite(seconds)||seconds<=0)return
      remainder+=seconds
      const total=Math.floor((remainder+1e-10)/quantum)
      remainder=Math.max(0,remainder-total*quantum)
      const count=Math.min(18,total)
      for(let n=0;n<count;n++){
        if(update(quantum,(total/count)*quantum)===false)break
        if(++phase===3){phase=0;traffic(trafficStep)}
      }
    }
  }
}
