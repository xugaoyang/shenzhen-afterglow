import test from 'node:test'
import assert from 'node:assert/strict'
import {restoreProfile} from '../src/domain/profile.js'
import {begin} from '../src/domain/career.js'
import {switchVehicle,wallet} from '../src/domain/neighborhood.js'
import {awardDrive,awardEncoreDrive,driveGoals,driveProgress,equipFinish} from '../src/domain/garage.js'
import {createMissions} from '../src/app/missions.js'
import {createSession,resetActivities} from '../src/app/session.js'
import {createGarage} from '../src/app/garage.js'
import {createInterface} from '../src/ui/interface.js'
import {bayView} from '../src/ui/bookView.js'

const career={season:2,credits:3500,spent:2800,owned:[0,1,2]}
const reload=s=>restoreProfile(JSON.parse(JSON.stringify(s)))

test('Existing paint and wallet survive migration. Invalid marks cannot equip a finish',()=>{
  const s=restoreProfile({...career,owned:[0,1],vehicle:1,paint:2,garage:{
    best:[-1,85,101,56],equipped:[true,true,true],encore:true}})
  assert.deepEqual(s.garage,{best:[0,85,0],equipped:[false,false,false],encore:false})
  assert.equal(s.paint,2)
  assert.equal(wallet(s),700)
  assert.deepEqual(reload(s),s)
  for(const garage of [null,'garage',{best:[Infinity,'95',102],equipped:[true,true,true]}]){
    assert.deepEqual(restoreProfile({...career,garage}).garage,restoreProfile(career).garage)
  }
})

test('GT counts drift in one completed ring run. A rescue or other job never upgrades the mark',()=>{
  const s=restoreProfile(career)
  assert.equal(equipFinish(s,true),false)
  const run=begin(4)
  run.drift=44.99
  assert.equal(awardDrive(s,run),'')
  assert.equal(driveProgress(reload(s)).best,44.9)
  assert.equal(awardDrive(s,{...run,drift:19}),'')
  assert.equal(awardDrive(s,{...run,drift:60,rescues:1}),'')
  assert.equal(awardDrive(s,{...run,id:0,drift:90}),'')
  assert.equal(driveProgress(reload(s)).best,44.9)
  assert.match(awardDrive(s,{...run,drift:45}),/荔枝红/)
  assert.equal(awardDrive(s,{...run,drift:66}),'')
  assert.equal(driveProgress(s).best,66)
  assert.equal(wallet(s),700)
})

test('Mint delivery and wet-weather taxi use the displayed quality. Exclusive finishes stay with each car',()=>{
  const s=restoreProfile({...career,vehicle:1,paint:2})
  assert.equal(awardDrive(s,begin(3),'rain'),'')
  assert.equal(awardDrive(s,{...begin(1),comfort:84.9}),'')
  assert.match(awardDrive(s,{...begin(1),comfort:85}),/燕麦拿铁/)
  assert.equal(s.paint,2)
  assert.ok(equipFinish(s,true))
  assert.equal(s.paint,0)
  switchVehicle(s,2)
  assert.equal(driveProgress(s).equipped,false)
  assert.equal(awardDrive(s,begin(3),'night'),'')
  assert.equal(driveProgress(s).best,0)
  assert.match(awardDrive(s,{...begin(3),comfort:85},'rain'),/深湾靛蓝/)
  assert.equal(awardEncoreDrive(s),'')
  switchVehicle(s,1)
  assert.equal(driveProgress(reload(s)).equipped,true)
  assert.equal(wallet(s),700)
})

test('The X story unlock is repeat-safe and does not fabricate a taxi score or a fare',()=>{
  const s=restoreProfile(career)
  assert.equal(awardEncoreDrive(s),'')
  switchVehicle(s,2)
  assert.match(awardEncoreDrive(s),/深湾靛蓝/)
  assert.equal(awardEncoreDrive(reload(s)),'')
  assert.equal(driveProgress(s).best,0)
  assert.equal(wallet(s),700)
  assert.deepEqual(s.records,{})
})

test('Garage previews the equipped paint, keeps ordinary paint controls and launches the right task',()=>{
  const session=createSession({...career,vehicle:1,garage:{best:[0,90,0]}})
  const {save}=session.model
  const street={ride:{vehicle:null}}
  const noop=()=>{}
  let html,color
  const started=[]
  const ui={...createInterface({session}),feedback:noop,txt:noop,
    open:(mode,content)=>{session.mode=mode;html=content}}
  const {command}=createGarage({session,street,ui,world:{paint:n=>color=n},
    actions:{store:noop,updateQuest:noop,setWeather:w=>save.weather=w,startJob:i=>started.push(i)}})
  command('garage')
  command('drive-coat')
  assert.equal(color,driveGoals[1].color)
  assert.ok(html.includes('#'+color.toString(16)))
  assert.match(html,/已装备/)
  command('paint-0')
  assert.equal(color,undefined)
  assert.equal(driveProgress(save).equipped,false)
  for(const i of [1,0,2]){
    command('auto-'+i)
    command('drive-challenge')
  }
  assert.equal(save.weather,'rain')
  session.job=1
  command('drive-challenge')
  session.job=null
  street.ride.vehicle={}
  command('drive-challenge')
  assert.deepEqual(started,[1,4,3])
  const {journal}=bayView({...ui,save})
  assert.match(journal(),/data-act="encore"/)
  assert.match(journal(),/0 \/ 2 张车票/)
  save.encore.endings.push('direct')
  assert.match(journal(),/1 \/ 2 张车票/)
})

test('Only a successful delivery writes the finish to storage and presents it in the mission report',()=>{
  const session=createSession({...career,vehicle:1})
  const {model}=session
  let report,saved
  const noop=()=>{}
  const ui={...createInterface({session}),notify:noop,txt:noop,feedback:noop,open:(_,html)=>report=html}
  const actions={resume:noop,clearActivity:()=>resetActivities(session),teleport:noop,syncPlayer:noop,exitFrame:noop,updateQuest:noop,
    store:()=>saved=reload(model.save)}
  const missions=createMissions({session,ui,actions,world:{reserveSpawn:noop}})
  missions.startJob(1)
  session.started=true
  missions.mission(.1,100)
  assert.equal(saved,undefined)
  assert.doesNotMatch(report,/燕麦拿铁/)
  missions.startJob(1)
  session.started=true
  for(const point of session.run.points){
    Object.assign(model.player,point)
    missions.mission(.7)
  }
  assert.match(report,/燕麦拿铁/)
  assert.equal(driveProgress(saved).best,100)
  assert.equal(driveProgress(saved).equipped,false)
})
