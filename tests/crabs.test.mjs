import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Texture, Vector3 } from 'three'
import { randomSource } from '../src/world/habitat.ts'
import { ShellGame } from '../src/world/shellGame.ts'
import { crabModels } from '../src/world/crabModel.ts'
import { makeUniforms } from '../src/world/space.ts'
import { crabPaths as paths, sight } from './residents.mjs'

const game=(seed=17,splash=()=>{})=>new ShellGame(paths,sight,splash,randomSource(seed))
const at=(c,site,job='brief')=>{
  Object.assign(c.site,site)
  c.go(job,site)
  c.step(.01,()=>{})
}
function until(g,done,seconds=60){
  for(let i=0;i<seconds*20 && !done();i++)g.update(.05)
  assert.ok(done(),g.pair.map(c=>c.status).join(' / '))
}

test('each crossing connects both forts, including a change of route halfway home',()=>{
  for(const [lane,edge] of [['bank',1],['tree',4],['sand',7]]){
    let last=paths.nodes[0]
    const legs=paths.route(paths.station(0),paths.station(3),lane)
    assert.ok(legs.some(l=>l.edge===edge))
    for(const leg of legs){
      const e=paths.edges[leg.edge]
      assert.ok(e.sample(leg.from,new Vector3()).distanceTo(last)<.001)
      last=paths.point(leg)
    }
    assert.ok(last.distanceTo(paths.nodes[3])<.001)
  }
  const path=paths.route({edge:5,t:.57},paths.station(0),'sand')
  for(const lane of ['tree','root','sand'])assert.ok(path.some(l=>paths.edges[l.edge].lane===lane))
  assert.ok(!paths.route(paths.station(0),paths.station(3),'bank',1).some(l=>l.edge===1))
})

test('theft is scored at home, a shell in transit prevents resupply, and a raid survives reload',()=>{
  const g=game()
  const [v,c]=g.pair
  at(v,paths.station(3),'raid')
  at(c,paths.station(4))
  c.wait=6
  g.update(.01)
  assert.equal(c.shells,0)
  assert.equal(v.loot,'stolen')
  assert.equal(v.captures,0)
  c.wait=0
  g.update(.05)
  assert.notEqual(c.job,'search')
  const resumed=game()
  const saved=JSON.parse(JSON.stringify(g.snapshot()))
  resumed.restore(saved)
  const [thief,rival]=resumed.pair
  assert.equal(thief.loot,'stolen')
  assert.equal(rival.shells,0)
  at(rival,paths.station(4))
  rival.wait=100
  until(resumed,()=>thief.captures===1)
  assert.equal(thief.shells,2)
  assert.equal(thief.loot,'none')
  assert.equal(paths.node(thief.site),thief.home)
  rival.wait=0
  resumed.update(.05)
  assert.equal(rival.job,'search')
  thief.wait=100
  until(resumed,()=>rival.loot==='new')
  assert.ok(rival.underwater)
  until(resumed,()=>rival.shells===1)
  assert.equal(rival.captures,0)
  resumed.update(5)
  assert.notEqual(rival.job,'search')
})

test('tagging on home turf forces a return and leaves the stolen shell for recovery',()=>{
  const g=game()
  const [v,c]=g.pair
  at(v,{edge:1,t:.78})
  at(c,{edge:1,t:.8})
  v.homeward('haul')
  v.loot='stolen'
  c.shells=0
  g.update(.01)
  assert.equal(v.job,'retreat')
  assert.equal(v.loot,'none')
  assert.equal(c.tags,1)
  assert.equal(v.tags,0)
  assert.ok(c.drop)
  assert.deepEqual(c.drop,v.site)
  const resumed=game()
  resumed.restore(JSON.parse(JSON.stringify(g.snapshot())))
  const [loser,winner]=resumed.pair
  until(resumed,()=>winner.loot==='own')
  assert.ok(!winner.drop)
  until(resumed,()=>winner.shells===1)
  assert.equal(winner.captures,0)
  until(resumed,()=>loser.job!=='retreat')
  assert.equal(paths.node(loser.site),loser.home)
  assert.equal(loser.captures,0)
})

