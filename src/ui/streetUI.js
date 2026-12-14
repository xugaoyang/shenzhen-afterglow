// The world owns timing and target selection. This layer reports intent only,
// so switching fingers, opening a menu or losing focus cannot finish a hold.
const icon = (paths, size=24) =>
  '<svg aria-hidden="true" viewBox="0 0 '+size+' '+size+'">'+paths+'</svg>'
const carIcon=icon('<path d="M4 10l2-5h12l2 5m-16 0h16l2 3v6h-4v-2H6v2H2v-6zM5.5 13.5H8m8 0h2.5"/>')
const peopleIcon=icon('<circle cx="8" cy="8" r="3.4"/><path d="M2 19v-1a6 5 0 0 1 12 0v1M15 5a3 3 0 0 1 0 6m2 2q5 .5 5 6"/>')
const fist=icon('<path d="M3 13V6a2 2 0 0 1 4 0v3-5a2 2 0 0 1 4 0v5-4a2 2 0 0 1 4 0v5-3a2 2 0 0 1 4 0v5m-9 4 1-2a3 3 0 0 1 3-2h6v3l-4 4v3H6v-3z"/>')
const shield=icon('<path d="M12 2l8 3v6q0 6-8 11-8-5-8-11V5zM12 7v9"/>')
const dodge=icon('<path d="M4 5l8 7-8 7M13 5l8 7-8 7" stroke-width="2.6"/>')
const back=icon('<path d="M11 5l-7 7 7 7m-6-7h16"/>')
const crosshair=icon('<path d="M8 2H4Q2 2 2 4v4M16 2h4q2 0 2 2v4M2 16v4q0 2 2 2h4m8 0h4q2 0 2-2v-4"/><circle cx="12" cy="12" r="2" fill="currentColor"/>')
const arrows=icon('<path d="M46 11l4-4 4 4M46 89l4 4 4-4M11 46l-4 4 4 4m78-8 4 4-4 4" stroke-width="2"/>',100)
function vital(id,title){
  return '<div class="street-vital" id="street-'+id+'"><div><b>'+title+'</b><strong>100</strong></div><span><i></i></span></div>'
}
function control(action,pic,text,key){
  return '<button type="button" id="street-'+action+'">'+pic+'<b>'+text+'</b><kbd>'+key+'</kbd></button>'
}
function text(el,t){if(el.textContent!==t)el.textContent=t}
function state(el,name,next){if(el.dataset[name]!==next)el.dataset[name]=next}
function show(el,visible){if(el.hidden===!!visible)el.hidden=!visible}
function bar(el,v){
  const value=Math.min(100,Math.max(0,Math.ceil(v)))
  if(el.value===value)return
  el.value=value
  if(el.number)text(el.number,String(value))
  el.fill.style.transform='scaleX('+(value/100)+')'
  el.node.classList.toggle('low',value<=20)
}

