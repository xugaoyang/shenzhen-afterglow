// The passenger's memories live in the career. Route photos stay in the
// existing album and are never required to load an old profile.
export const routes={
  direct:{name:'末班灯火',via:'滨海直达',fare:300},
  photo:{name:'海风合影',via:'海鸥栈道',fare:450}
}

export function restoreEncore(save){
  const prior=save.encore
  const endings=Object.keys(routes).filter(k=>Array.isArray(prior?.endings)&&prior.endings.includes(k))
  const tickets={}
  for(const key of endings){
    const ticket=prior.tickets?.[key]
    const vehicle=ticket?.vehicle
    tickets[key]={weather:'rain',vehicle:save.owned.includes(vehicle)?vehicle:0}
    if(key==='photo'&&ticket?.special===true)tickets[key].special=true
  }
  save.encore={endings,tickets}
}

export function earnTicket(save,key,special=false){
  if(!Object.hasOwn(routes,key))return 0
  const {endings,tickets}=save.encore
  const first=!endings.includes(key)
  if(first){
    endings.push(key)
    tickets[key]={weather:'rain',vehicle:save.vehicle}
    save.credits+=routes[key].fare
  }
  // A retake can upgrade the keepsake but never replaces the first car,
  // pays a second fare or downgrades a special ticket to a regular one.
  if(key==='photo'&&special===true)tickets[key].special=true
  return first?routes[key].fare:0
}

export function greeting(save){
  const seen=save.encore.endings
  if(seen.length===2)return '又是你！照片还在我钱包里，和那两张车票放在一起。'
  if(seen.includes('photo'))return '上次在海边拍的那张，我一直用作手机壁纸。'
  if(seen.includes('direct'))return '上次多亏你送得快，店里还剩最后一只热饭团。'
  return '散场以后还在下雨。要不要陪我去海边，把最后一首歌听完？'
}
