import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Texture, Vector3 } from 'three'
import { bed, fall, habitat, lips, randomSource } from '../src/world/habitat.ts'
import { frogScale, Shore } from '../src/world/shore.ts'
import { Bullfrog } from '../src/world/bullfrog.ts'
import { frogModel } from '../src/world/frogModel.ts'
import { makeUniforms } from '../src/world/space.ts'
import { SwimSpace } from '../src/world/swim.ts'
import { garden } from '../src/world/plants.ts'
import { hardscape } from '../src/world/terrain.ts'
import { FlightSurfaces } from '../src/world/perches.ts'
import { lastFlyId } from '../src/world/journal.ts'
import { FlyPopulation } from '../src/world/flies.ts'
import { flyModel } from '../src/world/flyModel.ts'
import { ListenerView } from '../src/world/acoustics.ts'
import { frameCamera } from '../src/world/view.ts'

const layout=habitat(),surfaces=new FlightSurfaces()
for(let x=-60;x<60;x+=10){
  surfaces.add(hardscape(layout,x,x+10))
  surfaces.add(garden(layout,x,x+10))
}
const water=new SwimSpace(layout),shore=new Shore(layout,water,surfaces)
const population=()=>new FlyPopulation(layout,surfaces,randomSource(364),shore.banks)

test('flies dart in three dimensions, alight on modeled surfaces and leave again',()=>{
  const pop=population()
  const history=pop.flies.map(f=>({last:f.position.clone(),perch:null,departures:0}))
  const kinds=new Set()
  let movedWithLeaf=false
  for(let i=0;i<3600;i++){
    pop.update(1/60,0,false)
    pop.flies.forEach((f,j)=>{
      const h=history[j]
      assert.ok(f.position.y>.08)
      assert.ok(f.position.distanceTo(h.last)<.4)
      assert.ok(Math.abs(f.rotation.length()-1)<.0001)
      if(f.perch){
        const p=f.perch
        kinds.add(p.kind)
        assert.equal(f.flying,false)
        assert.ok(Math.abs(p.normal.length()-1)<1e-6)
        assert.ok(Math.abs(p.weights.x+p.weights.y+p.weights.z-1)<1e-6)
        const contact=f.position.clone().addScaledVector(p.normal,-.019*f.size)
        assert.ok(p.point.distanceTo(contact)<1e-6)
        if(p===h.perch){
          const delta=f.position.distanceTo(h.last)
          if(p.kind==='leaf' && delta>1e-6)movedWithLeaf=true
          if(p.kind!=='leaf')assert.ok(delta<1e-6)
        }
      }else if(h.perch)h.departures++
      h.last.copy(f.position)
      h.perch=f.perch
    })
  }
  assert.ok(movedWithLeaf)
  assert.deepEqual(kinds,new Set(['leaf','wood','stone']))
  assert.ok(history.every(h=>h.departures>0))
  pop.update(0,1,true)
  pop.flies.forEach((fly,i)=>assert.ok(fly.position.equals(history[i].last)))
})

test('future prey can be consumed once within reach and is replenished with a fresh ID',()=>{
  const pop=population(), model=flyModel(pop.flies,{})
  const fly=pop.flies[0], id=fly.id
  const here=fly.position.clone(),far=here.clone().addScalar(5)
  assert.equal(pop.nearest(here,.1),fly)
  assert.equal(pop.consume(id,far,.1),false)
  assert.equal(pop.consume(id,here,.1),true)
  assert.equal(pop.consume(id,here,.1),false)
  assert.equal(pop.nearest(here,.1),undefined)
  assert.equal(fly.flying,false)
  model.update(0)
  const [bodies,wings]=model.group.children
  assert.equal(bodies.count,pop.flies.length-1)
  assert.equal(wings.count,2*bodies.count)
  assert.ok(fly.absent>=60 && fly.absent<=180)
  pop.update(fly.absent+.1,0,false)
  assert.ok(fly.alive && fly.id!==id)
  assert.equal(pop.consume(id,fly.position,.1),false)
  model.update(180)
  assert.equal(bodies.count,pop.flies.length)
  assert.equal(wings.count,bodies.count*2)
})

