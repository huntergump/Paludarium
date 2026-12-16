import { MathUtils, Quaternion, Vector3 } from 'three'
import type { Reporter, Snapshot } from '../save.ts'
import { Grip } from './bough.ts'
import { Climber, perches, refuge, type Foothold, type LandMap } from './land.ts'
import type { Bullfrog } from './bullfrog.ts'
import type { Fly, FlyPopulation } from './flies.ts'
import { Hunger } from './hunger.ts'
import { V } from './mesh.ts'
import type { Octopus } from './octopus.ts'
import { Speech, type Line } from './speech.ts'

const {clamp,smoothstep:smooth,damp,lerp}=MathUtils
const up=V(0,1,0),back=V(0,0,1),forward=V(1,0,0)
const grip={minRadius:.01,maxSlope:Math.PI/2}
const pulse=(t:number,a:number,b:number,c:number,d:number)=>smooth(t,a,b)*(1-smooth(t,c,d))
const reach=2.92
const hungry=55
type Save=NonNullable<Snapshot['gandalf']>

export class Chameleon {
  raceTarget?:Vector3
  report:Reporter=()=>{}
  readonly branch:Climber
  readonly hunger=new Hunger(720,33)
  readonly speech=new Speech()
  readonly position=new Vector3()
  readonly rotation=new Quaternion()
  readonly head=new Vector3()
  readonly gaze=new Quaternion()
  readonly mouth=new Vector3()
  readonly tongue=new Vector3()
  readonly eyes=[new Vector3(),new Vector3()]
  readonly feet=[new Grip(-1,-1),new Grip(1,-1),new Grip(-1,1),new Grip(1,1)]
  private flies:FlyPopulation
  private gus:Bullfrog
  private octa:Octopus
  private random:()=>number
  private delta=new Vector3()
  private target=new Vector3()
  private aim=new Quaternion()
  private offset=new Vector3()
  private sign=-1
  private turn=Math.PI
  private stride=.499
  private lead=0
  private sway=0
  private nextExcursion=43
  private nextRefuge=38
  private restUntil=0
  hat=0
  private excursion=0
  private nextWalk=9
  private nextMeal=3
  private nextTurn=0
  private nextSlip=38
  private nextBlink=3.5
  private nextLook=[0,0]
  private angles=[-.82,1.12]
  private elevation=[0,0]
  private yaw=.31
  private pitch=0
  private prey?:Fly
  private preyId=0
  private hit=false
  private caught=false
  private attention=[0,0]
  private lookAt=0
  private grace=0
  private risk=false
  private stillUntil=0
  private feeding=false
  private switchBank=0
  private blushUntil=0
  private acclimating=true
  private lastGus=0
  private milestone=30
  private lastGloat=-60
  private outcomeUntil=0
  get distance(){return this.branch.at}
  stoneBlend=0
  get facingAlongBranch(){return Math.cos(this.turn)}
  time=0
  speed=0
  blink=0
  strike=Infinity
  extension=0
  jaw=0
  camo=0
  blush=0
  leaf=0
  tuck=0
  embarrassment=14
  unseen=0
  best=0
  day=1
  today=0
  record=0
  gusRecord=0
  meals=0
  wins=0
  gusWins=0
  challenge=-1
  frozen=false
  clears=0
  attempts=0
  outcome=''

  constructor(land:LandMap,flies:FlyPopulation,gus:Bullfrog,octa:Octopus,random=Math.random){
    this.branch=new Climber(land,grip,perches[2])
    this.flies=flies
    this.gus=gus
    this.octa=octa
    this.random=random
    this.day=gus.day
    this.lastGus=this.gusRecord=gus.today
    this.pose(0)
  }

