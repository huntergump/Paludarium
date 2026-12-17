import test from 'node:test'
import assert from 'node:assert/strict'
import { Texture, Vector3 } from 'three'
import { cabin, trap, monitor, office, hatch, screen, pen, bunk, boarding } from '../src/world/campus.ts'
import { arch } from '../src/world/drain.ts'
import { Outfall } from '../src/world/outfall.ts'
import { banks, crabPaths, layout, make, sight } from './residents.mjs'
import { pipe } from '../src/world/shrimp.ts'
import { FishSchool, schoolWater } from '../src/world/fish.ts'
import { fishTypes } from '../src/world/fishData.ts'
import { Academy, historyQuestion } from '../src/world/academy.ts'
import { AirCrew } from '../src/world/dragonfly.ts'
import { ShellGame } from '../src/world/shellGame.ts'
import { randomSource } from '../src/world/habitat.ts'
import { roster, desk, periodAt, periods, profiles } from '../src/world/schoolData.ts'
import { schoolModel } from '../src/world/schoolModel.ts'
import { makeUniforms } from '../src/world/space.ts'
import { story, resolveSubject, subjectKey } from '../src/world/events.ts'
import { restoreGuest, saveRequest, snapshot } from '../src/save.ts'

const water=schoolWater(layout,banks,pipe)
function setup(seed=75,save,positions,habitat){
  const book={history:[],log(minute,fact){this.history.push([1,minute,fact])}}
  const school=new FishSchool(water,positions,seed)
  const academy=new Academy(school,book,sight,seed,save,habitat)
  return {book,school,academy}
}
test('older students have a tighter size range, and the original adults keep their size',()=>{
  const sizes=fishTypes.slice(0,24).map(t=>t.cm)
  assert.equal(Math.min(...sizes),5.6)
  assert.equal(Math.max(...sizes),8.4)
  assert.deepEqual(fishTypes.slice(24).map(t=>t.cm),[10.8,12,10.2,6])
  assert.equal(new Set(profiles.map(([name])=>name)).size,28)
  for(const r of [0,1,2])for(let i=0;i<8;i++)assert.equal(water.obstacle(desk(r,i),.53),null)
})
test('three balanced homerooms rotate every day and keep their draw through reloads',()=>{
  assert.notDeepEqual(roster(1),roster(47))
  const {academy:a,school}=setup()
  assert.equal(new Set(a.groups.flat()).size,24)
  for(const group of a.groups){
    assert.equal(group.length,8)
    assert.equal(group.filter(i=>[1,8,22].includes(i)).length,1)
  }
  const path=[]
  for(const hour of [7.5,11.25,16]){
    a.update(0,1,hour)
    path.push(a.room(1))
  }
  assert.equal(new Set(path).size,3)
  a.update(0,2,7.5)
  assert.equal(a.room(1),path[1])
  assert.equal(periods[periodAt(5.99)][1],'night')
  assert.equal(periods[periodAt(12.75)][1],'lunch')
  const saved=a.snapshot()
  const {academy:b}=setup(919,snapshot.shape.school.parse(saved),school.snapshot())
  b.update(0,2,7.5)
  assert.deepEqual(b.snapshot(),saved)
  saved.roster[1]=saved.roster[0]
  assert.equal(snapshot.shape.school.safeParse(saved).success,false)
})

test('History uses real public facts, never rumours, missing cricket suspects or its own classes',()=>{
  const events=[[1,50,['gusFly']],[1,160,['rumour','A ghost did it']],[2,3,['school',5,'answer',24]]]
  assert.equal(historyQuestion(events,2)[1],'Grandpa Gus!')
  events.push([1,260,['missing',3]])
  assert.equal(historyQuestion(events,2)[1],'The missing cricket!')
  const [icon,line,student,teacher]=story(['school',3,'answer',24],1)
  assert.equal(icon,'fish')
  assert.match(line,/Zip.*Marigold/)
  assert.equal(subjectKey(teacher),'fish-24')
  assert.deepEqual(resolveSubject({},student).who,{kind:'fish',index:3})
})