const level=ear=>Math.hypot(...ear.drops.map(d=>d.gain))

test('the submerged waterfall carries across the pool, even when zoomed away from shore',()=>{
  const ear=new ListenerView(),camera=new PerspectiveCamera()
  const at=(x,y)=>{
    frameCamera(camera,1440,900,x,y,0,12)
    ear.update(camera,[])
    return ear.submergedGain
  }
  assert.equal(at(0,5),0)
  const near=at(fall.x,-4)
  const far=at(47,-5)
  assert.ok(near>far && far>.25)
  assert.ok(ear.submergedPan<0)
  assert.equal(at(0,5),0)
})

test('at 5× the whole waterfall stays audible, growing louder toward the pool',()=>{
  const ear=new ListenerView(),camera=new PerspectiveCamera()
  const points=[...lips,[fall.x,0,fall.z]]
  const peaks=[]
  for(const [i,[x,y,z]] of points.entries()){
    const [a,b,c]=points[i+1]??points[i]
    for(let step=0;step<16;step++){
      const t=step/16, turn=1-(1-t)**2, drop=Math.max(0,(t-.26)/.74)**2
      const depth=(z+(c-z)*turn)/23
      frameCamera(camera,1440,900,x+(a-x)*turn,(y+(b-y)*drop+1.085*depth)/(1-.45*depth),0,5)
      ear.update(camera,[])
      assert.ok(level(ear)>.46)
      if(!step){
        assert.ok(Math.abs(ear.drops[i].pan)<.001)
        peaks.push(level(ear))
      }
    }
  }
  assert.ok(peaks[0]<peaks[2] && peaks[2]<peaks[4])
})

test('listener pans with camera, attenuates distant falls, and suppresses out-of-view or resting wings',()=>{
  const ear=new ListenerView(),camera=new PerspectiveCamera()
  const fly={position:new Vector3(0,3.9,2),flying:true,wingHz:211}
  const look=(x,y,zoom)=>{
    frameCamera(camera,1440,900,x,y,0,zoom)
    ear.update(camera,[fly])
  }
  look(0,3.9,1)
  const home=level(ear),quiet=ear.buzz
  assert.ok(quiet>0 && quiet<.025 && ear.drops.every(d=>d.pan<0))
  look(0,3.9,5)
  assert.ok(ear.buzz>quiet*10 && ear.pitch===fly.wingHz)
  fly.flying=false
  look(0,3.9,5)
  assert.equal(ear.buzz,0)
  fly.flying=true
  look(-6.25,1.3,4)
  assert.ok(level(ear)>home && ear.buzz===0)
  look(-30,4,1)
  assert.ok(level(ear)<home*.4 && ear.drops.every(d=>d.pan>0))
  look(0,-3.45,2.32)
  assert.equal(ear.underwater,1)
  assert.equal(ear.buzz,0)
})

function ambush(){
  const pop=population()
  const frog=new Bullfrog(pop,shore,()=>{},randomSource(38))
  const fly=pop.flies[0]
  for(const insect of pop.flies)insect.position.set(17,3,2)
  fly.position.copy(frog.mouth).add(new Vector3(0,.37,.94).applyAxisAngle(new Vector3(0,1,0),frog.yaw))
  fly.elapsed=fly.duration
  return {pop,frog,fly}
}

