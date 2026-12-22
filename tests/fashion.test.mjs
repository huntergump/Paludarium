import assert from 'node:assert/strict'
import test from 'node:test'
import { Frustum, Texture, Vector3 } from 'three'
import { randomSource } from '../src/world/habitat.ts'
import { HabitatClock } from '../src/world/clock.ts'
import { ShellGame } from '../src/world/shellGame.ts'
import { Lagoon, pipe } from '../src/world/shrimp.ts'
import { Fashion } from '../src/world/fashion.ts'
import { Journal } from '../src/world/journal.ts'
import { story } from '../src/world/events.ts'
import { snapshot } from '../src/save.ts'
import { designers, floor, ground, looseReserve, matches, palette, sand, snailLimit } from '../src/world/fashionData.ts'
import { fashionModels } from '../src/world/fashionModel.ts'
import { octopusModel } from '../src/world/octopusModel.ts'
import { Speech } from '../src/world/speech.ts'
import { makeUniforms } from '../src/world/space.ts'
import { crabPaths as paths, make, sight, water } from './residents.mjs'

function family(seed=75){
  const {o,gus}=make(seed)
  const game=new ShellGame(paths,sight,()=>{},randomSource(seed))
  const lagoon=new Lagoon(water,sight,game,o,randomSource(235+seed))
  const gandalf={position:new Vector3(2,.82,2),speech:new Speech(),challenge:-1}
  const f=new Fashion(lagoon,gandalf,sight,1,randomSource(653+seed))
  return {f,gus,o,game,lagoon}
}
const allIds=f=>[...f.loose,...f.hermits,...f.snails.filter(s=>s.alive)].map(a=>a.shell)
const fit=(f,h,item)=>{h.target=item.shell;h.job='change';h.stop();h.wait=0;h.site={...item.site};h.pose(0)}
function heard(f,h,colours){
  h.heard=[]
  let i=1001
  for(const c of colours){
    while(f.likes(i)!==c)i++
    h.heard.push(i++)
  }
  h.poll(f.seed,f.day)
}

test('class notes survive reloads, keep personal histories and never bury a rare story',()=>{
  const {f}=family()
  const race={tally:2,today:1,unseen:9,hat:0}
  const book=new Journal(f,race,1)
  book.log(452,['school',3,'answer',24])
  book.log(455,['school',6,'labDive',25])
  book.log(464,['school',0,'ride',0])
  const saved=snapshot.shape.journal.parse(book.snapshot())
  const copy=new Journal(f,race,1,saved)
  let updated=-1
  copy.onRevision=i=>updated=i
  copy.log(472,['school',9,'drill',26])
  assert.equal(updated,0)
  assert.equal(copy.history.length,2)
  assert.equal(copy.history[1][2][2],'ride')
  const fact=copy.history[0][2]
  assert.equal(fact[0],'recap')
  assert.equal(story(fact,1)[1],'Pell clears the trap. Rivet sets up Science. Zip answers first.')
  assert.equal(saved.events[0][2][1].length,2)
  assert.deepEqual(story(fact,1).slice(2).map(p=>p.fish).sort((a,b)=>a-b),[3,6,9,24,25,26])
  assert.match(story(fact,1,'fish-6')[1],/Rivet.*screen/)
  assert.match(story(fact,1,'fish-26')[1],/Pell.*drill/)
  copy.log(541,['school',0,'flight',0])
  copy.log(548,['school',0,'flight',0])
  copy.log(549,['school',0,'ride',0])
  copy.log(675,['school',6,'labDive',25])
  assert.deepEqual(copy.history.map(e=>e[2][0]),['recap','school','school','recap','school','recap'])
  assert.deepEqual(snapshot.shape.journal.parse(copy.snapshot()).events,copy.history)
})

