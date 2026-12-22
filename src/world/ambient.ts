import type { Academy } from './academy.ts'
import { cabin, monitor, office, trap } from './campus.ts'
import type { Drain } from './drain.ts'
import { MathUtils, Vector3 } from 'three'
import type { Chameleon } from './chameleon.ts'
import type { Fashion } from './fashion.ts'
import { refuge } from './land.ts'

// The chance to see one of these exchanges can be shorter than
// a normal pan across the habitat.
const quickReply=(key:string)=>key==='fashion'||key==='whistle'
// Brief character beats that can finish before an ordinary crossing.
const briefStudents=[12,2,7,19] as const
const fleeting=new Set(['prank','deal','lunch','blanket','rustle','mantis'])

// Watch decisions already made by residents. Never steer their behaviour
// or consume a random number from the simulation to stage a shot.
export class AmbientDirector {
  private gandalf:Chameleon
  private fashion:Fashion
  private point=new Vector3()
  private time=0
  private key=''
  private started=0
  private until=0
  private cooldown=new Map<string,number>()
  private drain?:Drain
  private academy?:Academy
  private lookAgain=0
  private lastPractice=-1
  private west=cabin.clone().lerp(monitor,.48)
  private east=office.clone().lerp(trap,.49)
  private framedAt=new Map<number,number>()
  private lastLook=0
  private lastSeen=new Map<number,number>()
  private bankSide=1
  private bankDue=24
  private bankHold=0
  constructor(gandalf:Chameleon,fashion:Fashion,drain?:Drain,academy?:Academy){
    this.academy=academy
    this.drain=drain
    this.gandalf=gandalf
    this.fashion=fashion
  }

  reset(){
    this.key=''
    this.cooldown.clear()
    this.lookAgain=0
    this.framedAt.clear()
    this.lastSeen.clear()
    this.lastLook=0
    this.bankSide=1
    this.bankDue=24
    this.bankHold=0
  }

  private frame(key:string,point:Vector3,duration:number){
    if(this.key!==key){
      if(this.time<(this.cooldown.get(key)??0))return false
      // Give an established scene a few beats before another takes over.
      const brief=(quickReply(key)||key.startsWith('spot') && !quickReply(this.key)) && !fleeting.has(this.key)
      if(this.key && this.time<this.started+(brief?2:6))return false
      this.key=key
      this.started=this.time
      this.cooldown.set(key,this.time+duration+20)
    }
    if(this.time>=this.started+duration)return false
    this.point.copy(point)
    this.until=this.time+4
    return true
  }

  private spotlight(a:Academy,x:number,wide:boolean){
    if(this.key.startsWith('spot') && this.time<this.until)return true
    if(this.time<this.lastLook+.35 || this.drain?.radio.focus || this.drain?.derby?.focus)return false
    this.lastLook=this.time
    let best=-Infinity,id=-1,point:Vector3|undefined
    for(const i of briefStudents){
      const goal=i===12?a.trips.liftFocus:a.recess.destination(i)
      if(!goal)continue
      const f=a.fish[i]
      if(a.seen[i]||a.visitor===i||f.startled)continue
      const distance=Math.abs(goal.x-x)
      const lead=f.position.distanceTo(goal)/(i===7?2.13:2.9)
      // A visible approach counts even when it shares another shot.
      if(distance<(wide?10:6) && lead<1.5)this.lastSeen.set(i,this.time)
      const unseen=this.time-Math.max(this.lastSeen.get(i)??-300,this.framedAt.get(i)??-300)
      if(unseen<80 || distance>(wide?18:12)+lead*5.5)continue
      const score=Math.min(300,unseen)-distance*1.6+(i===19 || i===7?35:0)
      if(score>best){id=i;best=score;point=goal}
    }
    if(!point)return false
    const duration=MathUtils.clamp(a.fish[id].position.distanceTo(point)/2.65+4,5,12)
    if(!this.frame('spot'+id,point,duration))return false
    this.framedAt.set(id,this.time)
    this.until=this.time+duration
    return true
  }

