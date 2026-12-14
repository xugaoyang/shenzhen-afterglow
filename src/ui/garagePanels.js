import {fleet,wallet} from '../domain/neighborhood.js'
import {paints} from '../domain/game.js'
import {stars,kits,kitReady,paintLock} from '../domain/career.js'

export function createGaragePanels({session,street,ui}){
  const {model}=session
  const {save}=model
  const {open,header,btn,row,carArt,money}=ui
  function garage(){
   if(street.ride.vehicle){
    open('garage',header('BAY MOTORS','正在使用临时车辆')+
      '<p>临时车辆不能入库或改装。归还后可选择自有车辆、改色和调整操控。</p>'+
      row(btn('resume','继续使用'),btn('return-garage','归还并打开车库',true)))
    return
   }
   open('garage',header('GARAGE   /   余额 '+money(wallet(save)),'湾区车坊')+
   '<div class="cars">'+fleet.map((v,i)=>'<button class="'+(save.vehicle===i?'selected':'')+'" data-act="auto-'+i+'">'+carArt(i)+v.name+'<small>'+v.detail+'</small><i>'+(save.vehicle===i?'驾驶中':save.owned.includes(i)?'换车':money(v.cost))+'</i></button>').join('')+'</div>'+
   '<p>累计收入 '+money(save.credits)+'　·　A 级及以上 '+stars(save)+' 项　·　唱片 '+save.collected.length+' / 6</p>'+
   '<h2>驾驶调校</h2><div class="tuning">'+kits.map(([name,desc],i)=>{
   const lock=!kitReady(save,i)
   return '<button class="'+(save.kit===i?'selected':'')+'" data-act="kit-'+i+'" '+(lock?'disabled':'')+'>'+name+'<small>'+(lock?(i===1?'完成任意委托':'两项达到 A 级'):desc)+'</small></button>'
   }).join('')+'</div><h2>车身涂装</h2><div class="paints">'+paints.map(([name,color],i)=>{
   const lock=paintLock(save,i)
   if(!i){name="原厂色";color=fleet[save.vehicle].color}
   return '<button class="'+(save.paint===i?'selected':'')+'" data-act="paint-'+i+'" '+(lock?'disabled':'')+'><i class="swatch" style="background:#'+color.toString(16).padStart(6,'0')+'"></i>'+name+(lock?'<small>'+lock+'</small>':'')+'</button>'
   }).join('')+'</div>'+row(btn('menu','返回菜单'),btn('resume',model.room?'回到车坊':model.showcase?'主界面':'返回街头',true)))
  }
  function purchase(i){
    const {job}=session,v=fleet[i]
     const lack=v.cost-wallet(save)
     open('purchase',header('BAY MOTORS  /  '+money(wallet(save)),v.name+' · '+v.type)+
     '<p>'+v.detail+'。切换车型时恢复原厂色，已解锁的涂装都能继续使用。</p><div class="money">'+money(v.cost)+'</div>'+
     (lack>0?'<p>还差 '+money(lack)+'。完成委托或去鹏城便利做兼职赚取奖金。</p>':'<p>使用游戏余额购入并立即换车？</p>')+
     row(btn('garage','返回车库'),i===1&&job===null&&!model.room?btn('trial-info','免费试驾'):'',lack>0?(model.room?btn('leave','回到街头',true):btn('visit-shop','去便利店',true)):btn('buy-'+i,'确认购入',true)))
  }
  return {garage,purchase}
}
