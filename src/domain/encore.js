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
    const vehicle=prior?.tickets?.[key]?.vehicle
    tickets[key]={weather:'rain',vehicle:save.owned.includes(vehicle)?vehicle:0}
  }
  save.encore={endings,tickets}
}

export function earnTicket(save,key){
  if(!Object.hasOwn(routes,key)||save.encore.endings.includes(key))return 0
  save.encore.endings.push(key)
  save.encore.tickets[key]={weather:'rain',vehicle:save.vehicle}
  save.credits+=routes[key].fare
  return routes[key].fare
}

export function greeting(save){
  const seen=save.encore.endings
  if(seen.length===2)return '又是你！照片还在我钱包里，和那两张车票放在一起。'
  if(seen.includes('photo'))return '上次在海边拍的那张，我一直用作手机壁纸。'
  if(seen.includes('direct'))return '上次多亏你送得快，店里还剩最后一只热饭团。'
  return '散场以后还在下雨。要不要陪我去海边，把最后一首歌听完？'
}