test('highlights track transitions once, survive a reload and never replay at midnight',()=>{
  const {f,o,game}=family()
  const race={tally:2,today:1,unseen:9,hat:0}
  const book=new Journal(f,race,1)
  race.today=2
  book.observe(80)
  assert.equal(book.today().highlights,undefined)
  race.today++
  book.observe(102)
  game.pair[1].captures++
  o.pokes++
  book.observe(210)
  o.accomplice={seed:47,deal:{state:'active',pokes:1,rest:0,left:120}}
  book.observe(310)
  const copy=new Journal(f,race,1,structuredClone(book.snapshot()))
  copy.observe(312)
  o.accomplice.deal.state='immune'
  o.accomplice=undefined
  copy.observe(511)
  copy.observe(580)
  const rows=[[102,'gandalf',0],[210,'carmilla',0],[210,'boop',0],[310,'deal',47],[511,'immune',47]]
  assert.deepEqual(copy.today().highlights,rows)
  copy.newDay(3)
  race.today=race.tally=0
  copy.observe(0)
  assert.equal(copy.today().highlights,undefined)
  for(let i=0;i<30;i++){game.pair[0].captures++;copy.observe(i)}
  assert.equal(copy.today().highlights.length,24)
  assert.deepEqual(copy.last.highlights,rows)
})

test('event history upgrades highlights once and rolls across saves and habitat days',()=>{
  const {f,game,gus}=family()
  const race={tally:0,today:0,meals:0,unseen:0}
  const legacy={day:2,start:[0,0],buried:0,unseen:0,streak:0,highlights:[[4,'boop',1]],
    last:{day:1,highlights:[[122,'salad',0]],alibi:'Leto'}}
  const book=new Journal(f,race,2,legacy)
  assert.deepEqual(book.history,[[1,122,['salad','Leto']],[2,4,['boop',true]]])
  gus.meals++;race.tally++
  book.observe(5)
  gus.meals++;race.tally++
  game.pair[0].tags++
  book.observe(5)
  const early=book.snapshot()
  assert.deepEqual(early.events.slice(-3),[[2,5,['gus']],[2,5,['gusFly']],[2,5,['vladTag']]])
  const resume=new Journal(f,race,2,early)
  resume.observe(5)
  assert.deepEqual(resume.history,early.events)
  for(let i=0;i<99;i++)resume.log(i+10,['warning',i+24])
  resume.newDay(3)
  resume.log(1,['rumour','A very good source.'])
  assert.equal(resume.history.length,100)
  assert.deepEqual(resume.history[0],[2,12,['warning',26]])
  assert.deepEqual(resume.history.at(-3),[2,1439,['race',2,0]])
  assert.deepEqual(resume.history.at(-2).slice(0,2),[2,1439])
  assert.equal(resume.history.at(-2)[2][0],'runway')
  assert.deepEqual(resume.history.at(-1),[3,1,['rumour','A very good source.']])
  const copy=new Journal(f,race,3,JSON.parse(JSON.stringify(resume.snapshot())))
  assert.deepEqual(copy.history,resume.history)
  assert.equal(early.events.length,5)
  copy.log(2,['rivalry',0,1])
  const resumed=new Journal(f,race,3,copy.snapshot())
  resumed.log(3,['rivalry',0,1])
  resumed.log(4,['seek',false])
  resumed.log(4,['seek',true])
  assert.deepEqual(resumed.history.slice(-3).map(e=>e[2]),[['rivalry',0,1],['seek',false],['seek',true]])
})

