import { MathUtils, Quaternion, Vector3 } from 'three'
import { randomSource } from './habitat.ts'
import { Mantis, stages, perch, grip, type PlaySave } from './mantis.ts'
import type { Player, Drain } from './drain.ts'
import type { Dragonfly } from './dragonfly.ts'
import type { Fly } from './flies.ts'
import type { Sight } from './sight.ts'
import type { EventFact } from '../save.ts'

type Act=Extract<EventFact,['mantis',...unknown[]]>[2]
type Phase='idle'|'meet'|'guest'|'watch'|'cross'|'won'|'early'|'late'|'interrupted'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const {clamp}=MathUtils
const watchTime=4.5,turnAt=1.2,cover=3.65
export class Theatre {
  readonly pair:readonly [Mantis,Mantis]
  readonly d:Drain
  readonly sight:Sight
  readonly spots:Vector3[]
  day:number
  previous?:PlaySave['previous']
  duets=0
  kindness=0
  ovations=0
  clues=0
  plays=0
  wins=0
  shared=false
  discovery=false
  interview=false
  curtain=0
  phase:Phase='idle'
  age=0
  private cueAt=-1
  private guest?:Dragonfly
  private house=0
  private minute=0
  private time=0
  private scan=0
  private company:Player[]=[]
  private visitor?:Player
  private studying=0
  private seenAt=0
  private met=new Map<number,number>()
  private reactions=new Map<string,number>()
  private answer?:{who:Player,at:number}
  private offering=0
  private opportunity=0
  private lured=0
  private patience=0
  private refill=[0,0]
  private pollen=0
  private escape?:{fly:number,until:number}
  private joining=0
  private spotlight=0
  private lead=0
  private busy=0
  private target=V()
  private inverse=new Quaternion()
  private random:()=>number
  constructor(d:Drain,sight:Sight,day:number,save?:PlaySave){
    this.d=d;this.sight=sight
    this.random=randomSource(d.fashion.seed+128719*day)
    const map=d.gandalf.branch.map
    this.pair=[new Mantis(0,map,this.random,save?.pair[0]),new Mantis(1,map,this.random,save?.pair[1])]
    this.spots=stages.map((_,i)=>map.point(perch(i),V()))
    this.day=save?.day??day
    if(save){
      const {pair, ...data}=save
      Object.assign(this,data)
    }
    d.theatre=this
  }
  get orchid(){return this.pair[0]}
  get ghost(){return this.pair[1]}
  get active(){return this.phase!=='idle' && !this.finished}
  get finished(){return ['early','late','won','interrupted'].includes(this.phase)}
  get frame(){return this.spotlight>0?this.pair[this.lead].position:undefined}
  get prompt(){
    if(this.phase==='meet')return 'Walking to '+stages[this.house].name
    if(this.phase==='guest')return 'Waiting for a dragonfly'
    if(this.phase==='watch')return this.age<turnAt?'Hold for the turn…':'Now! Cue Dahlia'
    if(this.phase==='cross')return 'Marlowe is crossing…'
    if(this.phase==='won')return 'A perfect double act!'
    if(this.phase==='early')return 'Too soon! The scout looked back.'
    if(this.phase==='late')return 'Stage fright! Marlowe folded.'
    if(this.phase==='interrupted')return 'Show postponed · No loss'
    return ''
  }
  get progress(){return clamp(this.age/watchTime,0,1)}
  snapshot():PlaySave{
    const {day,previous,duets,kindness,ovations,clues,wins,plays,shared,discovery,interview,curtain}=this
    return {day,previous,duets,kindness,ovations,clues,wins,plays,shared,discovery,interview,curtain,
      pair:[this.orchid.snapshot(),this.ghost.snapshot()]}
  }
  private log(a:Mantis,act:Act,observer=0,number=0){
    this.d.book.log(this.minute,['mantis',a.key,act,observer,number])
  }
  private spotlightOn(a:Mantis,duration:number){
    if(this.busy>0 && this.lead!==a.id)return
    this.spotlight=duration
    this.lead=a.id
    this.busy=duration+19
  }
  private say(a:Mantis,line:string,delay=0){
    a.speech.say(line,{important:true,delay,duration:2.1})
  }
  private visible(p:Player,actor:Mantis,r:number){
    const q=p.position
    if(q.y<-.23||actor.eye.distanceToSquared(q)>r*r)return false
    const {garden,lagoon}=this.d.fashion
    if(p.role==='turtle' && this.d.crew[p.id-1].beat==='sleep' ||
       p.role==='spy' && lagoon.game.pair[p.id-10].hiding ||
       p.role==='shrimp'||p.role==='snail')return false
    if(p.id===5&&this.d.mouse.inside>.5 || p.id===6&&lagoon.octa.gus.site==='mud' ||
      p.id===7&&['hide','sleep','dig'].includes(lagoon.octa.act) ||
      p.id===9&&(garden!.pumpkin.inside||garden!.pumpkin.sneaking))return false
    if(p.role==='cricket' && !this.d.fashion.garden?.crickets.some(c=>c.alive&&!c.hidden&&100+c.id===p.id))return false
    if(p.role==='dragonfly' && (!(p.body as Dragonfly).alive || p.id!==2.2e9+(p.body as Dragonfly).seed))return false
    return !this.sight.blocked(actor.eye,this.target.copy(q).setY(q.y+p.height*.48))
  }
  private talk(p:Player,text:string,delay=.32){
    if(p.speech&&!p.speech.text)p.speech.say(text,{delay,tone:'reply'})
  }
  private once(key:string,seconds:number){
    if((this.reactions.get(key)??0)>this.time)return false
    this.reactions.set(key,this.time+seconds)
    return true
  }
  private pick(a:Mantis){
    const map=a.branch.map
    // Prefer nearby traffic and fresh faces. Occasionally follow the
    // connected limbs to an outer bank instead of camping at the falls.
    let best=-Infinity,site=a.goal
    const explore=this.random()<.26
    for(let i=0;i<stages.length;i++){
      if(i===a.goal)continue
      const p=this.spots[i],distance=a.position.distanceTo(p)
      let score=this.random()*3.6-distance*(explore?.012:.095)
      for(const f of this.company){
        if(f.position.y<-.23 || f.position.distanceToSquared(p)>36)continue
        score+=a.credited.has(f.id)?.14:a.id||a.meter<55?.97:.45
      }
      if(a.hunger>47 && this.d.fashion.lagoon.octa.gus.flies.nearest(p,4.6))score+=1.6
      if(explore && Math.abs(p.x)>25)score+=1.6
      if(score>best){best=score;site=i}
    }
    if(!map.plan(a.branch,perch(site,a.id?-.94:0),grip))site=0
    a.go(site)
    a.wait=22+this.random()*21
  }
  // The shared show uses the same grippable branches as ordinary walks.
  // Pick the meeting point that minimises the slower arrival.
  private meet(staged:boolean){
    const [a,b]=this.pair
    let best=Infinity
    for(const i of [0,1,2,4,9,10]){
      const left=a.branch.map.plan(a.branch,perch(i),grip)
      const right=b.branch.map.plan(b.branch,perch(i,staged?-1.72:-.94),grip)
      if(!left || !right)continue
      const traffic=staged?0:this.company.filter(p=>this.spots[i].distanceToSquared(p.position)<25).length
      const cost=Math.max(left.length,right.length*1.25)+.3*(left.length+right.length)+(staged||i<=2?0:14)-traffic*4
      if(cost<best){best=cost;this.house=i}
    }
    if(!Number.isFinite(best))return false
    this.visitor=undefined
    this.answer=undefined
    this.lured=0
    for(const r of this.pair){r.prey=0;r.strike=0;r.wait=28}
    a.go(this.house)
    b.go(this.house,staged?-1.72:-.94)
    return true
  }
  start(){
    if(this.active||this.d.radio.busy||this.d.derby?.live||this.d.derby?.approaching||
       this.ghost.dead||this.ghost.dropping||!this.meet(true))return false
    this.joining=0
    this.phase='meet';this.age=0;this.cueAt=-1
    return true
  }
  cue(){
    if(this.phase!=='watch'||this.cueAt>=0)return
    this.cueAt=this.age
    this.orchid.bow=this.age<turnAt?1.9:cover
    this.say(this.orchid,'Eyes on me!')
    this.guest?.say('Tracking petals.',true)
  }
  get cued(){return this.cueAt>=0}
  end(result:'early'|'late'|'won'|'interrupted'){
    if(!this.active)return
    const g=this.guest
    if(g){g.watchingPlay=false;g.watchingSubject=undefined;g.wait=0;g.path=[];g.perch=false}
    this.guest=undefined
    this.phase=result;this.age=0
    for(const a of this.pair){a.wait=9;a.branch.stop();a.status=this.prompt}
    if(result==='interrupted')return
    this.plays++
    if(result==='won'){
      this.wins++
      this.ghost.bow=this.orchid.bow=1.65
      this.say(this.ghost,'We can bow now?',.42)
    }else this.ghost.panic(this.sight)
    this.log(this.ghost,result==='won'?'bow':result)
  }
  private play(dt:number){
    const [a,b]=this.pair
    this.age+=dt
    if(this.d.radio.busy||this.d.derby?.live||this.d.derby?.approaching||this.age>95){
      this.end('interrupted');return
    }
    for(const r of this.pair)r.status=this.prompt
    if(this.phase==='meet'){
      a.walk(dt,2.08);b.walk(dt,1.8)
      if(a.branch.moving||b.branch.moving)return
      this.phase='guest';this.age=0
    }
    const air=this.d.fashion.air!
    if(this.phase==='guest'){
      if(this.age>28){this.end('interrupted');return}
      if(!this.guest && this.once('volunteer',.65)){
        const goal=a.eye.clone().add(V(-.62,.68,1.22))
        this.guest=air.members.filter(d=>d.alive && !d.passenger && d.team<0 && d.order==='patrol')
          .sort((x,y)=>x.position.distanceToSquared(goal)-y.position.distanceToSquared(goal))
          .find(d=>air.go(d,'patrol',goal))
        if(this.guest)this.guest.watchingPlay=true
      }
      if(!this.guest||this.guest.path.length)return
      this.guest.say('Inspection begins.',true)
      this.guest.perch=false
      this.phase='watch';this.age=0
    }
    if(!this.guest?.alive){this.end('interrupted');return}
    this.guest.watchingSubject=this.cued||this.age>=turnAt?a.eye:b.eye
    if(this.phase==='watch'){
      if(this.cueAt<0 && this.age>=watchTime){this.end('late');return}
      if(this.cueAt<0 || this.age<2)return
      b.go(this.house,-.48)
      this.phase='cross';this.age=0
    }
    if(this.phase==='cross'){
      b.walk(dt,.55)
      if(this.cueAt<turnAt && this.age>.68){
        this.guest.watchingSubject=b.eye
        if(this.age>1.27)this.end('early')
        return
      }
      if(!b.branch.moving){
        this.guest.watchingSubject=undefined
        if(this.guest.position.distanceTo(a.position)<2.8){
          if(!this.guest.path.length)air.go(this.guest,'patrol',a.eye.clone().add(V(2,1,3)))
          if(this.age<5)return
        }
        this.end('won')
      }
    }
  }
  tap(a:Mantis){
    if(this.active||this.d.radio.holding||a.dead||a.dropping||a.tuck>.08)return
    if(!a.id){
      a.look(this.target.copy(a.position).add(V(.08,.8,3)),2.1)
      a.bow=1.5
      this.say(a,a.speech.choose(['Is this my light?','My good side? Both.','Oh! Front row!']))
    }else if(!a.quiet){
      a.affect(39);a.point=.4
      if(a.meter>=100)this.faint()
      else if(!this.visitor)this.say(a,'Leaves do that.')
    }
  }
  private faint(){
    const b=this.ghost
    if(!b.panic(this.sight))return
    this.spotlightOn(b,8)
    this.log(b,b.dropping?'drop':'fold',this.visitor?.id)
    this.visitor=undefined;this.answer=undefined
  }
  private noticed(p:Player,applause=false){
    const b=this.ghost
    this.log(b,applause?'clap':'seen',p.id,b.run)
    b.run=0;b.affect(applause?49:34)
    this.talk(p,applause?'Did that leaf clap?':'Marlowe?')
    this.say(b,applause?'…That was the wind.':'I grew here.',1.5)
    this.spotlightOn(b,5)
  }
  private fooled(p:Player,shared=false){
    const b=this.ghost
    if(b.credited.has(p.id)||b.credited.size>=96)return
    b.credited.add(p.id);b.record=Math.max(b.record,++b.run)
    b.affect(-16)
    this.spotlightOn(b,5)
    if(shared){
      this.duets++
      this.log(b,'duet',p.id,b.run)
      // A packed house makes it especially hard to stay in character.
      if(this.random()<.48 || this.orchid.bow>0){
        b.applause=2.2
        this.answer={who:p,at:this.time+1.23}
      }
    }else this.log(b,'fooled',p.id,b.run)
  }
  // A visitor needs a sight line and time to inspect the leaf. End the
  // encounter on departure, or when their attention shifts to the bloom.
  private inspect(dt:number){
    const b=this.ghost
    if(!b.still||b.quiet||this.answer||b.strike){this.visitor=undefined;return}
    const close=(p:Player)=>this.visible(p,b,3.55)
    if(!this.visitor){
      this.visitor=this.company.find(p=>(this.met.get(p.id)??0)<=this.time && close(p))
      if(!this.visitor)return
      this.studying=0;this.seenAt=this.time
      this.spotlightOn(b,6)
    }
    const p=this.visitor
    if(close(p)){
      this.studying+=dt
      this.seenAt=this.time
      const distance=p.position.distanceTo(b.eye)
      b.affect((distance<1.55?14:4)*dt)
      if(distance<1.8 && this.studying<=dt && ['spy','turtle','frog'].includes(p.role))b.affect(21)
      if(p.id===1 && ['climb','fall'].includes(this.d.milo.beat) && this.once('milo',30)){
        b.affect(this.d.milo.beat==='fall'?100:47)
        this.log(b,'tumble',1)
        this.talk(p,'Dude, hold still!')
      }
      if(b.meter===100){this.faint();return}
      if(this.studying<.88)return
      if(p.id===8){
        this.kindness++
        b.affect(-13)
        this.d.gandalf.lookAway()
        this.talk(p,'Lovely foliage.')
        this.log(b,'kind',8)
      }else if(p.id===9 && ['dine','chew','cross'].includes(this.d.fashion.garden!.pumpkin.mode)){
        b.point=2.7
        this.d.fashion.garden!.pumpkin.glance=2.3
        this.talk(p,'Fresh greens?')
        this.log(b,'taste',9)
      }else if(p.role==='cricket' && this.d.fashion.garden?.missing && !this.discovery){
        this.discovery=true;this.interview=true;this.clues++
        this.talk(p,'See anything last night?')
        this.say(b,'No comment.',1.35)
        this.log(b,'clue',p.id)
      }else if(p.role==='dragonfly' && distance<1.22 && (p.body as Dragonfly).perch){
        b.affect(16)
        this.talk(p,'Perch moved. Updating report.')
        this.log(b,'scout',p.id)
      }else if(this.studying<3.9 || this.joining && this.studying<7)return
      else if(this.random()<.09+Math.max(0,b.meter-48)/80)this.noticed(p)
      else this.fooled(p)
    }else{
      if(this.time-this.seenAt<.35)return
      if(this.studying>=.88 && p.id!==8 && p.position.distanceTo(b.eye)>3.5)this.fooled(p)
    }
    this.met.set(p.id,this.time+66)
    this.visitor=undefined
  }
  private meal(a:Mantis){
    const prey=a.prey
    a.prey=0
    const pool=this.d.fashion.lagoon.octa.gus.flies
    const f=pool.flies.find(f=>f.id===prey)
    this.refill[a.id]=this.time+(a.id?95:94)
    if(!f || f.carried || f.position.distanceTo(a.target)>.21 ||
       this.sight.blocked(a.eye,f.position) || !pool.consume(prey,a.eye,a.id?.41:.5)){
      if(!a.id){
        if(f?.alive)this.escape={fly:prey,until:this.time+7}
        a.affect(-14)
        this.say(a,'That was a rehearsal.')
        this.log(a,'miss')
        this.refill[0]=this.time+16
      }
      return
    }
    // Blooms provide a shorter return route for the next wild fly.
    f.absent=Math.min(f.absent,34)
    a.meals++;a.hunger=Math.max(0,a.hunger-51)
    if(a.id){this.log(a,'private');return}
    const fans=this.company.filter(p=>this.visible(p,a,4.6))
    if(!fans.length){
      if(a.meter===100){a.bow=1.75;a.affect(-30);this.say(a,'Where did everyone go?')}
      this.log(a,'private')
      return
    }
    const encore=a.meter===100
    if(encore)a.meter=55
    a.affect(31+6*fans.length)
    a.record=Math.max(a.record,fans.length)
    a.bow=encore?3.2:a.meter>60?1.75:0
    this.say(a,encore?'One more for the back!':'Thank you, thank you.',.27)
    for(const p of fans)if(a.credited.size<96)a.credited.add(p.id)
    this.log(a,encore?'encore':'catch',fans[0].id,fans.length)
    if(fans.some(p=>p.id===6) && (encore||fans.length>=3)){
      this.ovations++
      this.talk(fans.find(p=>p.id===6)!,'Adequate.',1.3)
      this.log(a,'gus',6)
    }
    const b=this.ghost
    if(!b.still||b.strike||b.quiet||a.position.distanceTo(b.position)>1.9)return
    const same=fans.find(p=>p.id!==8 && !b.credited.has(p.id) && this.visible(p,b,3.55))
    if(!same)return
    this.visitor=undefined
    this.met.set(same.id,this.time+54)
    this.fooled(same,true)
  }
  private snap(a:Mantis,f:Fly){
    if(!f.alive||f.carried||this.sight.blocked(a.eye,f.position))return
    a.strike=.52;a.prey=f.id;a.target.copy(f.position);a.look(f.position,.55)
    if(a.id && this.visitor){this.noticed(this.visitor);this.visitor=undefined}
    this.spotlightOn(a,5)
  }
  private hunt(dt:number){
    const [a,b]=this.pair,g=this.d.gandalf,gus=this.d.fashion.lagoon.octa.gus
    const pool=gus.flies
    if(this.escape){
      if(this.escape.fly===gus.lastCatch){
        gus.speech.say('Nice assist.')
        this.log(a,'assist',6)
        this.escape=undefined
      }else if(this.time>this.escape.until)this.escape=undefined
    }
    for(const r of this.pair)if(r.prey && r.strike<=.37)this.meal(r)
    const free=(f:Fly,point:Vector3)=>f.position.distanceToSquared(point)<4.85**2 &&
      f.position.distanceToSquared(gus.position)>5.2**2 && f.position.distanceToSquared(g.position)>4**2
    // Even a shy hunter can make use of visitors to a neighbouring bloom.
    // He waits for close contact, without leaving the leaf.
    if(b.hunger>52 && b.still && this.pollen<=this.time && !this.joining){
      this.pollen=this.time+.6
      const bud=this.target.set(.18,.045,.06).applyQuaternion(b.rotation).add(b.eye)
      if(pool.flies.some(f=>f.id!==this.lured && free(f,bud) && pool.entice(f,bud)))this.pollen=this.time+30
    }
    if(b.still&&!b.strike && b.hunger>=36 && this.refill[1]<=this.time){
      const f=pool.nearest(b.eye,.4)
      if(f && (f.perch || f.elapsed>=f.duration-.03) && this.target.copy(f.position).sub(b.eye).applyQuaternion(this.inverse.copy(b.rotation).invert()).x>-.05)this.snap(b,f)
    }
    if(!a.still||a.strike||this.refill[0]>this.time+(this.joining?68:0)){this.lured=0;return}
    if(this.lured){
      const f=pool.flies.find(f=>f.id===this.lured && f.alive)
      if(!f||f.carried||this.time>this.offering){this.lured=0;return}
      a.look(f.position,.35)
      if(f.position.distanceTo(a.eye)>.48){
        // She held the pose too long. Snap at the last hover point as
        // the fly darts away, leaving the fly free for a real rebound.
        if(this.patience>0 && this.time>this.offering-.46 && a.hunger<69){
          a.target.set(.275,.04,.035).applyQuaternion(a.rotation).add(a.eye)
          a.prey=f.id;a.strike=.52;this.lured=0
        }
        return
      }
      if(f.elapsed<f.duration-.045)return
      const fan=this.company.find(p=>this.visible(p,a,4.6))
      if(!fan && a.hunger<69 && (this.patience-=dt)>0){
        if(a.meter<48 && this.once('wait',60))this.say(a,'Wait. Is he looking?')
        return
      }
      this.lured=0
      this.snap(a,f)
      return
    }
    if(this.time<this.opportunity || a.hunger<21 && !this.joining)return
    this.opportunity=this.time+.21
    if(this.joining && this.joining<26 && !this.company.some(p=>p.id!==8 && !b.credited.has(p.id) &&
      this.visible(p,b,3.55) && this.visible(p,a,4.6)))return
    const flower=this.target.set(.275,.04,.035).applyQuaternion(a.rotation).add(a.eye)
    for(const f of pool.flies){
      if(!free(f,flower) || !pool.entice(f,flower))continue
      this.lured=f.id;this.offering=this.time+f.duration+1.45
      this.patience=a.meter<48?.75+this.random()*.78:.33
      this.spotlightOn(a,6)
      return
    }
  }
  update(dt:number,day:number,hour:number){
    if(dt<=0)return
    this.minute=Math.floor(hour*60)
    this.time+=dt
    this.spotlight-=dt;this.busy-=dt
    const [a,b]=this.pair
    if(day!==this.day){
      this.previous={day:this.day,public:a.credited.size,fooled:b.credited.size,duets:this.duets}
      this.day=day;this.duets=0;this.shared=this.discovery=false
      this.met.clear()
      for(const r of this.pair)r.credited.clear()
    }
    if(this.finished && (this.age+=dt)>5)this.phase='idle'
    if(this.d.radio.holding){
      if(this.active)this.end('interrupted')
      if(this.d.radio.pending!=='lava')for(const r of this.pair)r.tick(dt)
      return
    }
    for(const r of this.pair)r.tick(dt)
    if(this.active){this.play(dt);return}
    const race=this.d.derby
    const dark=hour<6||hour>=20
    const check=(this.scan-=dt)<=0
    if(check){
      this.scan=.24
      this.company=this.d.cast().filter(p=>p.role!=='mantis' && p.role!=='shrimp' && p.role!=='snail' && p.position.y>=-.23)
      if(this.answer && this.answer.at<=this.time){
        const p=this.answer.who
        if(this.visible(p,b,4.4))this.noticed(p,true)
        this.answer=undefined
      }
      this.inspect(.25)
      if(b.meter>=100 && !this.answer && !b.speech.text)this.faint()
    }
    const resting=b.recover(dt,b.dead>0 && this.company.some(p=>this.visible(p,b,1.6)))
    if(!this.shared && hour>=12.55 && hour<16 && !resting && !a.strike && !this.d.radio.busy && this.meet(false)){
      this.shared=true;this.joining=1
    }
    if(this.joining && (resting||this.d.radio.busy))this.joining=0
    if(this.joining && a.still && b.still){
      if(this.joining===1){
        this.spotlightOn(a,12)
        if(this.d.fashion.garden?.pumpkin.mode!=='dine')this.d.fashion.air?.invite(a.position)
      }
      this.joining+=dt
      if(this.joining>53)this.joining=0
    }
    a.shade=MathUtils.damp(a.shade,[0,2,1][a.goal%3],.008,dt)
    for(const r of this.pair){
      r.hunger=Math.min(100,r.hunger+dt*(r.id?.059:.156))
      if(r.id && resting)continue
      if(race?.live && !r.strike && race.leader.position.distanceToSquared(r.eye)<5.5**2 &&
        !this.sight.blocked(r.eye,race.leader.position)){
        r.look(race.leader.position,.8)
        r.status='Watching the Derby'
        if(this.once('race'+r.id,120)){
          this.say(r,r.id?'Go. Quietly.':'You have an audience!')
          this.log(r,'cheer',0,race.leader.id)
        }
        continue
      }
      if(r.still){
        if(dark && r.id && this.d.fashion.garden?.missing && !this.discovery && !this.visitor && this.once('detective',64)){
          // Roost beside an occupied plant when the crickets need a tip.
          let distance=Infinity,rest=r.goal
          for(const bug of this.d.fashion.garden.crickets)if(bug.alive && !bug.hidden){
            this.spots.forEach((spot,i)=>{
              const gap=spot.distanceToSquared(bug.position)
              if(gap<distance){distance=gap;rest=i}
            })
          }
          if(rest!==r.goal){r.go(rest);r.wait=45}
        }
        if(!this.joining && !r.strike && !r.bow && !r.applause && (r.id?!this.visitor:!this.lured))r.wait-=dt
        if(r.wait<=0 && (!dark||r.id && r.position.y>4)){
          if(dark){r.go(1);r.wait=20}
          else this.pick(r)
        }
      }
      r.walk(dt,r.id?1.03:1.28)
      r.status=r.branch.moving?'Walking to '+stages[r.goal].name:r.strike?'Snapping up a fly':r.bow?'Taking a bow':
        r.id?r.applause?'Forgot he was a leaf':this.visitor?'Doing a very good leaf':'Swaying with the leaves':
        this.lured?'Waiting for her cue':dark?'Resting in the petals':r.meter===100?'Ready for an encore':'Posing in bloom'
    }
    if(check && a.still && !a.looking && !a.strike){
      const fan=this.company.find(p=>this.visible(p,a,4.6))
      if(fan){
        a.look(fan.position,1.22)
        if(!this.curtain){this.curtain=1;this.say(a,'Is this my light?');this.log(a,'debut',fan.id)}
        if(fan.id===1 && this.d.milo.beat==='climb')a.affect(-3)
      }
    }
    if(!this.visitor && !resting)b.affect(-dt*.13)
    if(!dark){
      if(a.meter<100)a.affect(-dt*(a.looking?.01:.055))
      this.hunt(dt)
    }else{
      for(const r of this.pair)if(r.prey && r.strike<=.37)this.meal(r)
      this.lured=0
    }
  }
}
