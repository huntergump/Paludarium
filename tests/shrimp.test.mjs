import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Texture, Vector3 } from 'three'
import { randomSource } from '../src/world/habitat.ts'
import { ShellGame } from '../src/world/shellGame.ts'
import { Lagoon, pipe, sidelines } from '../src/world/shrimp.ts'
import { shrimpModels, smallHit } from '../src/world/shrimpModel.ts'
import { makeUniforms } from '../src/world/space.ts'
import { habitatDay } from '../src/save.ts'
import { crabPaths as paths, make, sight, water } from './residents.mjs'

const open={blocked:()=>false}
function setup(seed=1,eyes=sight){
  const {o,gus}=make(seed)
  const g=new ShellGame(paths,eyes,()=>{},randomSource(seed))
  const l=new Lagoon(water,eyes,g,o,randomSource(seed+30))
  return {o,gus,g,l,v:g.pair[0],c:g.pair[1],s:l.shrimp[0]}
}

test('reserves enter through the pipe, only one of each post per team and three civilians',()=>{
  const {l,o,g}=setup()
  o.act='sleep'
  const births=new Set()
  assert.equal(l.wild,3)
  for(const team of [0,0,1,1]){
    const s=l.shrimp.find(s=>s.team===-1 && s.alive && s.order!=='enter')
    l.hire(s,team)
    for(let i=0;i<240;i++){
      l.update(.05)
      for(const a of l.shrimp)if(a.order==='enter'){
        assert.ok(a.position.distanceTo(pipe.points.at(-1))<.63)
        births.add(a.seed)
      }
    }
  }
  assert.ok(births.size>=4)
  assert.equal(l.wild,3)
  assert.equal(l.snapshot().length,7)
  assert.equal(new Set(l.shrimp.map(s=>s.name)).size,7)
  assert.ok(new Set(l.shrimp.map(s=>s.design)).size>1)
  for(const id of [0,1]){
    assert.ok(l.crew(id,'defence') && l.crew(id,'recon'))
    l.hire(l.shrimp.find(s=>s.team===-1),id)
    assert.equal(l.wild,3)
  }
  const marks=l.crew(1,'defence')
  l.eaten(marks,g.pair[0])
  assert.equal(l.crew(1,'defence'),undefined)
  assert.equal(l.wild,3)
  assert.ok(g.pair[1].speech.text.includes(marks.name))
  assert.equal(g.pair[0].meals,1)
})

test('real sightings remain private until a surviving recon shrimp returns, even after reload',()=>{
  let blocked=true
  const eyes={blocked:()=>blocked}
  const {l,s,v,c}=setup(2,eyes)
  l.hire(s,0)
  c.base=2
  c.position.copy(paths.nodes[c.home])
  c.trap={edge:7,t:.82}
  c.site={...c.trap}
  s.position.copy(c.position).add(new Vector3(0,1.11,0))
  const other=l.shrimp[1]
  l.hire(other,1)
  other.position.copy(s.position)
  l.gather(s,c)
  assert.deepEqual(s.intel,{})
  blocked=false
  l.gather(s,c)
  assert.equal(s.intel.base,2)
  assert.deepEqual(s.intel.recon,[other.position.x,other.position.y])
  assert.equal(s.intel.route,'sand')
  assert.equal(v.known,0)
  s.position.copy(paths.point(c.trap)).setY(-5)
  l.gather(s,c)
  assert.deepEqual(s.intel.trap,c.trap)
  s.returning=true
  assert.equal(v.reports,0)
  const again=setup(9,eyes)
  again.l.restore(JSON.parse(JSON.stringify(l.snapshot())))
  const a=again.s
  assert.equal(a.seed,s.seed)
  assert.deepEqual(a.intel,s.intel)
  assert.ok(a.returning)
  a.position.copy(again.v.position).setY(-1)
  again.l.scout(a,again.v,again.c)
  assert.equal(again.v.known,2)
  assert.equal(again.v.lastTrap,7)
  assert.equal(again.v.reports,1)
  assert.equal(a.tasks,1)
  assert.deepEqual(a.intel,{})
  assert.equal(a.rank,'Private')
  l.eaten(s,c)
  assert.equal(v.reports,0)
  assert.equal(v.known,0)
  assert.ok(!l.snapshot().some(x=>x.seed===s.seed))
})

