import assert from 'node:assert/strict'
import test from 'node:test'
import { Texture, Vector3 } from 'three'
import { randomSource } from '../src/world/habitat.ts'
import { ShellGame } from '../src/world/shellGame.ts'
import { Lagoon } from '../src/world/shrimp.ts'
import { AirCrew } from '../src/world/dragonfly.ts'
import { dragonflyModels } from '../src/world/dragonflyModel.ts'
import { makeUniforms } from '../src/world/space.ts'
import { snapshot } from '../src/save.ts'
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

test('a recon agent draws a visible defender onto a real detour once per raid',()=>{
  for(const wet of [false,true]){
    const {game,v,c,air,lagoon}=round()
    const crew=wet?lagoon:air
    const [scout,guard]=wet?lagoon.shrimp:air.members
    Object.assign(scout,{team:0,role:'recon',wait:0,cool:0,hunger:0})
    Object.assign(guard,{team:1,role:'defence',wait:0,cool:0,hunger:0,order:'watch'})
    const mark=wet?lagoon.water(new Vector3(1.8,-6.3,6.3)):new Vector3(1.7,3.9,4.4)
    scout.position.copy(mark)
    guard.position.copy(mark).x+=.25
    const start=guard.position.clone(),facts=[]
    game.report=(...entry)=>facts.push(entry)
    v.go('raid',paths.station(c.home),wet?'sand':'bank')
    assert.equal(crew.divert(scout,v),false)
    v.failures=3
    guard.order='rescue'
    assert.equal(crew.divert(scout,v),false)
    guard.order='watch'
    guard.position.x+=20
    assert.ok(crew.divert(scout,v))
    assert.equal(v.feint,'sent')
    assert.equal(guard.order,'watch')
    assert.equal(facts.length,0)
    guard.position.copy(start)
    // Draw the guard during the approach, before reaching the crossing.
    assert.equal(v.atCrossing,false)
    assert.ok(crew.divert(scout,v))
    assert.equal(v.feint,'bit')
    assert.equal(guard.order,'inspect')
    assert.ok(guard.path.length && scout.path.length)
    assert.deepEqual(guard.position,start)
    assert.ok(guard.path.at(-1).distanceTo(start)>4)
    if(wet)lagoon.followPath(guard,.05)
    else air.fly(guard,.05)
    assert.ok(guard.position.distanceTo(start)>0 && guard.position.distanceTo(start)<.4)
    assert.deepEqual(facts,[['decoy',wet?{shrimp:scout.seed}:{dragonfly:scout.seed},v.major]])
    assert.equal(crew.divert(scout,v),false)
    v.homeward('retreat')
    assert.equal(v.feint,'ready')
  }
})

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

test('Skiff’s pilot declines both crews, including the emergency hire at a cage',()=>{
  const r=round(),{air,v}=r
  const d=air.pilot
  assert.ok(d && !d.available)
  assert.equal(air.members.filter(m=>m.available).length,2)
  air.hire(d,0)
  air.hire(d,1)
  assert.equal(d.team,-1)
  spring(r,1)
  v.caged=6
  d.position.copy(v.latch())
  air.decide(d)
  assert.equal(d.team,-1)
  assert.equal(d.role,'wild')
  assert.equal(d.order,'lookout')
  assert.ok(v.detained)
  const rows=air.snapshot(),schema=snapshot.shape.dragonflies
  const saved=rows.find(row=>row.pilot)
  assert.ok(saved)
  assert.ok(!schema.safeParse([{...saved,team:0,role:'recon'}]).success)
  assert.ok(!schema.safeParse([saved,{...saved,seed:saved.seed+1}]).success)
  const copy=round().air
  copy.restore(schema.parse(rows.reverse()))
  assert.equal(copy.pilot.seed,d.seed)
  assert.notEqual(copy.pilot.index,d.index)
  assert.equal(copy.pilot.name,d.name)
})

test('old saves keep every hired dragonfly and reserve the next wild arrival if needed',()=>{
  const {air}=round()
  const legacy=air.snapshot().slice(0,2).map(({pilot,...row},team)=>({...row,team,role:'recon'}))
  air.restore(legacy)
  assert.equal(air.pilot,undefined)
  air.arrival=0
  air.update(.05)
  for(const row of legacy)assert.equal(air.crew(row.team,row.role).seed,row.seed)
  assert.equal(air.pilot.team,-1)
  assert.equal(air.snapshot().filter(row=>row.pilot).length,1)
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
  assert.equal(rows.filter(d=>d.pilot && d.team<0).length,1)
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
