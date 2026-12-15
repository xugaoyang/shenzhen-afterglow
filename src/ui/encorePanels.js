import {routes,greeting} from '../domain/encore.js'
import {fleet} from '../domain/neighborhood.js'
import {nextCar} from '../domain/baybook.js'
import {vinylTip} from '../domain/coast.js'
import {places} from '../domain/places.js'
import {driveGoals,driveProgress} from '../domain/garage.js'

const store=places.find(p=>p.id==='shop')

// Keep the action in sync with what the player can do after settlement.
// The suggested record uses the exact same lookup as the navigation action.
function afterRide(save){
  const missing=Object.keys(routes).find(key=>!save.encore.tickets[key])
  if(missing){
    const route=routes[missing]
    return {act:'encore-again',title:'还差一张「'+route.name+'」',hint:route.via+' · 首趟 +¥'+route.fare,label:'从东门选路'}
  }
  const car=nextCar(save)
  if(car){
    if(!car.short)return {act:'trial-info',title:'已攒够 ¥'+car.cost+' · 薄荷 S',hint:'免费试驾 45 秒，随时归还',label:'去试驾'}
    const tip=vinylTip(save,store)
    const title='薄荷 S 还差 ¥'+car.short
    if(tip)return {act:'vinyl',title,hint:'附近有张唱片 · 拾取 +¥200',label:'去找'+tip.point.name}
    return {act:'jobs',title,hint:'再跑一单，攒够车款',label:'城市委托'}
  }
  const goal=driveGoals[save.vehicle]
  const {unlocked,equipped}=driveProgress(save)
  const title=fleet[save.vehicle].name+' · '+goal.name
  if(!unlocked)return {act:'garage',title,hint:'专属漆挑战 · '+goal.task,label:'查看挑战'}
  if(!equipped)return {act:'garage',title,hint:'专属车漆已解锁',label:'去车库换色'}
  const next=save.owned.find(i=>!driveProgress(save,i).unlocked)
  if(next!=null)return {act:'garage',title:fleet[next].name+' · '+driveGoals[next].name,hint:'在车库换车，挑战专属漆',label:'去车库'}
  return {act:'journal',title:'专属车漆已解锁',hint:'到海湾手记看看下一站',label:'海湾手记'}
}

const bridgeStamp=`<svg class="bridgeStamp" viewBox="0 0 170 75" aria-hidden="true">
  <path d="M4 55h164M4 58h164M66 10v54m4-54v54m42-36v36m4-36v36M4 54l62-41-41 41 41-24-23 24 23-8m4-34 22 42-22-24 11 24m11 0 20-24-7 24m11-24 48 24-48-12 25 12M8 63h30m8 4h52m13-3h41M79 71h50"/>
  <path fill="currentColor" d="m127 2 3 8 9 1-7 5 2 9-7-5-7 5 2-9-7-5 9-1Z"/>
  <path d="M33 7v10m-5-5h10m109 13v8m-4-4h8M89 4v8m-4-4h8"/>
</svg>`

// A printed route map for the two keepsakes. The passenger photograph below
// always comes from the actual camera, never from this illustration.
const rainline=`<svg class="rainline" viewBox="0 0 600 126" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="harbour" x2="0" y2="1"><stop stop-color="#122747"/><stop offset=".7" stop-color="#57508c"/><stop offset="1" stop-color="#f18099"/></linearGradient>
    <pattern id="drizzle" width="51" height="41" patternUnits="userSpaceOnUse"><path d="M13 2l-4 10m35 9-2 5M21 30l-3 8" stroke="white" opacity=".27"/></pattern>
    <pattern id="lattice" width="16" height="12" patternUnits="userSpaceOnUse"><path d="M0 6 8 0l8 6-8 6Z" stroke="#f0eeff" opacity=".68"/></pattern>
  </defs>
  <path fill="url(#harbour)" d="M0 0h600v126H0z"/>
  <circle cx="460" cy="42" r="24" fill="#ffbfaa"/>
  <path fill="#152746" d="M0 92V33h22v30h7V46h24v19h11V19h18v50h7V54h11v38h89V54h26v16h9V35h9V21h4v14h7v33h15V45h11v22h14V55h10v35h306v36H0"/>
  <path d="M72 95q5-39 57-53t92 10q26 16 21 43" fill="#8f78a8"/>
  <path d="M72 95q5-39 57-53t92 10q26 16 21 43" fill="url(#lattice)"/>
  <path d="M77 86q77-39 163-4M288 90h312M417 90V20M436 90V20m-19 7-119 63m119-45-84 45m103-63 116 63m-116-45 77 45" stroke="#ffdbd6" stroke-width="2"/>
  <path d="M0 99h600v27H0z" fill="#14243e"/>
  <path d="M28 104h180m-91 6h75m-95 6h28m259-11h160m-123 5h46m-74 6h82m-67 6h39" stroke="#f596d0" stroke-width="2" opacity=".6"/>
  <path fill="url(#drizzle)" d="M0 0h600v126H0z"/>
</svg>`