test('a full day links class changes, recess, an office visit, lunch and a next-day exhibit',()=>{
  const {academy:a,book,school}=setup()
  const pos=school.fish.map(f=>f.position.clone())
  let first=true,lessons=0,office=false,awake=0
  const rooms=new Set()
  for(let tick=0;tick<15*720;tick++){
    const h=6+tick/450,hour=h%24
    const start=a.period
    a.update(1/15,h<24?1:2,hour)
    if(a.period!==start){
      if(a.phase==='lesson'){
        rooms.add(a.room(0))
        lessons++
        const arrived=school.fish.slice(0,24).filter(f=>f.course?.ready)
        assert.ok(arrived.length>=22,arrived.length+' on time')
      }
      const entire=snapshot.shape.school.parse(a.snapshot())
      assert.equal(entire.period,a.period)
    }
    if(a.visitor!==null)office=true
    if(tick%15===0 && a.phase==='night' && hour===3)awake=school.fish.filter(f=>f.sleep<.55).length
    for(const [i,f] of school.fish.entries()){
      assert.ok(pos[i].distanceTo(f.position)<.52,f.type.name+' teleported')
      if(!f.outing)assert.equal(water.obstacle(f.position,f.radius),null,f.type.name)
      pos[i].copy(f.position)
    }
    if(first && a.phase==='lunch' && a.age>8){
      first=false
      const state=a.snapshot(),fish=school.snapshot()
      a.update(0,1,hour)
      assert.deepEqual(a.snapshot(),state)
      assert.deepEqual(school.snapshot(),fish)
    }
  }
  assert.ok(awake<14)
  assert.equal(lessons,3)
  assert.equal(rooms.size,3)
  assert.ok(office)
  const jobs=book.history.map(([, ,fact])=>fact[2])
  for(const action of ['search','return','answer','trial','drill','staff','tag','assigned','sent','repair','flight']){
    assert.ok(jobs.includes(action),action)
  }
  assert.equal(a.exhibit[0],2)
  assert.ok(a.exhibit[2]>0)
  a.enrol(2,8)
  for(let i=0;i<120;i++)a.update(1/15,2,8)
  assert.ok(book.history.some(e=>e[2][2]==='exhibit'))
  assert.ok(a.presented>0)
})

test('a missed duet gets just one retry at the next break',()=>{
  const {academy:a}=setup()
  a.enrol(3,9)
  const play=a.recess
  play.queue=[5]
  a.seen[5]=2
  play.update(a,1)
  assert.equal(play.busy(5),false)
  a.enrol(3,10)
  a.enrol(3,12.75)
  assert.ok(play.reserved(5))
  play.queue=[5]
  a.age=9
  play.update(a,1)
  a.enrol(3,16)
  // No carry-over beyond one retry. This rotation schedules Vera.
  a.enrol(3,17.5)
  assert.equal(play.reserved(5),false)
})

test('a nearby seeker counts for Pell and a referee must see the tag',()=>{
  const {academy:a,book}=setup()
  a.enrol(1,9)
  a.recess.queue=[]
  a.seen.fill(1)
  for(const [i,id] of [9,4,16,13,17].entries()){
    a.seen[id]=0
    a.fish[id].position.set(i-2,-2,5)
  }
  a.match()
  assert.equal(a.games[0].target,9)
  assert.ok(a.games[0].hide)
  a.match()
  const game=a.games[1]
  assert.ok(game.sideline)
  assert.ok(a.occupied(16))
  assert.notEqual(game.it,16)
  assert.notEqual(game.target,16)
  a.seen[16]=1
  game.age=3
  a.fish[game.it].position.copy(a.fish[game.target].position)
  a.play(.05)
  assert.equal(a.referee,undefined)
  assert.ok(!book.history.some(e=>e[2][2]==='scrimmage'))
})

test('a witnessed tag gets its delayed call even in the quieter speech mode',()=>{
  const {academy:a,book}=setup()
  a.enrol(1,9)
  const point=new Vector3(0,-2,5),ref=a.fish[16]
  for(const id of [4,13,16])a.fish[id].position.copy(point)
  const tag={it:4,target:13,site:point,sideline:point,age:2,hide:false}
  a.referee=tag
  a.games=[tag]
  a.nextGame=10
  ref.speech.say('A passing aside.')
  a.play(.05)
  assert.ok(book.history.some(e=>e[2][2]==='scrimmage'))
  assert.equal(ref.speech.show(true,1),false)
  ref.speech.update(1.4)
  assert.equal(ref.speech.text,'Clean tag. Play on.')
  assert.equal(ref.speech.show(true,1),true)
})

