import { MathUtils, Vector3 } from 'three'
import { Navigation } from './navigation.ts'
import { randomSource } from './habitat.ts'
import { ceremonySeconds, racePace, stroke } from './raceCourse.ts'
import { podium, Seahorse, type DerbySave } from './seahorse.ts'
import { postTime, riders } from './derbyData.ts'
import type { Drain } from './drain.ts'
import type { Academy } from './academy.ts'
import type { Game } from './drainData.ts'
import type { Speech } from './speech.ts'
import type { EventFact } from '../save.ts'

const {clamp}=MathUtils
const {sin}=Math
const comments=[
  ['Easy, Pippa. Breathe.','You missed a spot.','Bet you can’t blink twice.'], // Octa
  ['No one’s timing practice.','Win it first.','Ever count your own bubbles?'], // Gus
  ['I get nervous too.','Lovely. Quietly, please.','Is my hat showing?'], // Gandalf
  ['Just one bend at a time.','Save me an autograph!','Dude. Loop the loop!'],
  ['Pulse looks normal!','Can we measure that ego?','Can you hear that static?'],
  ['I’ll watch the bend.','Save some room for Pippa.','Need a pacer? A towel?'],
  ['I heard you’re the favourite.','Heard Pippa’s faster.','Photo finish was yesterday.'],
  ['Shoulders back, recruit.','Big talk, small fins.','Decoy at three o’clock!'],
  ['You’ve practised enough!','Pippa has a fan club.','Race you to that leaf?'],
  ['','','Mamba! Just one look?'],
]
const replies=[
  ['Was that the whistle?!','Are we turning left?','In. Out. Through the gills.'],
  ['Best side? Both.','I brought my own applause.','Try to keep up.'],
  ['…What? No. Focus.','One turn at a time.','Not taking the bait.'],
] as const
const reactions=[
  ['Cheer quietly. Please.','Pippa. Breathe.','My fins are shaking!'],
  ['Already writing my speech.','I’ll sign that later.','You’re welcome.'],
  ['Gotta stay locked in.','No distractions.','Eyes on the next turn.'],
] as const
type Speaker={position:Vector3,speech:Speech}
type Distractor=Extract<EventFact,['heckle',...unknown[]]>[1]
type Event=Extract<EventFact,['derby',...unknown[]]>[2]
const stand=[podium,podium.clone().add(new Vector3(-1.26,-.47,0)),podium.clone().add(new Vector3(1.26,-.66,0))]

