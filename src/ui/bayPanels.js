import {nextCar} from '../domain/baybook.js'
import {stops} from '../domain/coast.js'
import {clamp} from '../domain/game.js'
import {gullFrame} from '../domain/gull.js'
import {fleet,wallet,weatherNames,weatherOrder} from '../domain/neighborhood.js'
import {bayView} from './bookView.js'
import {makePostcard} from './postcard.js'

// Views read the session's saved progress. Only the controller settles rewards.
export function createBayPanels(save,ui){
  const {$,txt,icon,btn,row,header,carArt,money,pad,isTouch,open,capturePostcard=makePostcard}=ui
  const book=bayView({save,btn,header,row,carArt,icon})
  const clearNotice=()=>txt('notice','')
  const journal=()=>open('journal',book.journal())
  const capture=light=>capturePostcard($('screen'),'海鸥栈道',weatherNames[light])

  function startControls(p){
    clearNotice()
    $('birdCam').hidden=p.id!=='gulls'
    if(p.id==='gulls')birdHUD(p)
    $('hud').hidden=true
    $('returnCase').hidden=false
  }

  function stopControls(){
    $('birdCam').hidden=true
    $('hud').hidden=false
    $('returnCase').hidden=true
  }

  function birdHUD(p){
    const f=gullFrame(p.age)
    txt('birdTip',f.hint)
    $('birdCam').dataset.light=f.quality
    $('birdLine').style.transform='scaleX('+clamp(p.age/4.5,0,1)+')'
  }

  function showBird(birdPhoto){
    if(!birdPhoto.kept){
      $('flash').classList.add('on')
      setTimeout(()=>$('flash').classList.remove('on'),330)
    }
    const {src,quality,fresh,paint,light,kept,award}=birdPhoto
    const next=weatherOrder.find(w=>!save.wingLights.includes(w)&&w!==light)
    const tips=quality==='early'?'早了一点，等鸟群展开翅膀。':quality==='late'?'海鸥飞远了，试试早一点按快门。':
      paint?'已解锁「'+paint+'」车漆，去车库换色。':!next?'四种天气已集齐，可以在影集对比不同光线。':fresh?'新天气已记录，换个光线再拍一张。':'已拍到展翅，试试其他天气。'
    open('wings',header('BAY PHOTO　 /　 '+weatherNames[light]+(award?'　·　纪念章 +¥'+award:''),quality==='perfect'?'展翅瞬间':'海鸥掠影')+
      '<div class="wing-result"><img class="shot" alt="本次抓拍" src="'+src+'"><div><p>'+tips+'</p>'+book.lights()+
      row(kept?btn('album','已收藏 · 看影集'):btn('bird-keep','收入影集',true),btn('bird-start','原地重拍'))+
      row(quality==='perfect'&&next?btn('bird-light-'+next,'拍'+weatherNames[next],true):btn('journal','海湾手记'),paint?btn('garage','车库'):btn('stroll','去集章'))+
      '<a download="鹏城余晖-海鸥栈道-'+weatherNames[light]+'.jpg" href="'+src+'">下载这张明信片</a></div></div>')
  }

  function paceInfo(){
    open('pacer',header('听风廊　 /　 海鸥栈道','沿海跟跑')+
      '<p class="hint">跟住黄衣领跑员，落后 1–5 米得同步分。30 秒内抵达栈道，获得 60 分就过关。'+(isTouch()?'向前推摇杆，暂时不用按闪电。':'按住 W 跟上，暂时不用冲刺。')+'</p>'+
      '<p class="fine">'+(save.paceBest?'普通最佳 '+save.paceBest+' 分':'首次完成 +¥120')+'　·　'+(Math.max(save.paceBest,save.paceRush)>=85?'已解锁柠檬黄':'85 分解锁柠檬黄车漆')+'</p>'+
      (save.paceBest?'<p class="fine">变速挑战'+(save.paceRush?' · 最佳 '+save.paceRush+' 分':'')+'　首尾两段用'+(isTouch()?'闪电':'Shift')+'间歇冲刺，中段放慢。</p>':'')+
      row(btn('journal','海湾手记'),btn('pace-start',save.paceBest?'普通跟跑':'去起点',!save.paceBest),save.paceBest?btn('pace-rush','变速挑战',true):''))
  }

  function busy(){
    open('busy',header('海湾手记','起点暂时被挡住了')+row(btn('resume','返回'),btn('recover','召车到路上')))
  }

  function paceResult(result,advanced,{bonus,record,paint}){
    open('run-end',header((advanced?'变速挑战':'沿海跟跑')+'　 /　 '+result.reason,result.score+' 分'+(record?' · 个人新高':''))+
      '<p class="hint">'+(result.ok?'听到海鸥了吗？就在前面。':advanced?'首尾两段间歇冲刺，中段放慢，保持 1–5 米。':'跟在领跑员身后 1–5 米，保持同一方向。')+
      (bonus?'　首次完成 +¥'+bonus:'')+(paint?'　已解锁「柠檬黄」':'')+'</p>'+
      row(btn('resume','回到步道'),result.ok&&!advanced?btn('pace-info','变速挑战'):btn(advanced?'pace-rush':'pace-start','再跑一次',!result.ok),result.ok?btn('bird-start','抓拍海鸥',true):btn('journal','海湾手记'))+
      book.progress())
  }

  function trialInfo(){
    open('trial-info',header('BAY MOTORS　 /　 45 秒','试驾薄荷 S')+
      '<p class="hint">从滨海大道出发，试试两厢车的转向。踩下油门或刹车开始计时。可随时结束，免费归还，不会自动扣款。</p>'+
      row(btn('resume','返回'),wallet(save)>=fleet[1].cost?btn('auto-1','查看购车'):'',btn('trial-start','免费试驾',true)))
  }

  function trialResult(){
    const c=nextCar(save)
    open('trial-over',header('BAY MOTORS　 /　 已归还','试驾结束')+
      '<p class="hint">已换回'+fleet[save.vehicle].name+'，余额 '+money(wallet(save))+'。'+(c.short?'离薄荷 S 还差 '+money(c.short)+'。':'可以在车坊购买薄荷 S。')+'</p>'+
      row(btn('resume','继续驾驶'),btn('trial-start','再试一次'),c.short?btn('journal','海湾手记',true):btn('auto-1','查看购车',true)))
  }

  function specialMenu(running){
    open('activity',header('海湾手记',running?'沿海跟跑':'薄荷 S 试驾')+row(btn('resume','继续',true),btn('end-activity',running?'结束跟跑':'归还试驾车'),btn('title','主界面')))
  }

  function activityHUD(pace,trial,pacing){
    const running=pace.active
    const visible=running||trial.active
    $('activity').hidden=!visible
    $('hud').classList.toggle('activity',visible)
    if(!visible)return
    txt('guideTitle',running?(pace.advanced?'变速 ':'跟跑 ')+pace.segment+'/3　同步 '+pace.score+' 分':'薄荷 S　免费试驾')
    txt('guideHint',running?(pacing?pace.hint:(isTouch()?'向前推摇杆起跑':'按 W 起跑')):trial.moving?'随时可归还 · 不扣款':'踩油门开始试驾')
    txt('guideTime',Math.ceil(running?pace.remaining:trial.time)+'s')
    $('guideBar').style.transform='scaleX('+(running?pace.progress:trial.time/45)+')'
  }

  function stroll(){
    open('stroll',header('BAY WALK　 /　 '+save.stamps.length+' OF 03','海湾漫步')+
      '<p>沿海步行，收集三枚纪念章。首访 +¥80，集齐时最后一站 +¥220。</p>'+
      stops.map((p,i)=>'<div class="stop" style="--ink:'+p.color+'"><b>'+ (save.stamps.includes(p.id)?'✓':pad(i+1))+'</b><div><strong>'+p.name+'</strong><p>'+p.hint+'</p></div>'+btn('trail-'+i,'导航')+btn('near-'+i,'到附近')+'</div>').join('')+
      row(btn('journal','海湾手记'),btn('album','我的影集'),btn('roam','自由漫游')))
  }

  function stampResult(p,award){
    const next=stops.findIndex(s=>!save.stamps.includes(s.id))
    open('stamp',header('海湾漫步　/　'+save.stamps.length+' OF 03',p.name)+
      '<p class="hint">'+(award?'获得纪念章　+'+money(award):'这枚纪念章已收藏')+(next<0?'　·　海湾漫步已集齐':'')+'</p>'+
      '<div class="seals">'+stops.map(s=>'<span class="'+(save.stamps.includes(s.id)?'done':'')+'">'+s.name+'</span>').join('')+'</div>'+
      book.progress('journal')+
      row(btn('resume','继续散步'),p.id==='gulls'?btn('bird-start','重拍海鸥'):'',btn('stroll','全部地点'),next<0?btn('job-2','拍摄海风来信',true):btn('trail-'+next,'走去'+stops[next].name,true)))
  }

  return {
    clearNotice,startControls,stopControls,journal,progress:book.progress,
    capture,birdHUD,showBird,paceInfo,busy,paceResult,trialInfo,trialResult,
    specialMenu,activityHUD,stroll,stampResult
  }
}
