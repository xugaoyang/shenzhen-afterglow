import {weatherNames,weatherOrder} from '../domain/neighborhood.js'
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
   return header('SHENZHEN BAY　 /　 08','海湾手记')+
    '<div class="book-grid"><button data-act="bird-start">'+shoreline()+'<span>海鸥抓拍 <b>'+n+' / 4</b></span><small>'+(n===4?'已集齐四种天气':n>=2?'四种天气展翅 · 晚霞紫':'两种天气展翅 · 海盐白')+'</small></button>'+
    '<button data-act="pace-info">'+shoes+'<span>沿海跟跑 <b>'+(save.paceBest?'最佳 '+save.paceBest:'30 秒')+'</b></span><small>'+(save.paceRush?'变速最佳 '+save.paceRush+' 分':save.paceBest?'变速挑战已开放':'首次完成 +¥120 · 85 分得车漆')+'</small></button></div>'+
    (nextCar(save)?progress():'<button class="mint-goal" data-act="garage">'+carArt(1)+'<span>薄荷 S 已入库</span><b>查看车漆</b>'+icon('arrow')+'</button>')+
    row(btn('seaside','海边寻音'),btn('stroll','海湾漫步 '+save.stamps.length+'/3'),btn('album','我的影集'))
 }
 return {journal,lights,progress}
}