export function createEncorePanels(ui,save){
  const {open,btn,header,row,icon}=ui
  const ticket=(route)=>{
    const t=save.encore.tickets[route],r=routes[route]
    return '<div class="rideStub '+(t?.special?'kept starTicket':t?'kept':'')+'"><small>SBY　/　'+(route==='photo'?'02':'01')+
      (t?.special?'　★ 星桥同框':'')+'</small><strong>'+r.name+
      '</strong><span>'+r.via+' · '+(t?'雨夜 · '+fleet[t.vehicle].name:'首趟 +¥'+r.fare)+'</span>'+
      (t?.special?bridgeStamp:'')+'<i></i></div>'
  }
  const quote=(who,line)=>'<p class="afterLine"><b>'+who+'</b>'+line+'</p>'
  function invite(){
    const assist=ui.isTouch()?'点左转':'按 A'
    open('encore-intro',header('SHENZHEN BAY　 /　 22:40','散场以后')+
      rainline+quote('鹏城便利 · 司机','我得回去交班了，能替我接个人吗？春茧东门，挥灯棒的姑娘叫小夏。')+
      '<div class="stubPair">'+ticket('direct')+ticket('photo')+'</div>'+
      '<p class="fine">不限时 · 驾驶'+fleet[save.vehicle].name+'。东门前方路口可'+assist+'辅助掉头，再靠边停稳接人。</p>'+
      row(btn('resume','稍后再说'),save.encore.endings.length?btn('encore-again','从东门选路'):'',btn('encore-start',icon('wheel')+'接单出发',true)))
  }
  function choose(){
    open('encore-choice','<header><div><small>春茧东门　 /　 返程</small><h1>往哪边走？</h1></div></header>'+
      quote('小夏',greeting(save))+
      '<div class="stubPair routeChoices">'+
      [['direct','直接回店','沿滨海大道南行，靠边送客'],['photo','海边留影','向左掉头停靠海侧，拍照后回店']].map(([k,name,note])=>
        '<button data-act="encore-'+k+'"><span>'+(save.encore.tickets[k]?.special?'★ 星桥同框':save.encore.tickets[k]?'已收录':'新车票')+
        '　 /　'+routes[k].name+'</span><strong>'+name+' →</strong><span>'+note+'</span></button>').join('')+
      '</div>'+row(btn('free','结束接送')))
  }
  function photo(src,special=false){
    const caption=src&&special?'★ 星桥同框　 /　 '+(save.encore.tickets.photo?.special?'海鸥栈道':'回店可获特别票面'):'深圳湾　 /　 海鸥栈道'
    open('encore-picture',header(caption,'把这张带走？')+
      (src?'<img class="afterPicture" alt="小夏的雨夜留影" src="'+src+'">':'<p>本次未能保存画面，可以重拍或继续回店。</p>')+
      (src&&!special&&!save.encore.tickets.photo?.special?'<p class="fine afterTip">想要特别票面？选远景，招呼小夏，把她的笑容、灯棒和大桥一起拍下。</p>':'')+
      row(btn('resume','再拍一张'),btn('encore-keep',src?'收入影集 · 回店':'继续回店',true)))
  }
  function result(route,amount,prize,photoTaken,clean){
    const {act,title,hint,label}=afterRide(save)
    open('encore-result',header('散场以后　 /　 车票 '+save.encore.endings.length+' / 2',routes[route].name)+
      quote('小夏',route==='photo'?'这场雨，倒像是演唱会的最后一首歌。':clean?'开得真稳！等我买两个热饭团，请你吃一个。':'你等我一下，我进去买两个热饭团。')+
      ticket(route)+'<p class="fine">'+[amount?'首次收录 +¥'+amount:'车票已收录',photoTaken?'照片已放入影集':'',prize].filter(Boolean).join('　·　')+'</p>'+
      '<div class="nextRide"><div><strong>'+title+'</strong><span>'+hint+'</span></div>'+btn(act,label+icon('arrow'),true)+'</div>'+
      row(btn('free','回到街头'),act==='journal'?'':btn('journal','海湾手记'),btn('encore-start','从头接单'),act==='encore-again'?'':btn('encore-again','从东门选路')))
  }
  function pause(s){
    open('encore-pause',header('雨夜接送　 /　 暂停','散场以后')+
      '<p>'+s.title+'　·　'+(s.hint||'在目标附近刹车停稳，等小夏上车或下车。')+'</p>'+
      row(btn('resume','继续',true),!s.motion&&s.stage!=='portrait'?btn('recover','本段重新出发'):'',btn('free','结束接送'),btn('title','主界面')))
  }
  return {invite,choose,photo,result,pause}
}
