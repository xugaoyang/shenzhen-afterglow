import {jobs} from '../domain/game.js'
import {ranks} from '../domain/career.js'
import {subjects} from '../domain/coast.js'
import {makePostcard} from './postcard.js'

// Compare the raw time and distance, even if a rounded display value looks
// like a pass. The score and final grade always come from career.settle.
function gradeGoals(run,elapsed,points){
  const gap=n=>n<.1?'&lt;0.1':String(Math.round(n*10)/10)
  const goal=(title,miss)=>'<div class="'+(miss?'short':'met')+'">'+title+'<b>'+(miss||'✓ 达标')+'</b></div>'
  return '<div class="grade-goals"><strong>S 级</strong>'+
    goal('总分 ≥ 92',points<92?'还差 '+(92-points)+' 分':'')+
    (jobs[run.id].time?goal('用时 ≤ '+run.par+' 秒',elapsed>run.par?'超时 '+gap(elapsed-run.par)+' 秒':''):'')+
    (run.id===4?goal('漂移 ≥ 45 米',run.drift<45?'还差 '+gap(45-run.drift)+' 米':''):'')+'</div>'
}

function gradeTip(run,grade){
  const {id,choice,rescues,crashes,comfort,restored,shots}=run
  if(grade===3){
    if(id===3)return choice==='coast'?'下次试试绕行护送，陪小夏走到检票口。':'试试滨海直达，挑战 43 秒内送达。'
    return id===0||id===4?'再跑一次，挑战自己的最佳车影。':'已获最高评级，去探索下一段旅程。'
  }
  if(rescues)return '脱困扣了 '+rescues*12+' 分。下次试试先倒车，给车头留出转向空间。'
  if((id===0||id===4)&&crashes)return '碰撞扣了 '+crashes*10+' 分。入弯前松油门，等车头对准出口再加速。'
  if(id===2)return '下次拍'+subjects[shots[0]<=shots[1]?0:1].name+'时，试着把主体移到三分线上，确认得分后再收片。'
  if(id===4&&run.drift<45)return '在宽弯点按手刹，车尾滑出后回正方向。多段漂移可以累计。'
  if(id===3&&comfort<88)return restored>=12?'本次已恢复 12 点好感。下次入弯前减速，争取保住 88% 好感。':
    '争取保住 88% 好感。以 25–80 公里/时平稳直行，每 4 秒最多恢复 4 点好感。'
  if(id===1&&comfort<88)return '争取保留 88% 咖啡。提前松油门，低速入弯，避免急刹。'
  if(id===3)return choice==='live'?'停车时靠近下车点，下车后直接陪小夏走向检票口。':'提前对准东门停车点，进圈前减速，争取一次停稳。'
  if(id===1)return '直道提速，提前对准科技园门口的停车点，争取一次停稳。'
  return id===4?'漂移距离已达标，剩余弯道尽量走短线。':'第二道门左转，下一路口右转，出弯回正后加速。'
}

// All strings, canvas capture and viewport access for the five city missions.
// These views consume a completed run without changing the wallet or route.
export function createMissionPanels(ui){
  const {$,txt,icon,pad,money,btn,header,row,open,capturePostcard=makePostcard}=ui
  const viewport=ui.viewport||(()=>({width:innerWidth,height:innerHeight}))
  function chooseTrip(save,elapsed,grace=0){
    function route(id,title,desc,par,path){
      const best=save.records['3-'+id]
      return '<button class="trip" data-act="trip-'+id+'">'+
        '<svg viewBox="0 0 114 76"><path class="streets" d="M6 8H108M6 23H108M6 44H108M6 66H108M14 3V73M50 3V73M94 3V73"/>'+
        '<path class="trace" d="'+path+'"/><circle cx="14" cy="66" r="3"/><circle cx="94" cy="16" r="4"/></svg>'+
        '<span><strong>'+title+'</strong><small>'+desc+'</small><em>S 级 · ≤ '+par+' 秒<br>且总分 ≥ 92</em>'+
        (id==='live'&&!save.escort?'<small>首次护送额外 +¥400</small>':'')+
        (best?'<small>最佳 '+best.toFixed(1)+' 秒</small>':'')+'</span></button>'
    }
    open('trip','<header><div><small>海风 LIVE　 /　 春茧东门</small><h1>赶上今晚的安可</h1></div>'+
      '<b class="remaining">余 '+Math.ceil(jobs[3].time+grace-elapsed)+' 秒</b></header>'+
      '<p>小夏把灯棒收进背包。“走海边快一点。要是时间够，能陪我走到检票口吗？”</p>'+
      '<div class="trips">'+route('coast','滨海直达','2 个弯 · 东门下车',jobs[3].par,'M14 66V44H94V16')+
      route('live','绕行护送','4 个弯 · 下车同行',65,'M14 66V23H50V8H94V16')+'</div>'+
      '<p class="fine">选路时暂停计时。全程用时从起步算起，好感占总分的 66%。</p>')
  }

  function report(run,elapsed,r,unlocks){
    const {id}=run,j=jobs[id]
    const duration=elapsed>run.par&&elapsed-run.par<.05?'&gt;'+run.par:elapsed.toFixed(1)
    const metrics=['碰撞 '+run.crashes+' 次','咖啡剩余 '+Math.floor(run.comfort)+'%','两张照片平均 '+(run.shots[0]+run.shots[1])/2+' 分',
      (run.choice==='live'?'全程护送':'滨海直达')+' · 好感 '+Math.floor(run.comfort)+'%','漂移 '+Math.floor(run.drift*10)/10+' 米']
    const mark=run.rescues?'使用脱困，本局不计纪录':r.newRecord?'个人最佳':r.best?'最佳 '+r.best.toFixed(1)+' 秒':''
    const awards=r.awards.map(([label,n])=>label+' +'+n).join('　')
    return '<div class="report"><b>'+ranks[r.grade]+'</b><div><strong>'+j.title+' · '+r.points+' 分</strong>'+
      '<p>'+(j.time?duration+' 秒　':'')+metrics[id]+'</p><small>'+mark+'</small></div><span>+'+money(r.change)+'</span></div>'+
      gradeGoals(run,elapsed,r.points)+'<p class="grade-tip">'+gradeTip(run,r.grade)+'</p>'+
      '<p class="fine">'+(awards||'刷新纪录或提高评级可再获奖金。')+'</p>'+
      (unlocks.length?'<p class="new">解锁了 '+unlocks.join(' · ')+'</p>':'')
  }

  function result(run,elapsed,reward,unlocks,reason){
    const index=run.id,success=!!reward,route=index===3&&run.choice
    const next=success&&index<jobs.length-1,advance=next&&reward.grade===3
    const shelf=success&&index===2?'<div class="shelf pair">'+run.pictures.map((p,i)=>
      '<button data-act="album"><img src="'+p.src+'" alt="'+p.title+'"><span>'+subjects[i].name+'　'+run.shots[i]+' 分 · 影集</span></button>'
    ).join('')+'</div>':''
    open('result',header(success?'MISSION COMPLETE':'TRY AGAIN',success?'委托完成':'挑战未完成')+
      (success?report(run,elapsed,reward,unlocks):'<p>'+reason+'</p>')+
      row(route?btn('replay-'+route,'同线重跑',!advance):btn('job-'+index,'再来一次',!advance),
        route?btn('job-3','重选路线'):'',next?btn('job-'+(index+1),'下一项 · '+jobs[index+1].title,advance):'',
        btn('jobs','全部任务'),btn('garage','车库'),btn('free','自由漫游'))+shelf)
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
