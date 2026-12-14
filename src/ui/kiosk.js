import {goods,order,wages} from '../domain/neighborhood.js'

// Original shelf illustrations. The same silhouette is used on the order,
// the package and the buttons to keep recognition easy on small displays.
const drawing=paths=>`<svg aria-hidden="true" viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><ellipse cx="41" cy="71" rx="23" ry="4" fill="#1c2535" opacity=".16" stroke="none"/><g stroke="#253048" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${paths}</g></svg>`
const items=[
 drawing(`<path d="M49 27 57 6h12v5h-8l-6 17" fill="#57d7bc"/>
 <path d="M18 22h44l-6 44q-16 8-32 0Z" fill="#ffd056"/>
 <path d="M22 33q19 8 36 0l-4 32q-13 6-28 0Z" fill="#e7802d" stroke="none"/>
 <path d="M29 32l7-3 4 7-6 5zm16-3 8 2-3 8-7-4z" fill="#fff2b2" stroke="#fff4d4"/>
 <rect x="15" y="18" width="50" height="7" rx="3" fill="#fffbe9"/>
 <path d="M24 28l3 19" stroke="#fff9dc" stroke-width="3"/>
 <circle cx="49" cy="52" r="14" fill="#fff69a"/><circle cx="49" cy="52" r="10" fill="#ffbe17" stroke="#fdf8ce"/>
 <path d="M49 42v20M40 47l18 10m0-10L40 57" stroke="#fffbc4" stroke-width="2"/>`),
 drawing(`<path d="M11 50 30 18q10-13 20 0l19 32q7 16-8 18H19Q4 66 11 50Z" fill="#fffced"/>
 <path d="M45 16q11 25 14 35 2 11-11 15h14q11-2 7-14L51 20Z" stroke="none" fill="#efd4ab"/>
 <path d="M24 38l2-3m5-7 3 2m8 5 3-1m7 5 2 3M19 52l2-1m37 4 2 2m-17-34-2 3" stroke-width="3" stroke="#be8d65"/>
 <rect x="27" y="42" width="26" height="27" rx="2" fill="#204a42"/>
 <path d="M31 48v14m6-12v6" stroke="#62977e"/>
 <circle cx="43" cy="54" r="6" fill="#ff6649"/>`),
 drawing(`<path d="M28 8h29v9l7 11v37l-14 6-32-4V28l10-11Z" fill="#fff9ea"/>
 <path d="m18 28 32 3 14-3v37l-14 6-32-4Z" fill="#7bcff7"/>
 <path d="m50 31 7-14 7 11v37l-14 6Z" fill="#3985d1"/>
 <path d="M28 17h29M50 31l-12-12" fill="none"/>
 <path d="m32 12 20 0" stroke="#459ddd" stroke-width="3"/>
 <path d="m20 56q6-5 14 0t14-1v14l-28-4Z" stroke="none" fill="#e8fdff"/>
 <path d="M35 35q-7 8-7 12a7 7 0 0 0 14 0q0-4-7-12Z" fill="white" stroke="#205997"/>
 <path d="m55 43 5-2m-5 6 5-2" stroke="white"/>`),
 drawing(`<path d="m33 44-14-35m24 34 2-36m6 39L67 13" stroke="#763e2d" stroke-width="4"/>
 <path d="m15 20 14-6 8 18-15 6Z" fill="#f19336"/><path d="m20 24 10-5m-7 11 8-5" stroke="#ffe496"/>
 <circle cx="44" cy="23" r="9" fill="#fff4d7"/><circle cx="44" cy="36" r="9" fill="#ffd399"/>
 <path d="m52 35 9-14 11 7-9 14Z" fill="#eaa589"/>
 <ellipse cx="39" cy="41" rx="30" ry="8" fill="#ffb638"/>
 <path d="M9 41q29 13 60 0l-9 23q-20 9-42 0Z" fill="#f05146"/>
 <path d="M14 47q28 9 50 0" stroke="#ffecb0" fill="none"/>
 <path d="m40 51 7 7-7 7-7-7Z" fill="#fff2c8" stroke="none"/>`),
 drawing(`<ellipse cx="40" cy="49" rx="35" ry="20" fill="#80d7e6"/>
 <ellipse cx="40" cy="45" rx="35" ry="20" fill="#fff8e9"/>
 <ellipse cx="40" cy="44" rx="29" ry="15" fill="#b76134" stroke="none"/>
 ${[0,1,2].map(i=>`<g transform="translate(${i*8} ${i*8})"><path d="M17 31 43 17q7-2 9 5 2 6-2 9L23 45Q9 47 17 31Z" fill="#fff5dc"/><ellipse cx="20" cy="38" rx="6" ry="7" fill="#f4cb9c"/><path d="m20 38 2 2" stroke="#e9614d" stroke-width="5"/></g>`).join('')}
 <path d="m31 30 7 24m0-29 9 20" stroke="#bd602f" stroke-width="3"/>
 <path d="m25 29 3-2m8-6 2 2m5 9 2-1m4 5 3-3m-17 9 2 1m16 2 3-3" stroke="#339c4e" stroke-width="4"/>`),
 drawing(`<path d="M40 31 49 6l16 5-2 5-11-4-6 22Z" fill="#fa6961"/>
 <path d="M20 30Q8 40 13 54q5 17 27 17t27-17q5-14-7-24Z" fill="#8aca53"/>
 <path d="M23 46q0 17 10 21-16-2-17-20m42-7q3 19-10 27 21-4 17-24" fill="#4fa859" stroke="none"/>
 <path d="m20 30 12-10h16l12 10 4 9q-22 10-48 0Z" fill="#fff2c6"/>
 <ellipse cx="40" cy="23" rx="10" ry="4" fill="#92523e"/>
 <path d="M37 25 42 12" stroke="#ff6f5d" stroke-width="4"/>
 <path d="M28 19Q12 22 9 7q14-2 19 12Z" fill="#409e5d"/><path d="M33 49q-5 8-5 9a5 5 0 1 0 10 0q0-2-5-9Z" stroke="none" fill="#ffffe6"/>`)
]
const guests=['晨跑的阿泽','赶车的小禾','看完演出的小夏']
const portraits=guests.map((_,i)=>drawing(`
 <path d="M9 73q3-22 31-22t31 22" fill="${['#6bdcc4','#ffa153','#ec6c93'][i]}"/>
 <rect x="17" y="8" width="47" height="${i?53:36}" rx="20" fill="#353650"/>
 <path d="M20 29q-12 2-4 14l5 1q3 14 19 14t19-14l5-1q8-12-4-14V20H21Z" fill="#ffcc9d"/>
 <path d="M20 31q13-3 18-14 6 9 22 14v-6Q56 7 40 7T20 25Z" fill="#353650"/>
 <path d="M30 35v3m20-3v3" stroke-width="4"/><path d="M35 46q5 6 10 0" fill="none"/>
 <path d="m22 42 5 1m26 0 5-1" stroke="#ff9077" stroke-width="4"/>
 ${['<path d="M15 23Q20 1 42 5q16 2 19 16l10 2-3 5-53-1Z" fill="#4fd4bd"/>','<circle cx="30" cy="36" r="8"/><circle cx="50" cy="36" r="8"/><path d="M38 36h4"/>','<path d="m51 4 4 7 8 1-6 5 1 8-7-4-7 4 1-8-6-5 8-1Z" fill="#ffda63"/>'][i]}`))