test('midnight archives the last played day with daily captures, personal bests and a frozen deal',()=>{
  const {f,o,game}=family()
  const race={tally:3,today:5,unseen:93}
  const [v,c]=game.pair
  v.captures=9;c.captures=8
  const book=new Journal(f,race,1)
  v.captures++;c.captures+=2
  o.streak=4;o.buriedToday=3
  o.accomplice={seed:27,deal:{state:'active',pokes:2,left:110,rest:0}}
  book.observe()
  o.streak=0;race.unseen=2
  const saved=book.snapshot()
  o.buriedToday=0
  const restored=new Journal(f,race,1,saved)
  const confidence=f.hermits.map(h=>h.score)
  restored.newDay(4)
  f.newDay(4)
  race.today=race.tally=0
  o.accomplice.deal.pokes++
  restored.observe()
  const last=restored.last
  assert.deepEqual(last,{day:1,gus:3,gandalf:5,captures:[1,2],confidence,unseen:93,streak:4,buried:3,
    contract:{seed:27,deal:{state:'active',pokes:2,left:110,rest:0}}})
  assert.equal(Math.max(...last.confidence),f.last.score)
  assert.deepEqual(restored.today().captures,[0,0])
  assert.equal(v.captures,10)
  assert.equal(restored.today().buried,0)
  assert.equal(restored.today().contract.deal.pokes,3)
  o.accomplice.deal.state='immune'
  o.accomplice=undefined
  restored.observe()
  assert.equal(restored.today().contract.deal.state,'immune')
  assert.equal(last.contract.deal.state,'active')
  assert.deepEqual(new Journal(f,race,4,restored.snapshot()).last,last)
})

test('legacy snail votes disappear without dropping fly or shrimp opinions',()=>{
  const {f}=family(),save=f.snapshot()
  save.hermits[0].heard=[2,998765432,1e9+24,2e9+12]
  f.restore(save,1)
  assert.deepEqual(f.hermits[0].heard,[2,998765432,2e9+12])
  assert.ok(f.snails.every(s=>!s.speech))
})

test('five independent listeners, selective praise, ties, and one vote per speaker for either stripe',()=>{
  const {f}=family(),[h,other]=f.hermits
  assert.equal(new Set(f.hermits.map(a=>a.name)).size,5)
  const both=f.shell(12)
  assert.notEqual(both.main,both.accent)
  heard(f,h,[both.main,both.accent,both.main])
  assert.equal(h.lead,both.main)
  assert.equal(h.value(both),3)
  assert.equal(h.value({...both,accent:both.main}),2)
  assert.equal(other.lead,-1)
  heard(f,h,[both.main,both.accent])
  assert.equal(h.lead,-1)
  const gus={id:1,name:'Gus',kind:'gus',speech:new Speech()}
  const gandalf={id:3,name:'Gandalf',kind:'gandalf',speech:new Speech()}
  const single=hue=>({...both,main:hue,accent:hue})
  const start=h.confidence
  assert.equal(h.ask(gus,f.seed,1,single(f.likes(1))),false)
  assert.equal(h.ask(gandalf,f.seed,1,single((f.likes(3)+1)%6)),false)
  assert.equal(h.confidence,start)
  assert.ok(h.ask(gus,f.seed,1,single((f.likes(1)+1)%6)))
  assert.ok(h.confidence<start && gus.speech.text)
  const down=h.confidence
  gus.speech.clear()
  assert.equal(h.ask(gus,f.seed,1,single((f.likes(1)+1)%6)),false)
  assert.ok(h.ask(gandalf,f.seed,1,single(f.likes(3))))
  assert.ok(h.confidence>down && gandalf.speech.text)
  const critic={id:61,name:'Velour',kind:'critic',speech:new Speech()}
  assert.ok(h.ask(critic,f.seed,1,single(f.likes(61))))
  assert.equal(critic.speech.show(true,1),false)
  critic.speech.update(.8)
  assert.match(critic.speech.text,/Front cover/)
  assert.equal(critic.speech.show(true,1),true)
  assert.equal(gandalf.speech.important,false)
  assert.equal(other.heard.length,0)
})

