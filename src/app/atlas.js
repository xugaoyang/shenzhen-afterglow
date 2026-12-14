import {snap,clamp,dist,tokens,district} from '../domain/game.js'
import {createAtlasView} from '../ui/atlasView.js'

export function createAtlas({session,world,ui,locations,visit,free}){
  const {model}=session
  const {player,car,save}=model
  const view=createAtlasView(ui)
  function mapState(){
    return {player,car,angle:model.angle,collected:save.collected,target:model.searching?null:model.goal,
      path:model.path,locations:locations(),vehicles:world.vehicles}
  }
  function select(p){
    if(p.x< -387||p.x>40||Math.abs(p.z)>320)return
    const record=tokens.find((o,i)=>!save.collected.includes(i)&&dist(p,o)<16)
    const spot=locations().find(o=>dist(p,o)<15&&(!record||dist(p,o)<dist(p,record)))
    if(spot)return visit(spot.id)
    const q=record?{x:record.x,z:record.z}:p.x>10?{x:26,z:clamp(p.z,-300,300)}:snap(p)
    const go=()=>free({...q,kind:'waypoint',name:district(q)})
    if(session.job!==null&&session.started||session.errand)view.confirmRoute(district(q),go)
    else go()
  }
  return {mapState,atlas:()=>view.show(mapState(),select)}
}
