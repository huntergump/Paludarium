import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Texture, Vector3 } from 'three'
import { randomSource } from '../src/world/habitat.ts'
import { ShellGame } from '../src/world/shellGame.ts'
import { sites } from '../src/world/crabSites.ts'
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

test('the scouting board merges air and water reports and expires each sighting independently',()=>{
  const g=game(),v=g.pair[0],trap={edge:7,t:.83}
  g.brief(0,{defence:[1,-3],trap,route:'sand'})
  v.wait=100
  v.step(22,()=>{})
  g.brief(0,{airRecon:[4,2]})
  assert.deepEqual(v.intel,{defence:[1,-3],trap,route:'sand',airRecon:[4,2]})
  const resumed=game()
  resumed.restore(structuredClone(g.snapshot()))
  const c=resumed.pair[0]
  c.step(36,()=>{})
  assert.deepEqual(c.intel,{trap,airRecon:[4,2]})
  c.step(67,()=>{})
  assert.deepEqual(c.intel,{})
  assert.equal(c.lastTrap,-1)
})

test('a failed raider remembers the spent trap and picks a different viable crossing',()=>{
  const g=game(),[v,c]=g.pair
  const trap=c.trap={edge:4,t:.77}
  g.brief(0,{trap})
  v.failures=1
  v.lane='tree'
  at(v,trap,'raid')
  g.tag(c,v,true)
  g.brief(0,{trap})
  assert.equal(v.intel.trap,undefined)
  assert.equal(v.failures,2)
  const restored=game()
  restored.restore(g.snapshot())
  const raider=restored.pair[0]
  raider.balance=-10
  assert.equal(restored.flank(raider,'tree'),'bank')
  restored.brief(0,{trap})
  assert.equal(raider.intel.trap,undefined)
  at(raider,{edge:1,t:.57},'raid')
  assert.ok(raider.flanking && raider.sneaking)
  const low=raider.detectionScale
  raider.failures=4
  assert.ok(raider.breakout && raider.detectionScale>0 && raider.detectionScale<low)
  raider.loot='stolen'
  at(raider,paths.station(raider.home),'haul')
  restored.arrive(raider,restored.pair[1])
  assert.equal(raider.failures,0)
  assert.equal(raider.detectionScale,1)
})

test('repeated interceptions change the actual approach to Reed Island and survive a reload',()=>{
  const g=game(),[v,c]=g.pair
  c.base=3
  const start=paths.station(v.home),goal=paths.station(c.home)
  v.go('raid',goal,'bank')
  assert.ok(v.route.some(l=>l.edge===25))
  for(let i=0;i<7;i++){
    at(v,{edge:25,t:.7},'raid')
    g.tag(c,v,false,i===6?{dragonfly:73}:undefined)
  }
  const save=g.snapshot(),restored=game()
  restored.restore(save)
  const a=restored.pair[0]
  assert.equal(a.setbacks.length,6)
  assert.deepEqual(a.setbacks[0],{by:{dragonfly:73},edge:25,lane:'bank',haul:false})
  at(a,start)
  a.go('raid',goal,'bank')
  assert.ok(a.route.some(l=>l.edge===1))
  assert.ok(!a.route.some(l=>l.edge===25))
  assert.equal(paths.node(a.route.at(-1)),c.home)
  a.loot='stolen'
  at(a,{edge:7,t:.7},'haul')
  restored.tag(restored.pair[1],a,false,{shrimp:65})
  assert.ok(a.setbacks[0].haul)
  assert.deepEqual(a.setbacks[0].by,{shrimp:65})
  assert.equal(save[0].setbacks[0].edge,25)
  delete save[0].setbacks
  restored.restore(save)
  assert.deepEqual(a.setbacks,[])
})

