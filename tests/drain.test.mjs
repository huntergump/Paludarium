import test from 'node:test'
import assert from 'node:assert/strict'
import { cameraBounds, frameCamera, viewpoint } from '../src/world/view.ts'
import { PerspectiveCamera, Texture, Vector3 } from 'three'
import { Gecko } from '../src/world/gecko.ts'
import { GlassFrame, toePads } from '../src/world/glass.ts'
import { geckoModel } from '../src/world/geckoModel.ts'
import { banks, crabPaths, layout, make, sight, water } from './residents.mjs'
import { randomSource } from '../src/world/habitat.ts'
import { Chameleon } from '../src/world/chameleon.ts'
import { LandMap } from '../src/world/land.ts'
import { survey } from '../src/world/scramble.ts'
import { ShellGame } from '../src/world/shellGame.ts'
import { Lagoon } from '../src/world/shrimp.ts'
import { AirCrew } from '../src/world/dragonfly.ts'
import { Fashion } from '../src/world/fashion.ts'
import { Speech } from '../src/world/speech.ts'
import { Journal, repeatCounts } from '../src/world/journal.ts'
import { NightGarden } from '../src/world/nightGarden.ts'
import { FishSchool, schoolWater } from '../src/world/fish.ts'
import { Theatre } from '../src/world/theatre.ts'
import { perch, stages } from '../src/world/mantis.ts'
import { Derby } from '../src/world/derby.ts'
import { podium } from '../src/world/seahorse.ts'
import { ceremonySeconds, racePace } from '../src/world/raceCourse.ts'
import { tire, tread, inCabin, iron, cup, porcelain } from '../src/world/raceSalvage.ts'
import { bed } from '../src/world/habitat.ts'
import { Academy } from '../src/world/academy.ts'
import { SwimSpace } from '../src/world/swim.ts'
import { Outfall } from '../src/world/outfall.ts'
import { pipe } from '../src/world/shrimp.ts'
import { Drain, arch, porch } from '../src/world/drain.ts'
import { inspectedSubject, resolveSubject, story, subjectKey, subjectLabel } from '../src/world/events.ts'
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
function pane(){
  const camera=new PerspectiveCamera(60,1,.35,115)
  frameCamera(camera,1440,900)
  const glass=new GlassFrame(camera)
  glass.resize(1440,900)
  glass.visible=true;glass.seam.set(.81,.78)
  return glass
}
function resident(d,glass,overrides={},seed=75){
  const defaults=new Gecko(d,sight,1,undefined,randomSource(seed)).snapshot()
  const save=snapshot.shape.pixel.parse({...defaults,jumps:1,attempts:6,...overrides})
  const a=new Gecko(d,sight,1,save,randomSource(seed))
  a.update(0,1,12,glass)
  return a
}
function geckoSteps(a,g,seconds,at=1.5){
  for(let i=0;i<Math.round(seconds*20);i++)a.update(.05,Math.floor(at),at%1*24,g)
}

test('Pixel must practise and spend 1–3 habitat days learning before he can stick, even across saves',()=>{
  const {d}=family(),g=pane(),events=[]
  d.report=(...f)=>events.push(f)
  let a=new Gecko(d,sight,1.25,undefined,randomSource(89))
  let date=1.25,missed=0,reloaded=false
  assert.ok(a.learnAt>=2.25 && a.learnAt<=4.25)
  while(date<=4.25 && !a.jumps){
    const state=a.state
    a.update(.065,Math.floor(date),date%1*24,g)
    if(state==='launch' && a.state==='fall')missed++
    if(missed===2 && !reloaded && a.state==='land'){
      const saved=snapshot.shape.pixel.parse(a.snapshot())
      a=new Gecko(d,sight,date,saved,randomSource(22))
      assert.equal(a.learnAt,saved.learnAt)
      assert.equal(a.attempts,2)
      reloaded=true
    }
    date+=.065/720
  }
  assert.ok(reloaded && missed>=3 && date>=a.learnAt)
  assert.equal(a.state,'glass')
  assert.equal(events.filter(([k,t])=>k==='pixel' && t==='glass').length,1)
  assert.match(d.rumour.line,/Pixel/)
  assert.ok(a.attempts===missed+1)
})

test('the gecko stays belly-out at the same viewport point through an ultrawide pan and zoom, then falls on input',()=>{
  const {d}=family(),g=pane()
  const a=resident(d,g,{glass:[.38,.26]})
  const old=a.position.clone()
  g.resize(3440,1240)
  frameCamera(g.camera,3440,1240,14,6,Math.PI/9,2.7)
  a.update(0,1,12,g)
  const ndc=a.position.clone().project(g.camera)
  assert.ok(Math.abs(ndc.x+.24)<1e-6 && Math.abs(ndc.y-.48)<1e-6)
  assert.ok(old.distanceTo(a.position)>8)
  const belly=new Vector3(0,-1,0).applyQuaternion(a.rotation)
  assert.ok(belly.dot(g.camera.getWorldDirection(new Vector3()))<-.999)
  let splashes=0
  a.splash=()=>splashes++
  a.disturb()
  geckoSteps(a,g,.1)
  assert.equal(a.state,'fall')
  geckoSteps(a,g,.75)
  assert.equal(splashes,1)
  assert.equal(a.state,'skim')
  for(let t=0;t<300 && a.state!=='land';t++)a.update(.05,1,12,g)
  assert.equal(a.state,'land')
  assert.match(a.branch.trail,/^drift-/)
})

test('Pixel’s planted toes stay on the same pixels through an Ambient tour, pivots and steps',t=>{
  globalThis.document={querySelector:()=>({toggleAttribute(){}})}
  t.after(()=>{delete globalThis.document})
  const {d}=family()
  for(const [w,h] of [[1440,900],[3440,1260]]){
    const ui={camera:'ambient',revision:1,crab:-1,paused:false}
    const view=viewpoint({addEventListener(){}},ui,()=>{}, {},()=>{})
    view.resize(w,h)
    view.update(0)
    const g=new GlassFrame(view.camera)
    g.resize(w,h)
    const a=resident(d,g,{glass:[.72,.27]})
    const rig=geckoModel(a,makeUniforms(new Texture(),new Texture()))
    const feet=rig.group.children.filter(m=>m.isGroup)
    assert.equal(feet.length,4)
    const pads=a.grip.feet.map(f=>toePads(f.front,f.side))
    function contacts(){
      rig.update()
      rig.group.updateMatrixWorld()
      return feet.map((foot,i)=>{
        const hand=foot.children[1]
        const pane=hand.material.uniforms.pane.value
        assert.equal(pane.w,1)
        const centre=new Vector3(pane.x,pane.y,pane.z).applyMatrix4(view.camera.matrixWorldInverse)
        return pads[i].map(({x,y})=>{
          // The contact pass projects all of the toes at the same lens depth.
          const p=new Vector3(x,-.012,y).applyMatrix4(hand.matrixWorld).applyMatrix4(view.camera.matrixWorldInverse)
          p.z=centre.z
          return p.applyMatrix4(view.camera.projectionMatrix).multiply(new Vector3(w/2,h/2,0))
        })
      })
    }
    let last=contacts(),west=0,east=0
    a.wait=a.excursion=230
    for(let i=0;i<2000;i++){
      view.update(.1)
      west=Math.min(west,view.camera.position.x)
      east=Math.max(east,view.camera.position.x)
      a.update(.1,1,12,g)
      if(i%10)continue
      contacts().forEach((foot,j)=>foot.forEach((toe,k)=>assert.ok(toe.distanceTo(last[j][k])<.01)))
    }
    assert.ok(east-west>30)
    a.wait=0
    a.target.set(.2,.39)
    const planted=new Set()
    for(let i=0;i<240;i++){
      view.update(1/60)
      a.update(1/60,1,12,g)
      const current=contacts()
      const held=current.map((foot,j)=>foot.every((p,k)=>p.distanceTo(last[j][k])<.01))
      assert.ok((held[0] && held[3]) || (held[1] && held[2]),'at least one diagonal stays planted')
      if(!held[0])planted.add(1)
      if(!held[1])planted.add(0)
      last=current
    }
    assert.equal(planted.size,2)
    assert.ok(a.uv.x<.67)
  }
})