test('Gus strikes a reachable fly, retracts the tongue, then swallows with his eyes',()=>{
  const {frog,fly}=ambush()
  const model=frogModel(frog,makeUniforms(new Texture(),new Texture()))
  frog.crankiness=35
  let maxJaw=0,hit=false,retracted=false,swallow=false,spoke=false
  for(let n=0;n<330;n++){
    frog.update(1/60,1,false)
    model.update()
    maxJaw=Math.max(maxJaw,frog.jaw)
    if(fly.carried){
      assert.ok(!fly.alive && !fly.flying)
      assert.ok(fly.position.distanceTo(frog.tongue)<.0001)
      assert.ok(frog.tongue.distanceTo(frog.mouth)<=1.381)
      hit=true
    }
    if(hit && !fly.carried)retracted=true
    assert.equal(fly.speech.text,'')
    if(frog.speech.visible){
      assert.ok(retracted)
      assert.equal(frog.speech.text,'Yup...')
      spoke=true
    }
    if(frog.eyes>.8){
      assert.ok(retracted && frog.jaw===0)
      swallow=true
    }
  }
  assert.ok(maxJaw>.9 && hit && swallow && spoke)
  assert.equal(frog.meals,1)
  assert.equal(frog.today,1)
  assert.ok(frog.crankiness<12 && frog.hunger.value<1)
  assert.equal(frog.eyes,0)
  frog.update(.01,2,false)
  assert.equal(frog.today,0)
  assert.equal(frog.meals,1)
})

test('an escaping fly is never eaten remotely and a missed strike has no swallow',()=>{
  const {fly,frog}=ambush()
  let attempted=false
  for(let i=0;i<120;i++){
    frog.update(.05,1,true)
    if(frog.extension>.15){
      attempted=true
      fly.position.z+=2
    }
    assert.equal(frog.eyes,0)
  }
  assert.ok(attempted && fly.alive)
  assert.equal(frog.meals,0)
})

test('one poke launches a dive and further disturbances send Gus to a shared refuge',()=>{
  const pop=population(),rings=[]
  const frog=new Bullfrog(pop,shore,p=>rings.push(p.clone()),randomSource(82))
  const start=frog.position.clone()
  for(const f of pop.flies)f.absent=200
  let loud=0
  for(let i=0;i<600;i++){
    frog.update(1/60,1,true)
    loud=Math.max(loud,frog.throat)
    assert.ok(frog.position.distanceTo(start)<.01)
  }
  assert.ok(loud>.95)
  frog.disturb('tap')
  assert.equal(frog.crankiness,40)
  assert.equal(frog.motion,'jump')
  const motions=new Set()
  for(let i=0;i<600;i++){
    frog.update(1/60,1,false)
    if(frog.motion)motions.add(frog.motion)
    if(frog.position.y<-.7)assert.equal(water.solid(frog.position,.7),null)
  }
  assert.deepEqual([...motions],['jump','dive','glide','rise'])
  assert.equal(frog.site,'pool')
  assert.equal(frog.crankiness,40)
  frog.disturb('visitor')
  assert.equal(frog.crankiness,80)
  assert.equal(frog.motion,'dive')
  for(let i=0;i<68;i++)frog.update(1/60,1,false)
  frog.disturb('tap')
  assert.equal(frog.crankiness,100)
  for(let i=0;i<720 && frog.motion;i++)frog.update(1/60,1,false)
  assert.equal(frog.site,'mud')
  const p=frog.position
  assert.ok(p.y<bed(p.x,p.z))
  assert.ok(shore.holes.some(b=>b.point.equals(p)))
  const paused=frog.snapshot()
  frog.update(0,1,true)
  assert.deepEqual(frog.snapshot(),paused)
  const restore=new Bullfrog(pop,shore,()=>{})
  restore.restore(paused,20)
  assert.equal(restore.site,'mud')
  assert.ok(Math.abs(restore.crankiness-50)<.1)
  for(let i=0;i<3000;i++)frog.update(1/60,1,false)
  assert.equal(frog.crankiness,0)
  assert.equal(frog.site,'pool')
  assert.ok(rings.length>=3)
  restore.restore(paused,60)
  assert.equal(restore.site,'pool')
  assert.equal(restore.crankiness,0)
})