export class Derby {
  readonly racers:Seahorse[]
  readonly family:Drain
  readonly academy:Academy
  readonly nav:Navigation
  day:number
  stage:DerbySave['stage']='training'
  age=0
  starts=0
  cancelled=0
  order:number[]=[]
  private splits:number[]=[]
  private mixedCourse=false
  previous?:DerbySave['previous']
  correct=[0,0,0,0,0,0]
  picks:number[]=[]
  private minute=0
  private random:()=>number
  // Optional read-only observation for the headless gameplay review.
  onExchange?:(id:number,speaker:string,before:number,after:number)=>void
  private chatter=0
  private toBell=Infinity
  private reply=0
  private nextFan=0
  private skipIce=true
  private cheer=0
  private checkView=0
  private applause=0
  private camera=new Vector3()
  private tangent=new Vector3()
  private offset=new Vector3()
  private speakers:[Speaker,number][]
  private spectators=new Set<number>()
  private nextSeat=0
  private seat=0
  constructor(family:Drain,academy:Academy,day:number,save?:DerbySave,hour=12){
    this.family=family
    this.academy=academy
    this.day=save?.day??day
    this.random=randomSource(family.fashion.seed+day*971)
    this.nav=new Navigation(academy.school.water,.59,[])
    const {octa,game}=family.fashion.lagoon
    this.speakers=[[octa,0],[octa.gus,1],[family.gandalf,2],
      ...family.crew.slice(0,4).map((t,i):[Speaker,number]=>[t,i+3]),
      ...game.pair.map((c):[Speaker,number]=>[c,7]),
      ...academy.fish.map((f):[Speaker,number]=>[f,8])]
    this.racers=riders.map((_,i)=>new Seahorse(i,save?.racers[i]))
    if(save){
      this.splits=save.splits.slice()
      // A lap already in progress at the upgrade counts for wins and picks,
      // but its time spans two course lengths, even after another reload.
      this.mixedCourse=save.stage==='racing' && (!!save.mixedCourse || save.racers[0].shortBest===undefined)
      this.stage=save.stage;this.order=save.order.slice();this.age=save.age
      this.previous=save.previous;this.starts=save.starts;this.cancelled=save.cancelled
      this.picks=save.picks.slice();this.correct=save.correct.slice()
      if(this.stage==='podium'||this.stage==='done'){
        this.order.forEach((id,k)=>{
          const r=this.racers[id]
          if(r.progress<1)return
          const line=r.position.clone()
          r.move(stand[k],this.age*1.06)
          if(this.age>ceremonySeconds)r.move(line,(this.age-ceremonySeconds)*.96)
        })
      }
    }else{
      this.predict()
      if(hour>=17 && hour<19.5)for(const r of this.racers){r.progress=0;r.locate()}
    }
    family.derby=this
    academy.derby=this
  }
  snapshot():DerbySave{
    const {day,stage,age,order,starts,cancelled,previous,picks,correct}=this
    return {day,stage,age,order:order.slice(),splits:this.splits.slice(),starts,cancelled,previous,picks:picks.slice(),
      ...(this.mixedCourse&&this.live?{mixedCourse:true as const}:{}),
      correct:correct.slice(),racers:this.racers.map(r=>r.snapshot())}
  }
  get live(){return this.stage==='racing'}
  get abandoned(){return this.stage==='cancelled'||this.stage==='solo'}
  get leader(){return this.order.length?this.racers[this.order[0]]:this.racers.reduce((a,b)=>a.progress>=b.progress?a:b)}
  get approaching(){return this.stage==='training' && this.toBell>0 && this.toBell<=24}
  // Give Ambient one advance cue for an afternoon exchange. Don't make
  // anyone speak, and don't consume a random draw to predict the outcome.
  get company(){
    const m=this.racers[2]
    if(this.stage!=='training' || this.minute<840 || this.minute>=1050 || this.family.radio.busy ||
      m.away || m.hunting || m.chat<3 || m.chat>8 || this.toBell<=m.progress*m.lane.getLength()/1.1+18)return
    if(this.speakers.some(([s,role])=>(role!==8||this.academy.free) && s.position.distanceToSquared(m.position)<7**2))return m.position
  }
  get focus(){
    if(this.stage==='podium')return podium
    if(this.live||this.stage==='solo'||this.approaching||(this.stage==='training'&&this.reply>0)){
      this.camera.copy(this.live?this.leader.position:this.racers[2].position)
      this.camera.y=-6
      return this.camera
    }
  }
  private log(id:number,event:Event){this.family.book.log(this.minute,['derby',id,event])}
  private predict(){
    const rng=randomSource(this.day*491+this.family.fashion.seed)
    this.picks=this.correct.map(()=>Math.floor(3*rng()))
  }
  private reset(day:number){
    if(this.stage==='done'||this.stage==='podium'||this.abandoned)
      this.previous={day:this.day,order:this.order.slice(),cancelled:this.abandoned}
    this.day=day
    this.reply=0
    this.release()
    this.stage='training';this.order=[];this.splits=[];this.age=0
    this.predict()
    for(const r of this.racers){
      r.work=0
      r.routine=undefined
      r.gesture=0
      r.meter=[8,16,94][r.id]
      r.reverse=true
    }
  }
  tap(r:Seahorse){
    if(r.startle>0 || r.away)return
    r.startle=2.5
    if(this.stage==='training')this.affect(r,[11,8,-15][r.id])
    r.say(r.speech.choose(reactions[r.id]))
  }
  private affect(r:Seahorse,amount:number){
    r.meter=clamp(r.meter+amount,0,100)
  }
  private talk(r:Seahorse){
    if(r.chat>0||this.chatter>0||r.speech.text||r.hunting)return
    // Check for company a few times per second. An ineligible classmate
    // shouldn't cost a mesh raycast while the school is in session.
    const show=this.family.theatre
    // The orchid's feet are on the bark. The view down to the racers
    // clears the lip of the fork only from the raised head.
    if(show && this.speakers[0][1]!==9)
      this.speakers.unshift([{position:show.orchid.eye,speech:show.orchid.speech},9])
    for(const [speaker,role] of this.speakers){
      if(role===9 && (r.id!==2 || !show?.orchid.still || show.active))continue
      if(role===8 && !this.academy.free)break // the school comes last
      if(speaker.speech.text || speaker.position.distanceToSquared(r.position)>(role===9?6.5:4.8)**2)continue
      const fish=role===8?this.academy.fish.indexOf(speaker as Academy['fish'][number]):-1
      if(fish!==-1 && this.academy.occupied(fish))continue
      if(this.academy.sight.blocked(speaker.position,r.position))continue
      const taunt=fish===16?'False start! Just practising.':fish===11?'Those colours. A choice.':
        fish===1?'Mamba, a quick interview?':fish===20?'Did you hear that croak?':comments[role][2]
      speaker.speech.say(r.id===2?taunt:comments[role][r.id],{duration:1.85})
      r.say(r.speech.choose(replies[r.id]),1.22)
      if(role===9)show!.orchid.look(r.position,1.9)
      const before=r.meter
      this.affect(r,[-13,10,-(14+this.random()*12)][r.id])
      const residents=['octa','gus','gandalf','Milo','Ditto','Leto','Riff'] as const
      const actor:Distractor=role===9?'dahlia':fish>=0?{fish}:role===7?
        (speaker===this.family.fashion.lagoon.game.pair[0]?'vlad':'carmilla'):residents[role]
      if(this.onExchange){
        const who=typeof actor==='string'?actor[0].toUpperCase()+actor.slice(1):this.academy.fish[actor.fish].type.name
        this.onExchange(r.id,who,before,r.meter)
      }
      if(r.id===2){
        const lost=Math.round(before-r.meter)
        const late=this.toBell<=30
        if(lost && (role===9||!r.work||late))this.family.book.log(this.minute,['heckle',actor,lost])
        if(late)this.reply=4
      }else if(!r.work)this.log(r.id,r.id?'boast':'steady')
      r.work++
      r.chat=17+this.random()*12
      this.chatter=5.5
      return
    }
    r.chat=.26+.027*r.id
  }
  private hunt(r:Seahorse,dt:number){
    const pool=this.family.fashion.lagoon
    if(r.hunting<=0){
      r.rest-=dt
      if(r.rest>0||r.hunger<18)return false
      r.rest=6+this.random()*8
      if(!pool.shrimp.some(s=>s.alive && !s.hidden && r.position.distanceToSquared(s.position)<5**2))return false
      r.hunting=4.8
    }
    r.status='Blending into cover'
    r.hunting=Math.max(0,r.hunting-dt)
    if(r.camo<.86)return true
    // Pivot under cover and inch along the cleared lane. A feeding
    // strike has a short reach, even for prey that never saw us.
    for(const s of pool.shrimp){
      if(!s.alive||s.onMission||s.hidden||s.shot||s.alert>0||s.order==='enter'||s===pool.octa.accomplice)continue
      const gap=r.position.distanceTo(s.position)
      if(gap>3 || this.academy.sight.blocked(r.position,s.position))continue
      r.aim=Math.atan2(r.position.z-s.position.z,s.position.x-r.position.x)
      if(gap>.91){
        const nudge=r.lane.getTangentAt(r.progress,this.tangent).dot(this.offset.subVectors(s.position,r.position))
        if(Math.abs(nudge)>.05){
          r.progress=clamp(r.progress+Math.sign(nudge)*dt*.21/r.lane.getLength(),0,1)
          r.locate()
        }
        return true
      }
      r.hunting=0;r.strike=1
      const caught=this.random()<.34-.05*s.level
      if(pool.ambush(s,r.position,caught,r.id)){
        r.hunger=Math.max(0,r.hunger-48);r.meals++
        r.say(['Did I do that?','Flawless.','Fuel.'][r.id])
      }else{
        s.speech.say('Meeting declined!')
        if(this.random()<.32)this.log(r.id,'escape')
      }
      return true
    }
    return true
  }
  // Each seahorse gets one final run at the skill. Keep its decision
  // stable across saves without changing the draw for form at the bell.
  private practice(r:Seahorse){
    if(r.id===2 || this.family.radio.busy || this.toBell<2)return
    if(!r.id && !r.routine && r.progress<=.08 && r.progress>.052){
      r.routine='count'
      r.say('One... two...')
      r.gesture=2.35
    }
    const breathing=r.routine==='count' && r.progress<=.052
    const bend=r.id===1 && !r.routine && r.progress<=.117 && r.progress>.08
    if(!breathing && !bend)return
    const roll=randomSource(this.family.fashion.seed ^ Math.imul(this.day,0x9e3779b9) ^ Math.imul(1+r.id,0x85ebca6b))()
    const crowd=Math.min(10,r.work)
    if(breathing){
      const calm=!r.startle && roll<.18+.052*crowd
      r.routine=calm?'calm':'fluster'
      this.affect(r,calm?-42-crowd:11)
      r.say(calm?'Three. I’ve got this.':'Two... two?!')
    }else{
      const lost=this.previous && !this.previous.cancelled && this.previous.order[0]!==1
      const show=roll<.24+.048*crowd-(lost ? .21 : 0)
      r.routine=show?'flourish':'drill'
      this.affect(r,show?26:-56)
      r.say(show?'Save that applause!':'One more. Quietly.')
    }
    r.gesture=2.35
    this.log(r.id,r.routine)
  }
  private train(r:Seahorse,dt:number,hour:number){
    if(hour<6){
      r.hunger=Math.max(0,r.hunger-dt*.42)
      r.status='Resting in the weeds'
      r.hunting=0
      return
    }
    // Leave the podium by swimming to the finish, then train in reverse.
    if(r.progress===1 && !r.move(r.lane.getPointAt(1),dt*.83)){
      r.status='Leaving the podium'
      return
    }
    const toStart=r.progress*r.lane.getLength()
    const lineUp=this.toBell<=toStart/1.1+9
    if(!r.routine && r.id===0)this.affect(r,(12+84*(hour/postTime)**3-r.meter)*dt*.065)
    if(!r.routine && r.id===1)this.affect(r,(20+75*(hour/postTime)**2-r.meter)*dt*.052)
    if(r.id===2)this.affect(r,dt*.44)
    if(lineUp){
      r.hunting=0
      r.reverse=true
      r.progress=Math.max(0,r.progress-dt*1.07/r.lane.getLength())
      this.practice(r)
      r.status=r.gesture>0 && r.routine?({
        count:'Counting breaths at the tire',calm:'Steady fins',fluster:'Lost count!',
        flourish:'Taking a victory twirl',drill:'Practising quietly',
      })[r.routine]:r.progress?'Returning to the start':'On the starting line'
      const ready=r.chat<=0
      if(!r.progress && !this.family.radio.busy)this.talk(r)
      if(!r.progress && !r.speech.text && ready){
        r.say(r.speech.choose(reactions[r.id]),r.id*.53)
        r.chat=12
      }
    }else{
      if(!this.family.radio.busy){
        this.talk(r)
        if(this.hunt(r,dt))return
      }
      const last=r.progress
      r.status=r.reverse?'Practising the return bends':'Training on the course'
      const pace=.51+.09*sin(r.time*1.9)+.04*r.id
      r.progress=clamp(last+(r.reverse?-1:1)*dt*pace/r.lane.getLength(),0,1)
      if(r.progress===1||!r.progress)r.reverse=!r.reverse
      if(last<.28 && r.progress>=.28 && !this.family.radio.busy)this.log(r.id,'practice')
    }
    r.locate()
  }
  private start(){
    this.stage='racing'
    this.mixedCourse=false
    this.age=0
    this.seat=0
    this.nextSeat=0
    this.cheer=2
    this.applause=3.6
    for(const r of this.racers){
      r.reverse=false
      r.gesture=0
      r.hunting=0
      // Form and mood matter, but no one is guaranteed a win.
      r.pace=racePace(r.id,r.meter,this.random())
      r.say(['Oh! I’m doing it!','Watch the crest!','Locked in.'][r.id],.5*r.id)
    }
    this.log(0,'start')
  }