test('a rival bluffs, drops her old shell only at the end of a fitting, and the critic can claim it',()=>{
  const {f}=family(),[h,victim]=f.hermits,item=f.loose[0]
  const wanted=victim.shell,old=h.shell
  const c=f.shell(wanted).main
  heard(f,h,[c,c])
  assert.ok(!matches(f.shell(old),c))
  const start=victim.confidence
  h.strut(victim,true)
  assert.equal(h.wants,wanted)
  assert.ok(victim.confidence<start && victim.speech.text)
  assert.equal(victim.heard.length,0)
  assert.equal(victim.shell,wanted)
  fit(f,victim,item)
  f.seek(victim,.1)
  f.seek(victim,1.6)
  assert.equal(victim.shell,wanted)
  const saved=f.snapshot(),clone=family(15).f
  clone.restore(saved,1)
  assert.deepEqual(clone.snapshot(),saved)
  assert.equal(clone.hermits[0].wants,wanted)
  f.seek(victim,1.3)
  assert.equal(item.shell,wanted)
  assert.ok(victim.shell!==wanted)
  h.site={...item.site}
  h.pose(0)
  h.stop()
  h.hunger=0
  f.choose(h)
  assert.equal(h.target,wanted)
  h.stop()
  f.seek(h,.1);f.seek(h,3)
  assert.equal(h.shell,wanted)
  assert.equal(h.wants,undefined)
  assert.equal(item.shell,old)
  assert.equal(new Set(allIds(f)).size,allIds(f).length)
})

test('midnight under fixed Day light judges confidence, redraws favourites and awards a tie only once',()=>{
  const {f}=family(),[a,b]=f.hermits
  const clock=new HabitatClock()
  clock.fix('day')
  clock.update(359)
  const votes=()=>Array.from({length:45},(_,i)=>f.likes(i+1))
  const dayOne=votes()
  heard(f,a,[0,1,1])
  a.confidence=b.confidence=98
  const stored=f.snapshot()
  f.update(0,clock.day)
  assert.deepEqual(f.snapshot(),stored)
  clock.update(2)
  assert.equal(clock.phase,'night')
  assert.equal(clock.lightPhase,'day')
  f.update(.05,clock.day)
  assert.deepEqual(f.last,{day:1,score:98,winners:3})
  assert.equal(a.wins,1)
  assert.equal(b.wins,1)
  assert.ok(!a.heard.length && a.lead===-1)
  assert.notDeepEqual(votes(),dayOne)
  const other=family(99).f
  other.restore(stored,2)
  assert.deepEqual(other.last,f.last)
  other.restore(other.snapshot(),2)
  assert.equal(other.hermits[0].wins,1)
  assert.equal(other.likes(1),f.likes(1))
  assert.ok(votes().every(c=>palette[c]))
})

test('hidden hermits retain the same shell and refresh their body and shell together on re-entry',()=>{
  const {f}=family(),h=f.hermits[0],lens=new Frustum()
  const model=fashionModels(f,makeUniforms(new Texture(),new Texture()))
  const rig=model.group.getObjectByName(designers[0])
  const shell=model.group.getObjectByName('Shell '+h.shell)
  for(const plane of lens.planes)plane.constant=-500
  model.update(undefined,lens)
  assert.ok(!rig.visible && !shell.visible)
  h.position.x+=2
  model.update()
  model.group.updateMatrixWorld()
  assert.equal(model.group.getObjectByName('Shell '+h.shell),shell)
  assert.ok(rig.visible && shell.visible)
  assert.ok(new Vector3().setFromMatrixPosition(rig.matrixWorld).equals(h.position))
  assert.ok(shell.position.distanceTo(h.position)<.5)
})

