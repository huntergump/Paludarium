import { Euler, MathUtils, Vector3 } from 'three'
import { frogScale, leap, type Rest, type Shore } from './shore.ts'
import { Hunger } from './hunger.ts'
import { Speech } from './speech.ts'
import type { Fly, FlyPopulation } from './flies.ts'
import type { Reporter, Snapshot } from '../save.ts'

const up=new Vector3(0,1,0)
const smooth=MathUtils.smoothstep
const pulse=(t:number,a:number,b:number,c:number,d:number)=>smooth(t,a,b)*(1-smooth(t,c,d))
const reach=1.38
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
type Motion='jump'|'return'|'dive'|'rise'|'glide'|'paddle'|'bury'|'emerge'
type Leg={kind:Motion,from:Vector3,to:Vector3,duration:number,track?:ReturnType<Shore['swimTrack']>}
type Save=NonNullable<Snapshot['gus']>
type Reaction=-1|0|1

// The sound and inflatable throat use the same three syllables.
export function bellow(t:number){
  return .82*pulse(t,0,.09,.2,.34)+.56*pulse(t,.32,.4,.46,.57)+pulse(t,.55,.69,.94,1.28)
}

export class Bullfrog {
  raceTarget?:Vector3
  report:Reporter=()=>{}
  readonly position=new Vector3()
  readonly mouth=new Vector3()
  readonly tongue=new Vector3()
  readonly hunger=new Hunger(540)
  readonly speech=new Speech()
  private nextMusing=0
  private target=new Vector3()
  private direction=new Vector3()
  private rotation=new Euler(0,0,0,'YXZ')
  private random:()=>number
  private shore:Shore
  readonly flies:FlyPopulation
  private ripple:(p:Vector3,power:number,entry?:boolean)=>void
  private time=0
  private nextMove=0
  private nextBlink=3
  private nextLook=4
  private glance=0
  private nextCall=Infinity
  private nextMeal=3
  private nextSurvey=0
  private settledAt=0
  private nextPaddle=0
  private sightings:{point:Vector3,time:number,visits:number}[]=[]
  private quiet=0
  private wasEvening=false
  private motionTime=0
  private hitTested=false
  private preyId=0
  private missed?:Vector3
  private caught?:Fly
  private rest:Rest
  private destination:Rest
  private restingYaw:number
  private pendingCroak:Reaction=0
  private legs:Leg[]=[]
  private startled=false
  crankiness=0
  meals=0
  lastCatch=0
  today=0
  day=1
  rivalScore=0
  yaw=0
  pitch=0
  turn=0
  kick=0
  sweep=0
  sprawl=0
  planted=0
  tread=0
  blink=0
  squat=0
  throat=0
  jaw=0
  eyes=0
  extension=0
  breath=0
  dust=0
  callTime=Infinity
  reaction:Reaction=0
  strikeTime=Infinity
  get motion():Motion|undefined{return this.legs[0]?.kind}
  get site(){return this.rest.site}
  get waterEntry(){return this.rest.entry}
  get calling(){return this.callTime<(this.reaction?.56:1.29)}
  get voice(){
    if(!this.reaction)return bellow(this.callTime)
    // A short, emphatic complaint or a quieter, trailing grumble.
    return this.reaction>0?.86*pulse(this.callTime,0,.07,.24,.48):.57*pulse(this.callTime,0,.13,.19,.55)
  }
  get bank(){return this.motion==='return'?this.destination.point:this.rest.point}
  get bankYaw(){return this.restingYaw}
  // A swimmer can fit in a cove too narrow for both feet to fan out.
  // Check the sweep from a folded foot to the spread web on each side.
  hindSpread(side:number){
    if(!this.sprawl)return 0
    const center=this.motion==='rise'?this.destination.point:this.motion==='paddle'?this.position:this.rest.point
    for(let i=1;i<=5;i++){
      const u=i/5
      const p=this.direction.set(side*(.72+.75*u),-.47-.36*u,-.65-.59*u)
        .applyAxisAngle(up,this.restingYaw).add(center)
        if(this.shore.space.solid(p,.36))return this.sprawl*(i-1)/5
    }
    return this.sprawl
  }
  // Local height under a foot, relative to the torso at rest on this bank.
  supportAt(x:number,z:number){
    const origin=new Vector3(x*frogScale,.16,z*frogScale).applyAxisAngle(up,this.bankYaw).add(this.bank)
    const below=origin.clone().addScaledVector(up,-.97)
    const hit=this.shore.surfaces.cast(origin,below,0,true)
    if(hit && hit.normal.y>.38)return (hit.point.y-this.bank.y)/frogScale
  }
  get hunting(){return this.strikeTime<1.65}
  get status(){
    if(this.motion)return {jump:'Taking the plunge',return:'Climbing ashore',dive:'Diving',
      glide:'Gliding',paddle:'Edging closer',rise:'Coming up for air',bury:'Had enough',emerge:'Waking up'}[this.motion]
    if(this.site==='mud')return 'Sulking in the mud'
    if(this.hunting)return this.caught?'Swallowing':this.hitTested?'Missed it':'Eyeing a fly'
    if(this.calling)return this.reaction?'Grumbling':'Calling'
    if(this.crankiness>=70)return 'Losing patience'
    if(this.crankiness>=30)return 'Giving you the side-eye'
    return this.site==='shelf'?'Basking':'Lying in wait'
  }

