import {pairs} from '../domain/baybook.js'
import {makePostcard} from './postcard.js'

export function createAlbumPanels({session,ui,album}){
  const {model}=session
  const {$,open,header,row,btn,pad}=ui
  function capture(area,light){
    return makePostcard($('screen'),area,light)
  }
  function preview(area,light,captured){
   open('postcard',header('SHENZHEN BAY   /   '+light,area+' · 明信片')+
     '<img class="shot" alt="游戏内拍摄的湾区明信片" src="'+captured+'">'+
     '<a href="'+captured+'" download="鹏城余晖-'+area+'-'+light+'.jpg">保存明信片</a>'+
     row(btn('resume','继续取景'),btn('keep','收入影集',true)))
  }
  function gallery(){
   const indices=pairs(album.photos)
   const images=album.photos
   open('album',header('BAY ALBUM　/　'+images.length+' OF 12','我的影集')+
   '<p class="fine">'+(album.transient?'本次游玩暂存，请及时下载。':'此浏览器最多保留 12 张。选中照片可以下载或设为封面。')+'</p>'+
   (indices.length>=2?'<h2>展翅对照　/　'+indices.length+' 种天气</h2><div class="wing-pairs">'+indices.map(i=>'<button data-act="show-'+i+'"><img alt="展翅" src="'+album.photos[i].src+'">'+album.photos[i].title+'</button>').join('')+'</div><h2>全部明信片</h2>':'')+
   (images.length?'<div class="shelf">'+album.photos.map((p,i)=>'<button data-act="show-'+i+'"><img alt="'+p.title+'" src="'+p.src+'"><span>'+(i?'':'封面 · ')+p.title+'</span></button>').join('')+'</div>':'<p class="hint">完成「海风来信」，或把自由漫游中拍下的明信片收入影集。</p>')+
   row(btn('resume','返回'),!session.errand&&session.job===null&&!model.room?btn('job-2','去拍海风来信',true):''))
  }
  function photoView(i,confirm=false){
   const p=album.photos[i]
   if(!p)return gallery()
   open('album',header('BAY ALBUM　/　'+pad(i+1),p.title)+'<img class="shot" alt="'+p.title+'" src="'+p.src+'">'+
   '<a download="鹏城余晖-'+p.title+'.jpg" href="'+p.src+'">下载明信片</a>'+
   (confirm?row(btn('show-'+i,'取消'),btn('remove-'+i,'确认移出影集',true)):row(btn('album','影集'),btn('delete-'+i,'移出'),i?btn('cover-'+i,'设为封面',true):'')))
  }

  return {capture,preview,gallery,photoView}
}