  // Take the decision on the first burst of static. The alarm itself
  // can come considerably later, once Ditto has reached the button.
  signal(kind:Game){
    this.skipIce=this.racers[2].meter>=20 || this.live || this.stage==='solo'
    if(this.live){
      this.cancelled++
      this.stage=this.racers[2].progress<1?'solo':'cancelled'
      this.order=[];this.splits=[]
      this.log(2,'cancel')
      this.release()
      this.racers[0].say('Was that a recall?')
      this.racers[1].say('I was winning!',.75)
    }
    if(this.skipIce)this.racers[2].say('Gotta stay locked in.',1.15)
    else if(kind==='ice')this.racers[2].say('All right. One drill.')
  }
  enters(id:number){return id!==2 || !this.skipIce}

  private run(dt:number){
    const finishes:{id:number,time:number}[]=[]
    for(const r of this.racers){
      if(this.stage==='solo'&&r.id!==2)continue
      if(r.progress===1){r.status='Across the line';continue}
      if(!r.id)this.affect(r,-dt*18)
      const speed=r.pace*stroke(r.id,this.age)
      const step=dt*speed/r.lane.getLength()
      const last=r.progress
      r.progress=Math.min(1,r.progress+step)
      r.locate()
      r.status=(this.live?'Racing':'Solo lap')+' · '+Math.floor(100*r.progress)+'%'
      if(r.progress===1){
        finishes.push({id:r.id,time:this.age+dt*(1-last)/step})
        r.status='Across the line'
      }
    }
    // Interpolate across a shared frame, so roster order never awards a win.
    for(const {id,time} of finishes.sort((a,b)=>a.time-b.time)){
      if(this.stage==='solo'){
        this.log(2,'solo')
        this.racers[2].say('I finish what I start.')
        this.stage='cancelled'
        return
      }
      this.order.push(id)
      this.splits.push(time)
      if(this.order.length===1)this.racers[id].say('First!')
      if(this.order.length===3)this.award()
    }
  }
  private award(){
    this.release()
    this.starts++
    this.stage='podium'
    this.age=0
    const winner=this.order[0]
    // A late alarm can still void a partial finish. Commit records together.
    if(!this.mixedCourse)this.order.forEach((id,i)=>{
      const r=this.racers[id]
      r.best=Math.min(r.best||Infinity,this.splits[i])
    })
    this.racers[winner].wins++
    if(winner!==1)this.racers[1].meter=0
    for(const [i,pick] of this.picks.entries())if(winner===pick)this.correct[i]++
    this.log(winner,'win')
    this.racers[winner].say(['Me? Really?!','As advertised.','Back to work tomorrow.'][winner],2.5)
    if(winner!==1)this.racers[1].say('The current was rigged.',5)
  }

