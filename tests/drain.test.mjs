import test from 'node:test'
import assert from 'node:assert/strict'
import { Texture } from 'three'
import { crabPaths, layout, make, sight, water } from './residents.mjs'
import { randomSource } from '../src/world/habitat.ts'
import { Chameleon } from '../src/world/chameleon.ts'
import { LandMap } from '../src/world/land.ts'
import { survey } from '../src/world/scramble.ts'
import { ShellGame } from '../src/world/shellGame.ts'
import { Lagoon } from '../src/world/shrimp.ts'
import { AirCrew } from '../src/world/dragonfly.ts'
import { Fashion } from '../src/world/fashion.ts'
import { Journal } from '../src/world/journal.ts'
import { NightGarden } from '../src/world/nightGarden.ts'
import { Drain } from '../src/world/drain.ts'
import { at, box, radio, sewer } from '../src/world/drainData.ts'
import { drainModel } from '../src/world/drainModel.ts'
import { eligible, ranking, leader } from '../src/world/broadcast.ts'
import { makeUniforms } from '../src/world/space.ts'
import { snapshot } from '../src/save.ts'

const land=new LandMap(layout.trails,survey(layout),sight.field)
function family(seed=75){
  const {flies,gus,o,stones}=make(seed)
  const g=new Chameleon(land,flies,gus,o,randomSource(seed+777))
  const game=new ShellGame(crabPaths,sight,()=>{},randomSource(seed))
  const lagoon=new Lagoon(water,sight,game,o,randomSource(seed+235))
  const f=new Fashion(lagoon,g,sight,1,randomSource(seed+653))
  f.garden=new NightGarden(f,g,sight,1,randomSource(seed+359))
  f.air=new AirCrew(game,sight,flies,randomSource(seed+112))
  const d=new Drain(f,g,new Journal(f,g,1),1,randomSource(seed+452))
  function save(){
    return snapshot.parse({
      format:1,settings:{motion:true,paused:false,bubbles:true},camera:{mode:'ambient',x:0,y:6,turn:0,zoom:1,tour:0},
      stones:stones.snapshot(),clock:{mode:'cycle',day:d.day,hour:12,weather:'clear'},drain:d.snapshot(),
      gus:gus.snapshot(),octa:o.snapshot(),gandalf:g.snapshot(),crabs:game.snapshot(),shrimp:lagoon.snapshot(),
      dragonflies:f.air.snapshot(),garden:f.garden.snapshot(),fashion:f.snapshot(),journal:d.book.snapshot(),
    }).drain
  }
  return {d,f,g,r:d.radio,save}
}
function advance(d,done,seconds=180,hour=12,day=1){
  for(let i=0;i<seconds*15 && !done();i++)d.update(1/15,day,hour)
  assert.ok(done(),'Timed out waiting for '+done)
}

test('Splint only notices the missing peg at home and spends the next night finding it',()=>{
  const {d,save}=family()
  advance(d,()=>!!d.peg,100,20)
  assert.equal(d.mouse.beat,'home')
  assert.equal(d.aware,false)
  advance(d,()=>d.aware,100,23)
  assert.equal(d.mouse.beat,'sleep')
  const next=family().d
  next.restore(save())
  next.update(.05,2,1)
  assert.equal(next.mouse.beat,'sleep')
  next.update(.05,2,20)
  assert.equal(next.mouse.beat,'search')
  advance(next,()=>next.mouse.beat==='food',200,21,2)
  assert.equal(next.peg,undefined)
  advance(next,()=>next.mouse.beat==='sleep',180,22,2)
  assert.equal(next.mouse.total,1)
  assert.equal(next.peg,undefined)
  assert.deepEqual(next.mouse.site,box)
  for(const t of next.crew.slice(0,4))assert.ok(t.position.distanceTo(crabPaths.point(sewer))<2)
})