test('a lookout waits only for a visible patrol, leaves on a gap, and cannot wait forever',()=>{
  let blocked=true
  const g=new ShellGame(paths,{blocked:()=>blocked},()=>{},randomSource(25))
  const [v,c]=g.pair
  const post=paths.point({edge:1,t:.7})
  g.airGuard=team=>team===1?post:undefined
  v.failures=3
  at(v,paths.station(1))
  v.go('raid',paths.station(c.home),'bank')
  g.fork(v,c)
  assert.equal(v.watching,false)
  blocked=false
  g.fork(v,c)
  assert.ok(v.watching && v.hiding)
  const start=v.position.clone()
  g.update(.85)
  assert.equal(paths.node(v.site),1)
  assert.ok(v.cover>.9)
  post.y+=11
  g.update(.65)
  assert.ok(!v.watching && v.position.distanceTo(start)>.1)
  post.y-=11
  at(v,paths.station(1))
  v.go('raid',paths.station(c.home),'bank')
  g.fork(v,c)
  assert.ok(v.watching)
  c.wait=8
  g.update(6)
  assert.ok(!v.watching && v.position.distanceTo(start)>1)
})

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

test('both territories reach every basket site without crossing the border',()=>{
  for(const c of game().pair){
    const pads=c.bases.map(n=>paths.nodes[n])
    assert.equal(pads.length,sites.length)
    assert.ok(pads.some(p=>p.y<0) && pads.some(p=>p.y>=10) && pads.some(p=>Math.abs(p.x)>50))
    for(const a of c.bases)for(const b of c.bases){
      const start=paths.station(a),end=paths.station(b)
      assert.equal(paths.node(start),a)
      const legs=paths.route(start,end)
      let last=paths.point(start)
      for(const leg of legs){
        const edge=paths.edges[leg.edge]
        assert.ok(edge.sample(leg.from,new Vector3()).distanceTo(last)<.001)
        assert.ok(edge.points.every(p=>p.x*c.side>0))
        last=paths.point(leg)
      }
      assert.ok(last.distanceTo(paths.nodes[b])<.001)
    }
  }
})

test('a capture moves the one loaded basket, survives mid-trip reload and keeps the rival guessing',()=>{
  const original=game(8)
  const [owner,rival]=original.pair
  at(owner,paths.station(owner.home),'haul')
  owner.loot='stolen'
  owner.shells=3
  rival.wait=9
  original.update(.05)
  const old=owner.home,next=owner.destination
  assert.equal(owner.captures,1)
  assert.ok(owner.moving && next>0)
  assert.equal(owner.lift,0)
  original.update(4)
  assert.equal(owner.lift,1)
  const g=game(18)
  g.restore(JSON.parse(JSON.stringify(original.snapshot())))
  const [v,c]=g.pair
  c.wait=100
  assert.ok(v.position.distanceTo(owner.position)<.001)
  assert.equal(v.destination,next)
  assert.equal(v.shells,4)
  const model=crabModels(g,makeUniforms(new Texture(),new Texture()))
  const basket=model.group.getObjectByName('Vlad HQ')
  assert.ok(basket.position.distanceTo(v.position)<.3)
  assert.equal(basket.children.filter(m=>m.visible).length,5)
  until(g,()=>v.moving && !v.route.length)
  assert.equal(v.home,old)
  g.update(.63)
  assert.ok(v.lift>0 && v.lift<1)
  until(g,()=>!v.moving)
  model.update(.05)
  assert.equal(v.moves,1)
  assert.equal(v.home,v.bases[next])
  assert.equal(paths.node(v.site),v.home)
  assert.equal(v.shells,4)
  assert.ok(basket.position.distanceTo(paths.nodes[v.home])<.6)
  assert.equal(c.known,0)
  assert.ok(basket.position.distanceTo(paths.nodes[old])>5)
  assert.equal(v.captures,1)
})