  private coolDown(r:Seahorse,dt:number){
    // Retrace the final approach and peel off at separate resting spots.
    // Progress remains the save/restore anchor, including during ice drills.
    r.reverse=true
    const roost=[.775,.56,.297][r.id]
    if(r.progress<=roost){r.status='Resting after the race';return}
    r.status='Cooling down'
    if(r.progress===1 && !r.move(r.lane.points.at(-1)!,dt*.96))return
    r.progress=Math.max(roost,r.progress-dt*.75/r.lane.getLength())
    r.locate()
  }

  watching(id:number){return this.live && this.spectators.has(id)}
  private release(){
    for(const id of this.spectators)this.academy.release(id)
    this.spectators.clear()
    const {octa}=this.family.fashion.lagoon
    octa.raceTarget=octa.gus.raceTarget=this.family.gandalf.raceTarget=undefined
  }
  private sidelines(dt:number,p:Vector3){
    const {gandalf,crew,fashion}=this.family
    const {octa}=fashion.lagoon,gus=octa.gus
    if((this.checkView-=dt)<=0){
      this.checkView=.48
      const inView=(from:Vector3)=>from.distanceToSquared(p)<18**2 && !this.academy.sight.blocked(from,p)?p:undefined
      gus.raceTarget=gus.site!=='mud'?inView(gus.position):undefined
      octa.raceTarget=octa.act==='explore'?inView(octa.position):undefined
      gandalf.raceTarget=gandalf.challenge<0 && !gandalf.leaf?inView(gandalf.head):undefined
    }
    if((this.applause-=dt)>0)return
    this.applause=6.9
    const adults=[gus,octa,gandalf,...this.academy.fish.slice(24,27)]
    const i=this.nextFan%adults.length
    const fan=adults[i]
    const name=riders[this.picks[i]].name
    const sees='raceTarget' in fan?fan.raceTarget:this.watching(i+21)
    if(sees && !fan.speech.text && fan.position.distanceToSquared(p)<18**2){
      fan.speech.say(['I said '+name+'. Once.',name+' by a snout!', 'Psst… Go, '+name+'!',
        'Remember this lap, '+name+'!', 'My model says '+name+'.',name+', hold that line!'][i],{important:true})
      return
    }
    for(let j=0;j<4;j++){
      const t=crew[(i+j)%4]
      if(t.inside || t.speech.text || t.position.distanceToSquared(p)>12**2 || this.academy.sight.blocked(t.position,p))continue
      t.say(['Ride that bend!', 'That split! Incredible!', 'All three can do it!', 'I hear it’s a tie!'][t.index],true)
      t.gesture=1
      break
    }
  }

