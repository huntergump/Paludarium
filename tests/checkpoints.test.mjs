import test from 'node:test'
import assert from 'node:assert/strict'
import { Checkpoints } from '../src/checkpoints.ts'

const state=()=>({
  clock:{mode:'cycle',hour:8,day:1},camera:{mode:'ambient',tour:0},settings:{paused:false},
  journal:{day:1},crabs:[{captures:1,reports:2}],garden:{hunts:0,serial:6},
  shrimp:[{seed:23,loyalty:15}],fashion:{hermits:[{confidence:52}]},
})

test('routine activity shares one checkpoint, and a paused habitat does not keep writing',()=>{
  const s=state(),policy=new Checkpoints(s,100)
  s.crabs[0].reports++
  s.camera.tour+=10
  s.clock.hour++
  s.shrimp[0].loyalty++
  s.fashion.hermits[0].confidence++
  const key=policy.key(s)
  assert.equal(policy.due(key,false,12099),false)
  assert.equal(policy.due(key,false,12100),true)
  s.settings.paused=true
  const pause=policy.key(s)
  assert.equal(policy.due(pause,true,12099),true)
  policy.commit(pause,12100)
  assert.equal(policy.due(pause,true,91000),false)
})

test('captures, deals, disappearances, competitions and player changes bypass the interval',()=>{
  for(const change of [
    s=>s.crabs[0].captures++,s=>s.clock.day++,s=>s.garden.hunts++,s=>s.garden.serial++,
    s=>s.shrimp[0].deal={state:'active',pokes:0},s=>s.camera.mode='manual',
    s=>s.clock.fixedHour=12,s=>s.settings.wildlife=75,
    s=>s.octa={jar:{x:1,z:2,age:0,told:false}},s=>s.journal.highlights=[[720,'hat',0]],
  ]){
    const s=state(),policy=new Checkpoints(s,0)
    change(s)
    assert.ok(policy.due(policy.key(s),false,1500))
  }
})

test('a failed attempt stays due and a player edit during a write survives acknowledgement',()=>{
  const s=state(),policy=new Checkpoints(null,0),first=policy.key(s)
  assert.ok(policy.due(first,false,0))
  assert.ok(policy.due(first,false,1500))
  policy.edited()
  policy.commit(first,1500)
  assert.ok(policy.due(policy.key(s),false,3000))
  policy.commit(policy.key(s),3000)
  assert.ok(!policy.due(policy.key(s),false,4500))
})