  constructor(flies:FlyPopulation,shore:Shore,ripple:(p:Vector3,power:number,entry?:boolean)=>void,random=Math.random){
    this.random=random
    this.shore=shore
    this.flies=flies
    this.ripple=ripple
    this.destination=this.rest=this.startingPlace()
    this.restingYaw=this.yaw=this.heading(this.rest)
    this.nextMove=43+random()*49
    this.pose(0)
  }

  private startingPlace(){
    const {shore,random}=this
    const nearby=shore.banks.filter(b=>Math.abs(b.point.x)<18)
    const options=nearby.length?nearby:shore.banks
    const choice=random()*1.5
    if(choice>=1 || !options.length){
      for(let i=0;i<20;i++){
        const pool=shore.water(random()*29-14.5,random()*6.8)
        if(pool && shore.refuge(pool.node))return pool
      }
    }
    if(options.length)return options[Math.floor((choice%1)*options.length)]
    const hole=shore.holes[0]
    if(!hole)throw new Error('No accessible shoreline or mud refuge')
    return shore.water(hole.point.x,hole.point.z)!
  }

  private heading(r:Rest){
    const d=this.direction.subVectors(r.entry,r.point)
    return MathUtils.clamp(Math.atan2(d.x,d.z)+(this.random()-.5)*1.64,-1.15,1.15)
  }

  snapshot():Save{
    const destination=this.crankiness>=100 && this.destination.site!=='mud'?
      this.shore.refuge(this.destination.node)?.to??this.destination:this.destination
    const {point,site}=destination
    return {site,spot:[point.x,point.z,this.restingYaw],hunger:this.hunger.value,
      crankiness:this.crankiness,quiet:this.quiet,day:this.day,today:this.today,meals:this.meals}
  }

  restore(saved:Save,elapsed:number){
    this.sightings.length=0
    this.settledAt=this.time
    this.nextPaddle=0
    this.speech.clear()
    this.nextMusing=0
    const {shore}=this
    const [x,z,yaw]=saved.spot??[this.rest.entry.x,this.rest.entry.z,this.yaw]
    // Revalidate saved coordinates against today's geometry, including older saves.
    let found:Rest|undefined
    if(saved.site==='pool'){
      const pool=shore.water(x,z)
      if(pool && shore.refuge(pool.node))found=pool
    }else{
      const choices=saved.site==='mud'?shore.holes:shore.banks
      found=choices.find(b=>Math.hypot(b.point.x-x,b.point.z-z)<.01)
      if(!found && saved.site==='mud')found=shore.refuge(this.rest.node)?.to
    }
    this.destination=this.rest=found??this.rest
    this.yaw=this.restingYaw=yaw
    this.day=saved.day
    this.meals=saved.meals
    this.today=saved.today
    this.crankiness=saved.crankiness??Math.min(100,(saved.temper??0)*40)
    this.quiet=saved.quiet??0
    this.hunger.resume(saved.hunger??25,elapsed)
    if(this.site==='mud' && elapsed>=this.crankiness/2.5){
      const buried=this.crankiness/2.5
      this.settle(buried)
      elapsed-=buried
      this.destination=this.rest=shore.water(this.rest.point.x,this.rest.point.z)!
    }
    this.settle(elapsed)
    // A return visit picks up today's mood without replaying missed calls.
    this.reaction=this.pendingCroak=0
    this.callTime=Infinity
    this.nextMove=28+this.random()*43
    this.pose(0)
  }

