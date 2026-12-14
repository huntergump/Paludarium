import assert from 'node:assert/strict'
import test from 'node:test'
import { Texture, Vector3 } from 'three'
import { Bough, perches } from '../src/world/bough.ts'
import { Chameleon } from '../src/world/chameleon.ts'
import { chameleonModel } from '../src/world/chameleonModel.ts'
import { randomSource } from '../src/world/habitat.ts'
import { makeUniforms } from '../src/world/space.ts'
import { layout, make } from './residents.mjs'

function family(seed=7){
  const all=make(seed)
  const c=new Chameleon(new Bough(layout.bough),all.flies,all.gus,all.o,randomSource(seed+777))
  return {...all,c}
}

test('independent eyes and planted diagonal grips follow the curved wood through a freeze and a turn',()=>{
  const {c,o,gus}=family()
  o.act='sleep'
  gus.position.y=-3
  const m=chameleonModel(c,makeUniforms(new Texture(),new Texture()))
  assert.ok(c.eyes[0].distanceTo(c.eyes[1])>.1)
  assert.equal(c.start(2),false)
  assert.ok(c.start(0))
  const center=new Vector3()
  let planted=0,lifted=0
  for(let i=0;i<370;i++){
    if(i===21)c.tap()
    if(i===48)c.tap()
    const before=c.distance
    c.update(.05,1)
    if(c.frozen)assert.equal(c.distance,before)
    for(const f of c.feet){
      const r=c.branch.frame(f.distance,center)
      const h=f.point.distanceTo(center)-r
      assert.ok(h>=.02 && h<.19)
      if(h<.04)planted++
      if(h>.12)lifted++
    }
    m.update()
  }
  assert.ok(lifted>40 && planted>lifted)
  assert.equal(c.distance,perches[0].at)
  assert.equal(c.attempts,1)
  assert.equal(c.clears,1)
  assert.ok(c.start(3))
  for(let i=0;i<375;i++)c.update(.05,1)
  assert.equal(c.clears,2)
  assert.ok(c.start(1))
  c.cancel()
  assert.equal(c.attempts,2)
  assert.equal(c.challenge,-1)
  assert.equal(c.frozen,false)
})

test('Gus needs a sustained view to spot Gandalf and end a challenge',()=>{
  const {c,o,gus}=family()
  o.act='sleep'
  gus.position.set(3.5,-.1,.7)
  gus.yaw=Math.PI
  c.unseen=c.best=42
  assert.ok(c.start(1))
  c.tap()
  for(let i=0;i<25;i++)c.update(.05,1)
  assert.equal(c.alert,false)
  gus.yaw=0
  for(let i=0;i<50;i++)c.update(.05,1)
  assert.ok(c.alert && c.camo>.8 && c.frozen)
  assert.equal(c.attempts,0)
  const best=c.best
  c.tap()
  for(let i=0;i<100 && !c.attempts;i++)c.update(.05,1)
  assert.equal(c.attempts,1)
  assert.equal(c.clears,0)
  assert.equal(c.unseen,0)
  assert.ok(c.best>=best && c.embarrassment>14)
  assert.equal(gus.speech.text,'Nice twig.')
})

test('full embarrassment costs active time and he covers up until composure returns',()=>{
  const {c}=family()
  for(let i=0;i<4;i++)c.tap()
  assert.equal(c.embarrassment,100)
  assert.equal(c.speech.text,'Just a leaf.')
  assert.equal(c.start(1),false)
  const checkpoint=c.snapshot()
  c.update(0,1)
  assert.deepEqual(c.snapshot(),checkpoint)
  for(let i=0;i<90;i++)c.update(.05,1)
  assert.ok(c.tuck>.99 && c.camo>.76 && c.blush<.01)
  const copy=family().c
  copy.restore(c.snapshot(),0)
  assert.deepEqual(copy.snapshot(),c.snapshot())
  for(let i=0;i<300;i++)copy.update(.05,1)
  assert.equal(copy.leaf,0)
  assert.ok(copy.tuck<.1 && copy.embarrassment<25 && copy.unseen<2)
})

for(const escapes of [false,true]){
  test('one tongue strike when a shared fly '+(escapes?'escapes':'is caught'),()=>{
    const {c,o,gus,flies}=family()
    o.act='sleep'
    gus.position.y=-3
    for(const f of flies.flies)f.absent=100
    const f=flies.flies[0]
    f.absent=0
    f.position.copy(c.head).add(new Vector3(-1.8,.48,.6))
    c.nextMeal=0
    c.update(.05,1)
    assert.ok(c.hunting)
    for(let i=1;i<=10;i++){
      if(i===9 && escapes)f.position.y+=.7
      c.update(.05,1)
    }
    assert.ok(c.extension>.95 && c.jaw>.9)
    assert.equal(c.today,escapes?0:1)
    assert.equal(f.alive,escapes)
    assert.equal(f.carried,!escapes)
    if(!escapes)assert.equal(flies.consume(f.id,f.position,.5),false)
    assert.ok(escapes?c.embarrassment>14:c.embarrassment<14)
    const mood=c.embarrassment
    for(let i=0;i<80;i++)c.update(.05,1)
    assert.equal(f.carried,false)
    assert.equal(c.hunting,false)
    assert.equal(c.extension,0)
    assert.equal(c.embarrassment,mood)
    assert.equal(gus.rivalScore,c.today)
  })
}

test('the daily race settles once, excludes ties and offline time, and survives a save',()=>{
  const {c,gus}=family()
  c.today=c.record=c.meals=4
  gus.today=3
  c.unseen=c.best=61
  const copy=family()
  copy.gus.restore(gus.snapshot(),0)
  copy.c.restore(c.snapshot(),1800)
  const g=copy.c
  assert.equal(g.unseen,61)
  assert.ok(g.camo>.8)
  g.newDay(5)
  copy.gus.update(0,5)
  g.update(0,5)
  assert.deepEqual([g.today,g.tally,g.wins,g.gusWins,g.record,g.gusRecord],[0,0,1,0,4,3])
  g.today=copy.gus.today=2
  g.newDay(6)
  copy.gus.update(0,6)
  copy.gus.today=6
  g.newDay(7)
  assert.deepEqual([g.wins,g.gusWins,g.record,g.gusRecord],[1,1,4,6])
})

for(const detect of [false,true]){
  test('a confirmed low fork encounter '+(detect?'costs Octa her streak':'can end in a successful poke'),()=>{
    const {o,c,gus}=family()
    gus.position.y=-3
    c.restore({...c.snapshot(),perch:perches[1].at},0)
    o.position.set(0,-1.2,1.25)
    o.streak=o.best=3
    o.yaw=Math.PI
    c.tap()
    for(let i=0;i<22;i++)c.update(.05,1)
    assert.equal(o.teasing,false)
    assert.equal(o.streak,3)
    o.yaw=0
    for(let i=0;i<28 && !o.teasing;i++)c.update(.05,1)
    assert.ok(o.teasing)
    assert.equal(o.speech.text,'Hi, leaf!')
    const mood=c.embarrassment
    for(let i=0;i<200 && !o.pokes && !o.spotted;i++){
      const aim=o.position.clone().sub(c.head).normalize()
      c.eyes[0].copy(aim).multiplyScalar(detect?1:-1)
      c.eyes[1].copy(aim).negate()
      o.update(.05,false)
    }
    assert.equal(o.streak,detect?0:4)
    assert.equal(o.pokes,detect?0:1)
    assert.equal(o.spotted,detect?1:0)
    assert.equal(c.embarrassment,mood+(detect?0:24))
    assert.equal(gus.crankiness,0)
  })
}
