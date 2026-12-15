import {weatherNames,weatherOrder} from '../domain/neighborhood.js'
import {driveGoals,driveProgress} from '../domain/garage.js'
import {nextCar} from '../domain/baybook.js'

// Illustrations use simple ink shapes and the same bridge, hills and
// railings as the playable waterfront. All controls are native buttons.
function shoreline(){
 return `<svg class="tide-art" aria-hidden="true" viewBox="0 0 260 116" preserveAspectRatio="xMidYMid slice">
 <defs><linearGradient id="sunrise" x2="0" y2="100%"><stop stop-color="#72cbcf"/><stop offset=".7" stop-color="#ffba81"/><stop offset="1" stop-color="#ffc795"/></linearGradient></defs>
 <path fill="url(#sunrise)" d="M0 0h260v116H0z"/>
 <circle fill="#fff4bf" cx="155" cy="58" r="23"/>
 <path fill="#89758a" d="M0 65Q37 47 57 66T97 68Q113 61 131 68T184 67L225 57L260 70V93H0"/>
 <path fill="#327c89" d="M0 76H260V116H0z"/>
 <path stroke="#ffdc91" d="M121 78h54m-36 3h38m-50 3h30m-19 3h31m-30 4h11m5 0h19m-48 3h32"/>
 <g stroke="#fff1de" stroke-width="1"><path d="M-5 73H260M48 74l6-43 5 43m125 0 5-32 5 32M4 73l50-40 52 40m35 0 48-29 45 29M21 73l33-32 31 32m74 0 30-21 29 21M32 73l22-23 20 23M5 73v8m49-9v13m135-11v9m-77-11v8m120-8v8"/></g>
 <g fill="#153c54"><path d="M65 29Q83 24 100 37Q113 24 136 27Q113 30 100 46Q88 33 65 29M163 31Q174 27 183 34Q192 26 205 28Q191 31 183 39Q175 32 163 31M117 49Q125 45 132 51Q139 44 150 44Q138 48 132 55Z"/>
 <path d="M0 86l260 27v5H0Z"/></g>
 <path stroke="#153c54" stroke-width="3" d="M0 80l260 26M20 82v22m88-12v18m113-8v11"/></svg>`
}
const shoes=`<svg class="run-art" aria-hidden="true" viewBox="0 0 200 108" stroke="none">
 <path fill="#ffad82" d="M121 4h31l-33 23 22-8 28 43-40-34-62 58 14-53z" opacity=".32"/>
 <path stroke="#ffe3ba" stroke-width="1.8" d="M15 79h60M4 86h27m13-24h20M35 97h112"/>
 <g transform="rotate(-13 115 69)">
 <path fill="#f5f8d8" d="M61 42Q70 66 92 48L99 35L135 64Q145 68 161 71Q175 74 171 84Q135 94 100 84L57 80Q49 61 61 42"/>
 <path fill="#fa7154" d="M60 42L76 60L102 42L130 64L103 67L68 74L54 67Z"/>
 <path fill="#1a3746" d="M73 67l53-6-53 16-12-11zM56 77Q86 77 121 84T172 79L171 86Q141 94 105 87L58 83Z"/>
 <path stroke="#162f44" stroke-width="3.5" d="M102 44l6-4m0 9 6-4m0 9 6-4m0 9 6-4"/></g></svg>`