  private settle(dt:number){
    const alone=Math.max(0,dt-this.quiet)
    this.quiet=Math.max(0,this.quiet-dt)
    if(this.site==='mud' && !this.motion){
      this.crankiness=Math.max(0,this.crankiness-dt*2.5)
    }else if(this.crankiness<100){
      // Hunger gradually makes a calm frog testy. A poke can tip him over the edge.
      const irritable=Math.max(0,this.hunger.value-55)
      this.crankiness=this.crankiness<irritable?Math.min(irritable,this.crankiness+dt*.42):
        Math.max(irritable,this.crankiness-alone*.58)
    }
  }

  private moodChanged(before:number){
    // Count arrival at a boundary once, even when we leave it in reverse.
    // A poke or meal can cross several bands in one change.
    if(Math.floor(this.crankiness/10)>Math.floor(before/10))this.pendingCroak=1
    else if(Math.ceil(this.crankiness/10)<Math.ceil(before/10))this.pendingCroak=-1
  }

  private croak(reaction:Reaction){
    this.reaction=reaction
    this.callTime=0
    this.pendingCroak=0
    if(reaction)this.nextCall=Math.max(this.nextCall,this.time+3)
    if(this.site==='pool' && !this.motion)this.ripple(this.position,.046)
  }

  disturb(reason:'tap'|'visitor'|'shrimp'){
    if((this.site==='mud' && !this.motion) || this.crankiness>=100)return
    const shrimp=reason==='shrimp'
    const protest=this.crankiness>=75?'That’s it. Mud.':this.crankiness>30?'You again?!':'Who sent you?'
    if(reason==='tap')this.report('prod')
    this.speech.say(shrimp?protest:['Arggh..','I was resting.','Do I LOOK like a button?','My good side!'],{duration:1.38,tone:'startled'})
    this.nextMusing=0
    const before=this.crankiness
    this.crankiness=Math.min(100,this.crankiness+(shrimp?25:40))
    this.moodChanged(before)
    this.quiet=20
    this.nextBlink=this.time+.13
    this.glance=reason==='tap'?.42:-.34
    this.nextLook=this.time+2.5
    if(this.caught)this.caught.carried=false
    this.caught=undefined
    this.strikeTime=Infinity
    this.jaw=this.eyes=this.extension=0
    if(!this.calling)this.croak(this.pendingCroak)
    this.startled=true
    if(!this.motion)this.depart()
    else if(this.motion==='glide')this.swimFrom(this.position.clone())
    else if(this.motion==='rise'){
      this.legs=[]
      this.addLeg('dive',this.position.clone(),this.destination.node,.77)
    }
  }

  private addLeg(kind:Motion,from:Vector3,to:Vector3,duration:number,track?:Leg['track']){
    if(!this.legs.length)this.motionTime=0
    this.legs.push({kind,from,to,duration,track})
  }
  private depart(){
    const {point,entry,node,site}=this.rest
    if(site==='shelf')this.addLeg('jump',point,entry,.7+.11*point.distanceTo(entry))
    if(site==='mud')this.addLeg('emerge',point,node,1.13)
    else this.addLeg('dive',entry,node,.94)
  }