  get hunting(){return this.strike<1.35}
  get sheltered(){
    return this.branch.trail===refuge.trail && Math.abs(this.distance-refuge.at)<.18 && !this.branch.moving
  }
  get famished(){return this.hunger.value>=100}
  get wary(){return this.challenge<0 && this.hunger.value<hungry && this.time<this.stillUntil}
  get status(){
    if(this.hat>0 && !this.sheltered)return 'Hiding his hat'
    if(this.sheltered)return this.hat>=1?'Off duty · Star blanket':'Unpacking a secret'
    if(this.leaf)return 'Pretending to be a leaf'
    if(this.beingTeased)return 'Listening for Octa'
    if(this.extension>.12)return 'Striking at a fly'
    if(this.hunting)return this.hit?this.caught?'Swallowing':'Missed a fly':'Lining up a fly'
    if(this.challenge>=0)return this.frozen?'Holding still':this.risk?'Being watched':'Sneaking along'
    if(this.famished)return 'Stuck on amber'
    if(this.wary)return 'Holding still'
    if(this.feeding)return this.branch.moving?'Heading to the water':'Watching for flies'
    if(this.outcome)return this.outcome
    if(this.blush>.38)return 'Blushing'
    if(this.speed>.04)return this.stoneBlend>.5?'Climbing slate':'Swaying along'
    if(this.stoneBlend>.5)return this.camo>.74?'Blending into stone':'Resting on slate'
    if(this.camo>.74)return 'Blending in'
    return 'Watching for flies'
  }
  get alert(){return this.risk}
  get beingTeased(){return this.octa.teasing}
  get visitor(){return this.beingTeased?this.octa:undefined}
  get cover(){return smooth(this.position.y,1.3,4.3)}
  get tally(){return this.gus.today}

  snapshot():Save{
    const {hunger,embarrassment,unseen,best,leaf,day,today,meals,record,gusRecord,wins,gusWins,clears,attempts}=this
    return {trail:this.branch.trail,perch:this.distance,left:this.sign<0,hunger:hunger.value,embarrassment,unseen,best,leaf,
      day,today,meals,record,gusRecord,wins,gusWins,clears,attempts}
  }
  restore(s:Save,elapsed:number){
    const {trail='cove',perch,left,hunger,...stats}=s
    Object.assign(this,stats)
    this.branch.restore({trail,at:perch})
    this.sign=left?-1:1
    this.turn=left?Math.PI:0
    this.hunger.resume(hunger,elapsed)
    this.lastGus=this.gus.today
    this.milestone=Math.floor(this.unseen/30)*30+30
    this.tuck=this.leaf?1:0
    this.acclimating=false
    this.blush=0
    this.feeding=false
    this.camo=this.famished?0:.96-.19*this.embarrassment/100
    this.pose(0)
  }

  // Resolve yesterday before Gus clears his own daily count. No invented
  // catches, victories or streak time for days spent away from the tank.
  newDay(day:number){
    if(day===this.day)return
    const other=this.gus.day===this.day?this.gus.today:this.lastGus
    if(other>this.today)this.gusWins++
    if(this.today>other)this.wins++
    this.gusRecord=Math.max(this.gusRecord,other)
    this.day=day
    this.today=this.lastGus=0
    this.gus.rivalScore=0
  }

  private say(text:Line,delay=0,important=false){
    this.speech.say(text,{tone:'reply',duration:1.7,delay,important})
  }
  private relief(amount:number){this.embarrassment=Math.max(0,this.embarrassment-amount)}
  private blushFor(amount:number,line:Line){
    if(this.leaf)return
    this.embarrassment=Math.min(100,this.embarrassment+amount)
    this.blushUntil=this.time+2.45
    this.say(line)
    if(this.embarrassment===100){
      this.leaf=18
      this.branch.stop()
      if(this.prey && !this.hit){
        this.prey=undefined
        this.strike=Infinity
      }
      this.report('leaf')
      this.say(['Just a leaf.','Nothing but foliage.','Leaves can blush.'])
      if(this.challenge>=0)this.finish(false)
    }
  }
  tap(){
    if(this.sheltered){this.speech.say('You saw nothing.',{important:true});return}
    if(this.challenge>=0){this.frozen=!this.frozen;return}
    if(this.leaf || this.hunting)return
    this.blushFor(23,this.embarrassment>45?'Oh, dear.':'Who, me?')
    this.speech.important=true
  }
  nearby(p:Foothold){
    return p.trail===this.branch.trail ? Math.abs(p.at-this.distance)<1.8
      :this.branch.map.point(p,this.offset).distanceTo(this.position)<.8
  }
  start(index:number){
    const p=this.branch.map.perches[index]
    if(!p || this.leaf || this.hunting || this.beingTeased || this.challenge>=0 || this.nearby(p))return false
    if(!this.branch.go(p))return false
    this.feeding=false
    this.challenge=index
    this.frozen=false
    this.outcome=''
    this.say(this.attempts%2?'Easy, old knees.':'Quiet feet.')
    return true
  }
  private finish(success:boolean){
    this.report('crossing',success)
    this.attempts++
    this.challenge=-1
    this.frozen=false
    this.branch.stop()
    this.nextWalk=this.time+9
    this.outcomeUntil=this.time+4.5
    if(success){
      this.clears++
      this.relief(22)
      this.outcome='Made it unseen!'
      this.say(['Still a twig.','Nobody saw? Oh, good.','Quiet feet worked.'],0,true)
    }else this.outcome='Spotted on the way'
  }
  cancel(){
    if(this.challenge<0)return
    this.challenge=-1
    this.branch.stop()
    this.frozen=false
    this.nextWalk=this.time+4
  }

