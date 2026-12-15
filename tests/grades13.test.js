import test from 'node:test'
import assert from 'node:assert/strict'
import {begin,chooseRoute,loadCareer,settle} from '../src/domain/career.js'
import {createInterface} from '../src/ui/interface.js'
import {createMenus} from '../src/ui/menus.js'
import {createMissionPanels} from '../src/ui/missionPanels.js'

function panels(){
  const save=loadCareer(),session={model:{save}}
  let html
  const ui={...createInterface({session}),open:(_,view)=>html=view}
  const views=createMissionPanels(ui)
  return {
    jobs(){createMenus({session,ui}).listJobs();return html},
    trip(grace){views.chooseTrip(save,6,grace);return html},
    result(run,elapsed,reason=''){
      const reward=reason?null:settle(save,run,elapsed)
      views.result(run,elapsed,reward,[],reason)
      return html
    }
  }
}

test('All five contracts state the score gate and the two rides state the actual par even before the first escort',()=>{
  const panel=panels(),jobs=panel.jobs(),trip=panel.trip()
  assert.match(trip,/余 94 秒/)
  assert.match(panel.trip(1.5),/余 96 秒/)
  assert.equal(jobs.match(/总分 ≥ 92/g).length,5)
  for(const id of [0,1,4])assert.ok(jobs.includes('≤ '+begin(id).par+' 秒'))
  assert.match(jobs,/漂移 ≥ 45 米/)
  for(const route of ['coast','live']){
    const run=begin(3)
    chooseRoute(run,route)
    assert.ok(jobs.includes('≤ '+run.par+' 秒'))
    const card=trip.split('data-act="trip-'+route+'"')[1].split('</button>')[0]
    assert.ok(card.includes('≤ '+run.par+' 秒'))
    assert.match(card,/且总分 ≥ 92/)
    const result=panel.result(run,run.par)
    assert.match(result,/class="report"><b>S/)
    assert.ok(result.includes('data-act="replay-'+route+'"'))
  }
  assert.match(trip,/首次护送额外/)
  assert.doesNotMatch(panel.trip(),/首次护送额外/)
})

test('An on-time ride with 80 comfort earns 87, shows the five-point gap and offers a direct retry',()=>{
  const run=begin(3),panel=panels()
  chooseRoute(run,'coast')
  run.comfort=80
  const html=panel.result(run,42)
  assert.match(html,/class="report"><b>A.*87 分/)
  assert.match(html,/还差 5 分/)
  assert.match(html,/用时 ≤ 43 秒<b>✓ 达标/)
  assert.match(html,/88% 好感.*平稳直行/)
  assert.match(html,/data-act="replay-coast" class="primary"/)
  assert.match(html,/data-act="job-3"/)
  const failed=panel.result(run,100,'已超时')
  assert.match(failed,/已超时.*replay-coast/)
  assert.doesNotMatch(failed,/grade-goals/)
})

test('A near miss of either hard limit is shown even when the rounded score is 100',()=>{
  const run=begin(4),panel=panels()
  run.drift=44.999
  const html=panel.result(run,72.001)
  assert.match(html,/class="report"><b>A.*100 分/)
  assert.match(html,/超时 &lt;0.1 秒/)
  assert.match(html,/还差 &lt;0.1 米/)
  assert.match(html,/多段漂移可以累计/)
  run.drift=45
  assert.doesNotMatch(panel.result(run,72),/class="short"/)
})

test('Advice reflects the actual deduction, spilled coffee or the lower-scoring photo',()=>{
  const panel=panels(),race=begin(0),coffee=begin(1),photo=begin(2)
  race.crashes=1
  assert.match(panel.result(race,23),/还差 2 分.*碰撞扣了 10 分/)
  race.rescues=1
  assert.match(panel.result(race,23),/脱困扣了 12 分/)
  coffee.comfort=70
  assert.match(panel.result(coffee,45),/88% 咖啡/)
  photo.pictures=[]
  photo.shots=[100,81]
  const html=panel.result(photo,140)
  assert.match(html,/两张照片平均 90.5 分.*还差 1 分.*深圳湾大桥/)
  assert.doesNotMatch(html,/用时 ≤/)
})