const styles=`
#panel:has(>.pc-kiosk){padding:0;max-width:680px;border:0;background:#12313b}
.pc-kiosk{--mint:#64efc5;--cream:#fff6e0;--ink:#142d39;--gap:16px;background:linear-gradient(130deg,#173d44,#102535);color:var(--cream);font-size:15px;font-weight:650;text-align:left;isolation:isolate;line-height:1.35}
.pc-kiosk::before{content:'';display:block;height:8px;background:repeating-linear-gradient(110deg,#61e8bd 0 20px,#faffda 20px 38px,#ff774e 38px 58px,#faffda 58px 76px)}
.pc-kiosk svg{width:100%;height:auto;fill:none;stroke:none}
.pc-kiosk .pk-row{display:flex;align-items:center;gap:12px}
.pc-kiosk .pk-head{padding:12px var(--gap);border-bottom:1px solid #d3ffff27}
.pc-kiosk .pk-mark{transform:skew(-9deg);color:var(--mint);font-size:21px;letter-spacing:.06em;font-weight:1000;white-space:nowrap}
.pc-kiosk .pk-mark b{font:italic 1000 13px Arial;letter-spacing:-.05em;vertical-align:top;color:#ff935d}
.pc-kiosk .pk-total{margin-left:auto;color:var(--mint);font-weight:850;font-size:17px;font-variant-numeric:tabular-nums}
.pc-kiosk .pk-body{padding:var(--gap);display:grid;gap:var(--gap)}
.pc-kiosk .pk-ticket{position:relative;background:var(--cream);color:var(--ink);padding:16px;border-radius:10px;display:grid;gap:10px}
.pc-kiosk .pk-note{flex:1}
.pc-kiosk .pk-name{color:#14645e;font-size:13px;margin-bottom:3px}
.pc-kiosk .pk-line{font-size:19px;font-weight:900}
.pc-kiosk .pk-face{width:58px;flex-shrink:0;align-self:center;background:#f4d798;border-radius:100%;overflow:hidden}
.pc-kiosk .pk-face svg{display:block}
.pc-kiosk .pk-stamp{border:2px solid;border-radius:7px;transform:rotate(-5deg);font-weight:900;padding:6px;color:#bc4825;white-space:nowrap}
.pc-kiosk .pk-tray{justify-content:center;gap:6px;display:flex;border-top:2px dashed #1e383c35;padding-top:11px;min-height:73px}
.pc-kiosk .pk-slot{gap:4px;display:flex;align-items:center;justify-content:center;border:1.5px solid #e9d6ae;background:#fffdf6;border-radius:8px;width:24%;font-size:14px}
.pc-kiosk .pk-slot svg{width:45px}
.pc-kiosk .pk-slot.pk-blank{border-style:dashed;font:bold 22px Arial;color:#ac845c;background:#f4e6cf}
.pc-kiosk .pk-slot.pk-next{background:#ffe98d;border-color:#bf7719;color:#884919}
.pc-kiosk .pk-clock{font:900 22px Arial;min-width:54px;text-align:right;font-variant-numeric:tabular-nums}
.pc-kiosk .pk-bar{height:5px;border-radius:4px;background:#eadbbb;overflow:hidden}
.pc-kiosk .pk-bar div{height:100%;background:#0a9983;transform-origin:left;transition:background .2s}
.pc-kiosk .pk-shelf{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}
#panel .pc-kiosk button:not(.round){color:var(--cream);font-weight:800;line-height:1.25;border-radius:9px;background:#ffffff13;font-size:14px;min-height:40px;padding:8px 14px;white-space:nowrap}
#panel .pc-kiosk button.pk-item:not(.round){padding:7px 0;display:flex;flex-direction:column;gap:2px;background:#fffcf0;color:var(--ink);border-bottom:4px solid #d4bc97;transition:transform .15s}
#panel .pc-kiosk button.pk-item svg{width:min(100%,76px)}
#panel .pc-kiosk button.pk-item.pk-used{opacity:.36}
#panel .pc-kiosk button.pk-item:disabled{opacity:1;cursor:default}
#panel .pc-kiosk button.pk-item.pk-used:disabled{opacity:.36}
#panel .pc-kiosk button.pk-item:enabled:hover{background:#ffeda8}
#panel .pc-kiosk button.pk-item:active{transform:scale(.94)}
#panel .pc-kiosk button.pk-go:not(.round){background:var(--mint);color:#0b3430;min-height:46px;padding:10px 20px;font-size:16px}
#panel .pc-kiosk button:enabled:hover{filter:brightness(1.11)}
#panel .pc-kiosk button:focus-visible{outline:3px solid #f7b445;outline-offset:2px}
.pc-kiosk .pk-bottom{justify-content:space-between;gap:7px}
.pc-kiosk .pk-caption{font-size:14px;color:#d0e1e1}
.pc-kiosk .pk-caption b{color:var(--mint)}
.pc-kiosk .pk-paid{color:#097260}
.pc-kiosk .pk-miss{color:#b83d22}
.pc-kiosk .pk-bill{padding:16px 6px;border-top:2px dashed #21394627;justify-content:space-between}
.pc-kiosk .pk-bill b{margin-left:auto;white-space:nowrap}
.pc-kiosk .pk-bill span{font-size:14px;flex:1}
.pc-kiosk .pk-bill:last-child{border-bottom:2px dashed #21394627}
.pc-kiosk .pk-amount{font:900 32px Arial}
.pc-kiosk .pk-result{animation:pk-reveal .22s ease-out}
@keyframes pk-reveal{from{transform:translateY(5px);opacity:.4}to{transform:translateY(0);opacity:1}}
@media(max-width:560px) and (min-height:471px){
 .pc-kiosk{--gap:12px}
 .pc-kiosk .pk-shelf{grid-template-columns:repeat(3,minmax(0,1fr))}
 .pc-kiosk .pk-ticket{padding:12px}
 .pc-kiosk .pk-slot{flex-direction:column;gap:0;font-size:12px;padding:3px 0}
 .pc-kiosk .pk-slot svg{width:36px}
 .pc-kiosk .pk-line{font-size:16px}
 .pc-kiosk .pk-row{gap:8px}
 .pc-kiosk .pk-face{width:44px}
 .pc-kiosk .pk-caption{font-size:13px}
 .pc-kiosk .pk-stamp{display:none}
 .pc-kiosk .pk-head{padding:9px var(--gap)}
 .pc-kiosk .pk-mark{font-size:18px}
 #panel .pc-kiosk button.pk-item svg{width:min(100%,8vh,75px)}
 #panel .pc-kiosk button.pk-go:not(.round){padding:8px 12px;font-size:15px}
}
@media(max-height:470px){
 .pc-kiosk{--gap:9px}
 .pc-kiosk::before{height:4px}
 .pc-kiosk .pk-head{padding:3px 12px}
 .pc-kiosk .pk-mark{font-size:17px}
 .pc-kiosk .pk-ticket{padding:8px 12px;gap:7px}
 .pc-kiosk .pk-tray{min-height:0;gap:5px;padding-top:6px}
 .pc-kiosk .pk-slot{font-size:13px;height:38px}
 .pc-kiosk .pk-slot svg{width:34px}
 .pc-kiosk .pk-line{font-size:15px}
 .pc-kiosk .pk-name{font-size:12px;margin:0}
 .pc-kiosk .pk-face{width:37px}
 .pc-kiosk .pk-caption{font-size:13px}
 .pc-kiosk .pk-bill{padding:6px 2px}
 .pc-kiosk .pk-amount{font-size:21px}
 #panel .pc-kiosk button.pk-item svg{width:min(16vh,58px)}
 #panel .pc-kiosk button.pk-item:not(.round){padding:3px 0;font-size:13px}
 #panel .pc-kiosk button:not(.round),#panel .pc-kiosk button.pk-go:not(.round){min-height:36px;padding:6px 14px;font-size:14px}
}
@media(max-height:350px){
 .pc-kiosk{--gap:6px}
 .pc-kiosk .pk-ticket{padding:5px 9px;gap:4px}
 .pc-kiosk .pk-face{width:32px}
 .pc-kiosk .pk-bill{padding:4px 2px}
 .pc-kiosk .pk-slot{height:32px}
 .pc-kiosk .pk-slot svg{width:28px}
 #panel .pc-kiosk button.pk-item svg{width:12vh}
}
`