  // Octa must be inside an actual eye's view. While aiming at a fly
  // both turrets face forward, leaving a brief opening behind him.
  seesOcta(){
    if(this.leaf || this.blink>.52)return false
    return this.inView(this.octa.position,3.8,.43+this.octa.camo*.34)
  }
  private inView(p:Vector3,range:number,cone:number){
    const v=this.delta.subVectors(p,this.head)
    if(v.length()>range)return false
    v.normalize()
    return this.eyes.some(eye=>eye.dot(v)>cone) && !this.octa.reef.sight.blocked(this.head,p)
  }
  // What Gandalf sees is independent of who is looking back. Give him
  // time to check again after a blink or a sweep of either eye.
  private watch(){
    if(this.blink>.52 || this.leaf || this.hunting)return
    const {gus,octa}=this
    const frog=this.offset.copy(gus.position)
    frog.y+=.25
    if((gus.site!=='mud' && gus.position.y>-.45 && this.inView(frog,10,.34)) ||
       (octa.act!=='sleep' && octa.act!=='hide' && this.inView(octa.position,8,.38+.34*octa.camo))){
      this.stillUntil=this.time+1.85
    }
  }
  poked(){
    this.blushFor(24,'Eep!')
  }

  private sighting(i:number){
    const {gus,octa}=this
    if(i===0){
      if(gus.site==='mud' || gus.blink>.45 || gus.eyes>.5 || gus.position.y<-.45)return false
    }else if(octa.act==='sleep' || octa.act==='hide' || octa.jar || octa.preview || octa.blink>.45)return false
    const p=i?octa.position:gus.position
    const eye=this.offset.copy(p)
    eye.y+=i?.19:.31
    const yaw=i?octa.yaw:gus.yaw+gus.turn
    const dx=this.head.x-eye.x,dz=this.head.z-eye.z
    const facing=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/Math.max(.1,Math.hypot(dx,dz))
    if(facing< (i?-.12:.02) || eye.distanceTo(this.head)>(i?9.5:11))return false
    if(!octa.reef.sight.blocked(eye,this.head))return true
    // A branch can conceal his face while his bright flank is still showing.
    this.delta.copy(this.position)
    this.delta.z+=Math.sign(eye.z-this.position.z)*.19
    return !octa.reef.sight.blocked(eye,this.delta)
  }
  private notice(dt:number){
    if(this.sheltered){this.risk=false;this.attention.fill(0);return}
    this.lookAt-=dt
    if(this.lookAt>0)return
    const step=.12-this.lookAt
    this.lookAt=.12
    this.risk=false
    for(let i=0;i<2;i++){
      const sees=this.sighting(i)
      if(sees)this.risk=true
      const visible=sees && !this.leaf && this.time>=this.grace
      const intensity=visible?1-this.camo+(this.hunting?.52:this.speed*.32):0
      this.attention[i]=Math.max(0,this.attention[i]+step*(intensity>.35?intensity-.26:-.93))
      if(this.attention[i]<.85)continue
      this.attention.fill(0)
      if(this.unseen>=60)this.report('spotted',i?'octa':'gus',Math.floor(this.unseen))
      this.unseen=0
      this.milestone=30
      this.grace=this.time+16
      if(this.challenge>=0)this.finish(false)
      this.blushFor(16,['You saw me?','Was it the tail?','Oh. Hello.'])
      if(!this.feeding){
        this.branch.stop()
        this.nextWalk=this.time+6
      }
      if(i){
        this.octa.speech.say(this.octa.spotted%2?'Nice disguise!':'Hi, leaf!',{tone:'reply'})
        this.octa.tryTease(this)
      }else this.gus.speech.say(this.today>this.gus.today?'Lost count.':'Nice twig.')
      return
    }
  }