  // Remember patches of activity, never the future path of an individual fly.
  private survey(){
    this.nextSurvey=this.time+.85
    const eye=this.direction.copy(this.position)
    eye.y+=.42
    this.sightings=this.sightings.filter(s=>this.time-s.time<85)
    for(const f of this.flies.flies){
      const p=f.position
      if(!f.alive || f.carried || p.y>2.6 || p.distanceToSquared(eye)>144 ||
        this.shore.surfaces.cast(eye,p,this.time))continue
      // Remember the height of a feeding lane. A passing fly high over
      // the same pool shouldn't pull a good low perch out of tongue range.
      const near=this.sightings.find(s=>Math.abs(s.point.y-p.y)<.42 && s.point.distanceToSquared(p)<1.44)
      const weight=f.flying && f.elapsed<f.duration?1:2
      if(near){
        near.time=this.time
        near.visits=Math.min(12,near.visits+weight)
        near.point.lerp(p,.3)
      }else this.sightings.push({point:p.clone(),time:this.time,visits:weight})
    }
  }

  private ambush(from:Vector3){
    const {shore,time}=this
    const spots=this.sightings.filter(s=>time-s.time<75 && Math.abs(s.point.x-from.x)<15)
    const score=(s:typeof spots[number])=>s.visits+12*Math.exp((s.time-time)/9)+
      (s.point.y<.94?6:0)-.3*Math.abs(s.point.x-from.x)
    spots.sort((a,b)=>score(b)-score(a))
    for(const {point:p} of spots.slice(0,4)){
      const candidates:Rest[]=[]
      if(p.y<1.05){
        for(const a of [0,-.9,.9,1.9,-1.9]){
          const pool=shore.water(p.x-Math.sin(a)*1.25,p.z-Math.cos(a)*1.25)
          if(pool)candidates.push(pool)
        }
      }
      for(const b of shore.banks)if(b.point.distanceToSquared(p)<4.4)candidates.push(b)
      for(const to of candidates){
        const d=this.direction.subVectors(p,to.point)
        const gap=Math.hypot(d.x,d.z)
        if(gap<.94 || gap>2.04 || d.y<-.25 || d.y>1.15 || to.point.distanceTo(this.rest.point)<1.5)continue
        if(Math.hypot(gap-.57,d.y-.14)>reach+.08)continue
        const yaw=Math.atan2(d.x,d.z)
        const lip=d.multiplyScalar(.66/gap).add(to.point)
        lip.y=to.point.y+.17
        if(this.shore.surfaces.cast(lip,p,time))continue
        const path=shore.route(from,to.node)
        if(path && (to.site==='shelf' || shore.refuge(to.node)))return {to,path,yaw}
      }
    }
  }

  private choose(from:Vector3):{to:Rest,path:Vector3[],yaw?:number}|undefined{
    const {shore,random}=this
    if(this.crankiness>=100)return shore.refuge(from)
    if(!this.startled && this.hunger.value>=55){
      const spot=this.ambush(from)
      if(spot)return spot
    }
    const land=!this.startled && this.site==='pool' && random()<.72
    const banks=land?shore.banks.filter(b=>Math.abs(b.point.x-from.x)<17):[]
    for(let i=0;i<30;i++){
      const bank=banks.length>0 && i<8
      const to=bank?banks[Math.floor(random()*banks.length)]:
        shore.water(from.x+(random()-.5)*(this.startled?16:28),random()*12.8-6)
      if(!to || to.point.distanceTo(this.rest.point)<2.4)continue
      const path=shore.route(from,to.node)
      if(path && (bank || shore.refuge(to.node)))return {to,path}
    }
    // Even a narrow cove has a verified way back up the entry column.
    const to=shore.water(this.rest.entry.x,this.rest.entry.z)!
    const path=shore.route(from,to.node)
    if(path)return {to,path}
  }