test('Gus uses measured dry surfaces, reaches mud across the habitat and stays clear of roots',()=>{
  assert.ok(shore.banks.length>20 && shore.holes.length>=3)
  const used=new Set()
  const pop=population()
  for(const bank of shore.banks){
    const {x,y,z}=bank.point
    const floor=surfaces.cast(bank.point,new Vector3(x,0,z),0,true)
    assert.ok(floor && ['stone','wood'].includes(floor.kind))
    assert.ok(Math.abs(y-floor.point.y-.374*frogScale)<.001)
    const f=new Bullfrog(pop,shore,()=>{},randomSource(1))
    f.restore({...f.snapshot(),spot:[x,z,0]},0)
    for(let i=0;i<3;i++)f.disturb('tap')
    let last=f.position.clone()
    for(let t=0;t<500 && f.motion;t++){
      f.update(.05,1,false)
      const p=f.position
      assert.ok(p.distanceTo(last)<.7,'no teleport during a dive')
      if(p.y<-.7)assert.equal(water.solid(p,.75),null)
      last.copy(p)
    }
    assert.equal(f.site,'mud')
    used.add(f.position.x)
  }
  assert.equal(used.size,shore.holes.length)
})

test('Gus rests at varied shores and open water coordinates and can still hunt local flies',()=>{
  const pop=population(),frog=new Bullfrog(pop,shore,()=>{},randomSource(23))
  const banks=new Set(),pools=new Set()
  for(let i=0;i<9600;i++){
    pop.update(.05,0,true)
    frog.update(.05,1,true)
    if(frog.motion==='glide')assert.equal(water.obstacle(frog.position,.8),null)
    if(!frog.motion)(frog.site==='pool'?pools:banks).add(frog.snapshot().spot.join(','))
  }
  assert.ok(banks.size>=2 && pools.size>=2)
  assert.ok(frog.meals>=1)
  assert.equal(pop.flies.length,17)
  for(const x of [-34,0,34]){
    assert.ok(pop.flies.filter(f=>Math.abs(f.home-x)<=1).length>=2)
  }
})

test('a hungry Gus remembers visible feeding patches but ignores stale sightings and still dives when poked',()=>{
  const pop=population(),g=new Bullfrog(pop,shore,()=>{},randomSource(42))
  g.restore({...g.snapshot(),site:'pool',spot:[1.7,3.5,0],hunger:84},0)
  for(const f of pop.flies)f.absent=500
  const f=pop.flies[0]
  f.absent=0
  f.position.set(5.2,.45,4.1)
  g.survey()
  assert.equal(g.sightings.length,1)
  const trip=g.ambush(g.rest.node)
  assert.ok(trip && trip.to.point.distanceTo(f.position)<2.2)
  assert.ok(Number.isFinite(trip.yaw))
  g.time+=90
  assert.equal(g.ambush(g.rest.node),undefined)
  g.disturb('tap')
  assert.equal(g.motion,'dive')
})

test('a hungry floater can turn to face a nearby fly without following it',()=>{
  const pop=population(),g=new Bullfrog(pop,shore,()=>{},randomSource(17))
  g.restore({...g.snapshot(),site:'pool',spot:[1.7,3.5,0],hunger:83},0)
  for(const f of pop.flies)f.absent=500
  const f=pop.flies[0]
  f.absent=0
  f.position.copy(g.rest.point).add(new Vector3(1.45,.7,0))
  f.elapsed=f.duration+1
  const anchor=g.rest.point.clone()
  for(let j=0;j<90 && !g.meals;j++)g.update(.05,1,false)
  assert.ok(g.meals===1 && g.rest.point.equals(anchor) && g.yaw>1)
})