  private school(x:number,wide:boolean){
    const a=this.academy
    if(!a || a.trips.broadcast || a.school.drill?.active)return false
    // Start moving before the bell. There is time to see a lab result,
    // then the History re-enactment further along the same bank.
    const lesson=a.phase==='lesson'
    if(lesson || a.phase==='passing'){
      // In the lesson when Slink slips out, follow his desk just before
      // the teacher does the headcount. His recess plans are separate.
      if(lesson && a.bell[2]===(a.day-1)%3 && !a.seen[7] && a.visitor!==7){
        const room=a.rooms[a.room(7)]
        if((room.elapsed>=8 && room.elapsed<16 || room.missing===7 && room.search<4) &&
          this.frame('spot7',a.fish[7].position,15))return true
      }
      const period=(a.day-1+a.bell[2])%3
      const east=period===0 || (period===2 && a.day%2===0)
      const offset=lesson?a.rooms[east?2:1].elapsed:a.age-(a.period===0?45:37.5)
      if(east && offset>=-20 && offset<16)return this.frame('pot',wide?this.east:trap,37)
      if(!east && offset>=-16 && offset<14)return this.frame('lab',wide?this.west:monitor,31)
      if(lesson && !east && a.rooms[0].elapsed>=14 && a.rooms[0].elapsed<36)return this.frame('plane',cabin,24)
      // A count-in can be over before a pan from the other end arrives.
      // Pick up a potential player leaving class. Pell practises at the
      // trap on the third rotation, so look for Marshal then instead.
      if(lesson && a.age>=(east?26:36)){
        const lead=period===1?16:9
        if(a.visitor!==lead && !a.seen[lead])return this.frame('bell'+lead,a.fish[lead].position,20)
      }
    }
    if(!a.free || a.dining)return false
    if(this.time<this.lookAgain)return this.key.startsWith('play')
    // Look ahead to a planned destination. Favour nearby action and
    // students we haven't followed lately. Don't chase a passing bubble.
    this.lookAgain=this.time+.45
    let subject=-1,best=-Infinity,point:Vector3|undefined
    for(let i=0;i<24;i++){
      const f=a.fish[i]
      if(a.seen[i]||i===a.visitor||f.startled)continue
      const game=a.matchFocus(i)
      const goal=game??a.recess.destination(i)??(i===0||i===10||i===12?f.course?.goal:undefined)
      if(!goal)continue
      // Most of the centre 26 units are already in view at 1×. Look
      // ahead along a real route, budgeting for the speed of the pan.
      const travel=Math.max(0,Math.abs(goal.x-x)-13)
      const lead=f.position.distanceTo(goal)
      const discovery=i===15||i===19||i===7
      if(travel>6+lead*1.3 || (game && travel>9))continue
      const recent=this.time-(this.framedAt.get(i)??-180)
      if(recent<24)continue
      // Interviews need a willing, reachable resident. Favour one when
      // it is actually under way, especially down near the sand.
      const bonus=game?25:discovery?24:[5,17,14,8,22].includes(i)?8:0
      const score=bonus+Math.min(1,recent/180)*20+Math.min(lead,12)-travel*.34
      if(score>best){subject=i;point=goal;best=score}
    }
    if(!point)return false
    const arrival=a.fish[subject].position.distanceTo(point)/3
    const discovery=subject===19||subject===15
    const duration=Math.min(28,Math.max(6,arrival+(discovery?10:4)))
    if(!this.frame('play'+subject,point,duration))return false
    this.framedAt.set(subject,this.time)
    this.until=this.time+duration
    this.lookAgain=this.time+(discovery?6:duration)
    return true
  }