  // A hungry climber returns to a low branch. Patrol its two ends for
  // passing insects, then try another bank if this one has gone quiet.
  private forage(){
    const map=this.branch.map
    if(!this.feeding){
      this.feeding=true
      this.branch.stop()
      this.switchBank=this.time+45
      this.nextWalk=this.time
    }
    if(this.branch.moving || this.time<this.nextWalk)return
    const current=this.branch.trail
    const nearbyFlies=this.flies.flies.some(f=>f.alive && Math.abs(f.position.x-this.position.x)<7)
    const moveOn=this.time>=this.switchBank && !nearbyFlies
    let best=Infinity,goal:Foothold|undefined
    for(const p of map.perches){
      if(p.trail!=='cove' && p.trail!=='eastRoot' && p.trail!=='westRoot')continue
      if(moveOn && p.trail===current)continue
      const point=map.point(p,this.offset)
      if(point.y>2.2 || this.nearby(p))continue
      const path=map.plan(this.branch,p,grip)
      if(!path)continue
      let cost=path.length+point.y*2
      for(const fly of this.flies.flies){
        if(fly.alive)cost-=Math.max(0,5-point.distanceTo(fly.position))
      }
      if(cost<best){best=cost;goal=p}
    }
    if(goal && this.branch.go(goal)){
      if(goal.trail!==current)this.switchBank=this.time+this.branch.remaining+36
      this.nextWalk=this.time+this.branch.remaining+5+this.random()*5
    }
  }

  private plan(){
    if(this.challenge>=0 || this.hunting || this.leaf || this.octa.teasing)return
    if(this.hunger.value>=hungry){this.forage();return}
    if(this.feeding){
      this.feeding=false
      this.branch.stop()
      this.nextWalk=this.time+6
    }
    if(this.wary || this.branch.moving || this.time<this.nextWalk)return
    const map=this.branch.map,perches=map.perches
    if(this.time>=this.nextRefuge && !this.sheltered && this.hunger.value<48){
      this.nextRefuge=this.time+300
      if(this.branch.go(refuge)){
        this.nextWalk=this.time+this.branch.remaining
        return
      }
    }
    const pick=<T>(items:T[])=>items[Math.floor(this.random()*items.length)]
    if(this.time>=this.nextExcursion){
      // Excursions alternate between exploring and coming back to hunt
      // over the pool. A sighting can still cut a trip short.
      const home=this.excursion++%2===1
      const rock=this.excursion%4===1 && perches.some(p=>p.trail.startsWith('slate-'))
      const tall=this.embarrassment>44 || this.random()<.5
      const choices=perches.filter(p=>{
        if(home)return p.trail==='cove'
        if(rock)return p.trail.startsWith('slate-') && !this.nearby(p)
        const point=map.point(p,this.offset)
        return !this.nearby(p) && (tall?point.y>14:Math.abs(point.x)>22)
      })
      this.branch.go(pick(choices))
      this.nextExcursion=this.time+this.branch.remaining+48+this.random()*35
    }else{
      let destination:Foothold|undefined
      if(this.hunger.value>39 || this.today<=this.gus.today){
        let best=5.6
        for(const f of this.flies.flies){
          if(!f.alive || f.position.distanceTo(this.position)>11)continue
          for(const [trail,b] of map.limbs){
            for(let at=1.2;at<b.length-1;at+=.74){
              b.frame(at,this.offset)
              const d=this.offset.distanceTo(f.position)
              if(d>=best)continue
              const trip=map.plan(this.branch,{trail,at},grip)
              if(!trip || trip.length>11)continue
              const score=d+.16*trip.length
              if(score<best){best=score;destination={trail,at}}
            }
          }
        }
      }
      if(!destination){
        const local=perches.filter(p=>!this.nearby(p) && (map.plan(this.branch,p,grip)?.length??Infinity)<16)
        destination=pick(local)
      }
      if(destination)this.branch.go(destination)
    }
    this.nextWalk=this.time+this.branch.remaining+9+this.random()*17
  }

