import {adjustPortrait} from '../domain/portrait.js'
import {clamp} from '../domain/game.js'

const shortcuts={
  KeyN:'audio',KeyF:'swap',KeyV:'view',KeyH:'horn',KeyM:'map',
  KeyJ:'jobs',KeyR:'recover',KeyE:'interact',Escape:'menu',KeyP:'menu'
}
const movement=new Set([
  'ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD',
  'Space','ShiftLeft','ShiftRight'
])
const duelKeys={KeyJ:'punch',Space:'dodge',KeyQ:'leave',KeyK:'guard'}

// One adapter per game session. No browser globals are read until bind().
export function createInput({
  session,street,streetUI,audio,command,outside,streetInput,streetPulse,adjustPhoto,menu
}){
  const {model}=session
  const {player}=model
  const pressed=new Set()
  const held=new Map() // Pointer id -> current button, including after a slide.
  const listeners=[]
  let drag=null

  function touching(code){
    for(const button of held.values())if(button.dataset.key===code)return true
    return false
  }
  const down=(...codes)=>codes.some(code=>pressed.has(code)||touching(code))
  function read(){
    return {
      // The touch sprint button doubles as a throttle. Keyboard Shift does not.
      gas:down('KeyW','ArrowUp')||touching('ShiftLeft'),
      brake:down('KeyS','ArrowDown'),
      turn:Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft')),
      hand:down('Space'),
      boost:down('ShiftLeft','ShiftRight')
    }
  }
  function release(){
    street.resetInput()
    streetUI.reset()
    pressed.clear()
    for(const button of held.values())button.classList.remove('held')
    held.clear()
    drag=null
  }
  function resetCamera(){
    drag=null
    session.steerLook=session.resetLook=0
  }
  function keyDown(e){
    const {code}=e
    if(session.mode==='kiosk')return
    if(model.handover||model.outing){
      if(!e.repeat&&['KeyE','Space','Escape','Enter'].includes(code)){
        e.preventDefault()
        command(model.outing?.id==='gulls'&&code!=='Escape'?'bird-shoot':'skip')
      }
      return
    }
    if(session.mode==='title'&&code==='Enter'&&!e.target.closest('button')){
      e.preventDefault();audio.unlock();command('free');return
    }
    if(e.altKey||e.metaKey||e.ctrlKey)return
    if(!session.mode&&outside()){
      const action=duelKeys[code]
      if(street.duel.active&&action){
        e.preventDefault()
        if(!e.repeat){
          audio.unlock()
          if(action==='guard')pressed.add(code)
          else streetPulse(action)
        }
        return
      }
      if((code==='KeyF'||code==='KeyG')&&!e.repeat&&streetInput(true,code==='KeyF'?'car':'duel')){
        e.preventDefault();audio.unlock();return
      }
    }
    if(!movement.has(code)&&!shortcuts[code])return
    e.preventDefault()
    if(e.repeat)return
    audio.unlock()
    if(session.mode==='title'){
      if(movement.has(code))command('free')
      else if(code==='KeyM'||code==='KeyJ'){command(shortcuts[code]);return}
      else return
    }
    // Starting from the title changes the mode synchronously. Keep the first
    // movement key pressed so the player does not have to press it again.
    if(session.mode){
      if(session.mode==='trip')return
      if(code==='Escape'||code==='KeyP'||shortcuts[code]===session.mode)command('resume')
      return
    }
    if(model.goal?.uturn&&(code==='KeyA'||code==='ArrowLeft'))command('signal-left')
    if(shortcuts[code])command(shortcuts[code])
    else pressed.add(code)
  }
  function keyUp({code}){
    pressed.delete(code)
    if(code==='KeyF'||code==='KeyG')streetInput(false)
  }
  function click(e){
    const button=e.target.closest('[data-act]')
    if(button&&!button.disabled){button.blur();command(button.dataset.act)}
  }
  function pointerDown(e){
    audio.unlock()
    if(session.mode||session.run?.motion||model.handover||model.outing||street.ride.busy)return
    const button=e.target.closest('[data-key]')
    if(button){
      e.preventDefault()
      if(model.goal?.uturn&&button.dataset.key==='KeyA')command('signal-left')
      button.setPointerCapture(e.pointerId)
      button.classList.add('held')
      held.set(e.pointerId,button)
    }else if(e.target.id==='screen'){
      e.target.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,x:e.clientX,y:e.clientY}
    }
  }
  function lift({pointerId}){
    const button=held.get(pointerId)
    if(button){
      held.delete(pointerId)
      if(!touching(button.dataset.key))button.classList.remove('held')
    }
    if(drag?.id===pointerId){drag=null;session.resetLook=session.time+1.3}
  }
  function pointerMove(e,host){
    const old=held.get(e.pointerId)
    if(old&&e.pointerType==='touch'&&!session.mode){
      const next=host.document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-key]')
      if(next&&old!==next&&next.parentElement===old.parentElement){
        held.set(e.pointerId,next)
        next.classList.add('held')
        if(!touching(old.dataset.key))old.classList.remove('held')
      }
    }
    if(!drag||drag.id!==e.pointerId||session.mode||street.ride.busy||street.duel.active)return
    const dx=(e.clientX-drag.x)*3.25/host.innerWidth
    const dy=(e.clientY-drag.y)*1.85/host.innerHeight
    drag.x=e.clientX;drag.y=e.clientY
    if(model.encore?.stage==='portrait'){
      adjustPortrait(model.encore,dx*.42,-dy*.38)
      return
    }
    if(model.framing){adjustPhoto(dx*.47,-dy*.47);return}
    if(player.driving)session.steerLook=clamp(session.steerLook+dx,-Math.PI,Math.PI)
    else {player.heading+=dx;model.angle=player.heading}
    model.pitch=clamp(model.pitch-dy,-.57,player.firstPerson?1.35:.55)
  }

  function on(target,type,handler){
    target.addEventListener(type,handler)
    listeners.push(()=>target.removeEventListener(type,handler))
  }
  function unbind(){
    if(!listeners.length)return
    for(const remove of listeners)remove()
    listeners.length=0
    release()
  }
  function bind(host=window){
    if(listeners.length)return unbind
    const doc=host.document
    on(host,'keydown',keyDown)
    on(host,'keyup',keyUp)
    on(doc,'click',click)
    on(doc,'pointerdown',pointerDown)
    for(const event of ['pointerup','pointercancel','lostpointercapture'])on(host,event,lift)
    on(host,'pointermove',e=>pointerMove(e,host))
    on(host,'blur',release)
    on(doc,'visibilitychange',()=>{
      session.prevTime=host.performance.now()
      if(doc.hidden&&!session.mode&&!model.handover&&!model.outing)menu()
    })
    on(host,'resize',()=>{session.dirty=true;session.radarTime=0})
    on(doc,'contextmenu',e=>{if(!session.mode)e.preventDefault()})
    return unbind
  }
  return {bind,unbind,release,down,read,resetCamera,get dragging(){return drag!==null}}
}
