import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createSession} from '../src/app/session.js'
import {restoreProfile} from '../src/domain/profile.js'
import {earnTicket} from '../src/domain/encore.js'
import {createInterface} from '../src/ui/interface.js'
import {createEncorePanels} from '../src/ui/encorePanels.js'
import {bayView} from '../src/ui/bookView.js'

function menu(initial={}){
  const session=createSession(initial)
  const {save}=session.model
  let html
  const ui={...createInterface({session}),open:(_,body)=>html=body}
  const panels=createEncorePanels(ui,save)
  const book=bayView({...ui,save})
  return {
    save,panels,book,
    markup:()=>html,
    settle:(route,special=false)=>{
      const amount=earnTicket(save,route,special)
      panels.result(route,amount,'',route==='photo')
      return html
    }
  }
}

test('Photographing the bridge can upgrade an existing ticket without a second fare or a change of car',()=>{
  const save=restoreProfile({owned:[0,1]})
  assert.equal(earnTicket(save,'photo'),450)
  save.vehicle=1
  assert.equal(earnTicket(save,'photo',true),0)
  assert.equal(earnTicket(save,'photo',true),0)
  assert.equal(earnTicket(save,'photo',false),0)
  assert.equal(earnTicket(save,'direct',true),300)
  assert.equal(save.credits,750)
  assert.deepEqual(restoreProfile(JSON.parse(JSON.stringify(save))).encore.tickets,{
    photo:{vehicle:0,weather:'rain',special:true},
    direct:{vehicle:1,weather:'rain'}
  })
})

test('Only a completed photo route stores the special stamp. v0.13 saves still load as standard tickets',()=>{
  const load=(endings,special)=>restoreProfile({
    encore:{endings,tickets:{photo:{special,src:'deliberately ignored'},direct:{special:true}}}
  }).encore.tickets
  assert.deepEqual(load(['direct'],true),{direct:{vehicle:0,weather:'rain'}})
  for(const bad of [undefined,'true',1,{},false])assert.deepEqual(load(['photo'],bad),{photo:{vehicle:0,weather:'rain'}})
  const {save,settle,panels,markup,book}=menu()
  panels.photo('sample',true)
  assert.match(markup(),/星桥同框/)
  assert.deepEqual(save.encore.tickets,{})
  panels.photo(null,true)
  assert.doesNotMatch(markup(),/星桥同框/)
  assert.match(settle('photo',true),/starTicket/)
  assert.match(book.journal(),/星桥同框/)
  panels.invite()
  assert.match(markup(),/星桥同框/)
  assert.equal(save.credits,450)
})

test('A first ticket recommends the opposite route with a shortcut and keeps the full replay',()=>{
  for(const [route,name] of [['direct','海风合影'],['photo','末班灯火']]){
    const {panels,markup,settle}=menu()
    panels.invite()
    assert.doesNotMatch(markup(),/encore-again/)
    const html=settle(route)
    assert.ok(html.includes('还差一张「'+name+'」'))
    assert.match(html,/data-act="encore-again" class="primary"/)
    assert.match(html,/data-act="encore-start"/)
    assert.doesNotMatch(settle(route),/首次收录/)
    panels.invite()
    assert.match(markup(),/data-act="encore-again"/)
  }
})

test('After both endings, account for spending, records already collected and vehicle ownership',()=>{
  const {settle,save}=menu({credits:2000,spent:2000,owned:[0,2]})
  settle('photo')
  const html=settle('direct')
  assert.match(html,/还差 ¥50/)
  assert.match(html,/data-act="vinyl" class="primary">去找湾区唱片/)
  assert.match(html,/data-act="encore-again"/)
  save.collected.push(0)
  assert.match(settle('direct'),/data-act="jobs" class="primary"/)
  save.credits+=200
  assert.match(settle('photo'),/data-act="trial-info" class="primary"/)
  save.owned.push(1)
  save.vehicle=1
  const owned=settle('direct')
  assert.match(owned,/燕麦拿铁/)
  assert.match(owned,/data-act="garage" class="primary"/)
  assert.doesNotMatch(owned,/data-act="(vinyl|trial-info)"/)
  save.garage.best[1]=91
  assert.match(settle('direct'),/去车库换色/)
  save.garage.equipped[1]=true
  assert.match(settle('direct'),/在车库换车/)
  save.garage.best=[50,100,100]
  assert.match(settle('direct'),/data-act="journal" class="primary"/)
})
