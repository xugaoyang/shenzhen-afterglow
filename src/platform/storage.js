// Keep the wire format and key independent of application state and UI revisions.
export const saveKey='afterglow-v1'

export function profileStorage(getStorage=()=>globalThis.localStorage){
  function load(){
    try{return JSON.parse(getStorage().getItem(saveKey)||'{}')}
    catch{return {}}
  }
  function write(profile){
    try{getStorage().setItem(saveKey,JSON.stringify(profile));return true}
    catch{return false}
  }
  return {load,write}
}