test('a new trap replaces the old one and a single spring counts as one tag even from afar',()=>{
  const g=game()
  const [v,c]=g.pair
  c.trap={edge:1,t:.72}
  at(c,{edge:4,t:.79},'set')
  v.wait=7
  g.update(.05)
  assert.deepEqual(c.trap,{edge:4,t:.79})
  at(c,paths.station(3))
  c.wait=6
  at(v,{edge:1,t:.72})
  v.go('raid',paths.station(3))
  g.update(.05)
  assert.equal(v.job,'raid')
  at(v,{...c.trap})
  v.homeward('haul')
  v.loot='stolen'
  c.shells=0
  g.update(.05)
  assert.equal(c.trap,undefined)
  assert.ok(c.drop)
  assert.equal(v.job,'retreat')
  assert.equal(v.lastTrap,4)
  g.update(1)
  assert.equal(c.tags,1)
  assert.equal(c.sprung,1)
})

test('the lookout crouches, raises the eyes, salutes and can be picked in 3D',()=>{
  const g=game(),c=g.pair[0]
  at(c,paths.station(5),'guard')
  c.wait=4
  const rig=crabModels(g,makeUniforms(new Texture(),new Texture()))
  g.update(.52)
  rig.update(.52)
  assert.ok(c.cover>.9 && c.peek>.9)
  const ray=new Raycaster(c.position.clone().add(new Vector3(0,0,10)),new Vector3(0,0,-1))
  assert.ok(rig.models[0].hit(ray))
  assert.ok(!rig.models[1].hit(ray))
  c.salute()
  assert.ok(c.signal && c.speech.text)
  g.update(1)
  assert.ok(c.hiding && c.peek<.1)
})

test('both tree escapes arc up briefly, splash once and land on the bottom without swimming',()=>{
  for(const node of [5,6]){
    let splashes=0
    const g=game(1,()=>splashes++)
    const c=g.pair[0]
    g.pair[1].wait=10
    at(c,paths.station(node))
    c.homeward('retreat')
    const start=c.position.y
    c.beginDive(node)
    g.update(.08)
    assert.ok(c.position.y>start+.28 && c.position.y<start+.34)
    g.update(.55)
    assert.ok(c.underwater)
    const restored=game()
    restored.restore(g.snapshot())
    assert.ok(restored.pair[0].position.distanceTo(c.position)<.01)
    until(g,()=>!c.dive,4)
    assert.equal(splashes,1)
    assert.equal(paths.node(c.site),node+4)
    assert.ok(c.route.length && c.underwater)
  }
})

test('long matches conserve all shells, use every route and keep the rivalry competitive',()=>{
  let dry=0,total=0,drops=0,springs=0,dives=0
  const scores=[0,0],lanes=new Set()
  for(let seed=1;seed<=6;seed++){
    const g=game(seed*9127)
    let count=2
    const previous=['none','none']
    for(let tick=0;tick<36000;tick++){
      g.update(.05)
      let present=0
      for(let i=0;i<2;i++){
        const c=g.pair[i]
        if(c.loot==='new' && previous[i]!=='new'){
          assert.equal(c.shells,0)
          assert.ok(!c.drop && g.pair[1-i].loot!=='stolen')
          count++
        }
        previous[i]=c.loot
        present+=c.shells+Number(c.loot!=='none')+Number(!!c.drop)
        if(c.trap)assert.ok(paths.point(c.trap).x*c.side>0)
        if(c.drop)drops++
        if(c.dive)dives++
        if(!c.underwater)dry++
        if(c.away)lanes.add(c.laneName)
        total++
      }
      assert.equal(present,count)
    }
    g.pair.forEach((c,i)=>{
      scores[i]+=c.captures
      springs+=c.sprung
    })
  }
  assert.ok(dry/total>.7 && dry/total<.8)
  assert.ok(drops && springs && dives)
  for(const lane of ['Shore','Trees','Seabed'])assert.ok(lanes.has(lane))
  const share=scores[0]/(scores[0]+scores[1])
  assert.ok(share>.35 && share<.65 && Math.min(...scores)>20)
})