test('a Science result survives the presenter sitting down without recalling or rewarding them twice',()=>{
  const {academy:a,school}=setup(147747756)
  a.enrol(6,11.25)
  for(let i=0;i<180 && !a.lab.finish;i++)a.update(1/15,6,11.25+i/450)
  assert.ok(a.lab.active && a.lab.finish>0)
  const presenter=a.rooms[1].actor
  assert.ok(presenter>=0)
  // Reproduce a seat arrival during the final 1.7 seconds of the animation.
  a.rooms[1].actor=-1
  const state={format:1,settings:{motion:true,paused:false,bubbles:true},
    camera:{mode:'ambient',x:0,y:6,turn:0,zoom:1,tour:0},
    clock:{mode:'cycle',day:6,hour:11.67,weather:'clear'},
    stones:Array.from({length:6},(_,i)=>[i,1,0,0,0,1]),school:a.snapshot()}
  const saved=saveRequest.parse({revision:1,state}).state.school
  assert.equal(saved.lab[0],presenter)
  assert.equal(saved.speakers[1][0],-1)
  const {academy:b,book}=setup(1,saved,school.snapshot())
  b.update(0,6,11.67)
  assert.equal(b.rooms[1].actor,-1)
  assert.deepEqual(b.lab,a.lab)
  for(let i=0;i<30;i++)b.update(1/15,6,11.67+i/450)
  assert.equal(b.snapshot().lab,undefined)
  assert.ok(!book.history.some(e=>e[2][2]==='trial'))

  state.school.lab[0]=-1
  assert.equal(saveRequest.safeParse({revision:1,state}).success,false)
  const recovered=restoreGuest(state)
  assert.equal(recovered.school.lab,undefined)
  assert.deepEqual(recovered.school.scores,saved.scores)
  assert.throws(()=>restoreGuest({...state,format:2}))
})

test('a live lab and the fish positions survive saving during a jump',()=>{
  const {academy:a,school}=setup()
  a.enrol(1,12)
  const {group,update}=schoolModel(a,makeUniforms(new Texture(),new Texture()))
  for(let i=0;i<120;i++)a.update(1/15,1,12+i/450)
  update()
  assert.ok(a.lab.active)
  assert.ok(group.children.filter(m=>m.visible).length>4)
  const before=a.snapshot()
  const {academy:b}=setup(3,before,school.snapshot())
  b.update(0,1,12.3)
  assert.deepEqual(b.snapshot(),before)
  assert.deepEqual(b.lab,a.lab)
  for(let i=0;i<100;i++)b.update(1/15,1,12.3+i/450)
  assert.ok(!b.lab.active)
  assert.equal(b.book.history.filter(e=>e[2][2]==='trial').length,1)
  for(let i=0;i<450;i++){
    a.update(1/15,1,13+i/450)
    const f=school.fish[0]
    if(f.position.y>0){
      const rows=snapshot.shape.fish.parse(school.snapshot())
      assert.ok(rows[0][1]<0)
      assert.equal(water.obstacle(new Vector3().fromArray(rows[0]),f.radius),null)
      return
    }
  }
  assert.fail('Skiff never took off')
})

