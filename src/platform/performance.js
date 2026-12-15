// Frame intervals, not simulation ticks. Keep a bounded history only while
// the player has enabled the readout. A paused tab must never count as a stall.
const capacity=600
export function frameStats(){
  const history=new Float64Array(capacity),sorted=new Float64Array(capacity)
  let size=0,cursor=0,long=0,frames=0,duration=0,last=null
  function suspend(){
    last=null
    frames=duration=0
  }
  function sample(now){
    const previous=last
    last=now
    if(previous===null||now<=previous)return
    const dt=now-previous
    if(history[cursor]>50)long--
    if(dt>50)long++
    history[cursor]=dt
    cursor=(cursor+1)%capacity
    if(size<capacity)size++
    frames++;duration+=dt
    if(duration<500)return

    const fps=Math.round(1000*frames/duration)
    frames=duration=0
    let low=null,p95=null
    if(size>=100){
      sorted.set(history)
      sorted.subarray(0,size).sort()
      // 1% low = reciprocal of mean duration of the slowest one percent.
      p95=Math.round(sorted[Math.ceil(size*.95)-1]*10)/10
      const count=Math.ceil(size/100)
      let total=0
      for(let i=size-count;i<size;i++)total+=sorted[i]
      low=Math.round(1000*count/total)
    }
    return {fps,low,long,p95}
  }
  return {sample,suspend}
}

const key='afterglow-display-v1'
const hints={
  auto:'根据运行速度自动调整画面清晰度，适合大多数设备。',
  low:'降低渲染分辨率，优先保证驾驶和转向流畅。',
  medium:'固定中等分辨率，兼顾清晰度和流畅度。',
  high:'提高画面清晰度，适合看清沿街招牌和车辆细节。',
  ultra:'使用最高渲染分辨率，适合在性能充足的设备上拍照。'
}

export function displayPreferences(read=()=>localStorage.getItem(key)){
  let saved
  try{saved=JSON.parse(read())}catch{}
  const id=saved?.quality
  return {
    quality:typeof id==='string'&&Object.hasOwn(hints,id)?id:'auto',
    enabled:saved?.enabled===true
  }
}

export function createPerformancePanel(world,invalidate){
  const prefs=displayPreferences()
  const dialog=document.getElementById('displaySettings')
  const choices=dialog.querySelectorAll('[data-quality]')
  const description=document.getElementById('displayHint')
  const toggle=document.getElementById('showStats')
  const strip=document.getElementById('performanceStats')
  const speed=document.getElementById('frameRate')
  const detail=document.getElementById('frameDetail')
  const resources=document.getElementById('frameResources')
  const geometry=document.getElementById('frameGeometry')
  let stats
  function showSelection(){
    for(const b of choices)b.setAttribute('aria-pressed',String(b.dataset.quality===prefs.quality))
    description.textContent=hints[prefs.quality]
    toggle.checked=prefs.enabled
  }
  function save(){
    try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}
    stats=null
    strip.hidden=true
  }
  world.setQuality(prefs.quality)
  // Renderer and prepared geometry pool are stable for this session.
  const {software,bytes,engine,engineChoice}=world.metrics()
  const mb=(bytes/1e6).toFixed(1)+' MB'
  geometry.textContent='几何缓冲 ≈'+mb
  document.getElementById('displayMemory').textContent='几何缓冲约 '+mb+'。'
  const backend=()=>world.metrics().accelerated?'软件渲染 · Wasm':'软件渲染'
  function showBackend(){
    document.getElementById('displayBackend').textContent=software?backend():engine+' · WebGL 2'
  }
  showBackend()
  if(software){
    const note=document.createElement('p')
    note.id='softwareHint'
    note.textContent='WebGL 2 不可用，当前使用软件渲染，画面可能卡顿。可尝试开启浏览器的图形加速并重启浏览器，或换用支持 WebGL 2 的浏览器。'
    dialog.querySelector('header').after(note)
    dialog.setAttribute('aria-describedby',note.id)
    const opener=document.querySelector('#welcome [data-display-open]')
    opener.classList.add('softwareMode')
    opener.setAttribute('aria-describedby',note.id)
  }
  // A renderer change requires a fresh context. Offer it from the title
  // screen only, and discard pending changes on Escape or close.
  const engineSettings=document.getElementById('engineSettings')
  const select=document.getElementById('engineChoice')
  const apply=dialog.querySelector('.done')
  function showEngineChoice(){
    const pending=!engineSettings.hidden&&select.value!==engineChoice
    apply.textContent=pending?'应用并重启游戏':'完成'
    document.getElementById('engineHint').textContent=pending
      ?'重启后生效，已有存档会保留。'
      :'自动优先使用 PlayCanvas，画面异常可试试 Three.js。'
  }
  select.addEventListener('change',showEngineChoice)
  apply.addEventListener('click',e=>{
    if(engineSettings.hidden||select.value===engineChoice)return
    e.preventDefault()
    const url=new URL(location.href)
    url.searchParams.delete('engine')
    try{localStorage.setItem('afterglow-engine-v1',select.value)}
    catch{url.searchParams.set('engine',select.value)}
    if(url.href===location.href)location.reload()
    else location.replace(url.href)
  })
  showSelection()
  document.addEventListener('click',e=>{
    const opener=e.target.closest('[data-display-open]')
    if(!opener)return
    if(software)showBackend()
    engineSettings.hidden=software||!opener.closest('#welcome')
    select.value=engineChoice
    showEngineChoice()
    dialog.showModal()
    dialog.querySelector('[aria-pressed=true]').focus()
  })
  // Native dialog handles Escape and focus. Do not send keys to the game
  // underneath, where Escape resumes play and Space can start a drive.
  dialog.addEventListener('keydown',e=>e.stopPropagation())
  document.addEventListener('keydown',e=>{
    if(e.code==='Space'&&e.target.closest('[data-display-open]'))e.stopPropagation()
  })
  for(const b of choices)b.addEventListener('click',()=>{
    if(b.dataset.quality===prefs.quality)return
    prefs.quality=b.dataset.quality
    world.setQuality(prefs.quality)
    showSelection()
    save()
    invalidate()
  })
  toggle.addEventListener('change',()=>{
    prefs.enabled=toggle.checked
    save()
  })
  function suspend(){
    stats?.suspend()
    if(!strip.hidden)strip.hidden=true
  }
  document.addEventListener('visibilitychange',suspend)
  function frame(now,active){
    if(!prefs.enabled)return
    if(!active||document.hidden){suspend();return}
    stats??=frameStats()
    const reading=stats.sample(now)
    if(!reading)return
    const {fps,low,long,p95}=reading
    speed.textContent=fps+' FPS'
    detail.textContent='1% Low '+(low??'—')+'　长帧 '+long+'　P95 '+(p95??'—')+' ms'
    resources.textContent=software?backend():'绘制 '+world.metrics().calls
    if(strip.hidden)strip.hidden=false
  }
  return {frame}
}