  escapeStep(dt:number){
    this.time+=dt
    this.strike=Infinity
    this.leaf=0
    this.restUntil=0
    this.hat=Math.max(0,this.hat-dt*2)
    this.move(dt,true)
    this.pose(dt)
    this.nextWalk=this.time+1.4
  }

  private move(dt:number,escape=false){
    const gap=this.branch.gap
    const hold=this.hat>0 || !escape && (this.wary || this.frozen || this.hunting || this.leaf || this.octa.teasing || this.raceTarget && !this.famished)
    if(!hold && Math.abs(gap)>.01)this.sign=Math.sign(gap)
    const desired=this.sign<0?Math.PI:0
    const pivot=hold?0:clamp(desired-this.turn,-3*dt,3*dt)
    this.turn+=pivot
    const walking=!hold && this.branch.moving && Math.abs(desired-this.turn)<=.05
    const pace=(.75+.38*smooth(this.branch.remaining,7,24))*(escape?1.21:this.challenge>=0?.86:1)
    // Two weight transfers per stride. Ease into a brief check over the
    // planted diagonal, then reach forward as the opposite pair swings.
    const cycle=Math.PI*4
    const next=this.stride+(walking?dt*pace/.64:0)
    const travel=.64*(next-this.stride+.15*(Math.sin(this.stride*cycle)-Math.sin(next*cycle))/cycle)
    this.stride=next+Math.abs(pivot)*.75
    this.lead=walking?clamp(gap,-.294,.294):0
    if(walking){
      const trail=this.branch.trail
      const shift=this.branch.advance(travel)
      if(this.branch.trail!==trail){
        const changing=trail.startsWith('slate-') || this.branch.trail.startsWith('slate-')
        for(const foot of this.feet)foot.rebase(shift,changing || Math.sign(this.branch.gap)!==this.sign)
      }
    }
    this.speed=damp(this.speed,walking?pace:Math.abs(pivot)*.21/dt,12,dt)
    this.sway=damp(this.sway,walking?1:0,9,dt)
    if(this.challenge>=0 && !this.branch.moving)this.finish(true)
  }

  private preyInSight(){
    if(this.wary || this.time<this.nextMeal || this.challenge>=0 || this.leaf || this.octa.teasing ||
      this.hunger.value<7 || Math.abs(Math.sin(this.turn))>.2)return
    let best=reach+.16
    let behind=false
    for(const f of this.flies.flies){
      if(!f.alive || f.carried || (f.flying && f.elapsed>0 && f.elapsed<f.duration*.8))continue
      const v=this.delta.subVectors(f.position,this.head)
      const distance=v.length()
      if(distance<.34 || distance>best)continue
      v.applyQuaternion(this.aim.copy(this.rotation).invert())
      if(Math.abs(v.y)>.82*distance)continue
      if(v.x<.15*distance){
        // A settled insect behind him is worth a slow turn. Don't chase
        // a darting fly or interrupt a climb to face the wrong way.
        if(this.feeding && !this.branch.moving && f.perch && v.x<-.65 &&
           this.time>=this.nextTurn && this.inView(f.position,reach,.32))behind=true
        continue
      }
      if(this.octa.reef.shore.surfaces.cast(this.head,f.position,this.time))continue
      best=distance
      this.prey=f
    }
    if(!this.prey){
      if(behind){
        this.sign*=-1
        this.nextTurn=this.time+4
        this.nextWalk=Math.max(this.nextWalk,this.time+2)
      }
      return
    }
    this.preyId=this.prey.id
    this.target.copy(this.prey.position)
    this.strike=0
    this.hit=this.caught=false
  }