test('a moving basket leaves no loot behind and its owner can still spring a trap',()=>{
  const g=game(),[v,c]=g.pair
  v.trap={edge:1,t:.18}
  v.shells=2
  v.go('move',paths.station(v.bases[4]))
  c.wait=10
  g.update(8)
  assert.ok(v.lift===1 && v.moving)
  at(c,paths.station(v.home),'raid')
  g.update(.05)
  assert.equal(c.job,'scout')
  assert.equal(c.loot,'none')
  assert.equal(v.shells,2)
  at(c,v.trap,'scout')
  g.update(.05)
  assert.equal(c.job,'retreat')
  assert.equal(v.sprung,1)
  assert.equal(v.destination,4)
  assert.ok(v.moving)
  until(g,()=>v.moves===1)
  assert.equal(v.base,4)
  assert.equal(v.shells,2)
})

test('an empty ledge cannot yield loot, even when the real stash has shells',()=>{
  const g=game(),[v,c]=g.pair
  c.base=4
  at(c,paths.station(c.home))
  c.wait=100
  at(v,paths.station(c.bases[0]),'raid')
  g.update(.05)
  assert.equal(v.job,'scout')
  assert.equal(v.known,-1)
  assert.equal(v.checked,1)
  assert.notEqual(paths.node(v.goal),c.bases[0])
  assert.equal(c.shells,1)
  assert.equal(v.loot,'none')
  const restore=game()
  restore.restore(g.snapshot())
  const [scout,defender]=restore.pair
  assert.equal(scout.checked,1)
  assert.equal(scout.known,-1)
  assert.deepEqual(scout.goal,v.goal)
  at(defender,paths.station(0))
  defender.wait=500
  until(restore,()=>scout.loot==='stolen',160)
  assert.equal(scout.known,4)
  assert.equal(scout.checked,0)
  assert.equal(defender.shells,0)
  assert.equal(paths.node(scout.site),defender.home)
})

test('seeing a packed HQ reveals the move, and only a sighting at rest reveals the address',()=>{
  let blocked=true
  const g=new ShellGame(paths,{blocked:()=>blocked},()=>{},randomSource(34))
  const [v,c]=g.pair
  at(v,{edge:2,t:.7},'raid')
  v.wait=10
  c.go('move',paths.station(c.bases[3]))
  g.update(.28)
  assert.equal(v.known,0)
  blocked=false
  g.update(.25)
  assert.equal(v.known,-1)
  assert.equal(v.job,'scout')
  blocked=true
  c.base=3
  at(c,paths.station(c.home))
  c.wait=10
  at(v,{edge:25,t:.76},'scout')
  v.wait=5
  g.update(.3)
  assert.equal(v.known,-1)
  blocked=false
  g.update(.25)
  assert.equal(v.known,3)
  assert.equal(v.job,'raid')
  assert.equal(paths.node(v.goal),c.home)
})

test('tagged raiders return to the relocated HQ and recovery or resupply never buys a move',()=>{
  const g=game(),[v,c]=g.pair
  v.base=4
  at(v,{edge:1,t:.72})
  at(c,{edge:1,t:.73})
  v.homeward('haul')
  v.loot='stolen'
  c.shells=0
  g.update(.01)
  assert.equal(v.job,'retreat')
  assert.equal(paths.node(v.goal),v.home)
  until(g,()=>c.shells===1)
  assert.equal(c.moves,0)
  assert.ok(!c.moving)
  c.wait=100
  until(g,()=>v.job==='brief')
  assert.equal(paths.node(v.site),v.home)
  v.shells=0
  v.wait=0
  g.update(.05)
  assert.equal(v.job,'search')
  until(g,()=>v.shells===1,100)
  assert.equal(v.base,4)
  assert.equal(v.moves,0)
  assert.ok(!v.moving)
})

test('pre-relocation saves start at the original ledges with all their old scores',()=>{
  const g=game(),saved=g.snapshot()
  for(const c of saved){
    for(const name of ['base','known','checked','moves'])delete c[name]
    c.captures=7
    c.shells=4
  }
  g.restore(saved)
  assert.deepEqual(g.pair.map(c=>c.home),[0,3])
  for(const c of g.pair){
    assert.equal(c.shells,4)
    assert.equal(c.captures,7)
    assert.equal(c.moves,0)
    assert.equal(c.known,0)
  }
})
