import assert from 'node:assert/strict'
import test from 'node:test'
import { Texture, Vector3 } from 'three'
import { randomSource } from '../src/world/habitat.ts'
import { ShellGame } from '../src/world/shellGame.ts'
import { Lagoon } from '../src/world/shrimp.ts'
import { AirCrew } from '../src/world/dragonfly.ts'
import { dragonflyModels } from '../src/world/dragonflyModel.ts'
import { makeUniforms } from '../src/world/space.ts'
import { Speech } from '../src/world/speech.ts'
import { make, crabPaths as paths, sight, water } from './residents.mjs'

function round(){
  const {flies,o}=make(75)
  o.act='sleep'
  const game=new ShellGame(paths,sight,()=>{},randomSource(75))
  const air=new AirCrew(game,sight,flies,randomSource(823))
  const lagoon=new Lagoon(water,sight,game,o,randomSource(311))
  const [v,c]=game.pair
  return {air,game,lagoon,v,c}
}
function spring({v,c,game},edge,kind='cage'){
  const site={edge,t:.79}
  c.trap={...site}
  c.trapKind=kind
  c.wait=8
  Object.assign(v.site,site)
  v.go('raid',paths.station(c.home))
  v.pose(0)
  game.update(.01)
  assert.equal(c.sprung,1)
  assert.equal(v.job,'retreat')
  assert.equal(c.trap,undefined)
}

test('a cage holds on reload, then opens only after a rescue in the correct medium',()=>{
  for(const edge of [1,4,7]){
    const r=round()
    spring(r,edge)
    const {air,game,lagoon,v}=round()
    game.restore(r.game.snapshot())
    const start=v.position.clone()
    const wet=edge===7
    assert.equal(v.underwater,wet)
    for(let i=0;i<38;i++){
      game.update(.05)
      if(wet)air.update(.05)
      else lagoon.update(.05)
    }
    assert.ok(v.caged)
    assert.deepEqual(v.position,start)
    const crew=wet?lagoon:air
    const agent=(wet?lagoon.shrimp:air.members)[0]
    crew.hire(agent,0)
    agent.position.copy(v.position).add(new Vector3(.45,2,.43))
    agent.order=wet?'roam':'patrol'
    agent.path=[]
    agent.think=agent.check=0
    for(let i=0;i<150 && v.caged;i++){game.update(.05);crew.update(.05)}
    assert.ok(v.opening && !v.detained)
    assert.ok(agent.position.distanceTo(v.latch())<.56)
    assert.equal(agent.tasks,1)
    assert.equal(agent.rank,'Private')
    if(!wet)assert.equal(agent.rescues,1)
    for(let i=0;i<32;i++)game.update(.05)
    assert.ok(v.position.distanceTo(start)>.1)
  }
})

test('banking a captured shell frees the prisoner even without a crew',()=>{
  const r=round()
  spring(r,1)
  const {game,v,c}=r
  for(let i=0;i<2400 && v.caged;i++)game.update(.05)
  assert.equal(c.captures,1)
  assert.ok(!v.detained)
})

test('a static trap drops the stolen shell once, then sends the crab home',()=>{
  const r=round()
  r.v.loot='stolen'
  r.c.shells=0
  spring(r,4,'spark')
  const p=r.v.position.clone()
  for(let i=0;i<20;i++)r.game.update(.05)
  assert.equal(r.v.loot,'none')
  assert.ok(r.c.drop && r.v.shock && !r.v.caged)
  assert.deepEqual(r.v.position,p)
  for(let i=0;i<44;i++)r.game.update(.05)
  assert.ok(!r.v.detained && r.v.position.distanceTo(p)>.1)
  assert.equal(r.c.sprung,1)
})

test('natural air recruitment fills separate jobs and delivers scouting reports',()=>{
  const {game,air}=round()
  for(let i=0;i<2200;i++){
    game.update(.05)
    air.update(.05)
  }
  for(const team of [0,1]){
    assert.ok(air.crew(team,'defence'))
    assert.ok(air.crew(team,'recon').tasks && game.pair[team].reports)
  }
  const rows=air.snapshot()
  assert.equal(rows.filter(d=>d.team<0).length,3)
  assert.equal(new Set(air.members.map(d=>d.name)).size,7)
  const copy=round().air
  copy.restore(rows)
  assert.deepEqual(copy.snapshot(),rows)
  const rig=dragonflyModels(copy,makeUniforms(new Texture(),new Texture()))
  rig.update()
  rig.group.traverse(obj=>{
    if(obj.isMesh)assert.ok(obj.geometry.getAttribute('position').array.every(Number.isFinite))
  })
})

test('quieter bubbles keep key events at habitat scale and bring conversation back in close-up',()=>{
  const line=new Speech()
  line.say('Likewise.')
  assert.ok(line.show(false,1) && !line.show(true,1) && line.show(true,3))
  line.say('Case closed.',{important:true,delay:.5})
  assert.ok(!line.show(true,1))
  line.update(1)
  assert.ok(line.show(true,1))
})
