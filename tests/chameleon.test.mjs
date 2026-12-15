import assert from 'node:assert/strict'
import test from 'node:test'
import { Texture, Vector3 } from 'three'
import { LandMap, perches } from '../src/world/land.ts'
import { Chameleon } from '../src/world/chameleon.ts'
import { chameleonModel } from '../src/world/chameleonModel.ts'
import { onBlanket } from '../src/world/wizard.ts'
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

test('Gandalf relaxes at the star blanket and packs his hat before taking a step',()=>{
  const {c}=family()
  c.restore({...c.snapshot(),trail:'loft',perch:15.8,hunger:10,embarrassment:40},0)
  for(let i=0;i<60;i++)c.update(.05,1)
  assert.ok(c.sheltered && c.hat===1 && c.embarrassment<40)
  assert.equal(onBlanket(c.branch),1)
  assert.ok(c.start(2))
  const start=c.distance
  for(let i=0;i<12;i++)c.update(.05,1)
  assert.ok(c.hat>0 && c.hat<1)
  assert.equal(onBlanket(c.branch),1)
  assert.equal(c.distance,start)
  for(let i=0;i<60;i++)c.update(.05,1)
  assert.equal(c.hat,0)
  assert.notEqual(c.distance,start)
  c.branch.restore({trail:'loft',at:14.9})
  assert.ok(onBlanket(c.branch)>0 && onBlanket(c.branch)<1)
  c.branch.restore({trail:'loft',at:13})
  assert.equal(onBlanket(c.branch),0)
  c.branch.restore({trail:'orchid',at:15.8})
  assert.equal(onBlanket(c.branch),0)
})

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

test('each diagonal opens together as Gandalf rocks over the planted pair',()=>{
  const {c,o,gus}=family()
  gus.position.y=-3
  o.act='sleep'
  assert.ok(c.start(0))
  const rig=chameleonModel(c,makeUniforms(new Texture(),new Texture()))
  const steps=new Set()
  let min=1,max=-1
  for(let i=0;i<240;i++){
    const before=c.feet.map(f=>f.point.clone())
    c.update(1/60,1)
    rig.update()
    const [a,b,d,e]=c.feet
    assert.equal(a.open,e.open)
    assert.equal(b.open,d.open)
    assert.ok(!a.open || !b.open)
    if(a.open>.9 || b.open>.9){
      steps.add(a.open>.9?0:1)
      for(const [j,f] of c.feet.entries()){
        if(!f.open)assert.ok(before[j].distanceTo(f.point)<.00001)
        const part=rig.group.getObjectByName((f.side>0?'right ':'left ')+(f.front>0?'forefoot':'hind foot'))
        assert.equal(part.morphTargetInfluences[3],f.open)
      }
    }
    const support=new Vector3(),pose=c.rotation.clone()
    c.branch.frame(c.distance,support,pose)
    const side=c.position.clone().sub(support).applyQuaternion(pose.invert()).z
    max=Math.max(max,side)
    min=Math.min(min,side)
  }
  assert.ok(max>.035 && min<-.035)
  assert.equal(steps.size,2)
})

test('a glimpse from either eye stops an outing until the coast clears or hunger intervenes',()=>{
  for(const [i,who] of ['frog','octopus'].entries()){
    const {c,gus,o,flies}=family()
    flies.flies.forEach(f=>f.absent=400)
    gus.position.y=-3
    o.act='sleep'
    const other=who==='frog'?gus:o
    if(other===o)o.act='explore'
    other.position.copy(c.head).add(new Vector3(0,-.4,2))
    const aim=other.position.clone().sub(c.head).normalize()
    c.eyes[i].copy(aim)
    c.eyes[1-i].copy(aim).negate()
    assert.ok(c.branch.go(perches[0]))
    const start=c.distance
    for(let j=0;j<24;j++)c.update(.05,1)
    assert.ok(c.wary)
    assert.equal(c.distance,start)
    if(i===0)other.position.y=-30
    else c.hunger.value=60
    for(let j=0;j<60;j++)c.update(.05,1)
    assert.ok(!c.wary && c.distance<start)
  }
})

test('slips get a bubble and a full hunger meter locks the skin through taps and saves until a catch',()=>{
  const {c,flies,gus,o}=family()
  o.act='sleep'
  gus.position.y=-3
  c.nextSlip=0
  c.update(.05,1)
  assert.equal(c.speech.text,'Ooops...')
  assert.ok(c.blush>0)
  const rig=chameleonModel(c,makeUniforms(new Texture(),new Texture()))
  const skin=rig.group.getObjectByName('left forefoot').material
  c.restore({...c.snapshot(),hunger:100},0)
  assert.equal(c.camo,0)
  c.nextSlip=0
  c.tap()
  for(let i=0;i<20;i++)c.update(.05,1)
  rig.update()
  assert.ok(c.famished && skin.uniforms.famished.value)
  assert.equal(c.camo+c.blush,0)
  assert.notEqual(c.speech.text,'Ooops...')
  for(const f of flies.flies)f.absent=200
  const f=flies.flies[0]
  f.absent=0
  f.elapsed=f.duration
  f.position.copy(c.head).add(new Vector3(-1.65,.52,.47))
  c.nextMeal=0
  for(let i=0;i<24;i++)c.update(.05,1)
  rig.update()
  assert.ok(!f.alive && c.meals===1 && c.hunger.value<69)
  assert.ok(!c.famished && !skin.uniforms.famished.value)
})

for(const waitForShore of [false,true])test(waitForShore
  ? 'without an early strike Gandalf finishes his descent and feeds by the water'
  : 'full hunger interrupts canopy travel and Gandalf feeds on the live shoreline population',()=>{
  const {c,flies,gus,o}=family(42)
  c.restore({...c.snapshot(),hunger:100,trail:'lantern',perch:19.1},0)
  assert.ok(c.branch.go(perches[6]))
  // A fly on a low frond can be within tongue reach from the climbing root.
  // In the second run keep the feeding cooldown active until he gets down.
  if(waitForShore)c.nextMeal=Infinity
  let nearWater=false
  for(let i=0;i<4800 && !c.meals;i++){
    flies.update(.05,0,false)
    gus.update(.05,1,false)
    o.update(.05,false)
    c.update(.05,1)
    if(!nearWater && c.position.y<2.5){
      nearWater=true
      if(waitForShore)c.nextMeal=0
    }
  }
  assert.ok(nearWater || (!waitForShore && c.target.y<2.5))
  assert.equal(c.meals,1)
  assert.equal(c.today,1)
  assert.ok(c.hunger.value<69)
})