  // Finish a leap in progress before choosing a destination. Never
  // drag the body away from its planted feet or its current swim track.
  escapeStep(dt:number,ice:boolean){
    this.time+=dt
    this.strikeTime+=dt
    this.callTime+=dt
    if(this.motion){this.travel(dt,false);return}
    if(ice && this.site!=='shelf'){
      const from=this.rest.node
      const banks=this.shore.banks.slice().sort((a,b)=>a.node.distanceToSquared(from)-b.node.distanceToSquared(from))
      for(const bank of banks){
        const path=this.shore.route(from,bank.node)
        if(!path)continue
        this.destination=bank
        this.restingYaw=this.heading(bank)
        this.addLeg('glide',this.position.clone(),from,.94)
        if(from.distanceTo(bank.node)>.01){
          const track=this.shore.swimTrack(path)
          this.addLeg('glide',from,bank.node,.2+track.getLength()/2.8,track)
        }
        this.addLeg('rise',bank.node,bank.entry,1.14)
        this.addLeg('return',bank.entry,bank.point,1.38)
        break
      }
    }else if(!ice && this.site==='shelf'){
      const {entry,node}=this.rest
      this.destination={site:'pool',entry,point:entry,node}
      this.restingYaw=this.heading(this.destination)
      this.addLeg('jump',this.position.clone(),entry,.7+.11*this.position.distanceTo(entry))
    }
    if(!this.motion)this.pose(dt)
  }

  private swimFrom(from:Vector3){
    const trip=this.choose(from)
    if(!trip)return
    this.legs=[]
    const {to,path}=trip
    this.destination=to
    this.restingYaw=trip.yaw??this.heading(to)
    // Vary depth between the entry columns where there is room to do so.
    if(path.length===2 && from.distanceTo(to.node)>4 && to.site!=='mud'){
      const mid=from.clone().lerp(to.node,.5)
      mid.y-=.8+this.random()*2.5
      const a=this.shore.route(from,mid),b=this.shore.route(mid,to.node)
      if(a?.length===2 && b?.length===2)path.splice(1,0,mid)
    }
    // Keep the route's travel time (including a little time per turn)
    // so a pursuit still gets the same window to catch up.
    let duration=0
    for(let i=1;i<path.length;i++){
      const distance=path[i-1].distanceTo(path[i])
      if(distance>.001)duration+=.2+distance/(this.startled?3.9:2.8)
    }
    if(duration)this.addLeg('glide',from,to.node,duration,this.shore.swimTrack(path))
    this.startled=false
    if(to.site==='mud')this.addLeg('bury',to.node,to.point,1.28)
    else{
      this.addLeg('rise',to.node,to.entry,1.14)
      if(to.site==='shelf')this.addLeg('return',to.entry,to.point,1.38)
    }
  }
  private travel(dt:number,evening:boolean){
    const {from,to,kind,duration,track}=this.legs[0]
    this.motionTime+=dt
    const t=Math.min(1,this.motionTime/duration)
    const d=this.direction.subVectors(to,from)
    const jump=kind==='jump' || kind==='return'
    const oldY=this.position.y
    this.turn*=Math.exp(-dt*9)
    this.blink=pulse(this.time-this.nextBlink,0,.08,.13,.32)
    this.throat=this.voice
    this.sprawl=kind==='dive' && this.site==='pool'?1-smooth(t,0,.48):
      kind==='rise' && this.destination.site==='pool'?smooth(t,.56,1):0
    this.planted=kind==='jump'?1-smooth(t,0,.16):kind==='return'?smooth(t,.87,1):0
    this.squat=0
    this.sweep=0
    if(jump){
      const u=smooth(t,.16,.87)
      if(kind==='jump')leap(this.position,from,to,u)
      else leap(this.position,to,from,1-u)
      this.pitch=(u-(kind==='jump'?.31:.69))*1.46*Math.sin(Math.PI*u)
      this.squat=pulse(t,0,.1,.14,.26)+pulse(t,.77,.87,.89,1)*.64
      this.kick=pulse(u,0,.26,.63,1)
    }else{
      // Both feet push together, trail behind the body through the
      // glide, then fold slowly. A bend does not restart the kick.
      const beats=track?Math.max(1,Math.round(duration/1.06)):1
      const phase=t*beats%1
      this.kick=pulse(phase,.035,.34,.59,1)
      this.sweep=pulse(phase,0,.2,.22,.49)
      if(kind==='paddle')this.sprawl=1-pulse(t,0,.22,.66,1)
      if(track){
        // Integrate the surge from each kick. Keep forward speed positive
        // through recovery and look slightly ahead to lead with the nose.
        const cycle=2*Math.PI*phase
        const u=t+(.46*(1-Math.cos(cycle))-.27*Math.sin(cycle))/(2*Math.PI*beats)
        track.getPoint(u,this.position)
        track.getPoint(Math.min(1,u+.56/track.getLength()),d)
        d.sub(this.position).normalize()
        const pitch=kind==='paddle'?-.112:-Math.asin(MathUtils.clamp(d.y,-.83,.83))
        this.pitch=MathUtils.damp(this.pitch,pitch-.042*this.kick,8,dt)
      }else{
        this.position.lerpVectors(from,to,smooth(t,0,1))
        const tilt=kind==='dive'?.91:kind==='rise'?-.72:kind==='bury'?.48:-.54
        const rest=kind==='rise' && this.destination.site==='pool'?-.112:0
        const pitch=tilt*pulse(t,0,.29,.63,1)+rest*smooth(t,.7,1)
        this.pitch=MathUtils.damp(this.pitch,pitch,12,dt)
      }
      if(kind==='bury')this.dust=smooth(t,.47,1)
      if(kind==='emerge')this.dust=1-smooth(t,.06,.58)
    }
    let facing=this.yaw
    if((jump || track) && Math.hypot(d.x,d.z)>.01)facing=Math.atan2(d.x,d.z)
    if(this.legs.length===1 && (kind==='return'||kind==='rise'||kind==='bury'))
      facing+=angle(this.restingYaw-facing)*smooth(t,.14,.8)
    this.yaw+=angle(facing-this.yaw)*(1-Math.exp(-dt*(track?7:15)))
    if((oldY<0)!==(this.position.y<0))this.ripple(this.position,.17,oldY>=0)
    if((kind==='dive' && t<=dt/duration) || (kind==='rise' && t>=1))this.ripple(this.position,.095)
    if(t<1)return
    this.legs.shift()
    this.motionTime=0
    if(kind==='dive' || kind==='emerge')this.swimFrom(to)
    if(this.motion)return
    this.rest=this.destination
    this.settledAt=this.time
    if(kind==='bury')this.report('sulk')
    this.nextMove=this.time+(this.site==='shelf'?(evening?39:64)+this.random()*48:24+this.random()*39)
    if(this.startled || (this.crankiness>=100 && this.site!=='mud'))this.depart()
  }