test('underwater tags recover stolen shells, a failed counter can cost a guard its life',()=>{
  for(const caught of [false,true]){
    const {l,g,v,c}=setup(14,open)
    const a=l.shrimp[1]
    l.hire(l.shrimp[0],0)
    l.hire(a,0)
    c.site={edge:7,t:.3}
    c.position.copy(paths.point(c.site))
    c.loot='stolen'
    c.homeward('haul')
    assert.ok(c.away && c.underwater)
    a.position.copy(c.position).add(new Vector3(0,1,0))
    l.random=()=>caught?0:.99
    l.defence(a,v,c)
    assert.ok(a.shot)
    for(let i=0;i<4;i++)l.tagRun(a,c,.05)
    if(caught){
      assert.equal(c.meals,1)
      assert.equal(c.loot,'stolen')
      assert.ok(!a.alive)
    }else{
      assert.equal(a.tasks,1)
      assert.equal(c.job,'retreat')
      assert.equal(c.loot,'none')
      assert.deepEqual(v.drop,c.site)
      assert.equal(v.tags,1)
      assert.equal(g.defend(0),false)
    }
  }
})

test('recon can flee a visible opponent, but a crab in claw range eats the scout and its notes',()=>{
  const {l,s,v,c,o}=setup(21,open)
  o.act='sleep'
  l.hire(s,0)
  l.random=()=>.01
  s.intel={base:2}
  c.position.set(0,-3,5)
  s.position.set(2,-3,5)
  l.decide(s)
  assert.ok(s.alive && s.flip && s.order==='flee')
  s.position.set(.31,-3,5)
  l.decide(s)
  assert.equal(c.meals,1)
  assert.equal(v.reports,0)
  assert.equal(v.known,0)
  assert.ok(!s.alive && v.speech.text.includes(s.name))
})

test('a scout can risk a close look at the seabed route without ever tagging the rival',()=>{
  for(const catchRoll of [0,.98]){
    const {l,s,c,v}=setup(21,open)
    l.hire(s,0)
    s.order='scout'
    c.site={edge:7,t:.72}
    c.position.copy(paths.point(c.site))
    s.position.copy(c.position).add(new Vector3(0,1.42,0))
    l.random=()=>0
    l.gather(s,c)
    assert.equal(s.intel.route,undefined)
    assert.ok(l.shadow(s,c))
    l.random=()=>catchRoll
    for(let i=0;i<4;i++)l.tagRun(s,c,.05)
    assert.equal(s.alive,catchRoll>0)
    if(s.alive)assert.equal(s.intel.route,'sand')
    else assert.equal(c.meals,1)
    assert.equal(v.tags,0)
    assert.equal(v.reports,0)
  }
})

test('fear, algae, earned promotions, office compliments and a real escape',()=>{
  const {l,s,o}=setup(2,open)
  const a=l.algae[0]
  o.act='sleep'
  s.position.copy(a.position)
  s.hunger=82
  l.graze(s)
  l.decide(s)
  assert.equal(s.meals,1)
  assert.ok(a.regrow>0 && s.hunger<40)
  const risk=s.risk
  l.flee(s,s.position.clone().add(new Vector3(1,0,0)))
  assert.ok(s.risk<risk && s.flip>0 && s.path.length)
  for(const p of s.path)assert.ok(!water.obstacle(p,.11))
  s.alert=0
  l.hire(s,0)
  const other=l.shrimp[1]
  l.hire(other,1)
  other.position.copy(s.position)
  s.speech.clear()
  other.speech.clear()
  l.encounters()
  assert.ok(s.speech.text && other.speech.text && s.greeting && other.greeting)
  const start=[s.vision,s.speed,s.loyalty,s.risk]
  for(const expected of ['Private','Private','Sergeant','Sergeant','Sergeant','Officer']){
    l.award(s)
    assert.equal(s.rank,expected)
  }
  ;[s.vision,s.speed,s.loyalty,s.risk].forEach((value,i)=>assert.ok(value>start[i]))
})

test('a failed shrimp is food on the next actual catch, but can still dodge the arm',()=>{
  for(const dodge of [false,true]){
    const {l,s,o}=setup(23)
    s.deal={state:'failed',pokes:2,left:0,rest:0}
    s.fear=100
    o.hunger.value=25
    s.position.copy(o.position).add(new Vector3(.65,0,0))
    assert.equal(o.huntShrimp(s,()=>l.eaten(s)),false)
    o.hunger.value=70
    assert.ok(o.huntShrimp(s,()=>l.eaten(s)))
    for(let i=0;i<6;i++)o.update(.05,false)
    assert.ok(o.reach>.65)
    if(dodge)s.position.x+=1
    for(let i=0;i<18;i++)o.update(.05,false)
    assert.equal(o.meals,dodge?0:1)
    assert.equal(s.alive,dodge)
    assert.equal(o.hunger.value<50,!dodge)
    if(!dodge){
      const old=s.seed
      for(let i=0;i<320;i++)l.update(.05)
      assert.ok(s.alive && s.seed!==old)
      assert.equal(s.deal,undefined)
      assert.ok(o.canCatch(s))
    }
  }
})