export function createStreetUI({hud,player,onHold,onPulse}){
  const ui=document.createElement('div')
  ui.id='street-ui'
  ui.innerHTML=`
    <button type="button" id="street-stick" aria-label="移动摇杆" hidden>${arrows}<i></i></button>
    <div id="street-marker" hidden>${crosshair}</div>
    <button type="button" id="street-action" hidden>
      <span class="street-dial">${carIcon}${peopleIcon}
        ${icon('<circle cx="20" cy="20" r="18"/><circle cx="20" cy="20" r="18" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>',40)}
      </span>
      <span><small>长按 <kbd>F</kbd></small><strong></strong></span>
    </button>
    <div id="street-ride" hidden>${carIcon}<span></span></div>
    <div id="street-fight" hidden>
      <div id="street-vitals">
        ${vital('hp','我方')}${vital('foe','对手')}
        <div id="street-stamina"><b>体力</b><span><i></i></span></div>
        <div id="street-hint" role="status"></div>
      </div>
      ${control('leave',back,'退出','Q')}
      <div id="street-controls">
        ${control('punch',fist,'出拳','J')}
        ${control('guard',shield,'格挡','K')}
        ${control('dodge',dodge,'闪避','空格')}
      </div>
    </div>`
  hud.append(ui)
  const get=id=>ui.querySelector('#street-'+id)
  const meter=id=>{const node=get(id);return {node,fill:node.querySelector('i'),number:node.querySelector('strong')}}
  const hp=meter('hp'),foe=meter('foe'),stamina=meter('stamina')
  const pad=get('stick'),thumb=pad.querySelector('i'),action=get('action'),marker=get('marker')
  const guard=get('guard'),fight=get('fight'),hint=get('hint')
  const dial=action.querySelector('circle:last-child'),holdKey=action.querySelector('kbd')
  const label=action.querySelector('strong'),ride=get('ride'),rideText=ride.querySelector('span')
  let stick=null, origin, targetRef, lastProgress=-1

  // Each control owns its pointer independently, including on multitouch.
  function hold(button,start,end,move){
    let pointer=null
    function finish(e){
      if(pointer==null || (e&&pointer!==e.pointerId))return
      const id=pointer
      pointer=null
      if(button.hasPointerCapture(id))button.releasePointerCapture(id)
      button.classList.remove('pressed')
      end()
    }
    button.addEventListener('pointerdown',e=>{
      if(pointer!=null||e.button!==0)return
      e.preventDefault()
      pointer=e.pointerId
      button.setPointerCapture(pointer)
      button.classList.add('pressed')
      start(e)
    })
    if(move)button.addEventListener('pointermove',e=>{
      if(e.pointerId===pointer&&move(e)===false)finish()
    })
    for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,finish)
    return {finish,get down(){return pointer!=null}}
  }
  function aim(e){
    const x=(e.clientX-origin.x)/origin.r, y=(origin.y-e.clientY)/origin.r
    const d=Math.hypot(x,y), length=Math.min(1,d)
    const scale=d>.12?(length-.12)/(.88*d):0
    stick={x:x*scale,y:y*scale}
    const k=origin.r/Math.max(d,1)
    thumb.style.transform='translate('+(x*k)+'px,'+(-y*k)+'px)'
  }
  const motion=hold(pad,e=>{
    const box=pad.getBoundingClientRect()
    origin={x:box.left+box.width/2,y:box.top+box.height/2,r:box.width*.3}
    aim(e)
  },()=>{stick=null;thumb.style.transform=''},aim)
  const confirm=hold(action,()=>onHold(true),()=>onHold(false),e=>{
    const b=action.getBoundingClientRect()
    return e.clientX>=b.left&&e.clientX<=b.right&&e.clientY>=b.top&&e.clientY<=b.bottom
  })
  const guardInput=hold(guard,()=>{},()=>{})
  for(const id of ['punch','dodge','leave']){
    const button=get(id)
    button.addEventListener('pointerdown',e=>{
      if(e.button!==0)return
      e.preventDefault()
      onPulse(id)
    })
    // A real touch can also produce a click with detail zero. Only replay
    // keyboard and assistive activation that had no pointerdown.
    button.addEventListener('click',e=>{if(e.pointerId===-1||!e.isTrusted)onPulse(id)})
  }
  function reset(){motion.finish();confirm.finish();guardInput.finish()}
  window.addEventListener('blur',reset)
  window.addEventListener('resize',reset)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()})
  function update({walk,active,busy,duel,target,progress=0,temporary='',intro=false}){
    const mode=busy?'boarding':active?'duel':walk?'walk':''
    state(hud,'street',mode)
    const move=mode==='walk'||mode==='duel'
    if(!move)motion.finish()
    show(pad,move)
    show(fight,mode==='duel')
    if(mode==='duel'){
      bar(hp,duel.hp);bar(foe,duel.rivalHP);bar(stamina,duel.stamina)
      text(hint,duel.hint||(duel.guard?'格挡中':''))
      guard.classList.toggle('defending',!!duel.guard)
    }else guardInput.finish()
    const driving=temporary&&player.driving&&!busy
    show(ride,driving)
    if(driving)text(rideText,'临时用车 · '+temporary)
    const kind=mode==='walk'?target?.kind||'':''
    state(hud,'streetTarget',kind)
    state(hud,'streetIntro',intro?'yes':'')
    const ref=kind&&(target.ref??kind)
    if(ref!==targetRef){confirm.finish();targetRef=ref}
    show(action,kind)
    const marked=kind&&target.visible&&target.x>=15&&target.x<=innerWidth-15&&target.y>=15&&target.y<=innerHeight-15
    show(marker,marked)
    if(!kind)return
    text(holdKey,kind==='car'?'F':'G')
    text(label,target.label)
    const amount=Math.round(Math.min(1,Math.max(0,progress))*100)
    if(lastProgress!==amount){
      dial.setAttribute('stroke-dashoffset',100-amount)
      action.classList.toggle('charging',amount>0)
      lastProgress=amount
    }
    if(marked)marker.style.transform='translate('+Math.round(target.x)+'px,'+Math.round(target.y)+'px)'
  }
  return {update,reset,get stick(){return stick},get guarding(){return guardInput.down}}
}
