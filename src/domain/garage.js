// An exclusive finish belongs to one owned vehicle. These marks are separate
// from career grades, lifetime paint thresholds and the spendable balance.
export const driveGoals=[
  {job:4,goal:45,unit:' 米',name:'荔枝红',color:0xd31a48,task:'单局漂移 45 米'},
  {job:1,goal:85,unit:'%',name:'燕麦拿铁',color:0xc89364,task:'送达时咖啡余量 ≥ 85%'},
  {job:3,goal:85,unit:'%',name:'深湾靛蓝',color:0x3956cc,task:'雨夜送达时好感 ≥ 85%'}
]

export function driveProgress(save,i=save.vehicle){
  const spec=driveGoals[i]
  const best=save.garage?.best?.[i]??0
  const encore=i===2&&save.garage?.encore===true
  const unlocked=save.owned.includes(i)&&(best>=spec.goal||encore)
  const equipped=unlocked&&save.garage?.equipped?.[i]===true
  return {best,encore,unlocked,equipped}
}

export function restoreGarage(save){
  const old=save.garage
  const best=driveGoals.map((spec,i)=>{
    const n=Array.isArray(old?.best)&&old.best[i]
    const max=spec.job===4?10000:100
    const valid=Number.isFinite(n)&&n>0&&n<=max&&Number.isInteger(spec.job===4?n*10:n)
    return save.owned.includes(i)&&valid?n:0
  })
  save.garage={best,encore:save.owned.includes(2)&&old?.encore===true}
  save.garage.equipped=driveGoals.map((_,i)=>driveProgress(save,i).unlocked&&
    Array.isArray(old?.equipped)&&old.equipped[i]===true&&!(i===save.vehicle&&save.paint))
  return save
}

function prize(save,wasUnlocked){
  return !wasUnlocked&&driveProgress(save).unlocked?'专属车漆「'+driveGoals[save.vehicle].name+'」':''
}

// Called only on successful settlement. Match the report's rounding so 85% on
// the result screen always earns the same reward. Never credit borrowed vehicles.
export function awardDrive(save,run,weather){
  const i=save.vehicle
  const spec=driveGoals[i]
  if(!save.owned.includes(i)||run.id!==spec.job||run.rescues||i===2&&weather!=='rain')return ''
  const value=run.id===4?Math.floor(run.drift*10)/10:Math.floor(run.comfort)
  const {best,unlocked}=driveProgress(save)
  if(!Number.isFinite(value)||value<=best)return ''
  save.garage.best[i]=value
  return prize(save,unlocked)
}

// A story ending qualifies without inventing a comfort record for the taxi job.
export function awardEncoreDrive(save){
  if(save.vehicle!==2||!save.owned.includes(2))return ''
  const {unlocked}=driveProgress(save)
  save.garage.encore=true
  return prize(save,unlocked)
}

export function equipFinish(save,useExclusive){
  if(useExclusive&&!driveProgress(save).unlocked)return false
  save.garage.equipped[save.vehicle]=useExclusive
  if(useExclusive)save.paint=0
  return true
}
