import {jobs} from '../domain/game.js'
import {completed,ranks} from '../domain/career.js'
import {wallet} from '../domain/neighborhood.js'

export function createMenus({session,street,bay,ui,building,placeDetails,title}){
  const {model}=session
  const {player,save}=model
  const {open,btn,row,header,pad,icon,money,isTouch}=ui
  function streets(){
   open('streets',header('FREE ROAM　 /　 STREET','街头互动')+
   '<div class="street-choices">'+
   '<button data-act="try-car"><span>'+icon('wheel')+'便利店抢车</span><b>鹏城便利　/　出租车</b><p>站在驾驶门旁，长按「抢车」。下车后可再开，召车会换回自己的车。</p></button>'+
   '<button data-act="try-duel"><span>'+icon('walk')+'海边对峙</span><b>深圳湾步道　/　一对一</b><p>面向路人，长按「对峙」。出拳、格挡或闪避，后退可以离开。</p></button></div>'+
   '<p class="fine">'+(isTouch()?'左手推摇杆移动，右手拖动画面转向。长按时松手可取消。':'长按 F 抢车，长按 G 对峙。J 出拳，K 格挡，空格闪避，Q 离开。')+'</p>'+
   row(btn('resume',model.showcase?'返回首页':'返回'),btn('roam','自由漫游',true)))
  }
  function menu(){
   const {run,job,errand}=session
   if(bay.active)return bay.specialMenu()
   if(street?.ride.busy||street?.duel.active){
     open('menu',header('STREET　 /　 PAUSED',street.ride.busy?'上车中':'街头对峙')+
      row(btn('resume','继续',true),btn('stop-street',street.ride.busy?'取消上车':'离开对峙'),btn('title','主界面')))
     return
   }
   if(model.showcase)return title()
   if(model.room){
     open('menu',header('SHENZHEN BAY',building(model.room.id).name)+'<p>'+placeDetails[model.room.id][1]+'</p>'+row(btn('resume','继续',true),btn('leave','回到街头'),btn('title','主界面')))
     return
   }
   if(run?.motion){
     open('menu',header('海风 LIVE','今晚的安可')+row(btn('resume','继续',true),btn('retry','重新挑战'),btn('free','自由漫游')))
     return
   }
   const active=jobs[job]||errand
   open('menu',header('SHENZHEN   /   AFTERGLOW　·　0.13.0','鹏城余晖')+
   '<p class="hint">'+(active?'<strong>'+active.title+'</strong>　'+(errand?.guide||active.brief):street.ride.vehicle?'正在驾驶临时车辆。召回自车、快速移动车辆或接单后会恢复自有车。':'靠近停稳的驾驶门或面向路人，长按可触发街头互动。')+'</p>'+
   row(btn('resume',icon('play')+'继续',true),btn('explore','街区'),btn('jobs','委托'),btn('map','地图'),btn('garage','车库'))+
   row(active?btn('retry','重新挑战'):'',active?btn('free','放弃挑战'):'',btn('recover',street.ride.vehicle?'召回自车':player.driving?'车辆脱困':'召车并上车'),btn('help','操作指南'),btn('title','主界面'))+
   row(!active?btn('streets','街头互动'):'',btn('album','我的影集'),!active?btn('journal','海湾手记'):'',!active&&save.rainStory==='unlocked'?btn('postcard',icon('view')+'拍明信片'):'')+
   '<p style="margin-top:18px">委托 '+completed(save)+' / 5　·　邂逅 '+save.streetCount+' 次　·　唱片 '+save.collected.length+' / 6　·　'+money(wallet(save))+'</p>')
  }
  function listJobs(){
   const {job}=session
   open('jobs',header('SHENZHEN BAY   /   '+completed(save)+' OF 05','城市委托')+
   '<div class="jobs">'+jobs.map((j,i)=>{
   const rank=save.grades[i],best=save.records[i]
   const rides=['coast','live'].filter(k=>save.records['3-'+k]).length
   const status=rank===undefined?money(j.reward):ranks[rank]+'  '+(i===3?rides+' / 2':Number.isFinite(best)?best.toFixed(1)+'s':'已完成')
   const target=i===3?' · 直达 ≤ '+j.par+' 秒 / 护送 ≤ 65 秒':j.time?' · ≤ '+j.par+' 秒'+(i===4?' · 漂移 ≥ 45 米':''):''
   return '<button data-act="job-'+i+'" class="job '+(job===i?'current':'')+'"><b>'+pad(i+1)+'</b><div>'+j.title+'　<small>'+j.type+(j.time?' · 限时 '+j.time+' 秒':'')+'</small><p>'+j.brief+'</p><em class="grade-rule">S 级 · 总分 ≥ 92'+target+'</em></div><span>'+status+'</span></button>'
   }).join('')+'</div><p class="fine">从路线起点出发。首次完成、提高评级和刷新用时可获得奖金。</p>'+row(btn('free','自由漫游'),btn('menu','返回菜单')))
  }
  function help(){
   open('help',header('CONTROLS','操作指南')+
   '<p>海湾手记里，沿海跟跑时向前推摇杆或按 W，跟在领跑员身后。海鸥展翅时点抓拍或按空格，按 Esc 可跳过。<br><br>自由漫游中，面向停稳的车靠近驾驶门，长按 F 抢车。面向普通行人长按 G 对峙。J 出拳、K 格挡、空格闪避、Q 离开。手机用摇杆移动，拖动画面转向，长按屏幕动作键开始。<br><br>电脑使用 WASD 或方向键移动。按住 S 刹车，停稳后继续按可倒车。空格手刹过弯，Shift 加速或奔跑，H 鸣笛。<br><br>按 E 与市民互动或进店，按 F 上下车或离开室内，V 切换第一或第三人称，拖动画面看向四周。按 M 查看地图，J 选任务，N 切换电台与音效，R 脱困或召车，Esc 暂停。<br><br>手机建议横屏。左手转向，右手控制油门与刹车，按住闪电加速。点小地图设置导航，点左上角查看街区或当前挑战。<br><br>摄影委托需要下车并走进光圈。拖动构图，居中或左右三分都可得高分。点拍摄或按 E，按 V 退出。确认的照片可在「我的影集」查看。<br><br>停车需在黄圈内停稳 0.6 秒。计时中脱困加 5 秒，不记录最快成绩。竞速和环线完成后可挑战自己的车影。</p>'+row(btn('menu','返回菜单'),btn('resume','继续',true)))
  }

  return {menu,listJobs,help,streets}
}