test('Pixel skims upright in both directions after surfacing, including after an airless recovery',()=>{
  const {d}=family(),g=pane()
  for(const side of [-1,1])for(const state of ['skim','float']){
    const a=resident(d,g,{air:state==='float'?0:90,water:[state,side*53,-3,7.65]})
    let strokes=0
    for(let i=0;i<400 && a.state!=='land';i++){
      const x=a.position.x
      a.update(.05,1,12,g)
      if(a.state!=='skim' || a.position.y<0 || Math.abs(a.position.x-x)<.01)continue
      const back=new Vector3(0,1,0).applyQuaternion(a.rotation)
      const nose=new Vector3(1,0,0).applyQuaternion(a.rotation)
      assert.ok(back.y>.95,`back tilted below the surface after ${state} from x=${x}`)
      assert.ok(nose.x*side<-.95)
      strokes++
    }
    assert.ok(strokes>3)
    assert.equal(a.state,'land')
  }
})

test('the crooked log exposes Pixel’s escape point on the low side and stays inside the viewport',()=>{
  const g=pane()
  for(const [w,h,width,height,margin] of [[1440,900,327,165,34],[320,720,282,440,15]]){
    g.resize(w,h)
    for(const left of [margin,w-margin-width]){
      const box={left,right:left+width,width,height,top:h-margin-height}
      g.log(box,true,false)
      assert.ok(Math.abs(g.seam.y*h-box.top)<.001)
      const angle=g.log(box,true,true)
      const pin=left===margin?left:box.right
      const bottom=box.top+height
      const c=Math.cos(angle),s=Math.sin(angle)
      for(const dx of [left-pin,box.right-pin])for(const dy of [-height,0]){
        const x=pin+dx*c-dy*s,y=bottom+dx*s+dy*c
        assert.ok(x>=0 && x<=w && y>=0 && y<=h)
      }
      // Inverse-rotate the target. It should be above the fallen frame
      // but inside the footprint of the closed log.
      const dx=g.seam.x*w-pin,dy=g.seam.y*h-bottom
      assert.ok(Math.abs(dx)>width/2 && Math.abs(dx)<width)
      assert.ok(dy>-height && dy*c-dx*s<-height)
    }
  }
})

test('the closed event log deflects a walk, and a visible branch gives Pixel a way off the glass',()=>{
  const {d}=family(),g=pane()
  g.log({left:1075,width:327,right:1402,top:702,height:165},true,false)
  const a=resident(d,g,{glass:[.9,.55]})
  a.target.set(.89,.88)
  a.wait=0
  geckoSteps(a,g,1.3)
  assert.ok(a.uv.y<g.seam.y && !a.clues)
  const h=a.holds.find(h=>h.site.trail==='cove' && h.p.y>1 && !sight.blocked(h.p,g.camera.position))
  assert.ok(g.project(h.p,a.uv))
  a.excursion=0
  geckoSteps(a,g,.12)
  assert.equal(a.state,'back')
  const target=a.landing
  geckoSteps(a,g,.7)
  assert.equal(a.state,'land')
  assert.ok(a.position.distanceTo(target.p)<.001)
})

test('Pixel checks the closest perches first and needs a clear path to the camera and sky',()=>{
  const {d}=family(),g=pane(),a=resident(d,g)
  const positions=[.34,.24,.08,.02,.04].map(x=>({p:new Vector3(x,2,0)}))
  a.holds=positions
  g.project=(p,out)=>{out.set(.5+p.x,.56);return true}
  const checks=[]
  a.sight={blocked(p,to){
    const camera=to===g.camera.position
    checks.push([p.x,camera])
    return camera?p.x===.02:p.x===.04
  }}
  assert.equal(a.launchPerch(g),positions[2])
  assert.deepEqual(checks,[[.02,true],[.04,true],[.04,false],[.08,true],[.08,false]])
  a.sight={blocked:()=>true}
  assert.equal(a.launchPerch(g),undefined)
})

test('Pixel notices the same peripheral movement on ultrawide glass but must walk the full distance',()=>{
  const {d}=family(),g=pane()
  for(const [w,h] of [[1440,900],[3440,1260]]){
    frameCamera(g.camera,w,h)
    g.resize(w,h)
    g.log({left:w-365,width:327,right:w-38,top:h-198,height:165},true,true)
    const start=g.seam.clone()
    start.x-=.30
    assert.ok(g.seesSeam(start))
    assert.ok(!g.seesSeam(g.seam.clone().setX(g.seam.x-.34)))
    assert.ok(!g.seesSeam(g.seam.clone().setY(g.seam.y-.54)))
    assert.ok(Math.abs(g.distance(start,g.seam)-.30*w)<.001)
    const a=resident(d,g,{glass:start.toArray()})
    a.random=()=>0
    d.onLetoFlip()
    geckoSteps(a,g,.1)
    assert.equal(a.clues,1)
    assert.ok(a.gap<2)
    assert.ok(a.uv.distanceTo(start)<.00001)
    geckoSteps(a,g,2)
    assert.equal(a.escapes,0)
  }
  g.resize(900,1200)
  assert.ok(g.seesSeam(g.seam.clone().setX(g.seam.x-.45)))
})

test('only a visible Leto rescue gives Pixel a clue, a miss earns a stakeout, and an escape lasts 2–3 days',()=>{
  const {d}=family(),g=pane(),events=[]
  d.report=(...f)=>events.push(f)
  const a=resident(d,g,{glass:[.8,.71]})
  const flip=by=>{d.milo.beat='back';assert.ok(d.flip(by))}
  flip('friend')
  assert.equal(a.gap,0)
  g.visible=false
  flip('Leto')
  assert.ok(a.gap>=2 && a.gap<=5)
  geckoSteps(a,g,.3)
  assert.equal(a.clues,0)
  g.visible=true
  a.random=()=>0
  flip('Leto')
  geckoSteps(a,g,2.1)
  assert.equal(a.clues,1)
  assert.equal(a.state,'glass')
  assert.ok(events.some(([,name])=>name==='miss'))
  geckoSteps(a,g,2)
  assert.ok(a.sleeping && g.distance(a.uv,g.seam)<g.span)
  a.random=()=>.72
  flip('Leto')
  geckoSteps(a,g,4)
  assert.equal(a.state,'away')
  assert.ok([3.5,4.5].includes(a.returnAt))
  assert.equal(a.escapes,1)
  const b=new Gecko(d,sight,2,snapshot.shape.pixel.parse(a.snapshot()))
  geckoSteps(b,g,.2,b.returnAt-.01)
  assert.equal(b.state,'away')
  geckoSteps(b,g,2,b.returnAt)
  assert.equal(b.state,'chute')
  assert.match(b.speech.text,/Ahhh/)
  geckoSteps(b,g,3.1,b.returnAt)
  assert.equal(b.state,'land')
  assert.equal(b.version,2)
  assert.equal(b.returnAt,0)
  assert.equal(b.clues,0)
  assert.ok(events.some(([k,t,n])=>k==='pixel' && t==='return' && n===2))
})