  private aim(){
    this.rotation.set(this.pitch,this.yaw,0,'YXZ')
    this.mouth.set(0,.035,.76).applyAxisAngle(up,this.turn)
    this.mouth.y+=.11+.012*this.breath+.038*this.throat
    this.mouth.z+=.02
    this.mouth.multiplyScalar(frogScale).applyEuler(this.rotation).add(this.position)
  }

  private hunt(){
    // Only commit to prey visible from the near lip, in the forward cone.
    let best=reach+.17
    for(const f of this.flies.flies){
      if(!f.alive || f.carried || (f.flying && f.elapsed<f.duration*.92))continue
      if(f.id===this.preyId && this.missed && f.position.distanceToSquared(this.missed)<.04)continue
      const v=this.direction.subVectors(f.position,this.mouth).applyAxisAngle(up,-this.yaw)
      const d=v.length()
      if(d>best || v.z<.13 || v.y<-.42 || v.y>1.07 || Math.abs(v.x)>v.z+.31)continue
      if(this.shore.surfaces.cast(this.mouth,f.position,this.time))continue
      best=d
      this.target.copy(f.position)
      this.preyId=f.id
      this.missed=undefined
      this.strikeTime=0
      this.hitTested=false
    }
  }

  // Prefer a pivot in place. A hungry floater can also make one short
  // push towards an observed hover. Commit to a fixed point, never chase.
  private turnToFood(dt:number){
    const paddle=this.hunger.value>=(this.rivalScore>this.today?45:60) &&
      this.time>=this.nextPaddle && this.time-this.settledAt>4
    let best=paddle?3.65:2.25,turn=0
    for(const f of this.flies.flies){
      if(!f.alive || f.carried || f.position.y>1.06)continue
      const d=this.direction.subVectors(f.position,this.position)
      const gap=Math.hypot(d.x,d.z)
      if(gap<.89 || gap>best)continue
      if(gap>2.25 && f.flying && f.elapsed<f.duration)continue
      const yaw=angle(Math.atan2(d.x,d.z)-this.yaw)
      if(gap<=2.25 && Math.abs(yaw)<.06)return
      if(this.shore.surfaces.cast(this.mouth,f.position,this.time))continue
      turn=yaw
      best=gap
    }
    this.restingYaw=angle(this.restingYaw+MathUtils.clamp(turn,-dt*2.8,dt*2.8))
    if(!paddle || best<=2.25 || best>=3.65 || Math.abs(turn)>.55)return
    this.nextPaddle=this.time+1
    const from=this.position.clone(),yaw=angle(this.yaw+turn)
    const to=this.shore.paddle(from,from.x+Math.sin(yaw)*(best-1.36),from.z+Math.cos(yaw)*(best-1.36))
    if(!to)return
    this.nextPaddle=this.time+14
    this.destination=to
    this.restingYaw=yaw
    this.addLeg('paddle',from,to.point,.43+best*.14,this.shore.swimTrack([from,to.point]))
    this.ripple(from,.055)
  }

