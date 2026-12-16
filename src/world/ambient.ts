import type { Academy } from './academy.ts'
import { cabin, monitor, office, trap } from './campus.ts'
import type { Drain } from './drain.ts'
import { Vector3 } from 'three'
import type { Chameleon } from './chameleon.ts'
import type { Fashion } from './fashion.ts'
import { refuge } from './land.ts'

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
  private framedAt=new Map<number,number>()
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
  }

  private frame(key:string,point:Vector3,duration:number){
    if(this.key!==key){
      if(this.time<(this.cooldown.get(key)??0))return false
      // Give an established scene a few beats before another takes over.
      if(this.key && this.time<this.started+6)return false
      this.key=key
      this.started=this.time
      this.cooldown.set(key,this.time+duration+20)
    }
    if(this.time>=this.started+duration)return false
    this.point.copy(point)
    this.until=this.time+4
    return true
  }

  private school(x:number){
    const a=this.academy
    if(!a || a.trips.broadcast || a.school.drill?.active)return false
    // Start moving before the bell. There is time to see a lab result,
    // then the History re-enactment further along the same bank.
    const lesson=a.phase==='lesson'
    if(lesson || a.phase==='passing'){
      const period=(a.day-1+a.bell[2])%3
      const east=period===0 || (period===2 && a.day%2===0)
      const offset=lesson?a.rooms[east?2:1].elapsed:a.age-(a.period===0?45:37.5)
      if(east && offset>=-20 && offset<16)return this.frame('pot',trap,37)
      if(!east && offset>=-16 && offset<14)return this.frame('lab',monitor,31)
      if(lesson && !east && a.rooms[0].elapsed>=14 && a.rooms[0].elapsed<37)return this.frame('plane',cabin,24)
    }
    if(!a.free || a.dining || this.time<this.lookAgain)return false
    // Look ahead to a planned destination. Favour nearby action and
    // students we haven't followed lately. Don't chase a passing bubble.
    this.lookAgain=this.time+.45
    let subject=-1,best=-Infinity,point:Vector3|undefined
    for(let i=0;i<24;i++){
      const f=a.fish[i]
      if(a.seen[i]||i===a.visitor||f.startled)continue
      const goal=a.recess.destination(i)??(i===0||i===10||i===12||i===9?f.course?.goal:undefined)
      if(!goal)continue
      const travel=Math.abs(goal.x-x)
      const lead=f.position.distanceTo(goal)
      if(travel>16+lead)continue
      const score=Math.min(1,(this.time-(this.framedAt.get(i)??-180))/180)*20+Math.min(lead,14)-travel*.46
      if(score>best){subject=i;point=goal;best=score}
    }
    if(!point || !this.frame('play'+subject,point,8))return false
    this.framedAt.set(subject,this.time)
    this.until=this.time+8
    this.lookAgain=this.time+8
    return true
  }

  private choose(x:number){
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
    if(!this.academy?.free && this.school(x))return
    const d=this.drain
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
    if(this.academy?.free && this.school(x))return
    for(const c of game.pair){
      if(c.job==='raid' && !c.caged && c.away && this.frame('raid'+c.name,c.position,14))return
    }
    if(o.act==='shrimp' && this.frame('shrimp',o.position,12))return
  }

  update(dt:number,x=0){
    if(dt>0){
      this.time+=dt
      if(this.time>this.until)this.key=''
      this.choose(x)
    }
    return this.drain?.radio.focus??(this.key?this.point:undefined)
  }
}