test('the booths have real walls, navigable entrances and live lessons inside',()=>{
  const {academy:a,book}=setup()
  for(const [p,offset] of [[cabin,[0,2,0]],[monitor,[0,-1,0]],[trap,[2.15,0,0]],[office,[.5,0,0]]]){
    assert.ok(water.obstacle(p.clone().add(new Vector3(...offset)),.3))
  }
  assert.ok(water.clear(hatch,office,a.fish[27].radius))
  assert.ok(!water.clear(hatch,office,a.fish[25].radius))
  assert.ok(!water.clear(office,office.clone().add(new Vector3(0,0,2)),.32))
  assert.ok(!sight.blocked(office,office.clone().add(new Vector3(0,0,2))))
  assert.ok(sight.blocked(screen,screen.clone().add(new Vector3(0,0,-2))))
  a.enrol(1,8)
  assert.ok(a.group(0).every(id=>a.fish[id].position.distanceTo(cabin)<2.84))
  const entered=new Set()
  for(let tick=0;tick<15*40;tick++){
    a.update(1/15,1,8)
    for(const [r,p] of [[1,screen],[2,pen]]){
      if(a.group(r).some(id=>a.fish[id].position.distanceTo(p)<.25))entered.add(r)
    }
  }
  assert.equal(entered.size,2)
  for(const key of ['replay','labDive','trial','drill'])assert.ok(book.history.some(row=>row[2][2]===key),key)
})

test('students reach lunch under their own power and cannot claim the same meal after reloading',()=>{
  const {academy:a,school}=setup()
  a.enrol(1,12)
  for(const row of a.scores)row[1]=84
  a.update(.05,1,13)
  assert.equal(a.fed,0)
  assert.ok(a.recess.snacks.size>=18)
  for(let i=0;i<75;i++)a.update(1/15,1,13)
  const fed=a.fish.slice(0,24).filter(f=>a.fed&(1<<f.type.index))
  assert.ok(fed.length>=18)
  assert.ok(fed.every(f=>a.scores[f.type.index][1]<20))
  const {academy:b}=setup(75,snapshot.shape.school.parse(a.snapshot()),school.snapshot())
  b.update(.05,1,13)
  for(const f of fed)assert.ok(!b.recess.snacks.has(f.type.index))
  b.update(.05,2,7)
  assert.equal(b.fed,0)
})

test('Ticker gets a fly count in person and both sides share the same event',()=>{
  const {o,gus}=make()
  const {academy:a,book}=setup(75,undefined,undefined,{
    lagoon:{octa:o,shrimp:[],game:{pair:[]}},snails:[],hermits:[]})
  a.enrol(3,9)
  gus.today=17
  gus.position.set(0,-2.45,5.8)
  a.fish[1].position.set(-1.21,-2.05,6.04)
  for(let tick=0;tick<15;tick++)a.update(1/15,3,9)
  assert.match(a.fish[1].speech.text,/17 so far/)
  for(let tick=0;tick<15*4;tick++)a.update(1/15,3,9)
  const chat=book.history.filter(e=>e[2][0]==='classmate' && e[2][1]===1)
  assert.equal(chat.length,1)
  assert.deepEqual(story(chat[0][2],3).slice(2),[{fish:1},'gus'])
  assert.ok(a.fish[1].position.distanceTo(gus.position)<3)
})

test('Octa can mistake the office for food, get corrected and leave Stillwater unharmed',()=>{
  const {o}=make()
  const {academy:a,book,school}=setup(75,undefined,undefined,{lagoon:{octa:o,shrimp:[]},snails:[],hermits:[]})
  a.enrol(1,12)
  assert.ok(o.inspectOffice())
  const meals=o.meals
  let reached=false
  for(let i=0;i<500;i++){
    o.update(.05,false)
    a.update(.05,1,12)
    if(o.reach>.97){
      reached=true
      assert.ok(o.target.distanceTo(office)<1.2 && o.position.distanceTo(o.target)<2.54)
      assert.ok(a.fish[27].position.distanceTo(office)<.15)
    }
    if(o.act!=='office')break
  }
  assert.ok(reached && o.act!=='office' && o.meals===meals && !o.vessel)
  assert.ok([2,3,4].includes(a.nextVisit))
  const facts=book.history.filter(e=>e[2][2]==='wrongJar')
  assert.equal(facts.length,1)
  assert.deepEqual(story(facts[0][2],1).slice(2),['octa',{fish:27}])
  const {academy:b}=setup(3,snapshot.shape.school.parse(a.snapshot()),school.snapshot())
  assert.equal(b.nextVisit,a.nextVisit)
})