test('zero air means detachment, passive ascent and a surface rest on either side of the waterline',()=>{
  const {d}=family(),g=pane()
  for(const where of [{glass:[.5,.87]},{water:['dive',0,-5,7.65]}]){
    const events=[]
    d.report=(...f)=>events.push(f)
    const a=resident(d,g,{air:.3,...where})
    geckoSteps(a,g,.15)
    assert.equal(a.air,0)
    assert.ok(a.mask)
    if(where.glass){
      assert.equal(a.state,'fall')
      geckoSteps(a,g,.71)
    }
    assert.equal(a.state,'float')
    const b=new Gecko(d,sight,1.5,snapshot.shape.pixel.parse(a.snapshot()))
    for(let i=0;i<180 && b.state==='float';i++){
      const p=b.position.clone()
      b.update(.05,1,12,g)
      assert.ok(b.position.y>=p.y && b.position.x===p.x && b.position.z===p.z)
      assert.equal(b.walking,false)
      if(b.position.y<0)assert.equal(b.air,0)
    }
    assert.equal(b.state,'rest')
    geckoSteps(b,g,1.5)
    assert.ok(b.air>0 && b.air<55 && b.position.y>0)
    geckoSteps(b,g,1.5)
    assert.equal(b.state,'skim')
    assert.equal(events.filter(([k,t])=>k==='pixel' && t==='air').length,1)
  }
})

test('Pixel warns the actual nearby listener, who disbelieves the story',()=>{
  const {d}=family(),g=pane(),events=[]
  const a=resident(d,g)
  d.report=(...f)=>events.push(f)
  for(const [id,who,topic] of [[1,'Milo',/Riff/],[2,'Ditto',/radio/],[3,'Leto',/wizard/],[6,'gus',/Octa/],[8,'gandalf',/see you/],[109,'crickets',/Pumpkin/]]){
    const speech=new Speech()
    d.cast=()=>[{role:id===109?'cricket':'other',id,speech,body:{},position:a.position.clone(),height:.1}]
    a.speech.clear();a.talk=0
    a.update(.05,1,12,g)
    assert.match(a.speech.text,topic)
    assert.ok(speech.text)
    assert.equal(events.at(-1)[1],who)
    assert.deepEqual(story(events.at(-1),1).slice(2),['pixel',id===109?{cricket:9}:who])
  }
})

test('Pixel’s toes, mask and parachute have finite geometry and poses',()=>{
  const {d}=family(),g=pane(),a=resident(d,g,{glass:[.52,.84]})
  const rig=geckoModel(a,makeUniforms(new Texture(),new Texture()))
  geckoSteps(a,g,.15)
  assert.ok(a.mask)
  rig.update()
  rig.group.updateMatrixWorld()
  rig.group.traverse(o=>{
    if(!o.isMesh)return
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
    assert.ok(o.matrixWorld.elements.every(Number.isFinite))
  })
})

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

test('a narrow gate is a safe route back to open water when the radio crackles',()=>{
  const {derby,water}=race()
  for(const r of derby.racers){
    const pts=r.lane.getSpacedPoints(1000)
    for(const gate of [tire.hub,inCabin(0,1.34,0),tire.hub.clone().set(-7.1,-6.03,-1.22)]){
      const near=pts.reduce((a,b)=>a.distanceToSquared(gate)<b.distanceToSquared(gate)?a:b)
      r.progress=pts.indexOf(near)/1000
      r.locate()
      for(let i=0;i<1300 && !r.safe;i++){
        const p=r.position.clone()
        r.drill(.05,derby.nav,water.outfall,true)
        assert.ok(p.distanceTo(r.position)<.08)
      }
      assert.ok(r.safe,r.name+' failed to exit '+gate.toArray())
      for(let i=0;i<2000 && r.away;i++)r.drill(.05,derby.nav,water.outfall,false)
      assert.ok(r.position.distanceTo(near)<.001)
    }
  }
})

test('the same form draw rewards composure and focus, keeping old lap records separate',()=>{
  for(const id of [0,1,2])assert.equal(racePace(id,100,.5)>racePace(id,0,.5),id===2)
  const save=race().derby.snapshot()
  for(const r of save.racers){delete r.shortBest;r.best=54}
  const current=race(snapshot.shape.derby.parse(save)).derby.snapshot()
  for(const r of current.racers){assert.equal(r.best,0);assert.equal(r.shortBest,54)}
})

test('the creature filter includes both participants and ignores names in rumours',()=>{
  const participants=(...fact)=>story(fact,7).slice(2).map(subjectKey)
  assert.deepEqual(participants('boop',false),['octa','gus'])
  assert.deepEqual(participants('boop',true),['octa','gandalf'])
  assert.deepEqual(participants('carmillaTag'),['carmilla','vlad'])
  assert.deepEqual(participants('flip'),['Leto','Milo'])
  assert.deepEqual(participants('rumour','Gus is asleep.'),['Riff'])
  assert.deepEqual(participants('warning',37),['snail-37','Riff'])
  assert.deepEqual(participants('result',10,25,true),['Leto','Splint'])
  assert.deepEqual(participants('salad','Gus'),['pumpkin','gus'])
  assert.deepEqual(participants('salad',{dragonfly:15}),['pumpkin','dragonfly-15'])
  assert.deepEqual(participants('missing',15),['crickets','cricket-15'])
  assert.deepEqual(participants('shell',3,87),['hermit-3'])
  assert.deepEqual(participants('trap','carmilla','spark'),['vlad','carmilla'])
  assert.deepEqual(participants('guard',{dragonfly:46},'vlad'),['dragonfly-46','vlad','carmilla'])
  assert.deepEqual(participants('loss',{shrimp:67},'octa','carmilla'),['octa','shrimp-67','carmilla'])
  assert.deepEqual(participants('loss',{shrimp:16},'octa',null),['octa','shrimp-16'])
  assert.deepEqual(participants('diversion','gus'),['Leto','octa','gus'])
  assert.deepEqual(participants('dad','Riff'),['Riff','Splint'])
  assert.deepEqual(participants('race',3,5),['gandalf','gus'])
  assert.deepEqual(participants('raids',2,1),['vlad','carmilla'])
  assert.deepEqual(participants('runway',21,90),['hermit-0','hermit-2','hermit-4'])
  assert.deepEqual(participants('interview',7,{shrimp:16}),['cricket-7','shrimp-16'])
  assert.deepEqual(participants('dodge',45,'gus'),['fly-45','gus'])
  assert.equal(subjectLabel({shrimp:2}),subjectLabel({shrimp:34}))
  assert.notEqual(subjectKey({shrimp:2}),subjectKey({shrimp:34}))
})

test('grouped history keeps the newest repeat, distinct witnesses, milestones and days',()=>{
  const events=[
    [1,1,['gusFly']],[1,2,['truth','crickets',5]],[1,3,['gusFly']],
    [1,5,['truth','crickets',7]],[1,10,['peak',1,100]],[1,11,['peak',1,100]],
    [1,14,['gusFly']],[2,1,['gusFly']],
  ]
  assert.deepEqual(repeatCounts(events),[0,1,0,1,1,1,3,1])
  assert.equal(events.length,8)
})

