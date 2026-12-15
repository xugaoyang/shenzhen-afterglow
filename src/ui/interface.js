import {fleet,weatherNames,weatherOrder} from '../domain/neighborhood.js'

const $=id=>document.getElementById(id)
const icon=name=>'<svg><use href="#'+name+'"/></svg>'
const txt=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
const pad=n=>String(n).padStart(2,'0')
// Match the touch controls' breakpoint without forcing style recalculation
// after every HUD or street-mode write.
const controlsQuery=globalThis.matchMedia?.('(pointer:coarse),(max-width:740px),(max-height:500px)')
const isTouch=()=>controlsQuery?.matches??false
const money=n=>'¥ '+n.toLocaleString('en-US')
const header=(tag,title)=>'<header><div><small>'+tag+'</small><h1>'+title+'</h1></div><button class="round" data-act="resume" aria-label="关闭">'+icon('cross')+'</button></header>'
const btn=(action,title,main=false)=>'<button data-act="'+action+'" class="'+(main?'primary':'')+'">'+title+'</button>'
const row=(...items)=>'<div class="buttons">'+items.join('')+'</div>'
function carArt(i,color=fleet[i].color){
 const path=['M6 38L8 26 44 22 74 9 105 9 129 20 152 26 158 37 154 42H8Z','M9 40V15L18 6H89L115 24 145 28 152 37 149 43H13Z','M4 38V17L13 5H94L118 20 151 23 156 39 151 43H10Z'][i]
 const windows=['M51 22L76 11H103L119 21Z','M18 11H86L106 24H18Z','M15 9H92L110 21H15Z'][i]
 return '<svg viewBox="0 0 162 60" style="stroke:none"><path fill="#'+color.toString(16).padStart(6,'0')+'" d="'+path+'"/><path fill="#0a2133" d="'+windows+'"/><path stroke="#fbffff" stroke-width="3" d="M134 29h14"/><path stroke="#0e2134" stroke-width="4" d="M66 9v15"/>'+[36,121].map(x=>'<circle cx="'+x+'" cy="41" r="13" fill="#0c111f"/><circle cx="'+x+'" cy="41" r="7" fill="#9aafc4"/>').join('')+'</svg>'
}

// Binding the UI to one session keeps display state out of save data.
export function createInterface({session,audio,store,release,cockpit}){
  const {model}=session
  const {save,player,car}=model
  function notify(message,life=2.25){
   txt('notice',message);session.noteEnd=session.time+life
  }
  function feedback(event){
   audio.play(event)
   if(['crash','win','checkpoint','pickup'].includes(event))navigator.vibrate?.(event==='crash'?55:18)
  }
  function changeSound(cycle=false){
   if(cycle)save.sound=(save.sound+1)%3
   audio.setMode(save.sound)
   $('sicon').setAttribute('href','#'+['silent','sound','music'][save.sound])
   if(cycle){store();notify(['静音','环境与引擎音效','湾区电台  ·  余晖 FM'][save.sound])}
  }
  function open(name,html){
   // Reset the previous surface before replacing content. Writing scrollTop
   // after inserting a panel forces synchronous layout of the entire dialog.
   if(!$('overlay').hidden)$('panel').scrollTop=0
   model.speaker=name==='chat'?session.candidate.npc:null
   if(model.speaker){session.chatTime=session.time;session.nextChat=0}
   session.mode=name;release();session.dirty=true
   $('overlay').hidden=false;$('panel').innerHTML=html
   if(name==='menu'||name==='activity'){
     const display=$('welcome').querySelector('[data-display-open]').cloneNode(true)
     $('panel').querySelector('header .round').before(display)
   }
   audio.update({paused:true,driving:player.driving,speed:0})
  }
  function weatherButtons(){
   return '<div class="weather">'+weatherOrder.map(w=>'<button data-act="sky-'+w+'" aria-pressed="'+(model.weather===w)+'">'+icon(w)+weatherNames[w]+'</button>').join('')+'</div>'
  }
  function setWeather(w,persist=true){
   if(!weatherOrder.includes(w))return
   model.weather=w;car.wet=w==='rain'
   if(persist)save.weather=w
   $('skySwitch').innerHTML=weatherButtons()
   $('forecast').innerHTML=icon(w)+weatherNames[w]
   session.dirty=true
  }

  function enterWorld(){
    txt('notice','')
    $('returnCase').hidden=true
    $('welcome').hidden=true
    $('hud').hidden=false
  }
  function showTitle(){
    $('hud').hidden=true
    $('welcome').hidden=false
    txt('storyCount','雨夜接送 · '+save.encore.endings.length+'/2')
    if(!$('overlay').hidden)$('panel').scrollTop=0
    $('overlay').hidden=true
    $('panel').replaceChildren()
    $('hud').classList.remove('room')
    document.body.classList.remove('inside')
    cockpit({player:{driving:false},car},session.time)
    session.dirty=true
    audio.update({paused:true,driving:false,speed:0})
  }
  function closePanel(){
    session.dirty=true
    if(!$('overlay').hidden)$('panel').scrollTop=0
    $('overlay').hidden=true
    session.prevTime=performance.now()
    session.radarTime=0
  }
  function exitFrame(){
    if(model.framing){model.framing=false;model.pitch=0}
    $('snap').hidden=$('lens').hidden=true
    $('hud').classList.remove('composing')
    return $('gas').textContent==='向上'
  }
  return {enterWorld,showTitle,closePanel,exitFrame,$,icon,txt,pad,isTouch,money,btn,row,header,carArt,notify,feedback,
    changeSound,open,weatherButtons,setWeather}
}