const rainRide=`<svg aria-hidden="true" viewBox="0 0 212 94" preserveAspectRatio="xMidYMid slice">
 <defs>
  <linearGradient id="night-bay" x2="0" y2="1"><stop stop-color="#24205d"/><stop offset=".56" stop-color="#dd6795"/><stop offset=".56" stop-color="#152455"/><stop offset="1" stop-color="#321738"/></linearGradient>
  <pattern id="night-rain" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M8 4l-5 11M27 14l-4 9M14 19l-3 7" stroke="#cef3ff" stroke-opacity=".33"/></pattern>
 </defs>
 <path fill="url(#night-bay)" d="M0 0h212v94H0z"/>
 <circle fill="#ffccaa" cx="53" cy="32" r="17"/>
 <path fill="#25234c" d="M0 50V27h11v14h5V8h7v20h3v15h12v-8h6v9h17V27h6v8h5v13h20Q95 21 102 5q7 16 10 38h6V25h9v12h19V16h12v33h9V8h6v19h17v8h15v-4h7v23H0Z"/>
 <path fill="#80fcff" d="M17 9h2v27h-2zm86 7 6 26h-2zm44 2h10v1h-10zm22-8h2v28h-2zM0 50h212v2H0z"/>
 <path fill="#ff7baf" d="M35 45h48v4H35zm85-17h2v14h-2zm54 19h20v2h-20z"/>
 <path stroke="#93fcff" stroke-width="2" d="M39 56 0 69m66-13L0 91m155-35 57 26m-83-24 20 36"/>
 <path fill="#7174ff" d="M0 52h85L0 62zm212 0h-68l68 12z"/>
 <path fill="#ff5275" opacity=".59" d="m77 70 18 1-9 23H51zm49-2 18-2 14 28h-26z"/>
 <path fill="#11152c" stroke="#f6acdb" d="m67 71 3-12 10-5 7-12 30-2 15 11 12 4 2 13-6 7-65 3z"/>
 <path fill="#54538f" d="m83 54 6-10 27-2 10 9z"/>
 <path stroke="#fe3f67" stroke-width="5" d="m71 61 21 1m29-2 22-2"/>
 <path stroke="#ffe0cd" stroke-width="2" d="m72 60 19 1m31-2 19-2m-42 8 15-1"/>
 <path fill="url(#night-rain)" d="M0 0h212v94H0z"/>
</svg>`

export function bayView({save,btn,header,row,carArt,icon}){
 function progress(action='stroll'){
   const c=nextCar(save)
   if(!c)return ''
   if(c.short&&save.stamps.length===3)action=save.streetCount?'jobs':'seaside'
   const label=c.short?'薄荷 S 还差 ¥'+c.short:'已攒够 ¥800 · 薄荷 S'
   return '<button class="mint-goal" data-act="'+(c.short?action:'trial-info')+'">'+carArt(1)+
      '<span><strong>'+label+'</strong><i><u style="width:'+c.fraction*100+'%"></u></i></span>'+
      '<b>'+(c.short?({stroll:'沿海散步',seaside:'海边寻音',jobs:'城市委托',journal:'海湾手记'}[action]):'免费试驾')+'</b>'+icon('arrow')+'</button>'
 }
 function lights(){
   return '<div class="wing-list">'+weatherOrder.map(w=>'<span class="'+(save.wingLights.includes(w)?'lit':'')+'">'+icon(w)+weatherNames[w]+'</span>').join('')+'</div>'
 }
 function journal(){
   const n=save.wingLights.length
   const tickets=save.encore?.endings?.length||0
   const finishes=driveGoals.filter((_,i)=>driveProgress(save,i).unlocked).length
   return header('SHENZHEN BAY　 /　 JOURNAL','海湾手记')+
    '<button class="encore-ticket" data-act="encore">'+rainRide+
    '<span><strong>散场以后</strong><small>雨夜接送 · '+(save.encore?.tickets?.photo?.special?'★ 星桥同框':'双结局')+'</small></span>'+
    '<b>'+tickets+' / 2 张车票</b>'+icon('arrow')+'</button>'+
    '<div class="book-grid"><button data-act="bird-start">'+shoreline()+'<span>海鸥抓拍 <b>'+n+' / 4</b></span><small>'+(n===4?'已集齐四种天气':n>=2?'四种天气展翅 · 晚霞紫':'两种天气展翅 · 海盐白')+'</small></button>'+
    '<button data-act="pace-info">'+shoes+'<span>沿海跟跑 <b>'+(save.paceBest?'最佳 '+save.paceBest:'30 秒')+'</b></span><small>'+(save.paceRush?'变速最佳 '+save.paceRush+' 分':save.paceBest?'变速挑战已开放':'首次完成 +¥120 · 85 分得车漆')+'</small></button></div>'+
    (nextCar(save)?progress():'<button class="mint-goal" data-act="garage">'+carArt(1,driveProgress(save,1).equipped?driveGoals[1].color:undefined)+'<span>薄荷 S 已入库</span><b>专属漆 '+finishes+' / 3</b>'+icon('arrow')+'</button>')+
    row(btn('seaside','海边寻音'),btn('stroll','海湾漫步 '+save.stamps.length+'/3'),btn('album','我的影集'))
 }
 return {journal,lights,progress}
}
