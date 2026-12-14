import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, PerspectiveCamera, Raycaster, ShaderMaterial, Vector3 } from 'three'
import { habitat, randomSource, bed } from '../src/world/habitat.ts'
import { HabitatClock } from '../src/world/clock.ts'
import { places } from '../src/world/places.ts'
import { SwimSpace } from '../src/world/swim.ts'
import { Sight } from '../src/world/sight.ts'
import { Navigation } from '../src/world/navigation.ts'
import { Swimmer } from '../src/world/roaming.ts'
import { pebbles } from '../src/world/pebbles.ts'
import { frameCamera } from '../src/world/view.ts'
import { weather } from '../src/world/weather.ts'
import { MeshData, LEAF } from '../src/world/mesh.ts'
import { Scenery } from '../src/world/scenery.ts'

const layout=habitat(), space=new SwimSpace(layout), sight=new Sight(layout)
const sites=places(layout)
const site=id=>sites.find(p=>p.id===id)
const start=new Vector3(-1,-3.7,4)
const small=new Navigation(space,.26,sites)
const large=new Navigation(space,.4,sites)
const material=new ShaderMaterial()
const makePair=()=>{
  const random=randomSource(372)
  return [
    new Swimmer(start,small,sites,{radius:.26,speed:1.96,turnRate:4.3},random),
    new Swimmer(new Vector3(1,-3.7,4),large,sites,{radius:.4,speed:1.54,turnRate:2.5},random),
  ]
}

test('groves share vertices, retain waterline triangles and restore both banks after a reflection',()=>{
  const raw=new MeshData(),land=new Scenery()
  function leaf(x,y,z,flex=0){
    for(const p of [[x,y,z],[x+.1,y,z],[x,y+.1,z]])raw.indices.push(raw.point(new Vector3(...p),1,LEAF,0,0,flex))
  }
  leaf(1.1,.35,0,.2) // outside the view until it sways
  leaf(0,-.7,0)
  leaf(0,-.03,0)
  leaf(0,.6,-12)
  const source=raw.build()
  land.grove(source,material)
  assert.deepEqual([...source.index.array],raw.indices)
  const visible=()=>land.children.filter(m=>m.visible).flatMap(m=>[...m.geometry.index.array]).sort((a,b)=>a-b)
  assert.deepEqual(visible(),raw.indices)
  for(const m of land.children)assert.equal(m.geometry.attributes.position,source.attributes.position)
  const view=new Matrix4()
  land.clip(view,1)
  assert.deepEqual(visible(),[0,1,2,6,7,8])
  land.clip(view,-1)
  assert.deepEqual(visible(),[3,4,5,6,7,8])
  land.clip(view)
  assert.deepEqual(visible(),raw.indices.slice(0,9))
  land.clip(view.makeScale(.01,.01,.01))
  assert.deepEqual(visible(),raw.indices)
})

test('named destinations cover all habitat types, with water access and dry perches',()=>{
  assert.equal(new Set(sites.map(p=>p.id)).size,sites.length)
  assert.equal(new Set(sites.map(p=>p.kind)).size,7)
  for(const place of sites){
    if(place.medium==='land'){
      assert.ok(place.position.y>0)
      assert.ok(space.obstacle(place.position,.26))
      continue
    }
    const path=small.plan(start,place.position)
    assert.ok(path,place.name)
    assert.ok(path[0].equals(start) && path.at(-1).equals(place.position))
    for(let i=1;i<path.length;i++)assert.ok(space.clear(path[i-1],path[i],.26),place.name)
  }
})

test('a small swimmer routes around the rock, a wider body cannot squeeze inside',()=>{
  const tunnel=site('tunnel').position
  assert.equal(space.clear(start,tunnel,.26),false)
  assert.ok(small.plan(start,tunnel).length>2)
  assert.equal(new Navigation(space,.74,sites).plan(start,tunnel),null)
  assert.equal(makePair()[0].goTo(site('island')),false)
})

test('sight follows the observer and a new hiding place breaks the sightline',()=>{
  const [a,b]=makePair()
  const p=site('slate').position
  assert.ok(sight.hidden(new Vector3(0,1.06,23),p,.3))
  assert.equal(sight.hidden(b.position,p,.3),false)
  assert.ok(a.seekCover(b,sight))
  assert.ok(sight.hidden(b.position,a.destination.position,a.radius))
  for(let i=0;i<800 && a.moving;i++)a.update(.025,b,sight)
  assert.ok(a.position.distanceTo(a.destination.position)<1e-5)
  assert.ok(sight.hidden(b.position,a.position,a.radius))
})

