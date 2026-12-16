import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, Texture } from 'three'
import { make, crabPaths as paths, sight, water } from './residents.mjs'
import { randomSource } from '../src/world/habitat.ts'
import { ShellGame } from '../src/world/shellGame.ts'
import { Lagoon } from '../src/world/shrimp.ts'
import { Fashion } from '../src/world/fashion.ts'
import { AirCrew } from '../src/world/dragonfly.ts'
import { NightGarden } from '../src/world/nightGarden.ts'
import { nightModel } from '../src/world/nightModel.ts'
import { patches, pumpkinDoor, landEdges } from '../src/world/patches.ts'
import { makeUniforms } from '../src/world/space.ts'
import { Speech } from '../src/world/speech.ts'
import { Journal } from '../src/world/journal.ts'
import { HabitatClock } from '../src/world/clock.ts'

function household(seed=75){
  const {o,gus,flies}=make(seed)
  const game=new ShellGame(paths,sight,()=>{},randomSource(seed))
  const lagoon=new Lagoon(water,sight,game,o,randomSource(235+seed))
  const gandalf={position:new Vector3(2,.82,2),speech:new Speech(),challenge:-1,unseen:12,today:1,tally:3}
  const f=new Fashion(lagoon,gandalf,sight,1,randomSource(653+seed))
  const air=f.air=new AirCrew(game,sight,flies,randomSource(112+seed))
  const n=f.garden=new NightGarden(f,gandalf,sight,1,randomSource(359+seed))
  return {n,f,game,air,gus,gandalf,p:n.pumpkin}
}

test('the daylight circuit crosses the whole habitat and lunch needs a witness',()=>{
  const {n,p,gandalf}=household()
  let far=-50
  for(let i=0;i<1800;i++){
    if(p.mode==='dine' && !p.walking)break
    n.update(.05,1,10)
    assert.ok(p.position.y>0 && landEdges.includes(p.site.edge))
    far=Math.max(far,p.position.x)
  }
  assert.ok(far>47)
  assert.equal(p.meals,0)
  const participants=n.neighbours.bind(n)
  n.neighbours=()=>[]
  for(let i=0;i<50;i++)n.update(.05,1,11)
  assert.equal(p.meals,0)
  gandalf.position.copy(p.position).add(new Vector3(0,.6,0))
  n.neighbours=participants
  for(let i=0;i<20;i++)n.update(.05,1,11)
  assert.equal(p.alibi,1)
  assert.ok(p.witness && p.eating && n.bites[p.choice])
  assert.equal(p.meals,1)
  for(let i=0;i<2200;i++)n.update(.05,1,14)
  assert.equal(p.meals,1)
  assert.ok(p.inside)
  assert.deepEqual(p.site,pumpkinDoor)
  const restored=household(88)
  restored.n.restore(n.snapshot())
  for(let i=0;i<100;i++)restored.n.update(.05,1,15)
  assert.equal(restored.p.tour,1)
  assert.ok(restored.p.inside)
  assert.equal(restored.p.witness,p.witness)
})

function lastSecond(){
  const family=household()
  const {n,p}=family
  const a=n.crickets[0],site={edge:29,t:.42}
  a.plant=10
  a.wait=20
  a.site={...site}
  a.place(0)
  a.hidden=false
  Object.assign(p,{site:{edge:29,t:.41},night:1,budget:70,target:0,porch:0})
  n.change('pounce')
  p.place(0)
  for(let i=0;i<19;i++)n.update(.05,1,23.9)
  assert.equal(p.mode,'pounce')
  return {...family,a}
}

test('a saved pounce survives midnight or a pause but cannot cross an intervening daylight',()=>{
  const save=lastSecond().n.snapshot()
  for(const [seconds,paused,valid] of [[40,false,true],[340,false,false],[640,false,false],[640,true,true]]){
    const {n,p}=household()
    const clock=new HabitatClock()
    clock.restore({mode:'cycle',day:1,hour:23.9,weather:'clear'},seconds,paused)
    n.restore(structuredClone(save))
    if(paused){
      n.update(0,clock.day,clock.hour)
      assert.equal(p.mode,'pounce')
      assert.equal(p.hunts,0)
    }
    for(let j=0;j<12;j++){
      clock.update(.05)
      n.update(.05,clock.day,clock.hour)
    }
    assert.equal(p.hunts,Number(valid))
    assert.equal(n.crickets[0].alive,!valid)
    if(seconds===640 && !paused){
      for(let j=0;j<1200 && p.night===1;j++){
        clock.update(.05)
        n.update(.05,clock.day,clock.hour)
      }
      assert.equal(p.night,2)
      assert.equal(p.hunts,0)
    }
  }
})