  // Called by Academy after bell changes. Stagger the journey to the
  // viewing spots, then turn with the field rather than chasing it.
  watch(dt:number){
    const a=this.academy
    if(this.seat<a.fish.length && (this.nextSeat-=dt)<=0){
      this.nextSeat=.31
      const i=this.seat++,f=a.fish[i]
      if(!f.outing && !f.startled && a.visitor!==i && !(i%6===1)){
        const bank=f.position.x<0?-1:1
        const goal=new Vector3(bank*(5+i%8*1.34),-1.32-.82*(i%3),6.74)
        if(!a.school.direct(f,goal,2.38,0))a.school.direct(f,f.position,1,0)
        if(f.course){
          this.spectators.add(i)
          f.activity='Watching the Driftwood Derby'
        }
      }
    }
    const p=this.leader.position
    this.sidelines(dt,p)
    for(const id of this.spectators){
      const f=a.fish[id]
      if(f.course)f.course.face=Math.atan2(p.z-f.position.z,p.x-f.position.x)
    }
    if((this.cheer-=dt)>0)return
    this.cheer=3.1
    const fans=[...this.spectators].filter(id=>{
      const f=a.fish[id]
      return f.course?.ready && !f.speech.text && f.position.distanceToSquared(p)<16**2 &&
        !a.sight.blocked(f.position,p)
    })
    if(!fans.length)return
    const id=fans[this.nextFan++%fans.length]
    const f=a.fish[id],name=this.leader.name
    const cheers=['Go, '+name+'!','Mind the root!','What a turn!','One more bend!','Fins up for '+name+'!'] as const
    f.speech.say(id===16?'Clean pass!':id===11?'Those stripes!':id===24?'History in the making!':
      id===3?'I timed that!':id===26?'Keep your line!':cheers[this.nextFan%cheers.length],{important:true})
    f.perform(id%2?'nod':'flare')
  }

