import test from 'node:test'
import assert from 'node:assert/strict'
import {createHud} from '../src/ui/hud.js'
import {jobs} from '../src/domain/game.js'

// A scoped document keeps tests independent and exercises the HUD without
// a browser, WebGL scene or any global window state.
function fixture(){
  const nodes=new Map(),doc={defaultView:{innerWidth:800,innerHeight:400}}
  function $(id){
    if(!nodes.has(id)){
      const classes=new Set()
      nodes.set(id,{
        ownerDocument:doc,dataset:{},style:{setProperty(k,v){this[k]=v}},
        classList:{toggle(k,v){if(v)classes.add(k);else classes.delete(k)},contains:k=>classes.has(k)},
        querySelector:name=>$(id+' '+name),
        setAttribute(k,v){this[k]=v}
      })
    }
    return nodes.get(id)
  }
  doc.body=$('body')
  const ui={$,pad:n=>String(n).padStart(2,'0'),icon:s=>s,isTouch:()=>false,
    txt:(id,value)=>{$(id).textContent=value}}
  const model={
    player:{driving:true,heading:0,x:0,z:0},car:{x:0,z:0,speed:0,energy:87},
    save:{credits:1600,spent:800},angle:0
  }
  const session={model,job:null,stage:0,time:1,radarTime:2,elapsed:0,
    candidate:{title:'邂逅',npc:{name:'阿泽',x:0,z:10,area:'深圳湾'}}}
  const calls=[]
  const view=createHud({
    session,ui,world:{screenspace:()=>({visible:true,x:400,y:175})},
    street:{ride:{busy:false},duel:{active:false},targetHUD:()=>({kind:'car'})},
    streetUI:{update:state=>calls.push(state)},
    bay:{activityHUD:()=>calls.push('activity'),birdHUD:scene=>calls.push(scene.id)},
    actions:{
      building:()=>({name:'便利店'}),down:()=>false,nearby:()=>null,
      outside:()=>session.job===null&&!session.errand,
      cockpit:()=>calls.push('cockpit'),
      accuracy:()=>({dx:500,dy:-400,score:97,ok:true,zone:.5,name:'春笋'})
    }
  })
  return {...view,session,model,$,calls}
}

test('Quest labels, controls and resident respond to changes in the same session',()=>{
  const {session,model,$,updateQuest,controlHints}=fixture()
  updateQuest()
  controlHints()
  assert.equal(model.eventNpc,session.candidate.npc)
  assert.equal($('wallet').textContent,'800')
  assert.equal($('quest').dataset.act,'explore')
  assert.equal($('swap')['aria-label'],'下车')
  model.player.driving=false
  controlHints()
  assert.equal($('swap')['aria-label'],'上车')
  assert.equal($('gas').textContent,'前进')
  model.room={id:'shop'}
  updateQuest()
  assert.equal(model.eventNpc,null)
  assert.equal($('quest').dataset.act,'leave')
  assert.equal($('qtitle').textContent,'便利店')
  model.room=null
  session.job=2
  session.run={points:jobs[2].points}
  session.stage=1
  updateQuest()
  assert.equal($('quest use').href,'#view')
  assert.equal($('qtype').textContent,'摄影   02 / 02')
  assert.equal($('timer').hidden,true)
})

test('Delivery meters and photo framing follow the current run and viewport',()=>{
  const {session,model,$,hud}=fixture()
  session.job=1
  session.run={tilt:.7,comfort:34}
  session.elapsed=jobs[1].time-9.4
  model.car.speed=22
  model.goal={x:0,z:-30,name:'左转'}
  model.turn='left'
  hud()
  assert.equal($('meters').textContent,'左转  ·  30 m')
  assert.equal($('prompt').textContent,'先松油门 · 留意液面')
  assert.equal($('clocktext').textContent,'00:10')
  assert.equal($('cup').classList.contains('risk'),true)
  assert.equal($('fill').style.width,'34%')
  session.job=2
  session.run={}
  model.goal=jobs[2].points[0]
  model.framing=true
  hud()
  assert.equal($('objective').hidden,true)
  assert.equal($('cup').hidden,true)
  assert.equal($('focusText').textContent,'春笋  ·  97 分')
  assert.equal($('lens').style['--dx'],'320px')
  assert.equal($('lens').style['--dy'],'-144px')
})

test('Gull cutscene suppresses street controls and normal HUD resumes on foot',()=>{
  const {model,calls,hud}=fixture()
  model.outing={id:'gulls'}
  hud()
  assert.deepEqual(calls,['gulls'])
  model.outing=null
  model.player.driving=false
  hud()
  assert.deepEqual(calls.slice(1,3),['cockpit','activity'])
  assert.equal(calls[3].walk,true)
  assert.equal(calls[3].target.kind,'car')
})
