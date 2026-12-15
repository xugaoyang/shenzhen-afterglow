import {spawn} from '../domain/game.js'
import {resetActivities} from './session.js'

// Leaving a job, returning to the title and starting a side activity all
// unwind temporary state here, without replacing the scene's actor objects.
export function createFlow({session,world,street,bay,ui,encore,clock,input,movement,exploration,actions}){
  const {model}=session
  const {player,car}=model
  const {controlHints,updateQuest,exitFrame}=actions
  const {alignCam,teleport}=movement
  const {release}=input

  function clearActivity(){
    encore?.cancel()
    bay.cancel()
    street.releasePartner()
    street.duel.cancel()
    clock.reset()
    if(model.room)exploration.leaveRoom()
    resetActivities(session)
    ui.enterWorld()
    exitFrame()
  }
  function title(){
    clearActivity()
    model.showcase=true
    session.mode='title'
    release()
    world.reserveSpawn(spawn)
    teleport(spawn)
    ui.showTitle()
  }
  function resume(){
    model.speaker=null
    if(model.showcase)return title()
    session.mode=''
    release()
    ui.closePanel()
  }
  function free(target=null){
    clearActivity()
    model.goal=target
    updateQuest();controlHints();resume()
    ui.notify(target?'已设置导航点':session.candidate.index?'点左上角探索街区，或打开地图找市民':'前方有街头邂逅 · 点击左上角探索街区',2.1)
  }
  function tryStreet(kind){
    // Apply the final foot controls once. Do not build and discard a pair
    // of driving HUDs while the player is still behind the menu.
    clearActivity()
    teleport({x:3,z:130,heading:0},false)
    world.reserveSpawn(car)
    const spot=street.begin(kind)
    if(spot){
      Object.assign(player,spot,{driving:false,speed:0,firstPerson:false})
      alignCam(spot.heading)
    }
    controlHints();updateQuest();resume()
    if(!spot)ui.notify('附近有些拥挤，换个位置再试')
  }
  function stopStreet(){
    street.ride.cancel()
    street.duel.leave()
    release();alignCam(player.heading);resume()
    ui.notify('已回到街头')
  }
  return {clearActivity,title,resume,free,tryStreet,stopStreet}
}