test('a hungry surface stroke commits to a clear fixed endpoint and wraps the saved heading',()=>{
  const pop=population(),g=new Bullfrog(pop,shore,()=>{},randomSource(17))
  g.restore({...g.snapshot(),site:'pool',spot:[1.7,5.95,Math.PI-.05],hunger:85},0)
  for(const f of pop.flies)f.absent=500
  const fly=pop.flies[0]
  fly.position.copy(g.rest.point).add(new Vector3(-.52,.69,-2.72))
  fly.absent=0
  fly.elapsed=fly.duration+1
  for(let i=0;i<100 && !g.motion;i++)g.update(.05,1,false)
  assert.equal(g.motion,'paddle')
  const fixed=g.destination.point.clone()
  assert.ok(g.snapshot().spot[2]<0 && g.snapshot().spot[2]>=-Math.PI)
  fly.position.x+=7
  for(let i=0;i<30 && g.motion;i++){
    g.update(.05,1,false)
    assert.equal(shore.space.solid(g.position,.84),null)
  }
  assert.equal(g.motion,undefined)
  assert.ok(g.rest.point.equals(fixed))
  assert.equal(g.meals,0)
})

test('meters and safe positions persist, quiet helps, hunger irritates and old saves load',()=>{
  const pop=population()
  const newFrog=()=>new Bullfrog(pop,shore,()=>{},randomSource(676))
  const f=newFrog()
  f.disturb('tap')
  for(let i=0;i<240;i++)f.update(.05,1,false)
  const saved=f.snapshot()
  assert.equal(saved.site,'pool')
  const g=newFrog()
  g.restore(saved,0)
  assert.deepEqual(g.snapshot(),saved)
  g.restore(saved,35)
  assert.ok(g.crankiness<40 && g.crankiness>0)
  g.restore({...saved,crankiness:0},500)
  assert.equal(g.hunger.value,saved.hunger+100*60/540)
  assert.equal(g.crankiness,0)
  g.restore({site:'shelf',temper:1,meals:7,today:2,day:3},0)
  assert.equal(g.meals,7)
  assert.equal(g.crankiness,40)
  const invalid=newFrog()
  invalid.restore({...saved,spot:[-9,1,0]},0)
  assert.equal(invalid.site,'shelf')
})

test('Gus spreads both hind feet in open water, treads gently and folds them into the dive',()=>{
  const frog=new Bullfrog(population(),shore,()=>{},randomSource(42))
  frog.restore({...frog.snapshot(),site:'pool',spot:[-5,3.4,0]},0)
  assert.ok(frog.hindSpread(-1)<frog.hindSpread(1),'tuck the side nearest a solid')
  frog.restore({...frog.snapshot(),site:'pool',spot:[.88,4.95,0]},0)
  const rig=frogModel(frog,makeUniforms(new Texture(),new Texture()))
  const left=rig.group.getObjectByName('left hind foot')
  const right=rig.group.getObjectByName('right hind foot')
  assert.ok(right.position.x-left.position.x>2.3)
  assert.ok(left.position.z<-.9 && left.position.y<-.5)
  const before=left.position.clone()
  frog.update(.6,1,false)
  rig.update()
  assert.ok(left.position.distanceTo(before)>.025)
  assert.ok(left.position.y<right.position.y)
  assert.ok(rig.group.getObjectByName('right forefoot').position.x>.7)
  frog.disturb('tap')
  for(let i=0;i<36;i++)frog.update(1/60,1,false)
  rig.update()
  assert.equal(frog.motion,'dive')
  assert.equal(frog.sprawl,0)
  assert.ok(right.position.x-left.position.x<1.35)
})

test('a floating bellow inflates the throat without bouncing the torso',()=>{
  const pop=population()
  for(const f of pop.flies)f.absent=500
  const frog=new Bullfrog(pop,shore,()=>{},randomSource(42))
  frog.restore({...frog.snapshot(),site:'pool',spot:[.88,4.95,0]},0)
  const waterline=frog.position.y
  let loud=0
  for(let i=0;i<500;i++){
    frog.update(1/60,1,true)
    loud=Math.max(loud,frog.throat)
    assert.ok(Math.abs(frog.position.y-waterline)<=.021)
  }
  assert.ok(loud>.95)
})