  private courtesy=0
  lookAway(){this.courtesy=1.7}
  private aimEyes(dt:number){
    this.courtesy=Math.max(0,this.courtesy-dt)
    const focus=this.hunting && this.strike<.82
    for(let i=0;i<2;i++){
      if(this.time>this.nextLook[i]){
        this.angles[i]=(.16+this.random()*2.85)*(i?1:-1)
        // One turret regularly checks below the bough, the other sweeps the air.
        this.elevation[i]=this.random()*1.45-(i?1.34:.65)
        this.nextLook[i]=this.time+.4+this.random()*2.1
      }
      const a=this.angles[i],b=this.elevation[i]
      const v=this.delta.set(Math.cos(b)*Math.cos(a),Math.sin(b),Math.sin(a)*Math.cos(b)).applyQuaternion(this.rotation)
      if(focus)v.subVectors(this.target,this.head).normalize()
      else if(this.courtesy)v.set(.36,.86,i?-.43:.43).applyQuaternion(this.rotation)
      else if(this.raceTarget && i===0)v.subVectors(this.raceTarget,this.head).normalize()
      const eye=this.eyes[i]
      eye.lerp(v,dt?1-Math.exp(-(focus?19:9)*dt):1).normalize()
    }
  }

  private pose(dt:number){
    const r=this.branch.frame(this.distance,this.position,this.rotation)
    const stone=this.branch.onTraverse?1-smooth(r,0,.155):0
    this.stoneBlend=dt?damp(this.stoneBlend,stone,3.5,dt):stone
    this.rotation.multiply(this.aim.setFromAxisAngle(up,this.turn))
    const beat=this.stride*2*Math.PI
    const roll=this.sway*Math.sin(beat)
    this.offset.set(-.036*this.sway*Math.sin(2*beat),r+.44+.012*Math.sin(this.time*2.7)
      -.018*this.sway*Math.cos(2*beat)-this.tuck*.14,.043*roll)
    this.position.add(this.offset.applyQuaternion(this.rotation))
    this.rotation.multiply(this.aim.setFromAxisAngle(up,.092*roll))
    this.rotation.multiply(this.aim.setFromAxisAngle(forward,.105*roll))
    for(const foot of this.feet)foot.update(this.branch,this.distance,this.turn,this.stride,dt,this.lead)
    const s=this.strike
    const lunge=pulse(s,.25,.48,.59,.93)
    this.head.set(.47+.124*lunge,-.025-.03*this.tuck,0).applyQuaternion(this.rotation).add(this.position)
    let yaw=-Math.cos(this.turn)*(.27+.12*Math.sin(this.time*.78))-.09*roll
    let pitch=.035*Math.sin(this.time*2.1)-.27*this.tuck
    if(this.hunting && s<.9){
      if(s<.43 && this.prey?.alive && this.prey.id===this.preyId)this.target.copy(this.prey.position)
      const d=this.delta.subVectors(this.target,this.head).applyQuaternion(this.aim.copy(this.rotation).invert())
      yaw=clamp(Math.atan2(-d.z,d.x),-1.24,1.24)
      pitch=clamp(Math.atan2(d.y,Math.hypot(d.x,d.z)),-.89,.89)
    }
    this.yaw=damp(this.yaw,yaw,this.hunting?17:4,dt)
    this.pitch=damp(this.pitch,pitch,this.hunting?17:4,dt)
    this.gaze.copy(this.rotation).multiply(this.aim.setFromAxisAngle(up,this.yaw))
      .multiply(this.aim.setFromAxisAngle(back,this.pitch))
    this.jaw=pulse(s,.21,.38,.76,.94)
    this.mouth.set(.49,-.052-.108*this.jaw,0).applyQuaternion(this.gaze).add(this.head)
    this.extension=pulse(s,.37,.485,.52,.79)
    this.aimEyes(dt)
  }

