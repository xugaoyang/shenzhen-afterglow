import {routes,greeting} from '../domain/encore.js'
import {fleet} from '../domain/neighborhood.js'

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
    return '<div class="rideStub '+(t?'kept':'')+'"><small>SBY　/　'+(route==='photo'?'02':'01')+'</small><strong>'+r.name+
      '</strong><span>'+r.via+' · '+(t?'雨夜 · '+fleet[t.vehicle].name:'首趟 +¥'+r.fare)+'</span><i></i></div>'
  }
  const quote=(who,line)=>'<p class="afterLine"><b>'+who+'</b>'+line+'</p>'
  function invite(){
    open('encore-intro',header('SHENZHEN BAY　 /　 22:40','散场以后')+
      rainline+quote('鹏城便利 · 司机','我得回去交班了，能替我接个人吗？春茧东门，挥灯棒的姑娘叫小夏。')+
      '<div class="stubPair">'+ticket('direct')+ticket('photo')+'</div>'+
      '<p class="fine">不限时 · 驾驶自己的'+fleet[save.vehicle].name+'前往东门，停稳后选择回程路线。</p>'+
      row(btn('resume','稍后再说'),btn('encore-start',icon('wheel')+'接单出发',true)))
  }
  function choose(){
    open('encore-choice','<header><div><small>春茧东门　 /　 返程</small><h1>往哪边走？</h1></div></header>'+
      quote('小夏',greeting(save))+
      '<div class="stubPair routeChoices">'+
      [['direct','直接回店','调头沿滨海大道南行'],['photo','海边留影','停靠栈道，拍照后回店']].map(([k,name,note])=>
        '<button data-act="encore-'+k+'"><span>'+(save.encore.tickets[k]?'已收录':'新车票')+'　 /　'+routes[k].name+'</span><strong>'+name+' →</strong><span>'+note+'</span></button>').join('')+
      '</div>'+row(btn('free','结束接送')))
  }
  function photo(src){
    open('encore-picture',header('深圳湾　 /　 海鸥栈道','把这张带走？')+
      (src?'<img class="afterPicture" alt="小夏的雨夜留影" src="'+src+'">':'<p>本次未能保存画面，可以重拍或继续回店。</p>')+
      row(btn('resume','再拍一张'),btn('encore-keep',src?'收入影集 · 回店':'继续回店',true)))
  }
  function result(route,amount,prize,photoTaken){
    open('encore-result',header('散场以后　 /　 车票 '+save.encore.endings.length+' / 2',routes[route].name)+
      quote('小夏',route==='photo'?'这场雨，倒像是演唱会的最后一首歌。':'你等我一下，我进去买两个热饭团。')+
      ticket(route)+'<p class="fine">'+[amount?'首次收录 +¥'+amount:'车票已收录',photoTaken?'照片已放入影集':'',prize].filter(Boolean).join('　·　')+'</p>'+
      row(btn('free','回到街头'),btn('journal','海湾手记'),btn('encore-start',save.encore.endings.length<2?'试试另一条路':'再接一趟',true)))
  }
  function pause(s){
    open('encore-pause',header('雨夜接送　 /　 暂停','散场以后')+
      '<p>'+s.title+'　·　'+(s.hint||'在目标附近刹车停稳，等小夏上车或下车。')+'</p>'+
      row(btn('resume','继续',true),!s.motion&&s.stage!=='portrait'?btn('recover','本段重新出发'):'',btn('free','结束接送'),btn('title','主界面')))
  }
  return {invite,choose,photo,result,pause}
}
