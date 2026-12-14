import {playKiosk} from './kiosk.js'
import {talkPanel} from './talk.js'
import {places} from '../domain/places.js'
import {fleet,wallet} from '../domain/neighborhood.js'

export const placeDetails={
  shop:['三轮收银兼职','走到收银台，记住顾客的购物清单，按顺序选货。每班最多赚 ¥360。','开始收银','收银台'],
  garage:['换车与改色','走到工位，用街头委托或兼职赚的奖金购车，也可以调整操控和车漆。','打开车库','车坊工位'],
  home:['休息与回顾','走到沙发休息，选择下一次出门的天气，查看探索进度。','坐下休息','沙发']
}

export function createExplorationPanels({header,icon,btn,row,money,open,$},kiosk=playKiosk){
  function shop(cashOut){
    open('kiosk','')
    kiosk($('panel'),cashOut)
  }

  function handover(){
    $('hud').hidden=true
    $('returnCase').hidden=false
  }

  function chat(candidate){
    open('chat',talkPanel(candidate))
  }

  function explore(save,candidate,roaming){
    const p=candidate.npc
    // All v0.3 players who finished an encounter have already met the runner.
    const sideStory=roaming&&save.streetCount>0&&save.rainStory!=='unlocked'
    const links=roaming?
      '<button class="walklink" data-act="journal">'+icon('walk')+'海湾手记 <small>漫步 · 跟跑 · 抓拍</small><b>'+save.stamps.length+' / 3</b>'+icon('arrow')+'</button>'+
      '<button class="walklink streetlink" data-act="streets">'+icon('street')+'街头互动 <small>抢车 · 海边对峙</small><b>'+icon('arrow')+'</b></button>':''
    open('explore',header('SHENZHEN  /  '+save.visits.length+' OF 03','街区地图')+
      '<button class="contact" data-act="visit-npc">'+icon('talk')+'<span><b>'+candidate.title+'</b><p>'+p.area+' · '+p.name+'　+'+money(candidate.reward)+'</p></span>'+icon('arrow')+'</button>'+
      links+
      '<div class="places">'+places.map(o=>'<button data-act="visit-'+o.id+'">'+icon(o.id)+o.name+'<small>'+placeDetails[o.id][0]+'</small></button>').join('')+'</div>'+
      '<p class="fine">选个地点，自己导航或快速前往。停稳后点互动按钮，也可按 E。</p>'+
      row(btn('map','导航地图'),btn('jobs','城市委托'),btn('garage','我的车库'),btn('album','我的影集'))+
      (sideStory?row(btn('invitation','阿泽的邀请 · 雨前最后一单')):''))
  }

  function invitation(){
    open('invitation',header('阿泽  /  鹏城便利','雨前最后一单')+
      '<p class="hint">“对街那家便利店是我姐开的。要下雨了，店里忙不过来，能去搭把手吗？”</p>'+
      '<p>到收银台配对至少一单，再领工资。店员会送你一张深圳湾明信片，照片由你来拍。</p>'+
      row(btn('resume','继续散步'),btn('walk-shop','沿街导航'),btn('help-shop','快速到店门口',true)))
  }

  function rewardCard(amount,tip){
    open('reward',header('雨前最后一单　/　+'+money(amount),'解锁湾区明信片')+
      '<p class="hint">“谢谢你帮忙！我弟刚跑到桥边，说雨里的湾区灯火，拍下来特别好看。”</p>'+
      '<p>自由漫游中调好视角，打开暂停菜单，选择「拍明信片」。也可以留在店里，稍后再去。</p>'+
      (tip?row(btn('vinyl','薄荷 S 还差 '+money(tip.short)+' · 去找'+tip.point.name+'  +¥200')):'')+
      row(btn('resume','留在店里'),btn('bay-rain','快速前往 · 雨夜海湾',true)))
  }

  function visit(p,candidate,distance,roaming){
    const npc=p.id==='npc'
    open('visit',header(npc?p.area+'  /  '+p.name:'SHENZHEN BAY  /  '+Math.round(distance)+' m',npc?candidate.title:p.name)+
      '<p class="hint">'+(npc?candidate.brief:placeDetails[p.id][1])+'</p>'+
      (roaming?'':'<p class="fine">前往这里会结束当前挑战。</p>')+
      row(btn('explore','返回街区'),btn('go-'+p.id,'导航前往'),btn('jump-'+p.id,'快速前往',true)))
  }

  function rest(save,weatherButtons){
    open('home',header('SHENZHEN BAY  /  '+fleet[save.vehicle].name,'深圳湾公寓')+
      '<p>到访 '+save.visits.length+' / 3 处　·　完成 '+save.streetCount+' 次邂逅　·　收集 '+save.collected.length+' / 6 张唱片</p>'+
      '<h2>休息到什么时候？</h2>'+weatherButtons+'<p class="fine">选好时段后就可以出门了。雨夜行车记得提前减速。</p>'+row(btn('resume','起身'),btn('leave','出门',true)))
  }

  function result(save,t,receipt,candidate,progress){
    const {fail,reward,bonus}=receipt
    const thanks=['“还好有你，跑步又有音乐了！”','“相机收到了，辛苦啦！”','“好车手，下回再来试车！”']
    const next=btn('visit-npc',fail?'再次挑战':'下一站 · '+candidate.title,true)
    const back=btn('resume','回到街头')
    open('streetresult',header('街头邂逅  /  '+t.title,fail||thanks[t.index])+
      (fail?'<p>'+t.guide+'</p>':'<div class="money">+'+money(reward)+'</div><p>用时 '+t.clock.toFixed(1)+' 秒'+(bonus?'　·　含漂移奖励 ¥150':'')+'　·　余额 '+money(wallet(save))+'</p>')+
      progress+
      (!fail&&t.index===0&&save.rainStory!=='unlocked'?
        row(back,btn('visit-npc','下一站 · '+candidate.title),btn('invitation','雨前最后一单',true)):
        row(back,btn('garage','车库'),next)))
  }

  return {chat,shop,handover,explore,invitation,rewardCard,visit,rest,result}
}
