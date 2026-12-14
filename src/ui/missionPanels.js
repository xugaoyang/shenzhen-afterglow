import {jobs} from '../domain/game.js'
import {ranks} from '../domain/career.js'
import {subjects} from '../domain/coast.js'
import {makePostcard} from './postcard.js'

// All strings, canvas capture and viewport access for the five city missions.
// These views consume a completed run without changing the wallet or route.
export function createMissionPanels(ui){
  const {$,txt,icon,pad,money,btn,header,row,open,capturePostcard=makePostcard}=ui
  const viewport=ui.viewport||(()=>({width:innerWidth,height:innerHeight}))
  function chooseTrip(save,elapsed){
    function route(id,title,desc,perk,path){
      const best=save.records['3-'+id]
      return '<button class="trip" data-act="trip-'+id+'">'+
        '<svg viewBox="0 0 114 76"><path class="streets" d="M6 8H108M6 23H108M6 44H108M6 66H108M14 3V73M50 3V73M94 3V73"/>'+
        '<path class="trace" d="'+path+'"/><circle cx="14" cy="66" r="3"/><circle cx="94" cy="16" r="4"/></svg>'+
        '<span><strong>'+title+'</strong><small>'+desc+'</small><em>'+perk+'</em>'+
        (best?'<small>最佳 '+best.toFixed(1)+' 秒</small>':'')+'</span></button>'
    }
    open('trip','<header><div><small>海风 LIVE　 /　 春茧东门</small><h1>赶上今晚的安可</h1></div>'+
      '<b class="remaining">余 '+Math.ceil(jobs[3].time-elapsed)+' 秒</b></header>'+
      '<p>小夏把灯棒收进背包。“走海边快一点。要是时间够，能陪我走到检票口吗？”</p>'+
      '<div class="trips">'+route('coast','滨海直达','2 个弯 · 东门下车','用时 43 秒内可获 S','M14 66V44H94V16')+
      route('live','绕行护送','4 个弯 · 下车同行',save.escort?'用时 65 秒内可获 S':'首次护送额外 +¥400','M14 66V23H50V8H94V16')+'</div>'+
      '<p class="fine">选路期间计时暂停。平稳驾驶，照顾乘客的感受。</p>')
  }

  function report(run,elapsed,r,unlocks){
    const {id}=run,j=jobs[id]
    const metrics=['碰撞 '+run.crashes+' 次','咖啡剩余 '+Math.ceil(run.comfort)+'%','两张照片平均 '+r.points+' 分',
      (run.choice==='live'?'全程护送':'滨海直达')+' · 好感 '+Math.ceil(run.comfort)+'%','漂移 '+Math.floor(run.drift)+' 米']
    const target=['少碰撞，切弯前先减速','入弯前松油门，保留更多咖啡','试试左、右三分构图',
      run.choice==='coast'?'试试绕行护送，陪小夏走到东门':'尽量平稳地完成护送','手刹过弯，累计漂移 45 米']
    const tip=r.grade===3?(id===0||id===4?'再跑一次，挑战自己的最佳车影。':'已获最高评级，去探索下一段旅程。'):
      (j.time?'S 级目标 '+run.par+' 秒内 · ':'S 级目标 92 分 · ')+target[id]
    const mark=run.rescues?'使用脱困，本局不计纪录':r.newRecord?'个人最佳':r.best?'最佳 '+r.best.toFixed(1)+' 秒':''
    const awards=r.awards.map(([label,n])=>label+' +'+n).join('　')
    const shelf=id!==2?'':'<div class="shelf pair">'+run.pictures.map((p,i)=>
      '<button data-act="album"><img src="'+p.src+'" alt="'+p.title+'"><span>'+subjects[i].name+'　'+run.shots[i]+' 分 · 影集</span></button>'
    ).join('')+'</div>'
    return '<div class="report"><b>'+ranks[r.grade]+'</b><div><strong>'+j.title+' · '+r.points+' 分</strong>'+
      '<p>'+(j.time?elapsed.toFixed(1)+' 秒　':'')+metrics[id]+'</p><small>'+mark+'</small></div><span>+'+money(r.change)+'</span></div>'+
      '<p class="fine">'+(awards||'刷新纪录或提高评级可再获奖金。')+'</p>'+
      (unlocks.length?'<p class="new">解锁了 '+unlocks.join(' · ')+'</p>':'')+'<p>'+tip+'</p>'+shelf
  }

  function result(run,elapsed,reward,unlocks,reason){
    const index=run.id,success=!!reward
    open('result',header(success?'MISSION COMPLETE':'TRY AGAIN',success?'委托完成':'挑战未完成')+
      (success?report(run,elapsed,reward,unlocks):'<p>'+reason+'</p>')+
      row(success&&index<jobs.length-1?btn('job-'+(index+1),'下一项 · '+jobs[index+1].title,true):'',
        btn('job-'+index,'再来一次',!success),btn('jobs','全部任务'),btn('garage','车库'),btn('free','自由漫游')))
  }

  function showFrame(){
    $('snap').hidden=$('lens').hidden=false
    $('hud').classList.add('composing')
    txt('brake','向下');txt('gas','向上')
    $('swap').innerHTML=icon('cross')
    txt('notice','')
  }

  function capture(name,light){
    const src=capturePostcard($('screen'),name,light)
    $('flash').classList.add('on')
    setTimeout(()=>$('flash').classList.remove('on'),420)
    return src
  }

  function picture(stage,aim,src){
    const name=subjects[stage].name
    open('picture',header('海风来信   /   '+pad(stage+1)+'　'+aim.name,name+'  ·  '+aim.score+' 分')+
      '<img class="shot" alt="'+name+' 游戏实拍" src="'+src+'"><a href="'+src+'" download="深圳湾-'+name+'.jpg">保存明信片</a>'+
      row(btn('resume','重拍'),btn('accept','收入影集并继续',true)))
  }

  return {chooseTrip,result,showFrame,capture,picture,viewport}
}
