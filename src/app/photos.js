import {district} from '../domain/game.js'
import {weatherNames} from '../domain/neighborhood.js'
import {createAlbumPanels} from '../ui/albumPanels.js'

export function createPhotos({session,world,ui,album}){
  const {model}=session
  const {player,save}=model
  const {capture,preview,gallery,photoView}=createAlbumPanels({session,ui,album})
  let captured=''
  function postcard(){
   if(session.job!==null||session.errand||model.room||model.showcase||save.rainStory!=='unlocked')return
   const area=district(player),light=weatherNames[model.weather]
   // Read the WebGL frame synchronously before the drawing buffer is cleared.
   model.postcard=true
   try{
     world.render(0,session.time,true)
     captured=capture(area,light)
   }finally{model.postcard=false}
   ui.feedback('camera')
   preview(area,light,captured)
  }

  function command(act){
    if(session.mode==='album'&&/^(show|delete|cover|remove)-\d+$/.test(act)){
      const [action,idx]=act.split('-'),i=Number(idx)
      if(!album.photos[i])return true
      if(action==='show'||action==='delete')photoView(i,action==='delete')
      else{
        if(action==='remove')album.remove(i)
        else album.cover(i)
        gallery()
      }
      return true
    }
    if(act==='postcard'){postcard();return true}
    if(act!=='keep'&&act!=='album')return false
    const page=session.mode
    if(act==='keep'&&page==='postcard'){
      album.add({src:captured,title:district(player)+' · '+weatherNames[model.weather]})
    }
    album.ready.then(()=>{if(page===session.mode)gallery()})
    return true
  }
  return {command}
}