test('a witness arriving at the last moment stops the catch',()=>{
  const {n,p,a,gandalf}=lastSecond()
  const before=a.alertness
  gandalf.position.copy(a.position).add(new Vector3(0,1,0))
  for(let i=0;i<10;i++)n.update(.05,1,23.9)
  assert.ok(a.alive && !n.missing)
  assert.equal(p.hunts,0)
  assert.notEqual(p.mode,'pounce')
  assert.ok(p.bluff>2 && p.speech.visible && p.speed===0)
  assert.ok(a.alertness>before && a.speech.text.includes('leaf'))
  assert.equal(p.meals,0)
  for(let i=0;i<60;i++)n.update(.05,1,23.9)
  assert.equal(p.bluff,0)
  assert.ok(a.alive)
})

test('an isolated loss raises alertness and leaves a vacancy for one whole intervening day',()=>{
  const {n,p,a,f,gandalf}=lastSecond()
  const book=new Journal(f,gandalf,1)
  for(let i=0;i<6;i++)n.update(.05,1,23.9)
  assert.equal(p.hunts,1)
  assert.ok(!a.alive && n.missing.id===a.id && a.returnDay===3)
  assert.equal(n.crickets.filter(c=>c.alive).length,5)
  assert.ok(n.crickets.slice(1).every(c=>c.alertness>=90))
  book.observe(1439)
  book.newDay(2)
  assert.equal(book.last.missing,a.id)
  assert.deepEqual(book.last.highlights,[[1439,'missing',a.id]])
  const {n:copy}=household(15)
  copy.restore(n.snapshot())
  for(let i=0;i<1500;i++)copy.update(.05,2,1)
  assert.equal(copy.pumpkin.night,1)
  assert.ok(copy.pumpkin.inside && !copy.crickets[0].alive)
  for(let i=0;i<300;i++)copy.update(.1,2,13)
  assert.ok(copy.crickets[1].alertness<n.crickets[1].alertness-5)
  copy.update(.05,2,23.9)
  assert.ok(!copy.crickets[0].alive)
  copy.update(.05,3,0)
  assert.ok(copy.crickets[0].alive)
  assert.notEqual(copy.crickets[0].name,a.name)
  assert.equal(new Set(copy.crickets.map(c=>c.name)).size,6)
})

test('crickets hide in daylight, eat and chirp at night, and share a rumour without leaving the support',()=>{
  const {n}=household()
  n.update(.1,1,12)
  assert.ok(n.crickets.every(c=>c.hidden && !c.chirp))
  const a=n.crickets[0],b=n.crickets[1]
  b.site={edge:a.site.edge,t:a.site.t-.025}
  b.plant=a.plant
  a.hunger=70
  a.wait=b.wait=20
  b.nextSong=0
  b.hunger=20
  n.update(.05,1,20)
  assert.ok(a.meals && a.eating && n.bites[0] && b.chirp)
  assert.ok(n.crickets.every(c=>!c.hidden && c.position.y>0))
  for(let j=0;j<80;j++)n.update(.05,1,20)
  n.random=()=>0
  n.whispers()
  assert.ok(a.speech.text && b.speech.text)
  const before=n.snapshot()
  n.update(0,1,20)
  assert.deepEqual(n.snapshot(),before)
})

test('all leaf patches and the door are connected by dry paths, including the treetops',()=>{
  for(const from of [...patches,pumpkinDoor])for(const to of [...patches,pumpkinDoor]){
    for(const leg of paths.route(from,to))assert.ok(landEdges.includes(leg.edge))
  }
  const {n}=household()
  const rig=nightModel(n,makeUniforms(new Texture(),new Texture()))
  n.update(.05,1,19.6)
  rig.update()
  for(const root of [rig.group,rig.beds]){
    root.updateMatrixWorld(true)
    root.traverse(item=>{
      assert.ok(item.matrixWorld.elements.every(Number.isFinite))
      if(item.isMesh)assert.ok(item.geometry.getAttribute('position').array.every(Number.isFinite))
    })
  }
})