test('older highlights survive rolling log churn, save and reload without duplicating live rows',()=>{
  const {d,f,g}=family(),book=d.book
  book.log(1,['pixel','glass',1])
  book.log(2,['pixel','escape',1])
  for(let i=0;i<40;i++)book.log(3+i,['peak',0,i+1])
  for(let i=0;i<100;i++)book.log(100+i,['gusFly'])
  const saved=snapshot.shape.journal.parse(book.snapshot())
  const restored=new Journal(f,g,1,saved)
  assert.equal(restored.history.length,100)
  assert.equal(restored.earlierHighlights.length,32)
  assert.ok(restored.history.every(e=>e[2][0]==='gusFly'))
  assert.equal(restored.earlierHighlights[0][2][1],'glass')
  assert.equal(restored.earlierHighlights[1][2][1],'escape')
  assert.equal(restored.earlierHighlights.at(-1)[2][2],40)
  assert.throws(()=>snapshot.shape.journal.parse({...saved,archive:[saved.events[0]]}))
  assert.equal(new Journal(f,g,1,{...saved,archive:undefined}).earlierHighlights.length,0)
})

test('personal events use live outcomes and share one history across all participants',()=>{
  const {d,f,g,save}=family()
  const clock={minutes:50},book=d.book,{octa,game}=f.lagoon
  const notices=[]
  book.connect(d,clock)
  book.onEvent=entry=>notices.push(entry)
  octa.gus.disturb('tap')
  g.embarrassment=99
  g.blushFor(2,'Oh dear.')
  octa.act='hide'
  octa.reveal(null)
  octa.act='hide'
  octa.reveal(false)
  const [v,c]=game.pair
  const scout=f.lagoon.shrimp.find(s=>s.alive && s.team===-1)
  f.lagoon.hire(scout,0)
  v.known=-1
  const visitor={shrimp:scout.seed}
  game.brief(0,{base:c.base},visitor)
  game.brief(0,{base:c.base},visitor)
  f.lagoon.award(scout)
  clock.minutes=70
  v.trapKind='spark'
  game.tag(v,c,true)
  book.observe(70)
  book.observe(70)
  assert.deepEqual(notices.map(e=>e[2]),[
    ['prod'],['leaf'],['seek',false],['hire',visitor,'vlad','recon'],
    ['discovery',visitor,'vlad'],['promotion',visitor,'vlad',1],['trap','vlad','spark'],
  ])
  assert.deepEqual(notices.at(-1),[1,70,['trap','vlad','spark']])
  assert.deepEqual(book.history,notices)
  for(const [,,fact] of notices)assert.doesNotMatch(story(fact,f.seed)[1],/undefined|NaN/)
  save()
  const restored=new Journal(f,g,1,book.snapshot())
  restored.observe(71)
  assert.deepEqual(restored.history,notices)
})

test('bubble variants rotate by speaker and cue without changing timing or priority',()=>{
  const a=new Speech(),b=new Speech(),cue=['Boop!','Signed, arm seven.','Gotcha.']
  a.say(cue)
  assert.equal(a.text,'Boop!')
  a.say(['Unrelated','Reply'])
  a.clear()
  a.say([...cue],{delay:.5,tone:'startled',duration:2})
  assert.equal(a.text,cue[1])
  assert.ok(!a.visible && a.important)
  a.update(.6)
  assert.ok(a.show(true,1))
  b.say(cue)
  assert.equal(b.text,cue[0])
  a.update(2)
  assert.equal(a.visible,false)
  assert.equal(a.choose(cue),cue[2])
  assert.equal(a.choose(cue),cue[0])
})

test('each inspection opens history for the exact resident under the camera',()=>{
  const {f}=family()
  for(const camera of ['gus','octa','gandalf','pumpkin','vlad','carmilla']){
    assert.equal(inspectedSubject(f,{camera}),camera)
  }
  for(const [kind,index] of [['family',0],['family',4],['hermit',3],['snail',1],['cricket',2],
    ['dragonfly',1],['shrimp',2],['fly',0]]){
    const subject=inspectedSubject(f,{camera:kind,[kind]:index})
    assert.deepEqual(resolveSubject(f,subject).who,{kind,index})
  }
  assert.equal(inspectedSubject(f,{camera:'ambient'}),undefined)
})

test('event subjects stay linked to individuals, even when a slot is reused',()=>{
  const {f}=family()
  const target=subject=>resolveSubject(f,subject)?.who
  assert.equal(target('gus'),'gus')
  assert.deepEqual(target('Riff'),{kind:'family',index:3})
  assert.deepEqual(target({hermit:2}),{kind:'hermit',index:2})
  assert.equal(target('crickets').kind,'cricket')
  const cricket={cricket:f.garden.crickets[3].id},wing={dragonfly:f.air.members[1].seed}
  assert.deepEqual(target(cricket),{kind:'cricket',index:3})
  assert.deepEqual(target(wing),{kind:'dragonfly',index:1})
  f.garden.crickets[3].returnDay=3
  f.air.members[1].seed++
  assert.equal(target(cricket),undefined)
  assert.equal(target(wing),undefined)
  const s=f.snails[2],shrimp=f.lagoon.shrimp[1]
  const shell={snail:s.shell},recruit={shrimp:shrimp.seed}
  assert.deepEqual(target(shell),{kind:'snail',index:2})
  assert.deepEqual(target(recruit),{kind:'shrimp',index:1})
  s.spawn(10001,s.site,1,0)
  shrimp.seed++
  assert.equal(target(shell),undefined)
  assert.equal(target(recruit),undefined)
})

test('Riff dives on either signal and warns only the snails he reaches, before the alarm',()=>{
  const starts=[]
  for(const kind of ['ice','lava']){
    const {d,r,f,save}=family()
    const s=f.snails[0]
    s.spawn(s.shell,at(15,.56),1,0)
    const notices=[]
    d.report=(...report)=>notices.push(report)
    assert.equal(d.rumour.heard.length,0)
    assert.ok(r.start(kind))
    assert.equal(s.warned,false)
    for(let i=0;i<300 && !s.warned;i++){
      d.update(1/30,1,12)
      f.update(1/30,1)
    }
    assert.ok(s.warned && s.walking)
    assert.ok(d.riff.swimming && d.riff.position.distanceTo(s.position)<4.3)
    assert.ok(!r.holding)
    assert.deepEqual(notices[0],['static'])
    assert.ok(notices.some(([event,id])=>(event==='warning'||event==='headStart') && id===s.shell))
    starts.push(d.riff.position.clone())
    const before=s.site.t
    while(!r.holding){
      d.update(1/15,1,12)
      f.update(1/15,1)
    }
    assert.ok(!s.warned && s.site.t<before)
    assert.equal(save().radio.pending,kind)
    advance(d,()=>r.stage==='return')
    assert.equal(r.last.winners.includes(3.3e9+s.shell),kind==='ice')
    if(kind==='ice')assert.ok(r.assists>0 && r.snailWins>=r.assists)
    else assert.equal(r.assists,0)
    const next=family()
    next.d.restore(save())
    assert.equal(next.r.snailWins,r.snailWins)
    assert.equal(next.r.assists,r.assists)
  }
  assert.ok(starts[0].equals(starts[1]),'no foreknowledge of the channel')
})