test('a day on the banks produces tree records, radio bursts, assists and a rumour network',()=>{
  const {d,save}=family()
  const model=drainModel(d,makeUniforms(new Texture(),new Texture()))
  const cues=[]
  d.sound=cue=>cues.push(cue)
  let scout=0,climb=0,despair=false
  for(let i=0;i<15*720;i++){
    d.update(1/15,1,10)
    if(i%15===0)model.update()
    if(d.milo.beat==='scout')scout++
    if(d.milo.beat==='climb')climb++
    if(d.ditto.meter<10)despair=true
  }
  assert.ok(scout>3*climb && scout<14*climb && climb>0)
  assert.ok(d.heights.filter(h=>h>0).length>=2)
  assert.ok(d.milo.total && d.ditto.total && d.leto.total && d.rumour.best && d.rumour.longest)
  assert.ok(despair && cues.includes('static') && cues.includes('splash'))
  const copy=family().d
  copy.restore(save())
  assert.deepEqual(copy.heights,d.heights)
  assert.deepEqual(copy.rumour,d.rumour)
  copy.update(.05,2,10)
  assert.equal(copy.ditto.today,0)
  assert.equal(copy.ditto.total,d.ditto.total)
  d.milo.move('back')
  assert.equal(d.flip('friend'),true)
  assert.equal(d.flip('friend'),false)
})

test('only sole leaders with a win earn a crown, independently for each game',()=>{
  const rows=[[1,'Milo',2,1,1,0],[2,'Ditto',2,1,0,0]]
  assert.equal(leader(rows,'lava'),0)
  assert.equal(leader(rows,'ice'),0)
  assert.equal(ranking(rows,'ice').length,1)
  rows[0][5]=1;rows[1][3]=2
  assert.equal(leader(rows,'lava'),2)
  assert.equal(leader(rows,'ice'),1)
  for(const role of ['cricket','climber','spider','dragonfly']){
    assert.equal(eligible(role,'lava'),true)
    assert.equal(eligible(role,'ice'),false)
  }
  assert.ok(eligible('shrimp','ice') && !eligible('shrimp','lava'))
})

for(const kind of ['ice','lava'])test(kind+' warning, button, countdown, single scoring and return',()=>{
  const {d,r,save}=family(),cues=[]
  d.sound=cue=>cues.push(cue)
  assert.equal(r.start(kind),true)
  assert.equal(r.start(kind),false)
  advance(d,()=>r.stage==='listen')
  assert.deepEqual(d.ditto.site,radio)
  advance(d,()=>r.stage==='button')
  d.update(0,1,12)
  assert.equal(r.age,0)
  advance(d,()=>r.age>=14)
  assert.equal(r.stage,'button')
  advance(d,()=>r.stage==='race')
  assert.ok(d.ditto.position.distanceTo(r.alarms[kind])<1)
  assert.equal(r.left,22)
  assert.ok(cues.includes('signal') && cues.includes('static') && cues.includes('alarm'))
  const runners=r.runners.slice()
  assert.ok(runners.length>6)
  if(kind==='ice')assert.ok(runners.some(a=>a.player.role==='shrimp'))
  else assert.ok(!runners.some(a=>a.player.role==='snail'))
  advance(d,()=>r.left<12)
  const live=runners.map(a=>a.player.position.clone())
  assert.ok(runners.some(a=>a.travelled>0))
  const state=save()
  assert.deepEqual(state.crew.map(a=>a.site),d.crew.map(a=>a.site))
  runners.forEach((a,i)=>assert.ok(a.player.position.equals(live[i])))
  const retry=family().d
  retry.restore(state)
  assert.equal(retry.radio.pending,kind)
  assert.equal(retry.radio.stage,'call')
  advance(d,()=>r.stage==='return')
  assert.equal(cues.filter(c=>c==='tick').length,5)
  assert.equal(r.last.winners.includes(5),kind==='lava' && r.last.winners.includes(3))
  const scored=family().d
  scored.restore(save())
  assert.equal(scored.radio.busy,false)
  assert.deepEqual(scored.radio.scores,r.scores)
  advance(d,()=>!r.busy)
  assert.equal(r.rounds.reduce((a,b)=>a+b),1)
  assert.equal(r.scores.length,runners.length)
  assert.ok(r.scores.every(row=>row[2]+row[4]===1))
  assert.match(d.rumour.line,kind==='lava'?/lava|soup/i:/ice|melt/i)
})