test('a hungry hermit can eat a snail and wear that exact shell, with no duplicate or lost equipment',()=>{
  const {f}=family(),h=f.hermits[0],s=f.snails[2]
  const before=allIds(f),id=s.shell,old=h.shell
  const model=fashionModels(f,makeUniforms(new Texture(),new Texture()))
  assert.ok(model.group.getObjectByName(designers[0]))
  h.hunger=98
  h.wants=id
  fit(f,h,s)
  f.seek(h,.05)
  model.update()
  assert.ok(!s.alive && h.meals===1 && h.hunger<50)
  assert.ok(f.loose.some(a=>a.shell===id))
  assert.equal(h.shell,old)
  h.stop()
  h.eating=0
  f.seek(h,.05)
  f.seek(h,1)
  model.update()
  f.seek(h,2)
  model.update()
  assert.equal(h.shell,id)
  assert.ok(f.loose.some(a=>a.shell===old))
  assert.equal(allIds(f).length,before.length-1)
  assert.equal(new Set(allIds(f)).size,allIds(f).length)
  model.group.updateMatrixWorld()
  model.group.traverse(m=>assert.ok(m.matrixWorld.elements.every(Number.isFinite)))
})

test('Octa carries the original shell on her arm, hides it in sand and a passing hermit can dig it up',()=>{
  const {o,f}=family(),ids=allIds(f),start=f.snapshot()
  const uniforms=makeUniforms(new Texture(),new Texture())
  const wardrobe=fashionModels(f,uniforms),model=octopusModel(o,uniforms)
  const until=condition=>{
    for(let i=0;i<600 && !condition();i++)o.update(.04,false)
    assert.ok(condition(),o.status)
  }
  until(()=>o.holdingShell)
  const {item,pocket,pickup,delivery}=o.tidy
  const id=item.shell,mesh=wardrobe.group.getObjectByName('Shell '+id)
  assert.ok(sand.includes(pocket.site.edge))
  assert.ok(pocket.position.distanceTo(item.position)>1.5)
  for(const path of [pickup,delivery])for(let i=1;i<path.length;i++)
    assert.ok(water.clear(path[i-1],path[i],o.reef.nav.radius))
  const checkGrip=()=>{
    model.update()
    const tip=model.tip
    wardrobe.update(tip)
    assert.equal(wardrobe.group.getObjectByName('Shell '+id),mesh)
    const point=tip.clone().applyQuaternion(o.tilt).add(o.position)
    assert.ok(point.distanceTo(mesh.position)<.11)
    assert.ok(!sight.blocked(o.position,point))
  }
  checkGrip()
  assert.ok(item.position.distanceTo(mesh.position)<.24)
  until(()=>o.act==='stash' && o.position.distanceTo(pickup.at(-1))>.65)
  checkGrip()
  assert.deepEqual(f.snapshot(),start)
  const paused=mesh.position.clone()
  o.update(0,false)
  checkGrip()
  assert.ok(paused.equals(mesh.position))
  until(()=>o.burying>0)
  checkGrip()
  assert.ok(mesh.position.distanceTo(pocket.position)<.24)
  const fun=o.fun
  until(()=>item.buried)
  wardrobe.update()
  assert.ok(!wardrobe.group.getObjectByName('Shell '+id))
  assert.ok(o.sweeping>0 && o.fun>fun)
  assert.deepEqual(allIds(f),ids)
  const save=f.snapshot(),other=family(6).f
  other.restore(save,1)
  assert.deepEqual(other.snapshot(),save)
  const h=other.hermits[0],hidden=other.loose.find(s=>s.shell===id)
  h.wants=id
  h.hunger=0
  other.choose(h)
  assert.notEqual(h.target,id)
  h.stop()
  h.site={...hidden.site}
  h.pose(0)
  other.choose(h)
  assert.equal(h.target,id)
  h.stop()
  other.seek(h,.1)
  assert.equal(h.speech.text,'Buried treasure!')
  other.seek(h,3)
  assert.equal(h.shell,id)
  assert.ok(!hidden.buried)
  assert.deepEqual(new Set(allIds(other)),new Set(ids))
})