  private pose(dt:number){
    const t=this.time, s=this.strikeTime
    const float=this.site==='pool'
    this.sprawl=float?1:0
    this.planted=this.site==='shelf'?1:0
    this.position.copy(this.rest.point)
    this.yaw=this.restingYaw
    this.pitch=float?-.112+.016*Math.sin(t*2):0
    this.kick=this.sweep=this.squat=this.jaw=this.eyes=this.extension=0
    this.breath=Math.sin(t*3.2)*.5+.5
    this.throat=this.voice
    this.dust=this.site==='mud'?Math.max(0,this.dust-dt*.62):0
    if(this.site==='mud'){this.blink=Math.max(.12,this.blink);return}
    if(float){
      // The vocal sac expands under the jaw without lifting his whole body.
      this.position.y+=.012*Math.sin(t*2.1)+.008*Math.sin(t*3.6)
      this.position.x+=.053*Math.sin(t*.8)
    }
    let gaze=this.glance
    if(this.hunting){
      const lunge=pulse(s,.21,.43,.62,1.04)
      this.squat=pulse(s,0,.16,.2,.34)
      this.jaw=pulse(s,.23,.37,.66,.82)
      this.eyes=this.caught?pulse(s,.81,.96,1.15,1.39):0
      this.throat=this.caught?.65*pulse(s,.97,1.16,1.28,1.54):0
      this.position.y+=lunge*(float?.38:.054)
      this.position.x+=Math.sin(this.yaw)*lunge*.21
      this.position.z+=Math.cos(this.yaw)*lunge*.21
      const f=this.flies.flies.find(f=>f.id===this.preyId && f.alive)
      if(s<.41 && f){
        const forward=this.direction.subVectors(f.position,this.position).applyAxisAngle(up,-this.yaw)
        if(forward.z>.76 && Math.abs(forward.x)<forward.z)this.target.copy(f.position)
      }
      const d=this.direction.subVectors(this.target,this.position)
      gaze=MathUtils.clamp(angle(Math.atan2(d.x,d.z)-this.yaw),-.52,.52)
      this.extension=pulse(s,.32,.49,.51,.71)
    }
    this.position.y-=.075*this.squat
    this.turn=MathUtils.damp(this.turn,gaze,this.hunting?21:4.6,dt)
    this.aim()
    if(!this.hunting)return
    const to=this.direction.subVectors(this.target,this.mouth).clampLength(0,reach)
    if(s>=.49 && !this.hitTested){
      this.hitTested=true
      this.nextMusing=0
      // Test the actual tip at peak extension even on a slow frame.
      this.tongue.copy(this.mouth).add(to)
      if(!this.shore.surfaces.cast(this.mouth,this.tongue,t) && this.flies.consume(this.preyId,this.tongue,.142)){
        this.caught=this.flies.flies.find(f=>f.id===this.preyId)
        this.speech.say(['Yup...','Mine.','Just a snack.','Never doubted it.'],{delay:.53})
        this.lastCatch=this.preyId
        this.meals++
        this.today++
        this.hunger.feed(40)
        this.settledAt=t
        const before=this.crankiness
        this.crankiness=Math.max(0,this.crankiness-24)
        this.moodChanged(before)
      }else{
        this.missed=this.target.clone()
        this.speech.say(['Uggh...','Bad light.','Wind changed.','Practice swing.'],{duration:1.42,delay:.13})
        const escaped=this.flies.flies.find(f=>f.id===this.preyId && f.alive)
        if(escaped)this.report('dodge',escaped.id,'gus')
        escaped?.speech.say(['Fast food!','Too slow!','To go, please!'],{delay:.88,tone:'reply'})
      }
      if(float)this.ripple(this.position,.063)
    }
    this.tongue.copy(this.mouth).addScaledVector(to,this.extension)
    if(this.caught){
      this.caught.carried=s<.72
      if(this.caught.carried)this.caught.position.copy(this.tongue)
    }
  }

