import {weatherOrder,weatherNames} from '../domain/neighborhood.js'

const duringStreet=new Set(['menu','resume','audio','title'])
const duringGuest=new Set(['audio','menu','resume','retry','free'])
const outdoorsOnly=new Set(['view','recover','map','jobs','explore'])

// Every key, button and touch gesture reaches the same modal guards.
// A feature that consumes a command returns true, including rejected actions.
export function createCommands({session,street,ui,audio,bay,encore,missions,exploration,photos,garage,menus,movement,flow,atlas,store}){
  const {model}=session
  const commands=new Map([
    ['title',flow.title],['roam',flow.free],['free',flow.free],['resume',flow.resume],
    ['menu',menus.menu],['help',menus.help],['map',atlas],['jobs',menus.listJobs],
    ['streets',menus.streets],['try-car',()=>flow.tryStreet('car')],['try-duel',()=>flow.tryStreet('duel')],
    ['audio',()=>ui.changeSound(true)],['horn',()=>{if(model.player.driving)audio.play('horn')}],
    ['view',movement.changeView],['swap',movement.swap],['recover',movement.recover],
    ['retry',()=>{if(session.job!==null)missions.startJob(session.job)}]
  ])
  function weather(act){
    const current=weatherOrder.indexOf(model.save.weather)
    const w=act==='climate'?weatherOrder[(current+1)%weatherOrder.length]:act.slice(4)
    if(!weatherOrder.includes(w))return
    ui.setWeather(w);store()
    if(session.mode==='home')exploration.rest()
    else if(!session.mode)ui.notify(w==='rain'?'雨夜 · 路面湿滑，提前减速':weatherNames[w],1.6)
  }
  return function command(act){
    const {mode,run}=session
    if(mode==='kiosk')return
    if(street.ride.busy||street.duel.active){
      if(act==='stop-street')return flow.stopStreet()
      if(!duringStreet.has(act)&&!(act==='view'&&street.duel.active))return
    }
    if(encore?.command(act))return
    if(model.handover){
      if(['skip','interact','menu'].includes(act))exploration.finishStreet(session.errand,model.handover.result)
      return
    }
    if(mode==='trip'||(!mode&&model.guest?.phase==='thanks'&&act==='interact')){
      if(mode!=='trip'||act.startsWith('trip-'))missions.command(act)
      return
    }
    if(run?.motion&&!duringGuest.has(act))return
    if(model.room&&outdoorsOnly.has(act))return
    if(bay.command(act))return
    if(act.startsWith('sky-')||act==='climate')return weather(act)
    if(photos.command(act)||garage.command(act)||missions.command(act)||exploration.command(act))return
    commands.get(act)?.()
  }
}