test('a swim carries through bends with a paired kick, glide and slower recovery',()=>{
  const frog=new Bullfrog(population(),shore,()=>{},randomSource(42))
  frog.restore({...frog.snapshot(),site:'pool',spot:[.88,4.95,0]},0)
  const rig=frogModel(frog,makeUniforms(new Texture(),new Texture()))
  const left=rig.group.getObjectByName('left hind foot'),right=rig.group.getObjectByName('right hind foot')
  frog.disturb('tap')
  let fast=0,slow=Infinity,wide=0,streamlined=false
  const last=new Vector3()
  for(let i=0;i<900 && frog.motion;i++){
    last.copy(frog.position)
    const gliding=frog.motion==='glide'
    frog.update(1/60,1,false)
    if(!gliding || frog.motion!=='glide')continue
    rig.update()
    const speed=last.distanceTo(frog.position)*60
    assert.equal(water.obstacle(frog.position,.8),null)
    assert.ok(left.position.z===right.position.z && left.position.x===-right.position.x)
    if(frog.sweep>.8)wide=Math.max(wide,right.position.x)
    if(frog.kick>.98 && frog.sweep===0 && right.position.x<.32 && right.position.z< -1.5)streamlined=true
    fast=Math.max(fast,speed)
    slow=Math.min(slow,speed)
  }
  assert.ok(slow>.8 && fast>2*slow)
  assert.ok(wide>.7 && streamlined)
  assert.equal(frog.motion,undefined)
})

test('all four pads find the real surface at different headings and stay put during a strike',()=>{
  const {frog}=ambush()
  const rig=frogModel(frog,makeUniforms(new Texture(),new Texture()))
  const feet=[]
  rig.group.traverse(m=>{if(m.name.endsWith('foot'))feet.push(m)})
  assert.equal(feet.length,4)
  const points=()=>feet.map(m=>m.getWorldPosition(new Vector3()))
  const rest=points()
  let lunged=false
  for(let i=0;i<85;i++){
    frog.update(.05,1,false)
    rig.update()
    if(!frog.extension)continue
    lunged=true
    points().forEach((p,i)=>assert.ok(p.distanceTo(rest[i])<.001))
  }
  assert.ok(lunged)
  for(const bank of shore.banks)for(const yaw of [-1,0,1]){
    const {x,z}=bank.point
    frog.restore({...frog.snapshot(),site:'shelf',spot:[x,z,yaw]},0)
    rig.update()
    for(const p of points()){
      const ground=surfaces.cast(p.clone().setY(bank.point.y+.16),p.clone().setY(0),0,true)
      assert.ok(ground && Math.abs(p.y-ground.point.y-.04)<.001)
    }
  }
})

test('one croak per crankiness change, in both directions, without replaying offline changes',()=>{
  const pop=population()
  for(const fly of pop.flies)fly.absent=500
  const frog=new Bullfrog(pop,shore,()=>{},randomSource(17))
  frog.disturb('tap')
  assert.equal(frog.reaction,1)
  assert.equal(frog.crankiness,40)
  let starts=0
  for(let i=0;i<50;i++){
    frog.update(.05,1,false)
    if(frog.callTime<=.05)starts++
    assert.equal(frog.voice,frog.throat)
  }
  assert.equal(starts,1)
  const fresh=()=>new Bullfrog(pop,shore,()=>{},randomSource(12))
  const hungry=fresh()
  hungry.restore({...hungry.snapshot(),crankiness:9.98,hunger:80},0)
  hungry.update(.1,1,false)
  assert.ok(hungry.crankiness>10 && hungry.calling && hungry.reaction===1)
  const mud=fresh()
  mud.restore({...mud.snapshot(),site:'mud',spot:[.88,4.95,0],crankiness:100},0)
  const calls=[]
  for(let i=0;i<805;i++){
    mud.update(.05,1,false)
    if(mud.callTime===0)calls.push([mud.crankiness,mud.reaction])
  }
  assert.deepEqual(calls,[90,80,70,60,50,40,30,20,10,0].map(n=>[n,-1]))
  const away=fresh()
  away.restore({...away.snapshot(),crankiness:80},120)
  away.update(.05,1,false)
  assert.ok(!away.calling && away.voice===0)
})