  update(dt:number,day:number,evening:boolean){
    if(day!==this.day){this.today=0;this.day=day}
    if(!dt)return
    this.speech.update(dt)
    this.time+=dt
    this.tread=Math.sin(this.time*1.63)
    this.strikeTime+=dt
    this.callTime+=dt
    const before=this.crankiness
    this.hunger.advance(dt)
    this.settle(dt)
    this.moodChanged(before)
    // Let an active call or swallow finish before responding.
    if(this.pendingCroak && !this.hunting && !this.calling)this.croak(this.pendingCroak)
    const t=this.time
    if(evening!==this.wasEvening){
      this.wasEvening=evening
      this.nextCall=evening?t+2+this.random()*4:Infinity
    }
    if(this.motion){this.travel(dt,evening);return}
    if(t>this.nextBlink+.32)this.nextBlink=t+3+this.random()*7
    this.blink=pulse(t-this.nextBlink,0,.08,.13,.32)
    if(t>=this.nextLook){
      this.glance=(this.random()-.5)*.43
      this.nextLook=t+2+this.random()*6
    }
    if(this.strikeTime>=1.65 && this.strikeTime!==Infinity){
      // He insists he isn't keeping score, but wastes less time when behind.
      const eager=this.rivalScore>this.today
      this.nextMeal=t+(this.caught?(evening?9:eager?14:35)+this.random()*(evening || eager?13:32):3)
      this.caught=undefined
      this.strikeTime=Infinity
    }
    const watch=this.raceTarget
    if(watch && !this.hunting){
      const azimuth=Math.atan2(watch.x-this.position.x,watch.z-this.position.z)
      this.glance=MathUtils.damp(this.glance,MathUtils.clamp(angle(azimuth-this.restingYaw),-.5,.5),5,dt)
    }
    this.pose(dt)
    if(this.hunting || this.calling || (watch && this.hunger.value<70 && this.crankiness<100))return
    if(this.site!=='mud' && this.hunger.value>=48 && t>=this.nextSurvey)this.survey()
    if(this.hunger.value>=(this.rivalScore>this.today?40:55) && this.site==='pool' && this.crankiness<100){
      this.turnToFood(dt)
      if(this.motion)return
    }
    if(this.site==='mud'){
      if(this.crankiness===0)this.depart()
    }else if(this.crankiness>=100 || t>=this.nextMove){
      this.depart()
    }else if(t>=this.nextCall){
      this.croak(0)
      this.nextCall=t+18+this.random()*32
    }else{
      if(this.hunger.value>(this.rivalScore>this.today?2:6) && (t>=this.nextMeal || this.hunger.value>70))this.hunt()
      // Try the current bank first, even when hungry. Only abandon an
      // unproductive stakeout after a proper wait, sooner at dusk.
      if(!this.hunting && this.hunger.value>=70 && t-this.settledAt>(evening?24:32)){
        this.depart()
        return
      }
    }

    if(this.motion || this.calling || this.hunting || this.site==='mud' ||
      this.hunger.value>25 || this.crankiness>=10 || this.speech.text)return
    if(!this.nextMusing)this.nextMusing=t+38+this.random()*45
    if(t>=this.nextMusing){
      this.speech.say('...',{duration:1.92,tone:'quiet'})
      this.nextMusing=t+75+this.random()*55
    }
  }
}
