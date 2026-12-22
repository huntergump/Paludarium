// Run with node --experimental-strip-types tools/review-habitat.mjs [days] [ticks/second] [seeds ...]
// PIXEL_REVIEW=1 records rescues. PIXEL_REVIEW=record also saves Ambient
// camera paths for replay in tmp/ambient-<seed>.bin.
// Use ultrawide or old-wide for a paired 3440 × 1260 awareness check.
// Set NO_MANTIS=1 for the paired fly competition control run.
// AMBIENT_REFERENCE may point to a second local AmbientDirector module.
// CRAB_REVIEW=full, no-tags or no-lure adds traces for tools/summarize-raids.mjs.
// The real residents and collision geometry, with no user input, GPU or database.
import { traceRaids } from './trace-raids.mjs'
import { pixelReview } from './review-pixel.mjs'
import { mkdirSync,writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { schoolReview } from './school-review.mjs'
import { banks, crabPaths, layout, make, sight } from '../tests/residents.mjs'
import { randomSource } from '../src/world/habitat.ts'
import { HabitatClock } from '../src/world/clock.ts'
import { Chameleon } from '../src/world/chameleon.ts'
import { LandMap } from '../src/world/land.ts'
import { survey } from '../src/world/scramble.ts'
import { ShellGame } from '../src/world/shellGame.ts'
import { Lagoon, pipe, sidelines } from '../src/world/shrimp.ts'
import { AirCrew } from '../src/world/dragonfly.ts'
import { Fashion } from '../src/world/fashion.ts'
import { Journal, repeatCounts } from '../src/world/journal.ts'
import { Theatre } from '../src/world/theatre.ts'
import { Derby } from '../src/world/derby.ts'
import { Academy } from '../src/world/academy.ts'
import { FishSchool, schoolWater } from '../src/world/fish.ts'
import { SwimSpace } from '../src/world/swim.ts'
import { Outfall } from '../src/world/outfall.ts'
import { arch, Drain } from '../src/world/drain.ts'
import { AmbientDirector } from '../src/world/ambient.ts'
import { Gecko } from '../src/world/gecko.ts'
import { GlassFrame } from '../src/world/glass.ts'
import { viewpoint } from '../src/world/view.ts'
import { NightGarden } from '../src/world/nightGarden.ts'
import { habitatDay, snapshot } from '../src/save.ts'

const [days=3,hz=15,...seeds]=process.argv.slice(2).map(Number)
if(![days,hz,...seeds].every(v=>Number.isSafeInteger(v)&&v>0))throw Error('Expected positive integer days, frequency and seeds')
if(hz<14)throw Error('Use at least 14 ticks/second to stay within the frame delta limit')
const land=new LandMap(layout.trails,survey(layout),sight.field)
const mean=xs=>xs.reduce((sum,x)=>sum+x,0)/xs.length
const pct=(value,n)=>Math.round(1000*value/n)/10
const dt=1/hz

// Project the same events through both the free tour and the live director.
// Only test framing here. A resident in frame may still be behind a leaf.
function ambientReview(g,fashion,drain,academy,width=1440,height=900,Director=AmbientDirector){
  const field={toggleAttribute(){}}
  globalThis.document={querySelector:()=>field}
  const views=[undefined,new Director(g,fashion,drain,academy)].map(director=>{
    const ui={camera:'ambient',revision:1,crab:-1,paused:false}
    const view=viewpoint({addEventListener(){}},ui,()=>{}, {},()=>{},director)
    view.resize(width,height)
    return view
  })
  delete globalThis.document
  let shots={}
  return {
    directed:views[1],
    step(){for(const view of views)view.update(dt)},
    event(kind,p){
      const hit=shots[kind]??={tour:0,directed:0,total:0}
      hit.total++
      views.forEach((view,i)=>{
        const {x,y,z}=p.clone().project(view.camera)
        if(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))<1)hit[i?'directed':'tour']++
      })
    },
    results(){const result=shots;shots={};return result},
  }
}
// Optionally compare a previous director against exactly the same residents.
const reference=process.env.AMBIENT_REFERENCE?
  (await import(pathToFileURL(process.env.AMBIENT_REFERENCE).href)).AmbientDirector:null