const button=(id,label,primary=false)=>`<button type="button" data-pk="${id}" class="${primary?'pk-go':''}">${label}</button>`
const row=(a,b)=>`<div class="pk-row pk-bottom"><span class="pk-caption">${a}</span>${b}</div>`
const label=['一','二','三']
export function playKiosk(panel,onExit){
 const root=document.createElement('section')
 root.className='pc-kiosk'
 root.tabIndex=-1
 const rounds=[]
 let matches=0,state='intro',answer=[],picked=[],raf=0,closed=false,lastTick=0,timeLeft=0,duration=0
 const active=()=>!closed&&panel.contains(root)
 function cleanup(){
   if(closed)return
   closed=true
   cancelAnimationFrame(raf)
   root.removeEventListener('click',click)
   root.removeEventListener('keydown',key)
   root.remove()
 }
 function leave(){
   if(!active())return
   cleanup()
   onExit(wages(matches))
 }
 function view(content,exit=true){
   root.innerHTML=`<style>${styles}</style>
    <div class="pk-row pk-head"><div class="pk-mark">鹏城便利 <b>24H</b></div>
    <div class="pk-total">¥ ${wages(matches)}</div>${exit?button('end','下班'):''}</div>
    <div class="pk-body">${content}</div>`
   panel.scrollTop=0
   root.focus({preventScroll:true})
 }
 function shelf(){
   return '<div class="pk-shelf">'+goods.map((name,i)=>{
     const used=picked.includes(i)
     return `<button type="button" class="pk-item${used?' pk-used':''}" data-pk="${i}" ${used||state!=='pick'?'disabled':''}>${items[i]}${name}</button>`
   }).join('')+'</div>'
 }
 function intro(){
   view(`<div class="pk-ticket">
     <div class="pk-row"><div class="pk-face">${portraits[0]}</div>
       <div class="pk-note"><div class="pk-name">滨海大道店　·　店员兼职</div><div class="pk-line">早！能帮忙看一会儿店吗？</div></div>
       <div class="pk-stamp">招募中</div>
     </div>
     <div>记住客人点的商品。订单盖住后，按原顺序点货架上的商品。每单限时 8 秒。</div>
   </div>${shelf()}${row('共 3 位客人，全部正确赚 <b>¥'+wages(3)+'</b>',button('start','开始接单',true))}`)
 }
 function tray(){
   return answer.map((id,i)=>{
     const shown=state==='pick'?picked[i]:id
     return shown===undefined?
       `<span class="pk-slot pk-blank ${picked.length===i?'pk-next':''}">${i+1}</span>`:
       `<span class="pk-slot">${items[shown]}${goods[shown]}</span>`
   }).join('')
 }
 function prompt(){
   const n=rounds.length,failed=state==='wrong'||state==='timeout',done=failed||state==='ok'
   let message=state==='show'?'记住商品和顺序':state==='pick'?'按顺序选 '+answer.length+' 件商品':
     state==='ok'?'正好！谢谢你。':state==='timeout'?'超时了，再看看原单':'拿错了，再看看原单'
   view(`<div class="pk-ticket">
      <div class="pk-row">
       <div class="pk-face">${portraits[n]}</div>
       <div class="pk-note" aria-live="polite"><div class="pk-name">第${label[n]}单　·　${guests[n]}</div>
       <div class="pk-line ${done?'pk-result '+(failed?'pk-miss':'pk-paid'):''}">${message}</div></div>
       ${done?`<strong class="${failed?'pk-miss':'pk-paid'}">${failed?'未完成':'+¥'+(wages(matches)-wages(matches-1))}</strong>`:'<div class="pk-clock"></div>'}
      </div>
      ${done?'':'<div class="pk-bar"><div></div></div>'}
      <div class="pk-tray">${tray()}</div>
     </div>
     ${shelf()}
     ${state==='show'?row('从左到右记，看完就开始。',button('pick','记好了',true)):
       state==='pick'?row('已装袋 <b>'+picked.length+' / '+answer.length+'</b>　装满自动交单',button('undo','撤回')):
       row(failed?'你选了 '+(picked.map(i=>goods[i]).join('、')||'空袋'):'已完成 <b>'+matches+' 单</b>',button('next',n===2?'去结算':'下一位',true))}`)
   if(state==='pick')root.querySelector('[data-pk="undo"]').disabled=picked.length===0
 }
 function tick(now){
   if(!active())return
   if(!document.hidden)timeLeft-=Math.min(Math.max(0,now-lastTick),150)
   lastTick=now
   if(timeLeft<=0){
     if(state==='show')startPick()
     else finish(true)
     return
   }
   const clock=root.querySelector('.pk-clock')
   const bar=root.querySelector('.pk-bar div')
   clock.textContent=(Math.ceil(timeLeft/100)/10).toFixed(1)+'s'
   bar.style.transform='scaleX('+timeLeft/duration+')'
   if(timeLeft<1500){bar.style.background='#df5029';clock.style.color='#b83d22'}
   raf=requestAnimationFrame(tick)
 }
 function startTimer(ms){
   cancelAnimationFrame(raf)
   duration=timeLeft=ms
   lastTick=performance.now()
   tick(lastTick)
 }
 function startOrder(){
   state='show';picked=[]
   answer=order(rounds.length+1)
   prompt();startTimer(3500+rounds.length*400)
 }
 function startPick(){
   state='pick'
   prompt();startTimer(8000)
 }
 function finish(timeout=false){
   cancelAnimationFrame(raf)
   state=timeout?'timeout':answer.every((x,i)=>x===picked[i])?'ok':'wrong'
   if(state==='ok')matches++
   prompt()
   rounds.push(state)
 }
 function receipt(){
   cancelAnimationFrame(raf)
   state='receipt'
   const list=rounds.map((r,i)=>`<div class="pk-row pk-bill"><div class="pk-face">${portraits[i]}</div>
    <span>${guests[i]}　·　${i+2} 件</span><b class="${r==='ok'?'pk-paid':'pk-miss'}">${r==='ok'?'正确':r==='timeout'?'超时':'拿错了'}</b></div>`).join('')
   view(`<div class="pk-ticket pk-result">
     <div class="pk-row pk-bottom"><div class="pk-line">本班小票</div><span class="pk-name">滨海大道店</span></div>
     <div>${list}</div>
     <div class="pk-row pk-bottom">正确 ${matches} / ${rounds.length} 单 <strong class="pk-amount pk-paid">¥ ${wages(matches)}</strong></div>
     </div>${row(matches===3?'全对！明天还来帮忙吗？':'辛苦了，欢迎下次来帮忙。',button('leave',matches?'领工资':'离开',true))}`,false)
 }
 function act(id){
   if(!active())return
   if(id==='end'){if(rounds.length)receipt();else leave();return}
   if(state==='receipt'&&id==='leave'){leave();return}
   if(state==='intro'&&id==='start'){startOrder();return}
   if(id==='next'&&['wrong','timeout','ok'].includes(state)){if(rounds.length===3)receipt();else startOrder();return}
   if(state==='show'&&id==='pick'){startPick();return}
   if(state!=='pick')return
   if(id==='undo'&&picked.length){
     const last=picked.pop(),b=root.querySelector('[data-pk="'+last+'"]')
     b.disabled=false;b.classList.remove('pk-used')
   }else if(/^[0-5]$/.test(id)&&!picked.includes(+id)){
     picked.push(+id)
     if(picked.length===answer.length){finish();return}
     const b=root.querySelector('[data-pk="'+id+'"]')
     b.disabled=true;b.classList.add('pk-used')
   }else return
   root.querySelector('.pk-tray').innerHTML=tray()
   root.querySelector('.pk-caption b').textContent=picked.length+' / '+answer.length
   root.querySelector('[data-pk="undo"]').disabled=picked.length===0
 }
 function click(e){
   const b=e.target.closest('[data-pk]')
   if(b&&!b.disabled)act(b.dataset.pk)
 }
 function key(e){
   if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
   if(/^[1-6]$/.test(e.key))act(String(+e.key-1))
   else if(e.key==='Backspace')act('undo')
   else if(e.key==='Enter'&&e.target===root)root.querySelector('.pk-go')?.click()
   else if(e.key==='Escape')act(state==='receipt'?'leave':'end')
   else return
   e.preventDefault();e.stopPropagation()
 }
 panel.replaceChildren(root)
 root.addEventListener('click',click);root.addEventListener('keydown',key)
 intro()
 return cleanup
}