test('moving probes respect speed, turn, collision and clearance over five simulated minutes',()=>{
  const pair=makePair()
  pair[0].goTo(site('tunnel'))
  pair[1].goTo(site('roots'))
  const dt=.025
  for(let i=0;i<12000;i++){
    pair.forEach((swimmer,j)=>{
      const prev=swimmer.position.clone(), heading=swimmer.heading.clone()
      swimmer.update(dt,pair[1-j],sight,i>9000)
      assert.ok(swimmer.position.distanceTo(prev)<=dt*swimmer.body.speed+1e-6)
      assert.ok(heading.angleTo(swimmer.heading)<=dt*swimmer.body.turnRate+1e-6)
      assert.ok(space.clear(prev,swimmer.position,swimmer.radius))
      assert.ok(pair[0].position.distanceTo(pair[1].position)>pair[0].radius+pair[1].radius)
    })
  }
  for(const swimmer of pair)assert.ok(swimmer.visits.size>=6)
})

test('a blocked swimmer can replan from its current position without teleporting',()=>{
  const [a]=makePair()
  const goal=site('pool')
  assert.ok(a.goTo(goal))
  const blocker={position:goal.position.clone().lerp(a.position,.5),radius:.36}
  for(let i=0;i<400 && !a.recoveries;i++)a.update(.025,blocker,sight)
  assert.ok(a.recoveries)
  const stalled=a.position.clone()
  for(let i=0;i<200;i++)a.update(.025,blocker,sight)
  assert.ok(a.position.distanceTo(stalled)>.5)
})

test('fixed light leaves the habitat time and night behaviour running on either clock',()=>{
  const c=new HabitatClock()
  c.update(180)
  assert.equal(c.phase,'dusk')
  c.update(180)
  assert.equal(c.time,'00:00')
  assert.equal(c.day,2)
  assert.ok(c.isNight)
  c.update(180)
  assert.equal(c.phase,'dawn')
  c.update(30)
  assert.ok(c.sky.x>0 && c.sky.y>0)
  c.fix('day')
  assert.equal(c.time,'07:00')
  assert.equal(c.mode,'cycle')
  const noon=c.sun.clone()
  c.update(760)
  assert.equal(c.time,'08:20')
  assert.equal(c.day,3)
  assert.ok(c.sun.equals(noon))
  c.sync('local',new Date(2026,3,1,23,59))
  assert.ok(c.isNight)
  assert.equal(c.phase,'night')
  assert.equal(c.lightPhase,'day')
  assert.equal(c.sky.y,1)
  assert.equal(c.daylight.w,1)
  c.update(0,new Date(2026,3,2,0,1))
  assert.equal(c.time,'23:59')
  c.update(.1,new Date(2026,3,2,0,1))
  assert.equal(c.time,'00:01')
  assert.equal(c.day,4)
  assert.ok(c.sun.equals(noon))
  c.follow()
  assert.equal(c.lightPhase,'night')
  assert.equal(c.mode,'local')
  assert.equal(c.time,'00:01')
  assert.ok(!c.sun.equals(noon))
})

test('locking a transition, changing presets and resuming automatic light preserve clock and weather',()=>{
  const c=new HabitatClock()
  c.weather='mist'
  c.update(165)
  const sky=c.sky.clone(),sun=c.sun.clone()
  c.fix()
  c.update(55)
  assert.ok(c.sky.equals(sky) && c.sun.equals(sun))
  assert.equal(c.time,'19:20')
  assert.equal(c.snapshot().fixedHour,17.5)
  for(const light of ['night','dawn','day','dusk']){
    c.fix(light)
    assert.equal(c.lightPhase,light)
    assert.ok(c.isNight)
    assert.equal(c.day,1)
    assert.equal(c.time,'19:20')
    assert.equal(c.seconds,220)
    assert.equal(c.mist,1)
  }
  c.follow()
  assert.equal(c.snapshot().fixedHour,undefined)
  assert.ok(c.sky.equals(c.daylight))
})

test('return visits advance calendar time without replaying weather or moving paused time',()=>{
  const clock=new HabitatClock()
  const saved={mode:'cycle',hour:22,day:4,weather:'rain'}
  clock.restore(saved,780,false)
  assert.equal(clock.day,6)
  assert.equal(clock.hour,0)
  assert.equal(clock.rain,1)
  assert.equal(clock.seconds,0)
  clock.restore(saved,780,true)
  assert.deepEqual(clock.snapshot(),saved)
  clock.restore({...saved,mode:'fixed'},86400,false)
  assert.equal(clock.hour,22)
  assert.equal(clock.day,4)
  const upgraded={...saved,fixedHour:22}
  assert.deepEqual(clock.snapshot(),upgraded)
  clock.update(90)
  assert.equal(clock.day,5)
  assert.equal(clock.hour,1)
  assert.equal(clock.snapshot().fixedHour,22)
  clock.restore({...saved,fixedHour:12},780,false)
  assert.equal(clock.day,6)
  assert.equal(clock.hour,0)
  assert.equal(clock.lightPhase,'day')
  assert.ok(clock.isNight)
  clock.restore({...saved,fixedHour:0},780,true)
  assert.deepEqual(clock.snapshot(),{...saved,fixedHour:0})
  clock.restore({...saved,mode:'local'},3600,false,new Date(2026,3,2,0,15))
  assert.equal(clock.day,5)
  assert.equal(clock.time,'00:15')
})