test('a night in the plane uses the torn side for entry and departure',()=>{
  const vent=new Outfall(arch(crabPaths))
  const {o}=make(9,schoolWater(layout,banks,pipe,vent))
  o.random=()=>.465
  for(let i=0;i<1150 && o.act!=='sleep';i++)o.update(.05,true)
  assert.equal(o.act,'sleep')
  assert.ok(o.position.distanceTo(bunk)<.01)
  assert.deepEqual(o.snapshot().spot,boarding.toArray())
  assert.match(o.status,/wreck/)
  let out=false
  for(let i=0;i<80;i++){
    const last=o.position.clone()
    o.update(.05,false)
    assert.ok(last.distanceTo(o.position)<.2)
    if(o.position.distanceTo(boarding)<.1)out=true
  }
  assert.ok(out && o.act!=='sleep')
})

test('Skiff’s friend looks through class, catches a real jump at recess and waits again after landing',()=>{
  const game=new ShellGame(crabPaths,sight,()=>{},randomSource(75))
  const air=new AirCrew(game,sight,make(75).flies,randomSource(823))
  const {academy:a,school,book}=setup(75,undefined,undefined,{snails:[],hermits:[],lagoon:{shrimp:[]},air})
  const d=air.pilot,f=school.fish[0],dt=1/15
  a.enrol(1,7.5)
  let scanning=0,boarding=false,riding=0,landed=false
  for(let i=0;i<75*15;i++){
    const hour=7.5+i*dt/30
    a.update(dt,1,hour)
    air.update(dt)
    assert.equal(d.team,-1)
    if(hour<9){
      assert.ok(!f.outing && !d.passenger && f.position.y<0)
      if(d.order==='lookout' && !d.path.length)scanning+=dt
    }
    if(d.order==='boarding')boarding=true
    if(d.passenger){
      assert.ok(boarding && a.free)
      assert.ok(f.position.y>0 && d.position.distanceTo(f.position)<.55)
      if(!riding){
        assert.ok(snapshot.shape.fish.parse(school.snapshot())[0][1]<0)
        assert.equal(snapshot.shape.dragonflies.parse(air.snapshot()).find(r=>r.pilot).seed,d.seed)
      }
      riding+=dt
    }
    if(riding && !f.outing && d.order==='lookout')landed=true
  }
  assert.ok(scanning>18 && riding>2 && landed)
  assert.ok(!d.passenger && !f.outing && f.position.y<0)
  assert.equal(a.flights,1)
  const flights=book.history.filter(([,,[kind,id]])=>kind==='classmate' && id===0)
  assert.equal(flights.length,1)
  const report=story(flights[0][2],75)
  assert.deepEqual(report.slice(2),[{fish:0},{dragonfly:d.seed}])
  assert.ok(report[1].includes(d.name) && report[1].includes('Skiff'))
  // No late departure even when opening a save in the last seconds of recess.
  const b=setup(75,a.snapshot(),school.snapshot(),a.habitat).academy
  for(let i=0;i<60;i++){
    b.update(dt,1,9.89+i*dt/30)
    air.update(dt)
    assert.ok(!b.fish[0].outing && d.order!=='boarding')
  }
})

test('an available dragonfly can catch Skiff, loop and release him back into open water',()=>{
  const pilot={alive:true,order:'patrol',perch:false,team:-1,passenger:false,velocity:new Vector3(),
    position:new Vector3(0,15,0),speech:{say(){}},path:[]}
  const {academy:a,school,book}=setup(75,undefined,undefined,{
    snails:[],hermits:[],lagoon:{shrimp:[]},air:{members:[pilot]}})
  const f=school.fish[0]
  let pickedUp=false
  for(let i=0;i<540;i++){
    a.update(1/15,1,13+i/450)
    if(f.outing && !pickedUp){
      // Put a patrol directly above the apex and force the rare roll.
      pilot.position.copy(f.outing).add(new Vector3(.76,1.92,0))
      a.rng=()=>0
      pickedUp=pilot.passenger
    }
    if(pickedUp && !f.outing)break
  }
  assert.ok(pickedUp)
  assert.equal(a.flights,1)
  assert.ok(!pilot.passenger && !f.outing)
  assert.equal(water.obstacle(f.position,f.radius),null)
  assert.equal(book.history.filter(e=>e[2][2]==='ride').length,1)
})