test('shell reservations survive new meals, games release them, and Octa leaves a choice in the open',()=>{
  const {o,f}=family()
  const first=o.findShell().item
  const [a,b]=f.hermits
  a.target=first.shell
  const second=o.findShell().item
  assert.notEqual(second,first)
  b.wants=second.shell
  const third=o.findShell().item
  assert.ok(third!==first && third!==second)
  third.meal={crab:b,from:b.position}
  assert.ok(o.collect())
  const {item}=o.tidy
  assert.ok(![first,second,third].includes(item))
  for(let i=0;i<500 && !o.holdingShell;i++)o.update(.05,false)
  assert.ok(o.holdingShell)
  for(let i=0;i<24;i++)f.drop(++f.serial,{edge:7,t:.4})
  for(const shell of [item,first,second,third])assert.ok(f.loose.includes(shell))
  assert.ok(!f.unclaimed(item))
  const original=f.snapshot()
  o.hideAt(o.position.clone(),'wood')
  assert.ok(!o.tidy && f.unclaimed(item))
  assert.deepEqual(f.snapshot(),original)
  o.reveal(null)
  f.loose.length=looseReserve
  assert.equal(o.findShell(),undefined)
})

test('arrivals crawl from the pipe, graze on regrowing patches and stay within the population limit',()=>{
  const {f}=family(),s=f.snails.find(a=>a.entry<1)
  assert.ok(s.position.distanceTo(pipe.points.at(-1))<.31)
  for(const h of f.hermits)h.wait=1e4
  let grazed=false,recovered=false,patch
  for(let i=0;i<2600;i++){
    f.update(.1,1)
    assert.ok(f.snails.filter(a=>a.alive).length<=snailLimit)
    if(!grazed && f.algae.some(a=>a.regrow)){
      patch=f.algae.find(a=>a.regrow);grazed=true
    }
    if(grazed && !patch.regrow)recovered=true
    assert.ok(f.snails.every(a=>!a.alive || floor.includes(a.site.edge) && a.position.y<0))
  }
  assert.ok(grazed && recovered && s.entry===1 && s.meals>0)
  assert.equal(f.snails.filter(a=>a.alive).length,snailLimit)
  assert.ok(f.snails.filter(a=>Math.abs(a.position.x)>5).length>=12)
  for(const side of [-1,1])assert.ok(f.snails.filter(s=>s.position.x*side>28).length>=3)
})

function wardrobeDay(seed){
  const {f,gus,o,game,lagoon}=family(seed)
  const times=f.hermits.map(()=>({wet:0,land:0})),ids=new Set()
  for(let i=0;i<7200;i++){
    // Opinions now come from passing residents. Let them travel and
    // finish their conversations so another hermit can ask them too.
    const night=i<1200 || i>5100
    game.update(.1)
    lagoon.update(.1)
    f.update(.1,1)
    gus.update(.1,1,night)
    o.update(.1,night)
    for(const h of f.hermits){
      assert.ok(h.heard.every(id=>id<1e9 || id>=2e9))
      const row=times[h.index]
      if(h.position.y<0)row.wet++
      if(h.bank)row.land++
      assert.ok(ground.includes(h.site.edge) && h.site.t>=0 && h.site.t<=1)
      if(h.wants)ids.add(h.wants)
    }
    if(i%30===0)assert.equal(allIds(f).length,new Set(allIds(f)).size)
  }
  assert.ok(times.every(row=>row.wet>3600 && row.land>0))
  assert.ok(f.hermits.every(h=>h.changes && h.heard.length && h.meals))
  const snapshot=f.snapshot()
  const other=family(90).f
  other.restore(snapshot,1)
  assert.deepEqual(other.snapshot(),snapshot)
  assert.deepEqual(other.hermits.map(h=>h.votes),f.hermits.map(h=>h.votes))
  return ids
}

test('a full day stays grounded, favours water, reaches banks and changes real shells',()=>{
  // Everyone can change shells without ever wanting another hermit's
  // outfit. Check all five walkers on both schedules and exercise envy too.
  const days=[wardrobeDay(75),wardrobeDay(3)]
  assert.ok(days.some(ids=>ids.size>0))
})