test('stone saves restore position and rotation atomically and reject overlaps',()=>{
  const original=pebbles(space,sight,material)
  const fresh=pebbles(space,sight,material)
  assert.ok(original.push(0,new Vector3(-1,0,.5)))
  for(let n=0;n<200;n++)original.update(.025)
  const saved=original.snapshot()
  assert.notDeepEqual(fresh.snapshot(),saved)
  assert.ok(fresh.restore(saved))
  fresh.stones.forEach(({mesh},id)=>{
    assert.ok(mesh.position.distanceTo(original.stones[id].mesh.position)<1e-6)
    assert.ok(mesh.quaternion.angleTo(original.stones[id].mesh.quaternion)<1e-6)
  })
  const before=fresh.snapshot()
  saved[1]=saved[0]
  assert.equal(fresh.restore(saved),false)
  assert.deepEqual(fresh.snapshot(),before)
})

test('weather varies between quiet spells, isolated mist and showers, with immediate overrides',()=>{
  const c=new HabitatClock(randomSource(42))
  const gaps=new Set(), showers=new Set()
  let clear=0,wet=0,events=0
  for(let i=0;i<7200;i++){
    c.update(1)
    assert.ok(c.rain>=0 && c.rain<=1 && c.mist>=0 && c.mist<=1)
    if(!c.mist)clear++
    else if(clear){gaps.add(clear);events++;clear=0}
    if(c.rain)wet++
    else if(wet){showers.add(wet);wet=0}
  }
  assert.ok(events>10 && gaps.size>5 && showers.size>3)
  assert.ok(Math.min(...gaps)>=89)
  const mistOnly=new HabitatClock(()=>.9)
  mistOnly.update(345)
  assert.ok(mistOnly.mist>.5 && mistOnly.rain===0)
  c.weather='rain'
  c.update(0)
  assert.equal(c.rain,1)
  c.weather='clear'
  c.update(0)
  assert.equal(c.rain+c.mist,0)
})

test('leaves fall at irregular canopy-wide intervals, float, sink and settle',()=>{
  let impacts=0
  const w=weather(layout,{rain:{value:0},mistLevel:{value:0}},material,space,p=>{
    impacts++
    assert.equal(p.y,0)
  },randomSource(55))
  const seen=w.leaves.map(()=>new Set())
  const starts=[]
  let last
  for(let i=0;i<14400;i++){
    const t=i/20
    w.update(t)
    let active=0
    w.leaves.forEach((leaf,j)=>{
      seen[j].add(leaf.state)
      if(leaf.state!=='waiting')active++
      if(leaf.state==='falling' && leaf.start===t){
        assert.notEqual(leaf,last)
        last=leaf
        starts.push(t)
      }
    })
    assert.ok(active<=1)
  }
  const gaps=starts.map((start,i)=>start-(starts[i-1]??0))
  assert.ok(gaps.length>=6 && gaps.length<=16)
  assert.ok(gaps.every(gap=>gap>=45 && gap<=105.05))
  assert.ok(Math.max(...gaps)-Math.min(...gaps)>10)
  assert.ok(impacts>w.leaves.length)
  assert.ok(seen.some(states=>['falling','floating','sinking','settled'].every(s=>states.has(s))))
})

test('a pointer ray and resident push move loose stones and they settle within gravel clearance',()=>{
  const props=pebbles(space,sight,material)
  const camera=new PerspectiveCamera()
  frameCamera(camera,1440,900,0,-3.45,0,2.32)
  props.group.updateMatrixWorld()
  const old=props.stones.map(o=>o.mesh.position.clone())
  for(const [id,p] of old.entries()){
    if(id<3){
      const ray=new Raycaster()
      ray.setFromCamera(p.clone().project(camera),camera)
      assert.equal(props.pick(ray)?.object.userData.id,id)
      assert.ok(props.interact(ray))
    }else assert.ok(props.push(id,new Vector3(1,0,0)))
  }
  for(let i=0;i<200;i++)props.update(.025)
  props.stones.forEach(({mesh,r,velocity},i)=>{
    const p=mesh.position
    assert.ok(old[i].distanceTo(p)>.05)
    assert.equal(velocity.length(),0)
    assert.ok(p.y+r<=bed(p.x,p.z)+.68)
    assert.equal(space.solid(p,r),null)
  })
})