  update(dt:number,day:number,hour:number,local=false){
    if(!dt)return
    if(day!==this.day)this.reset(day)
    this.minute=Math.floor(hour*60)
    this.toBell=(postTime-hour)*(local?3600:30)
    this.reply-=dt
    if(!this.live && this.stage!=='solo')this.age+=dt
    this.chatter-=dt
    const {radio}=this.family,pipe=this.nav.space.outfall
    if(this.stage==='training' && hour>=postTime){
      // Don't manufacture a result for a race missed while away.
      if(hour>=19.5)this.stage='missed'
      else if(this.racers.every(r=>!r.progress&&!r.away)){
        this.start()
        if(radio.busy)this.signal(radio.pending??'lava')
      }
    }
    if(this.stage==='podium' && this.age>=ceremonySeconds)this.stage='done'
    for(const r of this.racers){
      r.tick(dt)
      if(pipe && r.drill(dt,this.nav,pipe,radio.pending==='ice'&&this.enters(r.id)))continue
      if(this.stage==='training'){
        this.train(r,dt,hour)
      }else if(this.stage==='podium'){
        const place=this.order.indexOf(r.id)
        r.status=r.move(stand[place],dt*1.06)?['On the winner’s cap','Second place','Third place'][place]:'Heading to the podium'
      }else if(this.stage==='done'){
        this.coolDown(r,dt)
      }else if(this.stage==='cancelled'||this.stage==='missed'||(this.stage==='solo'&&r.id!==2)){
        r.status=this.stage==='missed'?'Resting':'Race called off'
      }
    }
    if(this.live||this.stage==='solo'){
      this.run(dt)
      if(this.live||this.stage==='solo')this.age+=dt
    }
    for(const r of this.racers)r.animate(dt)
  }
}