function catchFirst({s,o,l}){
  o.hunger.value=61
  s.position.copy(o.position)
  s.position.x+=1.08
  s.think=.92
  s.wait=4
  assert.ok(o.huntShrimp(s,()=>l.eaten(s)))
}

test('a missed grab spends no chance',()=>{
  const world=setup(23),{s,o,l}=world
  catchFirst(world)
  for(let i=0;i<6;i++)o.update(.05,false)
  s.position.x+=1
  for(let i=0;i<18;i++)o.update(.05,false)
  assert.equal(s.deal,undefined)
  assert.equal(o.accomplice,undefined)
  assert.ok(o.canCatch(s))
})

test('a real first catch spares a scout and pauses its duties',()=>{
  const world=setup(23),{s,o,l}=world
  Object.assign(s,{team:0,role:'recon',tasks:6,loyalty:82,intel:{route:'tree'},returning:true})
  catchFirst(world)
  for(let i=0;i<8;i++){l.update(.05);o.update(.05,false)}
  assert.equal(s.order,'bargain')
  assert.ok(s.alive && o.accomplice===s && o.reach>.9)
  assert.ok(o.hunger.value>=61)
  assert.equal(o.meals,0)
  assert.ok(s.deal.left>habitatDay-.2 && s.deal.left<=habitatDay)
  assert.equal(o.canCatch(l.shrimp[1]),false)
  assert.equal(o.canCatch(s),false)
  const failed=l.shrimp[1]
  failed.deal={state:'failed',pokes:1,left:0,rest:0}
  assert.ok(o.canCatch(failed))
  for(let i=0;i<94;i++){l.update(.05);o.update(.05,false)}
  assert.ok(s.order!=='bargain' && o.act!=='shrimp')
  const saved=l.snapshot(),other=setup(14)
  other.l.restore(saved)
  assert.equal(other.o.accomplice,other.s)
  assert.equal(other.s.rank,'Officer')
  assert.deepEqual(other.s.intel,{route:'tree'})
  assert.ok(other.s.loyalty>=82 && other.s.returning)
  other.l.update(0)
  assert.deepEqual(other.s.deal,saved[0].deal)
  other.l.update(.05)
  assert.equal(other.s.deal.left,saved[0].deal.left-.05)
})

test('a shrimp stalks a moving Gus, lands its own deciding poke, and waits for the burial',()=>{
  const world=setup(3233),{s,o,l,g,gus}=world
  gus.restore({...gus.snapshot(),site:'pool',spot:[-1,5,.3],crankiness:68,quiet:20},0)
  gus.nextMeal=Infinity
  catchFirst(world)
  let previous=0,burial,lastHit
  for(let i=0;i<20*(habitatDay+15);i++){
    // Keep the contract test about tracking a real dive and resurfacing.
    // A voluntary trip onto land can outlast the shrimp's chance to poke again.
    gus.nextMove=Infinity
    const crankiness=gus.crankiness
    g.update(.05)
    l.update(.05)
    if(s.deal && s.deal.pokes!==previous){
      assert.equal(gus.crankiness,Math.min(crankiness+25,100))
      assert.ok(s.jab && s.position.distanceTo(gus.position)<.65)
      if(lastHit)assert.ok(gus.position.distanceTo(lastHit)>2)
      lastHit=gus.position.clone()
      assert.equal(s.deal.pokes,++previous)
    }
    if(s.deal?.state==='retreat' && !burial){
      assert.ok(gus.motion && s.onMission && !o.canCatch(s))
      burial={frog:gus.snapshot(),school:l.snapshot()}
      // The last poke counts even if Gus needs longer to swim to the mud.
      s.deal.left=.01
    }
    if(s.deal?.state==='immune')break
    gus.flies.update(.05,0,false)
    gus.update(.05,1,false)
    o.update(.05,false)
  }
  assert.ok(previous>=2 && burial)
  assert.equal(gus.site,'mud')
  assert.equal(gus.motion,undefined)
  assert.equal(s.deal.state,'immune')
  assert.equal(o.accomplice,undefined)
  assert.equal(o.canCatch(s),false)
  assert.ok(o.canCatch(l.shrimp.find(a=>a.alive && a!==s && !a.deal)))
  for(const rows of [burial.school,l.snapshot()]){
    const other=setup()
    other.gus.restore(burial.frog,70)
    other.l.restore(rows,burial.frog.site==='mud')
    assert.equal(other.s.deal.state,'immune')
    assert.equal(other.o.canCatch(other.s),false)
    assert.equal(other.o.accomplice,undefined)
  }
})