function run(seed){
  const vent=new Outfall(arch(crabPaths))
  const space=new SwimSpace(layout,[...banks.roots,pipe],vent)
  const {flies,gus,o,stones}=make(seed,space)
  const g=new Chameleon(land,flies,gus,o,randomSource(seed+777))
  const game=new ShellGame(crabPaths,sight,()=>{},randomSource(seed))
  const school=new FishSchool(schoolWater(layout,banks,pipe,vent),undefined,seed,flies.flies)
  const lagoon=new Lagoon(space,sight,game,o,randomSource(seed+235))
  const air=new AirCrew(game,sight,flies,randomSource(seed+112))
  const fashion=new Fashion(lagoon,g,sight,1,randomSource(seed+653))
  const garden=new NightGarden(fashion,g,sight,1,randomSource(seed+359))
  fashion.air=air
  fashion.garden=garden
  const clock=new HabitatClock(randomSource(seed+991))
  clock.hour=6
  const book=new Journal(fashion,g,1)
  const comment=sidelines(game,sight,gus,g)
  const p=garden.pumpkin
  const drain=new Drain(fashion,g,book,1,randomSource(seed+452))
  drain.school=school
  book.connect(drain,clock)
  // Count what happens before the journal combines routine classwork.
  const log=book.log.bind(book)
  const academy=new Academy(school,book,sight,fashion.seed,undefined,fashion)
  const derby=new Derby(drain,academy,1)
  const stage=process.env.NO_MANTIS==='1'?undefined:new Theatre(drain,sight,1)
  const mode=process.env.CRAB_REVIEW
  const raids=mode?traceRaids(game,flies,stage,mode):undefined
  const pixelMode=process.env.PIXEL_REVIEW
  const ultrawide=pixelMode==='ultrawide'||pixelMode==='old-wide'
  const width=ultrawide?3440:1440,height=ultrawide?1260:900
  const review=ambientReview(g,fashion,drain,academy,width,height)
  const previous=reference?ambientReview(g,fashion,drain,academy,width,height,reference).directed:null
  const pixel=new Gecko(drain,sight,clock.day+clock.hour/24,undefined,randomSource(seed+184))
  const glass=new GlassFrame(review.directed.camera)
  glass.resize(width,height)
  if(pixelMode==='old-wide')glass.seesSeam=p=>glass.distance(p,glass.seam)<height*.53
  // Fixed approximation of the collapsed three-row log in this 1× tour.
  const right=width-(ultrawide?56:38)
  const logBox={left:right-327,width:327,right,top:height-(ultrawide?211:198),height:165}
  const spy=pixelMode?pixelReview(pixel,glass,dt):null
  const wide=pixelMode==='record'?ambientReview(g,fashion,drain,academy,3440,1260):null
  const frames=wide?new Float64Array(2*3*hz*habitatDay*days):null
  let cursor=0
  const [vlad,carmilla]=game.pair
  const tags=()=>game.pair[0].tags+game.pair[1].tags
  const records=()=>[gus.meals,g.meals,o.meals,o.pokes,...game.pair.map(c=>c.captures),...game.pair.map(c=>c.tags),
    ...game.pair.map(c=>c.sprung),p.hunts,...fashion.hermits.map(h=>h.changes)]
  const read=()=>({
    format:1,pixel:pixel.snapshot(),settings:{motion:true,paused:false,bubbles:true,waterfall:100,wildlife:100,quietTalk:false},
    camera:{mode:'habitat',x:0,y:6,turn:0,zoom:1,tour:0},stones:stones.snapshot(),clock:clock.snapshot(),
    gus:gus.snapshot(),gandalf:g.snapshot(),octa:o.snapshot(),crabs:game.snapshot(),shrimp:lagoon.snapshot(),
    dragonflies:air.snapshot(),garden:garden.snapshot(),fashion:fashion.snapshot(),journal:book.snapshot(),drain:drain.snapshot(),derby:derby.snapshot(),theatre:stage?.snapshot(),fish:school.snapshot(),school:academy.snapshot(),
  })
  let last=records(),sinceCapture=0,captures=0
  for(let cycle=1;cycle<=days;cycle++){
    const n=habitatDay, totals={},sizes=[],bad={},witnesses=new Set(),deals=new Set()
    const mant={}
    const gecko={news:[],listeners:{}}
    const eventCounts={},classroom={},track={clockAtStart:true,cheers:0,disguised:0,shots:0}
    const costs={training:[],race:[],other:[]}
    track.exchanges=[]
    derby.onExchange=(id,name,before,after)=>{
      track.exchanges.push([id,name,clock.minutes,+before.toFixed(2),+after.toFixed(2)])
      if(id===2 && before>after){
        review.event('distraction',derby.racers[2].position)
        if(clock.minutes>=1050)review.event('lateDistraction',derby.racers[2].position)
      }
    }
    const sample=schoolReview(academy,review.directed,sight,hz)
    const control=previous?schoolReview(academy,previous,sight,hz):null
    book.onEvent=([,,[kind]])=>{eventCounts[kind]=(eventCounts[kind]??0)+1}
    book.log=(minute,fact)=>{
      const [kind,id,action,other]=fact
      if(kind==='pixel')gecko.news.push([clock.day,minute,id,action])
      if(kind==='truth')gecko.listeners[id]=(gecko.listeners[id]??0)+1
      if(kind==='mantis'){
        const key=action==='private'?id+'Meal':action
        mant[key]=(mant[key]??0)+1
        review.event('mantis',stage.pair[id==='dahlia'?0:1].position)
      }
      if(kind==='derby'){
        track[action]=clock.minutes
        if(['calm','fluster','flourish','drill'].includes(action))review.event('practice',derby.racers[id].position)
      }
      if(kind==='school'||kind==='classmate'){
        sample.log(kind,id,action,other)
        control?.log(kind,id,action,other)
        const key=kind==='school'?action:school.fish[id].type.name
        classroom[key]=(classroom[key]??0)+1
      }
      log(minute,fact)
    }
    const start=drain.crew.map(c=>c.total)
    const count=(key,x=1)=>totals[key]=(totals[key]??0)+Number(x)
    let biggestGap=0,maxCage=0,peakBubbles=0,waterTags=0,airTags=0,frogAttempts=0,climberAttempts=0
    for(let i=0;i<hz*n;i++){
      if(raids && i%hz===0)raids.step((cycle-1)*n+i/hz)
      clock.update(dt)
      const {day,hour,isNight}=clock
      book.newDay(day)
      const section=derby.live?'race':derby.stage==='training' && hour>=6?'training':'other'
      const started=performance.now()
      const running=derby.live
      const moods=derby.stage==='training' && hour>=18.5?derby.racers.map(r=>r.meter):null
      derby.update(dt,day,hour)
      costs[section].push(performance.now()-started)
      if(!running && derby.live){
        track.meters=moods
        track.routines=derby.racers.map(r=>r.routine??null)
        track.paces=derby.racers.map(r=>r.pace)
        track.lengths=derby.racers.map(r=>r.lane.getLength())
      }
      if(running && !derby.live)track.times=derby.snapshot().splits
      for(const r of derby.racers){
        if(r.strike===1)track.shots++
        if(r.camo>.8)track.disguised+=dt
      }
      if(derby.live && i%hz===0)track.cheers+=school.fish.filter(f=>f.activity.includes('Derby') && f.speech.visible).length
      const tick=performance.now()
      academy.update(dt,day,hour)
      const cost=performance.now()-tick
      drain.update(dt,day,hour)
      const beforeV=vlad.captures,beforeC=carmilla.captures,pranks=o.pokes,alibi=p.alibi
      const bluff=p.bluff,hat=g.hat,contract=o.accomplice?.deal,phase=contract?.state
      game.update(dt)
      const before=tags()
      lagoon.update(dt)
      const after=tags()
      waterTags+=after-before
      air.update(dt)
      airTags+=tags()-after
      garden.update(dt,day,hour)
      fashion.update(dt,day)
      review.step()
      if(wide){
        wide.directed.update(dt)
        for(const {camera:c} of [review.directed,wide.directed]){
          // In Ambient the camera has zero lift, 1× zoom and yaw only.
          const swing=c.rotation.y
          frames[cursor++]=c.position.x-23*Math.sin(swing)
          frames[cursor++]=3.9+(c.position.y-1.06)/.55
          frames[cursor++]=swing
        }
      }
      glass.log(logBox,book.history.length>0,pixel.gap>0)
      if(spy)spy.tick(day,hour)
      else pixel.update(dt,day,hour,glass)
      const residentsMs=spy?performance.now()-started:0
      sample.update(cost)
      if(previous){
        previous.update(dt)
        control.update(cost)
      }
      const afterPixel=spy?performance.now():0
      stones.update(dt)
      flies.update(dt,clock.rain,isNight)
      g.newDay(day)
      const frogAiming=gus.hunting,climberAiming=g.hunting
      gus.update(dt,day,isNight || clock.phase==='dusk')
      o.update(dt,isNight || clock.phase==='dusk')
      g.update(dt,day,isNight)
      const startTime=performance.now()
      const applauding=stage?.ghost.applause
      stage?.update(dt,day,hour)
      if(!applauding && stage?.ghost.applause)mant.applause=(mant.applause??0)+1
      if(stage){
        count('mantisMicros',(performance.now()-startTime)*10/hz)
        if(i%hz===0)for(const a of stage.pair){
          count(a.key+'Max',a.meter>=99)
          count(a.key+'Hungry',a.hunger>=99)
          count(a.key+'Moving',a.branch.moving)
          count(a.key+'Hidden',a.dead>0)
        }
      }
      if(!frogAiming && gus.hunting)frogAttempts++
      if(!climberAiming && g.hunting)climberAttempts++
      book.observe(clock.minutes)
      if(vlad.captures>beforeV)review.event('delivery',vlad.position)
      if(carmilla.captures>beforeC)review.event('delivery',carmilla.position)
      if(o.pokes>pranks)review.event('prank',o.position)
      if(phase==='active' && contract.state==='retreat')review.event('finalPoke',gus.position)
      if(contract?.state==='immune')review.event('immunity',gus.position)
      if(hat<1 && g.hat===1)review.event('hat',g.position)
      if(p.alibi!==alibi)review.event('lunch',p.position)
      if(!bluff && p.bluff)review.event('bluff',p.position)
      comment(dt)
      if(spy)spy.cost(residentsMs+performance.now()-afterPixel)
      if(i%hz!==0)continue
      const scores=game.pair[0].captures+game.pair[1].captures
      sinceCapture=scores===captures?sinceCapture+1:0
      captures=scores
      biggestGap=Math.max(biggestGap,sinceCapture)
      const active=lagoon.shrimp.filter(s=>s.alive)
      const insects=air.members.filter(d=>d.alive)
      const night=garden.night
      if(p.alibi===cycle)witnesses.add(p.witness)
      const bugs=garden.crickets.filter(c=>c.alive)
      count('onGlass',pixel.state==='glass')
      count('betweenWorlds',pixel.state==='away')
      const animals=[...(stage?.pair??[]),p,...bugs,gus,g,o,...game.pair,...fashion.hermits,...drain.crew,...school.fish,...derby.racers,...active,...insects,...flies.flies.filter(f=>f.alive)]
      const visible=animals.filter(a=>a.speech.visible)
      count('talk',visible.length)
      count('important',visible.filter(a=>a.speech.important).length)
      peakBubbles=Math.max(peakBubbles,visible.length)
      count('night',night)
      count('cricketChat',night && bugs.some(c=>c.chatter))
      count('cricketAlone',night?mean(bugs.map(c=>Number(!bugs.some(b=>b!==c && b.position.distanceTo(c.position)<5)))):0)
      count('air',insects.filter(d=>d.team!==-1).length/4)
      count('water',active.filter(d=>d.team!==-1).length/4)
      for(const s of active)if(s.deal)deals.add(s.seed+':'+s.deal.state)
      for(const [i,c] of game.pair.entries()){
        maxCage=Math.max(maxCage,c.caged)
        count('land'+i,!c.underwater)
        count('caged',!!c.caged)
      }
      count('meanGus',gus.hunger.value/100)
      count('meanGandalf',g.hunger.value/100)
      count('gusFullHunger',gus.hunger.value>=99.9)
      count('gusFloating',gus.site==='pool' && !gus.motion)
      count('gusAshore',gus.site==='shelf' && !gus.motion)
      count('gandalfFullHunger',g.hunger.value>=99.9)
      count('octaFullHunger',o.hunger.value>=99.9)
      count('blanket',g.hat>.1)
      count('sleep',o.act==='sleep')
      count('walking',p.mode==='cross')
      count('hunting',p.sneaking)
      count('nightBuds',night && bugs.some(c=>c.position.y>2))
      count('centre',mean(animals.filter(a=>!flies.flies.includes(a)).map(a=>Number(Math.abs(a.position.x)<12))))
      if(i%(hz*5)===0){
        const state=read()
        const result=snapshot.safeParse(state)
        if(!result.success){
          process.exitCode=1
          for(const issue of result.error.issues){
            const value=issue.path.reduce((o,key)=>o?.[key],state)
            console.error(JSON.stringify({seed,cycle,day,hour,path:issue.path,value,reason:issue.message}))
          }
        }
        for(const issue of result.error?.issues??[])bad[issue.path.join('.')]=issue.message
        sizes.push(Buffer.byteLength(JSON.stringify({revision:10000,state})))
      }
    }
    track.costMs=Object.fromEntries(Object.entries(costs).map(([key,values])=>{
      values.sort((a,b)=>a-b)
      return [key,[.5,.95,.99,1].map(f=>+values[Math.floor(f*(values.length-1))]?.toFixed(4))]
    }))
    const end=records()
    const [frog,climber,octa,pokes,v,c,tv,tc,sv,sc,losses,...changes]=end.map((q,j)=>q-last[j])
    last=end
    const percentages=Object.fromEntries(Object.entries(totals).filter(([k])=>!['talk','important'].includes(k))
      .map(([k,v])=>[k,pct(v,['cricketAlone','cricketChat','nightBuds'].includes(k)?totals.night:n)]))
    // Cycles start at dawn. Keep the journal's midnight result separate.
    const lastScore=book.last && [book.last.gus,book.last.gandalf]
    console.log(JSON.stringify({seed,cycle,hz,raids:raids?.finish(),mant,playbill:stage?.previous,derby:{...track,previous:derby.previous,meals:derby.racers.map(r=>r.meals)},frog,climber,frogAttempts,climberAttempts,lastScore,
      octa,pokes,v,c,tv,tc,sv,sc,waterTags,airTags,losses,changes,framing:review.results(),school:sample.result(),
      drain:Object.fromEntries(drain.crew.map((a,i)=>[a.name,a.total-start[i]])),
      witnesses:[...witnesses],deals:[...deals],maxCage:Math.round(maxCage),biggestGap,
      events:book.history.length,grouped:repeatCounts(book.history).filter(Boolean).length,
      archived:book.earlierHighlights.length,priorCamera:control?.result(),
      eventCounts,classroom,gecko,pixelReview:spy?.finish(),meanBytes:Math.round(mean(sizes)),maxBytes:Math.max(...sizes),bad,
      meanSpeech:+(totals.talk/n).toFixed(2),quiet:+(totals.important/n).toFixed(2),peakBubbles,...percentages}))
  }
  if(frames){
    mkdirSync('tmp',{recursive:true})
    writeFileSync('tmp/ambient-'+seed+'.bin',frames)
  }
}
for(const seed of seeds.length?seeds:[75,3,99])run(seed)