test('each turtle swims in clear water, saves mid-stroke, then walks onto the bank',()=>{
  const {d,save}=family()
  for(const [i,t] of d.crew.slice(0,4).entries()){
    const goal=at(0,.1)
    t.move('chat',goal)
    let deep=false,dist=0
    for(let step=0;step<1500 && !t.resting;step++){
      const prev=t.position.clone()
      t.step(.05,t.swimming?2.45:1)
      if(!t.cruising)continue
      assert.equal(water.obstacle(t.position,.42),null)
      dist+=t.position.distanceTo(prev)
      if(t.position.y<-2.1 && !deep){
        const next=family()
        next.d.restore(save())
        assert.ok(next.d.crew[i].cruising)
        assert.ok(t.position.equals(next.d.crew[i].position))
        deep=true
      }
    }
    assert.ok(deep && dist>10)
    assert.ok(t.resting && !t.swimming)
    assert.deepEqual(t.site,goal)
  }
})

test('the crew tuck into hollow shells and Splint carries Lefty on a front shoulder inside the carton',()=>{
  const {d}=family()
  const model=drainModel(d,makeUniforms(new Texture(),new Texture()))
  const m=d.mouse
  assert.ok(m.position.z<porch(d.paths).z-.5)
  const peg=model.group.getObjectByName('Lefty')
  assert.ok(peg.position.x>0 && peg.visible)
  advance(d,()=>d.crew.slice(0,4).every(t=>t.tucked===1),150,22)
  model.update()
  assert.equal(peg.visible,!d.peg)
  for(const t of d.crew.slice(0,4)){
    assert.equal(model.group.getObjectByName(t.name+' head').visible,false)
  }
  for(let i=0;i<25;i++)d.update(.05,2,10)
  model.update()
  assert.ok(d.crew.slice(0,4).every(t=>t.tucked===0 && model.group.getObjectByName(t.name+' head').visible))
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

test('following a fish into the drain keeps the broken panel on screen at high zoom',()=>{
  const {lip}=new Outfall(arch(crabPaths))
  const camera=new PerspectiveCamera()
  for(const [w,h] of [[390,844],[1280,800],[3440,1440],[5120,1440]])for(const zoom of [5,8,12]){
    const {right}=cameraBounds(w/h,zoom,0)
    frameCamera(camera,w,h,Math.min(right,lip.x),lip.y,0,zoom)
    const p=lip.clone().project(camera)
    assert.ok(Math.abs(p.x)<.86 && Math.abs(p.y)<.86)
  }
})

test('only the ice alarm calls all 28 fish, through the warm opening and back out',()=>{
  const {d,r,save}=family()
  const vent=new Outfall(arch(crabPaths)),w=schoolWater(layout,banks,pipe,vent)
  const school=d.school=new FishSchool(w)
  const academy=new Academy(school,d.book,sight,75)
  academy.enrol(1,12)
  assert.equal(eligible('fish','lava'),false)
  assert.ok(eligible('fish','ice'))
  assert.ok(w.obstacle(vent.pillow,.3))
  r.start('ice')
  advance(d,()=>r.stage==='race')
  const fish=r.runners.filter(run=>run.player.role==='fish')
  assert.equal(fish.length,28)
  assert.ok(fish.every(run=>!run.arrived))
  const previous=school.fish.map(f=>f.position.clone()),crossed=new Set()
  for(let tick=0;tick<15*42;tick++){
    academy.update(1/15,1,12+tick/450)
    d.update(1/15,1,12+tick/450)
    for(const [i,f] of school.fish.entries()){
      assert.ok(previous[i].distanceTo(f.position)<.53)
      if(f.pipeExit && previous[i].z>=vent.lip.z && f.position.z<vent.lip.z){
        assert.ok(f.position.distanceTo(vent.lip)<.32)
        crossed.add(30+i)
      }
      if(!f.pipeExit && !f.outing)assert.equal(w.obstacle(f.position,f.radius),null,f.type.name+' at '+tick)
      previous[i].copy(f.position)
    }
    if(tick===280){
      const state=school.snapshot()
      academy.update(0,1,12.62)
      assert.deepEqual(school.snapshot(),state)
      snapshot.shape.fish.parse(state)
      assert.ok(state.every(([x,y,z],i)=>!w.obstacle(vent.lip.clone().set(x,y,z),school.fish[i].radius)))
    }
  }
  const {radio}=save(),ids=fish.map(r=>r.player.id)
  assert.ok(!school.drill.active && school.fish.every(f=>!f.evacuating && !f.pipeExit))
  assert.ok(ids.every(id=>radio.last.entrants.includes(id)))
  assert.ok(crossed.size>=18)
  assert.ok(radio.last.winners.filter(id=>ids.includes(id)).every(id=>crossed.has(id)))
  assert.equal(radio.scores.filter(row=>ids.includes(row[0]) && row[4]===1).length,28)
  assert.ok(radio.scores.filter(row=>ids.includes(row[0]) && row[5]===1).length>=18)
})

test('Octa can sleep in the heated bend, swim back out at dawn and escape an ice drill',()=>{
  const vent=new Outfall(arch(crabPaths))
  const volume=new SwimSpace(layout,[...banks.roots,pipe],vent)
  for(const escape of [false,true]){
    const {o}=make(1,volume)
    for(let n=0;n<1800 && o.act!=='sleep';n++)o.update(.05,true)
    assert.equal(o.act,'sleep')
    assert.ok(o.position.distanceTo(vent.pillow)<.01)
    assert.deepEqual(o.snapshot().spot,vent.entrance.toArray())
    assert.match(o.status,/pipe/)
    if(escape)assert.ok(o.escape(true))
    let crossed=false
    for(let i=0;i<400;i++){
      const from=o.position.clone()
      o.update(.05,false,escape)
      if(o.position.distanceTo(vent.lip)<.3)crossed=true
      assert.ok(o.position.distanceTo(from)<.31)
    }
    assert.ok(crossed)
    if(escape)assert.ok(o.position.y>.07)
    assert.notEqual(o.act,'sleep')
  }
})

function race(save){
  const {d,r,f}=family()
  const vent=new Outfall(arch(crabPaths))
  const water=schoolWater(layout,banks,pipe,vent)
  d.school=new FishSchool(water)
  const a=new Academy(d.school,d.book,sight,75)
  const derby=new Derby(d,a,1,save)
  return {d,r,f,a,derby,water}
}

test('the three equal-distance courses round the blind root and reach the cap in clear water',()=>{
  const {derby,water}=race()
  const lengths=derby.racers.map(r=>r.lane.getLength())
  assert.ok(Math.max(...lengths)-Math.min(...lengths)<.01)
  for(const r of derby.racers){
    const c=r.lane,pts=c.getSpacedPoints(3000)
    assert.ok(c.getLength()>90 && c.getLength()<95)
    assert.ok(pts.some(p=>p.z< -4.5) && pts.some(p=>p.z>6))
    // The upright torso is a narrow vertical capsule in the doorways.
    // Include the distance between adjacent probes in the swept radius.
    for(const p of pts){
      assert.ok(p.y-bed(p.x,p.z)>.84 && p.z<7.55 && p.y<-.82)
      for(const off of [-.39,0,.38]){
        const hit=water.solid(p.clone().setY(p.y+off),.23)
        assert.equal(hit,null,r.name+' at '+p.toArray()+' clipped '+hit)
      }
    }
    const side=r.id-1
    assert.ok(pts.some(p=>p.distanceTo(tire.point(.43*side,0,0))<.04))
    assert.ok(pts.some(p=>p.x< -6 && Math.abs(p.z)<.2 && p.y< -5))
    assert.ok(pts.some(p=>p.distanceTo(inCabin(.42*side,1.34,0))<.04))
    assert.ok(pts.some(p=>Math.abs(p.x-5)<.45 && Math.abs(p.z-1.5)<.3 && p.y< -4))
    const anchor=iron(0,2)
    assert.ok(pts.some(p=>p.x>anchor.x+1 && p.z<anchor.z))
    assert.ok(pts.some(p=>p.x<anchor.x-.5 && p.x>anchor.x-1.5 && p.z>anchor.z))
    assert.ok(pts.some(p=>Math.abs(p.x-cup.x)<.2 && Math.abs(p.z-cup.z)<1.1 && p.y>cup.y+1.5))
    assert.ok(!water.clear(pts[0],pts[900],r.radius))
    assert.ok(water.clear(pts.at(-1),podium,r.radius))
    assert.ok(derby.nav.plan(pts[0],water.outfall.entrance))
    const subject={fish:28+r.id}
    assert.equal(subjectLabel(subject),r.name)
    assert.deepEqual(story(['derby',r.id,'win'],75)[2],subject)
  }
})

test('the tire rests against the fork and the cup lies on the mossy bank',()=>{
  assert.ok(tire.point(0,1,0).x>tire.hub.x+.2)
  assert.ok(layout.limbs.some(fork=>fork.points.some((p,i)=>tread.some(t=>p.distanceTo(t)<fork.radii[i]+.29))))
  const rock=layout.rocks.find(s=>s.center.x===6.31 && s.center.z===6.44)
  assert.ok(porcelain(0,1,0).x<cup.x-.8)
  const footprint=Array.from({length:24},(_,j)=>porcelain(.43*Math.cos(j*Math.PI/12),0,.43*Math.sin(j*Math.PI/12)))
  assert.ok(footprint.some(p=>p.sub(rock.center).divide(rock.radii).length()<1))
})

test('each last practice can change the start meter once, survives a reload and resets tomorrow',()=>{
  const {derby,d}=race()
  const results=new Set()
  for(let day=1;day<=12;day++){
    derby.update(.05,day,6)
    const [pippa,dazzle]=derby.racers
    for(const r of derby.racers){
      assert.equal(r.routine,undefined)
      r.chat=60;r.work=7;r.progress=.13;r.meter=86;r.locate()
    }
    for(let i=0;i<210;i++)derby.update(.05,day,18.5-(17-i*.05)/30)
    assert.ok(pippa.routine==='calm'||pippa.routine==='fluster')
    assert.ok(dazzle.routine==='drill'||dazzle.routine==='flourish')
    assert.equal(pippa.meter<60,pippa.routine==='calm')
    assert.equal(dazzle.meter<60,dazzle.routine==='drill')
    results.add(pippa.routine);results.add(dazzle.routine)
    if(day===1){
      const copy=race(snapshot.shape.derby.parse(derby.snapshot())).derby
      for(const r of copy.racers)r.chat=60
      for(let i=0;i<120;i++)copy.update(.05,day,18.5-(6.5-i*.05)/30)
      assert.ok(copy.racers.every((r,i)=>r.work===7 && r.routine===derby.racers[i].routine))
      assert.equal(copy.racers[0].meter,pippa.meter)
      assert.equal(copy.racers[1].meter,dazzle.meter)
    }
    for(let i=210;i<340;i++)derby.update(.05,day,18.5-(17-i*.05)/30)
    assert.ok(derby.racers.every(r=>r.progress===0))
  }
  assert.deepEqual(results,new Set(['calm','fluster','drill','flourish']))
  assert.equal(d.book.history.filter(([,,e])=>e[0]==='derby'&&results.has(e[2])).length,24)
})

test('a late distraction frames Mamba and credits the actual resident in both histories',()=>{
  const {derby,d,f}=race()
  const m=derby.racers[2]
  for(const r of derby.racers){r.progress=0;r.locate();r.chat=10}
  m.work=4;m.chat=0;m.meter=100
  f.lagoon.octa.position.copy(m.position).x+=.15
  derby.update(.05,1,18.4)
  assert.equal(derby.focus.x,m.position.x)
  const saved=snapshot.shape.journal.parse(d.book.snapshot())
  const e=saved.events.find(([,,fact])=>fact[0]==='heckle')[2]
  assert.deepEqual(e,['heckle','octa',Math.round(100-m.meter)])
  assert.match(story(e,1)[1],/Octa distracts Mamba/)
  assert.deepEqual(story(e,1).slice(2),[{fish:30},'octa'])
  assert.deepEqual(story(['heckle',{fish:16},20],1).slice(2),[{fish:30},{fish:16}])
  assert.equal(story(['derby',2,'focus'],1)[2].fish,30)
})

test('riders train, line up, compete once and keep adult predictions and records across reloads',()=>{
  let {derby,a}=race()
  for(let i=0;i<3900;i++)derby.update(.05,1,12+i/600)
  const [pippa,dazzle,mamba]=derby.racers
  // The final tilt at the tire and slate bridge can override the day's build-up.
  assert.ok(pippa.routine==='calm'?pippa.meter<60:pippa.meter>60)
  assert.ok(dazzle.routine==='drill'?dazzle.meter<55:dazzle.meter>55)
  assert.ok(derby.racers.every(r=>r.progress===0))
  derby.update(.05,1,18.5)
  assert.equal(derby.live,true)
  for(let i=0;i<250;i++){
    derby.update(.05,1,18.5+i/600)
    a.update(.05,1,18.5+i/600)
  }
  assert.ok(a.fish.filter(f=>f.activity.includes('Derby')).length>14)
  assert.equal(pippa.meter,0)
  assert.ok(mamba.progress>0 && mamba.progress<.4)
  const copy=snapshot.shape.derby.parse(derby.snapshot())
  const saved=race(copy)
  assert.deepEqual(saved.derby.snapshot(),copy)
  derby=saved.derby
  derby.racers[1].pace=.91
  for(let i=0;i<2300 && derby.live;i++)derby.update(.05,1,19+i/600)
  for(let i=0;i<100;i++)derby.update(.05,1,22)
  assert.equal(derby.order.length,3)
  assert.equal(derby.starts,1)
  assert.equal(derby.racers[1].meter,0)
  const id=derby.order[0]
  assert.ok(derby.racers[id].position.distanceTo(podium)<.01)
  assert.equal(derby.racers[id].wins,1)
  assert.deepEqual(derby.correct,derby.picks.map(p=>+(p===id)))
  const after=race(snapshot.shape.derby.parse(derby.snapshot())).derby
  assert.equal(after.stage,'podium')
  assert.ok(after.racers[id].position.distanceTo(podium)<.01)
  for(let i=0;i<360;i++){
    const before=after.racers.map(r=>r.position.clone())
    after.update(.05,1,22)
    if(after.age>ceremonySeconds)assert.equal(after.stage,'done')
    for(const r of after.racers)assert.ok(before[r.id].distanceTo(r.position)<.09)
  }
  assert.equal(after.starts,1)
  for(const r of after.racers)assert.ok(r.position.distanceTo(podium)>3)
  const restored=race(snapshot.shape.derby.parse(after.snapshot())).derby
  for(const r of restored.racers)assert.ok(r.position.distanceTo(after.racers[r.id].position)<.001)
  after.update(.05,2,0)
  assert.deepEqual(after.previous,{day:1,order:derby.order,cancelled:false})
  assert.equal(after.racers[id].wins,1)
})

for(const kind of ['ice','lava'])test(kind+' static voids a live race immediately, even a distracted Mamba swims the rest',()=>{
  const {derby,r,d,a}=race()
  for(const h of derby.racers)h.progress=0
  for(let i=0;i<350;i++)derby.update(.05,1,18.5+i/600)
  const m=derby.racers[2]
  m.meter=0
  assert.ok(r.start(kind))
  assert.equal(derby.stage,'solo')
  assert.equal(derby.cancelled,1)
  const before=m.progress
  for(let i=0;i<1700;i++){
    const hour=19+i/600
    derby.update(.05,1,hour)
    a.update(.05,1,hour)
    d.update(.05,1,hour)
    assert.ok(m.progress>=before)
  }
  assert.equal(m.progress,1)
  assert.equal(derby.stage,'cancelled')
  assert.equal(derby.starts,0)
  assert.equal(derby.correct.reduce((a,b)=>a+b),0)
  assert.equal(r.last.entrants.includes(60),false)
  assert.equal(r.last.entrants.includes(58),kind==='ice')
  assert.equal(r.last.entrants.includes(59),kind==='ice')
  assert.ok(snapshot.shape.derby.safeParse(derby.snapshot()).success)
  assert.ok(d.book.history.some(e=>e[2][0]==='derby' && e[2][2]==='solo'))
})

test('outside a race, only low focus lets Mamba enter an ice drill',()=>{
  for(const focus of [19,20,95]){
    const {derby,r}=race()
    derby.racers[2].meter=focus
    r.start('ice')
    r.alarm()
    assert.equal(r.runners.some(run=>run.player.name==='Mamba'),focus<20)
    derby.update(.05,1,12)
    assert.equal(derby.racers[2].away,focus<20)
  }
})

test('a camouflaged suction strike respects active deals and reports the actual predator',()=>{
  const {derby,f,d}=race()
  const pool=f.lagoon
  d.book.connect(d,{minutes:720})
  const s=pool.shrimp[0],horse=derby.racers[2]
  s.alive=true;s.alert=0;s.hiding=0;s.order='rest'
  s.position.copy(horse.position)
  s.acceptDeal()
  assert.equal(pool.ambush(s,horse.position,true,2),false)
  assert.ok(s.alive)
  s.deal=undefined
  assert.equal(pool.ambush(s,horse.position,true,2),true)
  assert.equal(s.alive,false)
  assert.deepEqual(d.book.history.at(-1)[2],['seahorseMeal',2,s.seed])
  assert.equal(pool.ambush(s,horse.position,true,2),false)
})

test('upgrading mid-race keeps wins but separates short, mixed and full course times',()=>{
  const {derby}=race()
  for(const r of derby.racers)r.progress=0
  derby.update(.05,1,18.5)
  const old=derby.snapshot()
  old.age=50
  for(const r of old.racers){
    delete r.shortBest
    r.best=55
    r.progress=.97
  }
  const migrated=race(snapshot.shape.derby.parse(old)).derby
  const resumed=race(snapshot.shape.derby.parse(migrated.snapshot())).derby
  for(let i=0;i<100 && resumed.live;i++)resumed.update(.05,1,20.2)
  assert.equal(resumed.starts,1)
  assert.equal(resumed.racers[resumed.order[0]].wins,1)
  assert.ok(resumed.racers.every(r=>r.best===0 && r.shortBest===55))
  resumed.update(.05,2,0)
  for(const r of resumed.racers)r.progress=0
  for(let i=0;i<2100;i++)resumed.update(.05,2,18.5+i/600)
  assert.equal(resumed.starts,2)
  assert.ok(resumed.racers.every(r=>r.best>60 && r.shortBest===55))
})

test('a photo finish stays provisional until the last racer crosses, even across reloads',()=>{
  const {derby}=race()
  for(const h of derby.racers)h.progress=0
  derby.update(.05,1,18.5)
  derby.age=54
  const [pippa,dazzle,mamba]=derby.racers
  pippa.progress=.9999;dazzle.progress=.99999;mamba.progress=.82
  derby.update(.05,1,19.4)
  assert.deepEqual(derby.order,[1,0])
  assert.equal(derby.leader,dazzle)
  const copy=derby.snapshot()
  assert.ok(!snapshot.shape.derby.safeParse({...copy,splits:[]}).success)
  const resumed=race(snapshot.shape.derby.parse(copy)).derby
  resumed.signal('lava')
  assert.equal(resumed.stage,'solo')
  assert.equal(resumed.starts,0)
  assert.deepEqual(resumed.order,[])
  assert.ok(resumed.racers.every(r=>!r.best && !r.wins))
  const solo=race(snapshot.shape.derby.parse(resumed.snapshot())).derby
  for(let i=0;i<400;i++)solo.update(.05,1,20)
  assert.equal(solo.stage,'cancelled')
  assert.equal(solo.cancelled,1)
  assert.equal(solo.starts,0)
})

test('ice swimmers cross the lip, then retrace the actual journey from the pipe or mid-route',()=>{
  const {derby,water}=race()
  const {nav}=derby,pipe=water.outfall
  for(const r of derby.racers){
    const origin=r.position.clone()
    for(const steps of [60,1060]){
      for(let i=0;i<steps;i++)r.drill(.05,nav,pipe,true)
      assert.equal(r.safe,steps===1060)
      if(r.safe)assert.ok(r.position.distanceTo(pipe.pillow)<.35)
      for(let i=0;i<1560 && r.away;i++){
        const here=r.position.clone()
        r.drill(.05,nav,pipe,false)
        assert.ok(here.distanceTo(r.position)<=.053)
      }
      assert.ok(!r.away && !r.safe)
      assert.ok(r.position.distanceTo(origin)<.001)
    }
  }
})

test('both actors can walk the full circuit and Marlowe only drops above connected stone',()=>{
  const {d}=family(),show=new Theatre(d,sight,1)
  const [a,b]=show.pair
  for(const actor of [a,b])for(let i=0;i<stages.length;i++){
    actor.go(i)
    for(let j=0;j<2200 && actor.branch.moving;j++){
      const last=actor.position.clone()
      actor.walk(1/15,1.6)
      assert.ok(last.distanceTo(actor.position)<.335)
    }
    assert.equal(actor.branch.trail,stages[i].trail)
    assert.ok(Math.abs(actor.branch.at-perch(i,actor.id?-.94:0).at)<.002)
  }
  for(const i of [1,2,0]){
    b.branch.restore(perch(i,-.94));b.walk(30,0)
    assert.ok(b.panic(sight))
    assert.equal(b.dropping,i!==0)
    assert.equal(b.under,i===0)
    for(let n=0;n<200;n++)b.recover(1/15,true)
    assert.ok(b.dead)
    if(i)assert.match(b.branch.trail,/^slate-/)
    let peek=false
    for(let n=0;n<80;n++){b.recover(1/15,false);peek||=b.peek>0}
    assert.ok(peek)
    assert.equal(b.dead,0)
    assert.equal(b.tuck,0)
    assert.equal(b.panic(sight),false)
    b.tick(25)
  }
})

test('one real fly feeds one hunter and each unobstructed spectator counts once per day',()=>{
  const {d,f,g}=family()
  let blocked=false
  const show=new Theatre(d,{blocked:()=>blocked},1)
  const [a,b]=show.pair
  b.branch.restore(perch(0,-.94));b.walk(30,0)
  const gus=f.lagoon.octa.gus
  const fan=d.cast().find(p=>p.id===1)
  fan.position.copy(a.eye).addScalar(.4)
  show.company=[fan]
  function strike(i,lost=false){
    const fly=gus.flies.flies[i]
    fly.position.copy(a.eye);fly.position.x+=.1
    show.snap(a,fly)
    if(lost)gus.flies.consume(fly.id,a.eye,.3)
    show.meal(a)
    assert.equal(gus.flies.consume(fly.id,a.eye,.3),false)
    return fly
  }
  const before=[g.meals,gus.meals]
  strike(0,true)
  assert.equal(a.meals,0)
  strike(1)
  assert.equal(show.duets,1)
  strike(2)
  assert.equal(a.meals,2)
  assert.deepEqual([g.meals,gus.meals],before)
  for(const actor of show.pair)assert.deepEqual([...actor.credited],[1])
  assert.equal(show.duets,1)
  const restored=new Theatre(d,sight,1,snapshot.shape.theatre.parse(show.snapshot()))
  assert.deepEqual(restored.snapshot(),show.snapshot())
  blocked=true
  assert.equal(show.visible(fan,b,4),false)
  assert.equal(show.visible(fan,a,4),false)
  show.update(1/15,2,0)
  assert.deepEqual(show.previous,{day:1,public:1,fooled:1,duets:1})
  assert.ok(show.pair.every(a=>!a.credited.size))
  assert.equal(b.run,1)
  assert.deepEqual(story(['mantis','marlowe','duet',1,1],75).slice(2),['marlowe','dahlia','Milo'])
})

test('a scout needs a view, Gandalf plays along, and recognition ends a run',()=>{
  const {d,g}=family(),show=new Theatre(d,{blocked:()=>false},1),b=show.ghost
  const gandalf=d.cast().find(p=>p.id===8)
  show.company=[gandalf]
  g.position.copy(b.eye)
  for(let i=0;i<8;i++)show.inspect(.25)
  assert.equal(show.kindness,1)
  assert.equal(b.run,0)
  assert.equal(b.credited.size,0)
  const milo=d.cast().find(p=>p.id===1)
  show.company=[milo]
  milo.position.copy(b.eye).addScalar(1)
  for(let i=0;i<5;i++)show.inspect(.25)
  milo.position.x+=5
  show.time+=1
  show.inspect(.25)
  assert.equal(b.run,1)
  show.noticed(milo,true)
  assert.equal(b.run,0)
  assert.equal(b.record,1)
  assert.deepEqual(story(['mantis','marlowe','clap',1,1],75).slice(2),['marlowe','dahlia','Milo'])
})

test('Take a Bow has a real crossing, separate results and clean interruptions',()=>{
  for(const result of ['won','early','late','alarm','race']){
    const {d,f,derby}=race()
    const show=new Theatre(d,sight,1)
    assert.ok(show.start())
    let crossed=false,watched=false
    for(let i=0;i<1600 && show.active;i++){
      f.air.update(1/15)
      show.update(1/15,1,12)
      if(show.phase==='watch'){
        assert.ok(f.air.members.some(a=>a.watchingPlay && a.team<0))
        if(!watched){
          const reloaded=new Theatre(family().d,sight,1,snapshot.shape.theatre.parse(show.snapshot()))
          assert.ok(!reloaded.active && !reloaded.plays)
        }
        watched=true
        if(result==='won' && show.age>1.3 || result==='early')show.cue()
        if(result==='alarm')d.radio.start('lava')
        if(result==='race')derby.stage='racing'
      }
      if(show.phase==='cross' && show.ghost.branch.moving)crossed=true
    }
    assert.ok(watched,result)
    const interrupted=result==='alarm'||result==='race'
    assert.equal(show.phase,interrupted?'interrupted':result)
    assert.equal(show.plays,interrupted?0:1)
    assert.equal(show.wins,result==='won'?1:0)
    if(result==='won')assert.ok(crossed && show.ghost.bow && show.orchid.bow)
    assert.ok(show.pair.every(a=>!a.meals && !a.credited.size))
    assert.ok(f.air.members.every(d=>!d.watchingPlay && !d.watchingSubject))
  }
})

test('both mantises reach floating wood via climbable routes and sit out ice',()=>{
  const {d,r}=family()
  const show=new Theatre(d,sight,1)
  r.pending='lava'
  r.alarm()
  const runners=r.runners.filter(a=>a.player.role==='mantis')
  assert.equal(runners.length,2)
  for(const run of runners){
    for(let i=0;i<1100 && !run.arrived;i++){
      const last=run.player.position.clone()
      run.step(1/15)
      assert.ok(last.distanceTo(run.player.position)<.335)
    }
    assert.ok(run.arrived,run.player.name)
    assert.ok(run.travelled>0)
    run.release(.05)
  }
  r.pending='ice'
  r.alarm()
  assert.equal(r.runners.filter(a=>a.player.role==='mantis').length,0)
  assert.ok(show.pair.every(a=>a.branch.moving))
})

test('Dahlia can distract Mamba over the lip of the cove only with a clear view',()=>{
  const {d,derby}=race()
  const show=new Theatre(d,sight,1)
  const racer=derby.racers[2],a=show.orchid
  const nearby=racer.lane.getSpacedPoints(200).filter(p=>p.distanceTo(a.eye)<6.5)
  const clear=nearby.find(p=>!sight.blocked(a.eye,p) && sight.blocked(a.position,p))
  assert.ok(clear)
  racer.chat=derby.chatter=0
  racer.meter=84
  racer.position.copy(clear)
  derby.talk(racer)
  assert.ok(racer.meter<84)
  assert.equal(a.speech.text,'Mamba! Just one look?')
  const fact=d.book.history.at(-1)[2]
  assert.equal(fact[0],'heckle')
  assert.equal(fact[1],'dahlia')
  assert.equal(fact[2],Math.round(84-racer.meter))
  assert.equal(story(fact,75)[3],'dahlia')
})

test('Gus must actually catch the same escaped fly before claiming an assist',()=>{
  const {d,f}=family(),show=new Theatre(d,{blocked:()=>false},1)
  const gus=f.lagoon.octa.gus,fly=gus.flies.flies[0],a=show.orchid
  fly.position.copy(a.eye)
  show.snap(a,fly)
  fly.position.x+=.78
  show.meal(a)
  assert.equal(fly.alive,true)
  gus.lastCatch=fly.id+1
  show.hunt(.05)
  assert.equal(d.book.history.at(-1)[2][2],'miss')
  gus.flies.consume(fly.id,fly.position,.1)
  gus.lastCatch=fly.id
  show.hunt(.05)
  show.hunt(.05)
  assert.equal(gus.speech.text,'Nice assist.')
  assert.equal(d.book.history.filter(e=>e[2][2]==='assist').length,1)
})

test('an applauding leaf can give itself away on a double take',()=>{
  const {d}=family(),show=new Theatre(d,{blocked:()=>false},1)
  const [a,b]=show.pair
  const p=d.cast().find(p=>p.id===1)
  p.position.copy(b.eye)
  a.bow=2
  show.fooled(p,true)
  assert.ok(b.applause)
  assert.equal(b.run,1)
  for(let i=0;i<26;i++)show.update(1/15,1,10)
  assert.ok(d.book.history.some(e=>e[2][2]==='clap'))
  assert.equal(b.run,0)
  assert.equal(b.credited.size,1)
  assert.equal(show.duets,1)
})