test('a player causing the burial cannot win the deal, and a timeout leaves lasting fear',()=>{
  const {s,o,l,gus}=setup(23)
  s.acceptDeal()
  o.accomplice=s
  s.deal.left=22
  s.deal.pokes=3
  gus.crankiness=80
  gus.disturb('tap')
  for(let i=0;i<420;i++){l.update(.05);gus.update(.05,1,false)}
  assert.equal(gus.site,'mud')
  assert.equal(s.deal.state,'active')
  for(let i=0;i<22 && s.onMission;i++)l.update(.05)
  assert.equal(s.deal.state,'failed')
  assert.equal(s.fear,100)
  assert.ok(s.alive && o.canCatch(s) && !o.accomplice)
  const reload=setup()
  reload.l.restore(l.snapshot(),true)
  reload.o.act='sleep'
  for(let i=0;i<3000;i++)reload.l.update(.05)
  assert.equal(reload.s.deal.state,'failed')
  assert.ok(reload.s.fear>=85 && reload.o.canCatch(reload.s))
})

test('a deadline during the wind-up cancels the poke and releases Octa for the next deal',()=>{
  const {s,o,l,gus}=setup(23)
  gus.restore({...gus.snapshot(),site:'pool',spot:[-1,5,0],crankiness:80,quiet:20},0)
  s.position.copy(gus.position).add(new Vector3(.79,-.84,-.47))
  s.deal={state:'active',pokes:2,left:.55,rest:0}
  s.order='stalk'
  s.think=s.wait=0
  o.accomplice=s
  l.update(.05)
  assert.ok(s.jab)
  for(let i=0;i<27;i++)l.update(.05)
  assert.equal(s.jab,0)
  assert.equal(gus.crankiness,80)
  assert.deepEqual(s.deal,{state:'failed',pokes:2,left:0,rest:0})
  assert.ok(o.canCatch(l.shrimp[1]) && !o.accomplice)
})

test('a shrimp stays in the mapped water, keeps its identity across a save, and has a pickable 3D rig',()=>{
  const {l,o,g}=setup(44)
  const model=shrimpModels(l,makeUniforms(new Texture(),new Texture()))
  let hired=0
  // A flanking crab may take the outer bank before it meets a recruit.
  // Observe half a habitat day and keep checking the real swimming path.
  for(let i=0;i<habitatDay/2/.05;i++){
    g.update(.05)
    o.update(.05,false)
    l.update(.05)
    if(i%10===0){
      model.update()
      for(const s of l.shrimp){
        if(!s.alive || s.order==='enter' || s.shot)continue
        assert.ok(!water.obstacle(s.position,.108))
        if(s.team>=0)hired++
        assert.ok(model.group.getObjectByName(s.name))
        const ray=new Raycaster(s.position.clone().add(new Vector3(0,0,6)),new Vector3(0,0,-1))
        assert.ok(smallHit(ray,s.position,.184))
      }
    }
  }
  assert.ok(hired>0)
  const saved=l.snapshot()
  l.update(0)
  assert.deepEqual(l.snapshot(),saved)
  const restored=setup(20)
  restored.l.restore(saved)
  assert.deepEqual(restored.l.snapshot(),saved)
})

test('proximity lines need a clear approach and do not keep firing beside the same crab',()=>{
  const {g,gus,v}=setup(2)
  const gandalf={position:gus.position.clone(),speech:g.pair[1].speech}
  const near=sidelines(g,open,gus,gandalf)
  v.position.copy(gus.position)
  near(.5)
  assert.match(gus.speech.text,/Silly/)
  assert.match(gandalf.speech.text,/not here/)
  gus.speech.clear()
  gandalf.speech.clear()
  near(19)
  assert.equal(gus.speech.text,'')
  v.position.x+=20
  near(.5)
  v.position.copy(gus.position)
  near(.5)
  assert.match(gus.speech.text,/involved/)
  assert.match(gandalf.speech.text,/Good luck/)
})