test('the softer meal grumble waits for the swallow to finish',()=>{
  const {frog}=ambush()
  frog.crankiness=35
  let calls=0
  for(let i=0;i<135;i++){
    frog.update(.05,1,false)
    if(frog.hunting)assert.equal(frog.calling,false)
    if(frog.callTime===0){
      assert.equal(frog.meals,1)
      assert.equal(frog.reaction,-1)
      calls++
    }
  }
  assert.equal(calls,1)
})

test('a miss gives only the escaping fly a delayed reply, then both lines expire',()=>{
  const {frog,pop,fly}=ambush()
  const events=[],history=[]
  frog.report=(...fact)=>history.push([1,50,fact])
  for(let i=0;i<155;i++){
    fly.speech.update(.05)
    frog.update(.05,1,false)
    if(frog.extension>.15)fly.position.z+=2
    for(const {speech} of [frog,fly]){
      if(speech.visible && !events.includes(speech.text))events.push(speech.text)
    }
    assert.ok(pop.flies.slice(1).every(f=>!f.speech.text))
  }
  assert.deepEqual(events,['Uggh...','Fast food!'])
  assert.deepEqual(history,[[1,50,['dodge',fly.id,'gus']]])
  const fresh=new FlyPopulation(layout,surfaces,randomSource(364),shore.banks,lastFlyId(history))
  assert.ok(fresh.flies.every(f=>f.id>fly.id))
  assert.ok(!frog.speech.text && !fly.speech.text)
  assert.ok(fly.alive)
})

test('a fly finishes its dart and holds for its reply, which cannot outlive the fly',()=>{
  const pop=population(),fly=pop.flies[0]
  fly.speech.say('Fast food!',{delay:.8})
  pop.update(1,0,false)
  assert.ok(fly.speech.visible)
  const arrived=fly.position.clone()
  pop.update(.4,0,false)
  assert.ok(arrived.distanceTo(fly.position)<.001)
  assert.ok(pop.consume(fly.id,fly.position,.1))
  assert.ok(!fly.speech.text)
})

test('Gus only muses when fed and calm, a poke interrupts him, and speech is transient',()=>{
  const pop=population()
  pop.flies.forEach(f=>f.absent=999)
  const make=()=>new Bullfrog(pop,shore,()=>{},randomSource(23))
  const fed=make(),hungry=make(),cranky=make()
  fed.hunger.value=cranky.hunger.value=0
  hungry.hunger.value=75
  cranky.crankiness=85
  let mused=false
  for(let i=0;i<1200;i++){
    for(const f of [fed,hungry,cranky])f.update(.1,1,false)
    assert.ok(!hungry.speech.text && !cranky.speech.text)
    if(!fed.speech.visible)continue
    assert.equal(fed.speech.text,'...')
    assert.ok(!fed.motion && fed.site!=='mud')
    mused=true
    break
  }
  assert.ok(mused)
  fed.disturb('tap')
  assert.equal(fed.speech.text,'Arggh..')
  assert.ok(fed.speech.visible)
  fed.update(.25,1,false)
  const age=fed.speech.age
  fed.update(0,1,false)
  assert.equal(fed.speech.age,age)
  const restored=make()
  restored.restore(fed.snapshot(),0)
  assert.ok(!restored.speech.text)
  for(let i=0;i<20;i++)fed.update(.1,1,false)
  assert.ok(!fed.speech.visible)
})