  private hunt(){
    const f=this.prey
    if(!f)return
    const d=this.delta.subVectors(this.target,this.mouth).clampLength(0,reach)
    if(!this.hit && this.strike>=.485){
      this.hit=true
      this.tongue.copy(this.mouth).add(d)
      if(!this.octa.reef.shore.surfaces.cast(this.mouth,this.tongue,this.time) &&
         this.flies.consume(this.preyId,this.tongue,.129)){
        this.caught=true
        this.meals++
        this.today++
        this.record=Math.max(this.record,this.today)
        this.hunger.feed(32)
        this.relief(this.today<=this.gus.today+1?16:9)
        this.say(this.today===this.gus.today?'Even!':'Ahem.',.54,this.today===this.gus.today)
        this.blushUntil=this.time+1.27
        if(this.today===this.gus.today+1 && this.time-this.lastGloat>48 && !this.gus.speech.text){
          this.lastGloat=this.time
          this.gus.speech.say(['Not counting.','Lost track at one.','Pure coincidence.'],{delay:1.27,important:true})
        }
      }else{
        if(f.alive && f.id===this.preyId)this.report('dodge',f.id,'gandalf')
        this.blushFor(10,['Oh, crumbs.','Too many eyes.','Wrong twig.'])
        if(f.alive && !f.speech.text)f.speech.say(['Missed!','Still buzzing!','Close shave!'],{tone:'reply',delay:.84})
      }
    }
    this.tongue.copy(this.mouth).addScaledVector(d,this.extension)
    if(this.caught){
      f.carried=this.strike<.8
      if(f.carried)f.position.copy(this.tongue).addScaledVector(d.normalize(),.083)
    }
    if(!this.hunting){
      this.prey=undefined
      this.nextMeal=this.time+(this.caught?14+this.random()*14:this.hunger.value>=hungry?2.6:6)
      this.strike=Infinity
    }
  }

  update(dt:number,day:number,night=false){
    this.newDay(day)
    this.lastGus=this.gus.today
    this.gusRecord=Math.max(this.gusRecord,this.lastGus)
    if(!dt)return
    this.time+=dt
    this.strike+=dt
    this.speech.update(dt)
    this.hunger.advance(dt)
    if(this.time>this.outcomeUntil)this.outcome=''
    if(this.time>this.nextBlink+.27)this.nextBlink=this.time+3+5*this.random()
    this.blink=pulse(this.time-this.nextBlink,0,.1,.13,.26)
    const home=this.sheltered && !this.hunting && !this.leaf
    if(home && this.restUntil===0){
      this.restUntil=this.time+36
      this.nextRefuge=this.time+260
      this.nextWalk=this.time
      this.speech.say(['My little secret.','Just trying it on.','Ahem. Wizard business.'],{delay:.8,important:true})
    }
    const resting=home && this.time<this.restUntil && this.hunger.value<hungry
    this.hat=clamp(this.hat+dt*(resting?.84:-1.18),0,1)
    if(!home)this.restUntil=0
    if(this.leaf){
      this.leaf=Math.max(0,this.leaf-dt)
      this.relief(dt*4.3)
      if(!this.leaf){this.say('All clear?');this.grace=this.time+5}
    }else{
      // Celebrate full minutes of a record run, not every frame at a new best.
      this.unseen+=dt
      if(this.unseen>=this.milestone && this.milestone%60===0 && this.best<this.milestone)
        this.report('unseen',this.milestone)
      this.best=Math.max(this.best,this.unseen)
      if(this.unseen>=this.milestone){
        this.milestone+=30
        this.relief(this.unseen>=this.best-3?12:8)
      }
      if(this.time>=this.nextSlip && !this.hunting && !home){
        this.nextSlip=this.time+47+this.random()*53
        if(!this.famished && this.time>=this.blushUntil)this.blushFor(7,['Ooops...','Wrong shade…','Did I just glow?'])
      }
      if(resting){
        this.relief(dt*1.45)
        this.nextSlip=Math.max(this.nextSlip,this.time+21)
      }else if(!this.hat){
        this.watch()
        this.plan()
        if(!this.prey && (!night || this.hunger.value>=hungry))this.preyInSight()
      }
    }
    this.move(dt)
    this.tuck=damp(this.tuck,this.leaf?1:0,4,dt)
    this.blush=this.famished?0:damp(this.blush,this.time<this.blushUntil?1:0,5,dt)
    if(this.time>6 || this.challenge>=0)this.acclimating=false
    const hiding=!home && (this.frozen || this.leaf || (!this.acclimating && !this.hunting))
    const mask=hiding?(.96-.55*this.speed-.19*this.embarrassment/100)*(1-this.blush):0
    this.camo=this.famished?0:damp(this.camo,clamp(mask,0,1),mask>this.camo?4.2:9,dt)
    this.pose(dt)
    this.hunt()
    this.notice(dt)
    this.gus.rivalScore=this.today
  }
}
