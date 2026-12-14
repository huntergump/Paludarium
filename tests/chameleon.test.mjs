import assert from 'node:assert/strict'
import test from 'node:test'
import { Texture, Vector3 } from 'three'
import { LandMap, perches } from '../src/world/land.ts'
import { Chameleon } from '../src/world/chameleon.ts'
import { chameleonModel } from '../src/world/chameleonModel.ts'
import { randomSource } from '../src/world/habitat.ts'
import { makeUniforms } from '../src/world/space.ts'
import { survey } from '../src/world/scramble.ts'
import { layout, make, sight } from './residents.mjs'

const land=new LandMap(layout.trails,survey(layout),sight.field)

function family(seed=7){
  const all=make(seed)
  const c=new Chameleon(land,all.flies,all.gus,all.o,randomSource(seed+777))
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

test('Gandalf can cross both ways and climb the four crowns without snapping between forks',()=>{
  const {c,gus,o}=family()
  gus.position.y=-3
  o.act='sleep'
  const last=c.position.clone(),rotation=c.rotation.clone(),feet=c.feet.map(f=>f.point.clone())
  const stops=['West bank','East bank','West bank','Orchid top','West shelf','Falls crown',
    'East shelf','Fig crown','Lantern top']
  for(const name of stops){
    const i=perches.findIndex(p=>p.name===name)
    assert.ok(c.start(i),name)
    for(let t=0;t<3600 && c.challenge>=0;t++){
      c.update(.05,1)
      assert.ok(c.position.distanceTo(last)<.18,c.branch.trail)
      assert.ok(c.rotation.angleTo(rotation)<.25,c.branch.trail)
      last.copy(c.position)
      rotation.copy(c.rotation)
      c.feet.forEach((f,j)=>{
        assert.ok(f.point.distanceTo(feet[j])<.34,c.branch.trail)
        feet[j].copy(f.point)
      })
    }
    assert.equal(c.branch.trail,perches[i].trail)
    assert.equal(c.distance,perches[i].at)
  }
  assert.equal(c.clears,stops.length)
})

test('without a challenge Gandalf visits stone, explores the wider habitat and returns to hunt',()=>{
  const {c,gus,o}=family(22)
  o.act='sleep'
  gus.position.y=-3
  let explored=false,climbed=false
  // Allow both a rock outing and the following canopy or long-distance trip.
  for(let i=0;i<10000;i++){
    c.update(.05,1)
    if(c.stoneBlend>.95)climbed=true
    if(c.position.y>14 || Math.abs(c.position.x)>22)explored=true
    if(climbed && explored && c.branch.trail==='cove')break
  }
  assert.ok(climbed && explored)
  assert.equal(c.branch.trail,'cove')
  assert.equal(c.attempts,0)
})

test('saved climbs resume on the same limb and old saves still use the cove',()=>{
  const {c}=family()
  const {trail,...legacy}=c.snapshot()
  assert.equal(trail,'cove')
  c.restore({...legacy,trail:'lantern',perch:30.1,left:false},0)
  const twin=family().c
  twin.restore(c.snapshot(),0)
  assert.equal(twin.branch.trail,'lantern')
  assert.equal(twin.distance,30.1)
  assert.ok(twin.position.distanceTo(c.position)<1e-6)
  twin.restore(legacy,0)
  assert.equal(twin.branch.trail,'cove')
  assert.equal(twin.distance,legacy.perch)
})

test('Gandalf can leave the branches, climb the falls and rejoin the canopy in both directions',()=>{
  const {c,gus,o}=family()
  gus.position.y=-3
  o.act='sleep'
  const feet=c.feet.map(f=>f.point.clone()),head=c.position.clone()
  const names=['Lily ledge','Falls wall','Mist shelf','Falls crown','Mist shelf','Falls wall','Lily ledge','Fern bend']
  let riding=false,planted=0
  for(const name of names){
    const index=land.perches.findIndex(p=>p.name===name)
    assert.ok(c.start(index),name)
    for(let i=0;i<1800 && c.challenge>=0;i++){
      c.update(.05,1)
      assert.ok(c.position.distanceTo(head)<.18,c.branch.trail)
      head.copy(c.position)
      c.feet.forEach((f,j)=>{
        assert.ok(f.point.distanceTo(feet[j])<.26,c.branch.trail)
        if(c.stoneBlend>.95 && f.point.distanceTo(feet[j])<1e-6)planted++
        feet[j].copy(f.point)
      })
      if(!riding && c.branch.onTraverse && c.stoneBlend>.9){
        const snap=c.snapshot()
        const twin=family().c
        twin.restore(snap,0)
        assert.equal(twin.branch.trail,c.branch.trail)
        assert.equal(twin.distance,c.distance)
        assert.ok(twin.position.distanceTo(c.position)<.08)
        riding=true
      }
    }
    assert.equal(c.branch.trail,land.perches[index].trail)
    assert.equal(c.distance,land.perches[index].at)
  }
  assert.equal(c.clears,names.length)
  assert.ok(riding && planted>160)
})

test('rock perches support all four feet in either direction and respect climbing limits',()=>{
  const {c}=family(),before=c.snapshot()
  const stops=land.perches.slice(perches.length)
  assert.ok(stops.length>=15)
  for(const stop of stops){
    assert.equal(land.plan(perches[1],stop,{...c.branch.limits,rock:false}),undefined)
    for(const left of [true,false]){
      c.restore({...before,trail:stop.trail,perch:stop.at,left},0)
      assert.equal(c.stoneBlend,1)
      for(const f of c.feet){
        const gap=sight.field.distance(f.point)
        assert.ok(gap>.01 && gap<.05,stop.name)
      }
    }
  }
  for(const a of land.perches)for(const b of land.perches){
    const trip=land.plan(a,b,c.branch.limits)
    assert.ok(trip,a.name+' to '+b.name)
    let prev=land.point(a,new Vector3())
    for(const leg of trip.legs){
      const path=land.limbs.get(leg.trail),p=new Vector3()
      path.frame(leg.from,p)
      assert.ok(prev.distanceTo(p)<1e-4,leg.trail)
      path.frame(leg.to,prev)
    }
    assert.ok(prev.distanceTo(land.point(b,new Vector3()))<1e-4)
  }
})

test('all sampled rock approaches give the head and torso clearance above water',()=>{
  const {c}=family(),pose=c.rotation.clone(),p=new Vector3(),v=new Vector3()
  for(const [id,limb] of land.limbs){
    if(!id.startsWith('slate-'))continue
    for(let at=0;at<limb.length;at+=.06){
      const r=limb.frame(at,p,pose)
      p.add(v.set(0,r+.44,0).applyQuaternion(pose))
      assert.ok(p.y>.4 && sight.field.distance(p)>.37,id)
      for(const side of [-1,1]){
        v.set(.64*side,0,0).applyQuaternion(pose).add(p)
        assert.ok(v.y>.31 && sight.field.distance(v,.42)>.20,id)
      }
    }
  }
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
