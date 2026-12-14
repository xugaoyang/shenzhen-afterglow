// Full JPEGs live outside the career save. A failed write never blocks a job
// or requires cookies to be enabled. Keep at most twelve local pictures.
export function photoAlbum(){
 const limit=12
 const valid=p=>p && typeof p.src==='string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.src)
   && typeof p.title==='string' && p.title.length<=32 && !/[<>&"']/.test(p.title)
 let photos=[],db,transient=false
 const ready=new Promise(resolve=>{
   try{
     const request=indexedDB.open('afterglow-album',1)
     request.onupgradeneeded=()=>request.result.createObjectStore('shelf')
     request.onerror=request.onblocked=()=>{transient=true;resolve()}
     request.onsuccess=()=>{
       if(transient){request.result.close();return}
       db=request.result
       const read=db.transaction('shelf').objectStore('shelf').get('photos')
       read.onsuccess=()=>{
         const prev=Array.isArray(read.result)?read.result.filter(valid):[]
         const changed=photos.length>0
         photos=(prev[0]?.pinned?[prev[0],...photos,...prev.slice(1)]:photos.concat(prev)).slice(0,limit)
         if(changed)write()
         resolve()
       }
       read.onerror=()=>{transient=true;resolve()}
     }
   }catch{transient=true;resolve()}
 })
 let loaded=false
 ready.then(()=>{loaded=true})
 function write(){
   if(!db||transient)return
   try{
     const tx=db.transaction('shelf','readwrite')
     tx.onabort=tx.onerror=()=>{transient=true}
     tx.objectStore('shelf').put(photos,'photos')
   }catch{transient=true}
 }
 function add(photo){
   if(!valid(photo))return
   const rest=photos.filter(p=>p.src!==photo.src)
   if(photos[0]?.src===photo.src)return
   const pos=rest[0]?.pinned?1:0
   rest.splice(pos,0,photo)
   photos=rest.slice(0,limit)
   if(loaded)write()
 }
 function cover(i){
   if(!loaded||!photos[i])return
   photos[0].pinned=false
   const [selected]=photos.splice(i,1)
   photos.unshift({...selected,pinned:true})
   write()
 }
 function remove(i){
   if(!loaded||!photos[i])return
   photos.splice(i,1);write()
 }
 return {ready,add,cover,remove,get photos(){return photos},get transient(){return transient}}
}