test('Gandalf walks the shortest connected route onto real driftwood and stays there at all-clear',()=>{
  const {d,g,r,save}=family()
  r.start('lava')
  advance(d,()=>r.stage==='race')
  const b=g.branch,point=g.position.clone()
  const routes=r.landings.filter(l=>l.end).map(l=>{
    const path=b.map.plan(b,l.end,b.limits)
    assert.ok(path)
    assert.ok(b.map.plan(l.end,b,b.limits))
    assert.ok(b.map.point(l.end,point).distanceTo(l.pad)<.3)
    return {trail:l.end.trail,length:path.length}
  }).sort((a,b)=>a.length-b.length)
  assert.equal(routes.length,4)
  const start=g.position.clone()
  while(r.stage==='race'){
    d.update(1/30,1,12)
    const radius=b.frame(b.at,point)
    const clearance=g.position.distanceTo(point)-radius
    assert.ok(clearance>.22 && clearance<.53,'lost contact with '+b.trail)
  }
  assert.ok(start.distanceTo(g.position)>2)
  assert.equal(b.trail,routes[0].trail)
  assert.ok(r.last.winners.includes(8))
  save()
  const finish=g.position.clone()
  advance(d,()=>!r.busy)
  assert.ok(finish.equals(g.position))
})

test('ice releases swimmers and grazers at their actual finish without a reverse leg',()=>{
  const {d,r}=family()
  r.start('ice')
  advance(d,()=>r.stage==='race')
  const runners=r.runners.filter(a=>['shrimp','snail','hermit'].includes(a.player.role))
  const starts=runners.map(a=>a.player.position.clone())
  advance(d,()=>r.stage==='return')
  const finishes=runners.map(a=>a.player.position.clone())
  for(const role of ['shrimp','snail','hermit']){
    assert.ok(runners.some((a,i)=>a.player.role===role && starts[i].distanceTo(finishes[i])>1),role)
  }
  while(r.busy){
    d.update(1/15,1,12)
    runners.forEach((a,i)=>assert.ok(a.player.position.equals(finishes[i]),a.player.name))
  }
})

test('a leaked forecast gets a grazer up a root while Ditto is still listening',()=>{
  const {d,r,f,save}=family()
  const s=f.snails[0]
  s.spawn(s.shell,at(13,.42),1,0)
  d.rumour.heard=[1,2,3]
  r.random=()=>.2
  assert.ok(r.start('ice'))
  assert.ok(s.walking)
  for(let i=0;i<120;i++){
    d.update(1/15,1,12)
    f.update(1/15,1)
  }
  assert.equal(r.stage,'button')
  assert.ok(s.site.t<.4)
  assert.equal(save().radio.pending,'ice')
  advance(d,()=>r.stage==='return')
  assert.ok(r.last.winners.includes(3.3e9+s.shell))
})

test('a new disappearance interrupts Riff’s current story',()=>{
  const {d,f}=family()
  d.bulletin('lava')
  d.rumour.heard=[1,2,3]
  f.garden.missing={id:1,day:1,plant:4}
  d.update(.05,1,12)
  assert.match(d.rumour.line,/Pip vanished/)
  assert.equal(d.rumour.heard.length,0)
})

test('distance decides whether Leto can save Splint and win lava',()=>{
  const outcomes=[]
  for(const start of [box,at(18,.93)]){
    const {d,r}=family()
    r.start('lava')
    advance(d,()=>r.stage==='button' && r.age>=14)
    d.leto.load({...d.leto.save(),site:start,goal:start,beat:'idle',wait:30})
    advance(d,()=>r.stage==='return')
    outcomes.push(r.last.rescued)
    assert.equal(r.last.rescued,r.last.winners.includes(3))
  }
  assert.deepEqual(outcomes,[true,false])
})
