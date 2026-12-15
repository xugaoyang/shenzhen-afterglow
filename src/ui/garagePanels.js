import {fleet,wallet} from '../domain/neighborhood.js'
import {driveGoals,driveProgress} from '../domain/garage.js'
import {jobs,paints} from '../domain/game.js'
import {stars,kits,kitReady,paintLock} from '../domain/career.js'

export function createGaragePanels({session,street,ui}){
  const {model}=session
  const {save}=model
  const {open,header,btn,row,carArt,money}=ui
  function card(v,i){
    const active=save.vehicle===i
    const {unlocked,equipped}=driveProgress(save,i)
    const color=equipped?driveGoals[i].color:active&&save.paint?paints[save.paint][1]:v.color
    const action=active?'驾驶中':save.owned.includes(i)?'换车':money(v.cost)
    return '<button class="'+(active?'selected':'')+'" data-act="auto-'+i+'">'+carArt(i,color)+
      v.name+'<small>'+v.detail+'</small><i>'+action+(unlocked?' · ★':'')+'</i></button>'
  }
  function challenge(){
    const i=save.vehicle,spec=driveGoals[i]
    const {best,unlocked,equipped,encore}=driveProgress(save)
    const ready=session.job===null&&!session.errand&&!model.room
    const extra=i!==2?'':encore?' · 已完成《散场以后》':'。也可开这辆车完成《散场以后》'
    const story=ready&&i===2&&!unlocked?btn('encore','去《散场以后》'):''
    const start=i===2?'切至雨夜出发':unlocked?'再挑战':'开始挑战'
    const coat='<button class="primary" data-act="drive-coat" aria-pressed="'+equipped+'">'+(equipped?'恢复原厂色':'装备专属漆')+'</button>'
    const launch=ready?btn('drive-challenge',start,!unlocked):'<span>'+(model.room?'出门后可挑战':'当前任务结束后可挑战')+'</span>'
    return '<section class="drive-goal" style="--finish:#'+spec.color.toString(16)+'">'+
      '<div><strong><i></i>'+spec.name+'<em>'+(equipped?'已装备':unlocked?'已解锁':'专属漆挑战')+'</em></strong>'+
      '<p>'+jobs[spec.job].title+' · '+spec.task+'</p>'+
      '<div class="drive-best"><span>最佳 '+best+spec.unit+'</span><b><u style="width:'+Math.min(100,best/spec.goal*100)+'%"></u></b>'+
      '<span>目标 '+spec.goal+spec.unit+'</span></div>'+
      '<small>全程不使用脱困，完成委托才计分'+extra+'</small></div>'+
      '<div class="drive-actions">'+(unlocked?coat:'')+launch+story+'</div></section>'
  }
  function garage(){
   if(street.ride.vehicle){
    open('garage',header('BAY MOTORS','正在使用临时车辆')+
      '<p>临时车辆不能入库或改装。归还后可选择自有车辆、改色和调整操控。</p>'+
      row(btn('resume','继续使用'),btn('return-garage','归还并打开车库',true)))
    return
   }
   const {equipped}=driveProgress(save)
   open('garage',header('GARAGE   /   余额 '+money(wallet(save)),'湾区车坊')+
   '<div class="cars">'+fleet.map(card).join('')+'</div>'+challenge()+
   '<p class="drive-stats">累计收入 '+money(save.credits)+' · A 级及以上 '+stars(save)+' 项 · 唱片 '+save.collected.length+' / 6</p>'+
   '<h2>驾驶调校</h2><div class="tuning">'+kits.map(([name,desc],i)=>{
   const lock=!kitReady(save,i)
   return '<button class="'+(save.kit===i?'selected':'')+'" data-act="kit-'+i+'" '+(lock?'disabled':'')+'>'+name+'<small>'+(lock?(i===1?'完成任意委托':'两项达到 A 级'):desc)+'</small></button>'
   }).join('')+'</div><h2>车身涂装</h2><div class="paints">'+paints.map(([name,color],i)=>{
   const lock=paintLock(save,i)
   if(!i){name="原厂色";color=fleet[save.vehicle].color}
   return '<button class="'+(!equipped&&save.paint===i?'selected':'')+'" data-act="paint-'+i+'" '+(lock?'disabled':'')+'><i class="swatch" style="background:#'+color.toString(16).padStart(6,'0')+'"></i>'+name+(lock?'<small>'+lock+'</small>':'')+'</button>'
   }).join('')+'</div>'+row(btn('menu','返回菜单'),btn('resume',model.room?'回到车坊':model.showcase?'主界面':'返回街头',true)))
  }
  function purchase(i){
    const {job}=session,v=fleet[i]
     const lack=v.cost-wallet(save)
     open('purchase',header('BAY MOTORS  /  '+money(wallet(save)),v.name+' · '+v.type)+
     '<p>'+v.detail+'。专属漆按车保存，普通涂装在换车时恢复原厂色。</p><div class="money">'+money(v.cost)+'</div>'+
     '<p>专属漆「'+driveGoals[i].name+'」 · '+driveGoals[i].task+(i===2?'，或完成《散场以后》':'')+'</p>'+
     (lack>0?'<p>还差 '+money(lack)+'。完成委托或去鹏城便利做兼职赚取奖金。</p>':'<p>使用游戏余额购入并立即换车？</p>')+
     row(btn('garage','返回车库'),i===1&&job===null&&!model.room?btn('trial-info','免费试驾'):'',lack>0?(model.room?btn('leave','回到街头',true):btn('visit-shop','去便利店',true)):btn('buy-'+i,'确认购入',true)))
  }
  return {garage,purchase}
}