  private choose(x:number,wide:boolean,banks?:{left:number,right:number}){
    const g=this.gandalf,{octa:o,game}=this.fashion.lagoon
    const garden=this.fashion.garden,p=garden?.pumpkin,deal=o.accomplice?.deal
    // The actual jab is too quick to pan across the tank. Start as the
    // shrimp finishes resting and stay with Gus through the dive.
    if(deal && (deal.state==='retreat' || (o.gus.crankiness>=72 && deal.rest<9)) &&
      this.frame('deal',o.gus.position,28))return
    if((o.act==='stalk'||o.act==='poke') && this.frame('prank',o.teasing?g.position:o.gus.position,32))return
    if(p && (p.mode==='stalk'||p.mode==='pounce'||p.bluff>0) && this.frame('rustle',p.position,12))return
    for(const c of game.pair){
      if(c.caged || c.loot!=='stolen')continue
      const home=game.paths.nodes[c.home]
      if(c.position.distanceToSquared(home)<24**2 && this.frame(c.name,home,24))return
    }
    if(o.act==='office' && this.frame('office',office,27))return
    // Ordinary activity can keep the free sweep from reaching either end
    // indefinitely. Reserve an occasional visit, finishing a short exchange
    // first. The limit follows the lens as it turns and the viewport resizes.
    if(banks && this.time>=this.bankDue && (this.key==='bank' || !this.key ||
        (!quickReply(this.key) && !fleeting.has(this.key) && this.time-this.started>=6))){
      if(this.key!=='bank'){
        this.key='bank'
        this.started=this.time
        this.bankHold=0
      }
      const east=this.bankSide>0
      this.point.set(east?banks.right:banks.left,east?-.81:1.34,0)
      this.until=this.time+1
      return
    }
    const a=this.academy
    if(a && a.visitor!=null && Math.abs(office.x-x)<29 && !a.trips.broadcast && !a.school.drill?.active &&
      a.fish[a.visitor].position.distanceToSquared(office)<23**2 &&
      a.fish[27].position.distanceToSquared(office)<23**2 &&
      this.frame('conference',office,17))return
    if(!a?.free && this.school(x,wide))return
    if(a?.free && !a.dining && !a.trips.broadcast && !a.school.drill?.active){
      // Brief appointments take priority over ordinary breaks and repairs.
      // Stay for the reply. If a match finishes near the fitting, show both.
      const meeting=a.recess.destination(11),sideline=a.matchFocus(16)
      if(meeting && !a.seen[11] && this.frame('fashion',meeting,24)){
        if(sideline && Math.abs(sideline.x-meeting.x)<21)this.point.x+=(sideline.x-meeting.x)*.36
        return
      }
      if(this.key==='fashion' && this.time<this.until)return
      if(sideline && !a.seen[16] && this.frame('whistle',sideline,24))return
      if(this.key==='whistle' && this.time<this.until)return
      if(this.spotlight(a,x,wide))return
      // Give the first pair a chance to form before leaving the bank.
      if(a.age<5 && this.key.startsWith('bell'))return
    }
    if(a?.free && (this.key==='play19'||this.key==='play15')){
      // Stay for the discovery and its response, unless something
      // exceptional (above) needs the camera.
      const id=this.key==='play19'?19:15
      if(a.recess.destination(id)){
        this.lookAgain=this.time+2.8
        this.until=this.lookAgain
        return
      }
      if(this.time<this.lookAgain)return
    }
    const d=this.drain
    if(d?.derby && this.lastPractice!==d.derby.day){
      const rider=d.derby.company
      if(rider && this.frame('practice',rider,12)){
        this.lastPractice=d.derby.day
        this.until=this.time+12
        return
      }
    }
    if(d?.theatre?.frame && this.frame('mantis',d.theatre.frame,10))return
    if(d){
      if(d.milo.beat==='climb' && this.frame('summit',d.milo.position,16))return
      if(d.mouse.beat==='search' && this.frame('lefty',d.mouse.position,13))return
      if(d.ditto.beat==='repair' && d.ditto.position.distanceToSquared(d.radio.antenna)<20 &&
        this.frame('receiver',d.ditto.position,10))return
    }
    if(o.jar?.found && !o.jar.eaten && this.frame('jar',o.jar.base,16))return
    if(g.branch.trail===refuge.trail && Math.abs(g.distance-refuge.at)<5 &&
      g.hat<1 && this.frame('blanket',g.position,16))return
    if(garden && p?.mode==='dine' && this.frame('lunch',garden.plots[p.choice],24))return
    if(a?.free && this.school(x,wide))return
    for(const c of game.pair){
      if(c.job==='raid' && !c.caged && c.away && this.frame('raid'+c.name,c.position,14))return
    }
    if(o.act==='shrimp' && this.frame('shrimp',o.position,12))return
  }

  panSpeed(dx:number){
    if(this.drain?.radio.focus)return 3.6
    if(this.key==='bank')return 3.6+1.6*MathUtils.smoothstep(Math.abs(dx),8,32)
    // A review or whistle has only a few seconds of lead time. Give
    // other brief stories a boost only on a long crossing. Settle at
    // the ordinary speed as the subject enters the frame.
    const near=this.drain?.derby?.approaching||this.key==='practice'||quickReply(this.key)||this.key.startsWith('spot')?10:fleeting.has(this.key)?24:undefined
    return near===undefined?3.6:3.6+3*MathUtils.smoothstep(Math.abs(dx),near,near+20)
  }

  update(dt:number,x=0,wide=false,banks?:{left:number,right:number}){
    const live=this.drain?.radio.focus??this.drain?.derby?.focus
    if(dt>0){
      this.time+=dt
      if(this.time>this.until)this.key=''
      this.choose(x,wide,live?undefined:banks)
      // Count actual time at the bank, never travel time or an interruption.
      if(this.key==='bank' && !live){
        this.bankHold=Math.abs(x-this.point.x)<.4?this.bankHold+dt:0
        if(this.bankHold>=9){
          this.bankSide*=-1
          this.bankDue=this.time+45
          this.key=''
        }
      }
    }
    return live??(this.key?this.point:undefined)
  }
}
