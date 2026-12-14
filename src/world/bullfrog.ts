import { Euler, MathUtils, Vector3 } from 'three'
import { bed, ledge } from './habitat.ts'
import { V } from './mesh.ts'
import type { Fly, FlyPopulation } from './flies.ts'
import type { FlightSurfaces } from './perches.ts'
import type { Snapshot } from '../save.ts'

const shelf=V(ledge.x,ledge.y+ledge.height*.93+.374,ledge.z)
const pool=V(1.68,-.313,4.23)
const mud=V(.88,bed(.88,4.95)-.275,4.95)
const up=V(0,1,0)
const smooth=MathUtils.smoothstep
const pulse=(t:number,a:number,b:number,c:number,d:number)=>smooth(t,a,b)*(1-smooth(t,c,d))
const restingYaw=-.58
const reach=1.38
type Site='shelf'|'pool'|'mud'
type Motion='jump'|'return'|'dive'|'rise'
const duration={jump:1.18,return:1.94,dive:2.65,rise:2.35}
const endSite:Record<Motion,Site>={jump:'pool',return:'shelf',dive:'mud',rise:'pool'}

// The sound and inflatable throat use the same three syllables.
export function bellow(t:number){
  return .82*pulse(t,0,.09,.2,.34)+.56*pulse(t,.32,.4,.46,.57)+pulse(t,.55,.69,.94,1.28)
}

export class Bullfrog {
  readonly position=shelf.clone()
  readonly mouth=new Vector3()
  readonly tongue=new Vector3()
  private target=new Vector3()
  private direction=new Vector3()
  private rotation=new Euler(0,0,0,'YXZ')
  private random:()=>number
  private surfaces:FlightSurfaces
  private flies:FlyPopulation
  private ripple:(p:Vector3,power:number)=>void
  private time=0
  private nextMove=0
  private nextBlink=3
  private nextLook=4
  private glance=0
  private nextCall=Infinity
  private nextMeal=3
  private calmAt=0
  private wasEvening=false
  private motionTime=0
  private hitTested=false
  private preyId=0
  private caught?:Fly
  site:Site='shelf'
  motion?:Motion
  temper=0
  meals=0
  today=0
  day=1
  yaw=restingYaw
  pitch=0
  turn=0
  kick=0
  blink=0
  squat=0
  throat=0
  jaw=0
  eyes=0
  extension=0
  breath=0
  dust=0
  callTime=Infinity
  strikeTime=Infinity
  get calling(){return this.callTime<1.29}
  get hunting(){return this.strikeTime<1.65}
  get status(){
    if(this.motion)return {jump:'Taking the plunge',return:'Climbing ashore',dive:'Had enough',rise:'Coming up for air'}[this.motion]
    if(this.site==='mud')return 'Sulking in the mud'
    if(this.hunting)return this.caught?'Swallowing':this.hitTested?'Missed it':'Eyeing a fly'
    if(this.calling)return this.temper?'Grumbling':'Calling'
    if(this.temper>=2)return 'Losing patience'
    if(this.temper)return 'Giving you the side-eye'
    return this.site==='shelf'?'Guarding his rock':'Lying in wait'
  }

  constructor(flies:FlyPopulation,surfaces:FlightSurfaces,ripple:(p:Vector3,power:number)=>void,random=Math.random){
    this.random=random
    this.surfaces=surfaces
    this.flies=flies
    this.ripple=ripple
    this.nextMove=56+random()*55
    this.pose(0)
  }

  snapshot():NonNullable<Snapshot['gus']>{
    return {site:this.motion?endSite[this.motion]:this.site,temper:this.temper,
      day:this.day,today:this.today,meals:this.meals}
  }
  restore(saved:NonNullable<Snapshot['gus']>,elapsed:number){
    this.site=saved.site==='mud' && elapsed>=25?'pool':saved.site
    this.temper=this.site==='mud'?3:Math.max(0,saved.temper-Math.floor(elapsed/18))
    this.day=saved.day
    this.meals=saved.meals
    this.today=saved.today
    this.calmAt=18
    this.nextMove=this.site==='mud'?25-elapsed:this.site==='pool'?27+this.random()*31:this.nextMove
    this.pose(0)
  }

  // Future residents can irritate the old fellow with the same events.
  disturb(reason:'tap'|'splash'|'visitor'){
    if(this.motion || this.site==='mud' || this.temper===3)return
    this.temper=Math.min(3,this.temper+1)
    this.calmAt=this.time+18
    this.nextBlink=this.time+.16
    this.glance=reason==='tap'?.42:-.34
    this.nextLook=this.time+2.5
    if(!this.hunting && !this.calling)this.callTime=0
  }

  private move(kind:Motion){
    this.motion=kind
    this.motionTime=0
    if(kind==='rise')this.temper=0
  }
  private travel(dt:number,evening:boolean){
    const m=this.motion!
    const oldY=this.position.y
    this.motionTime+=dt
    const t=Math.min(1,this.motionTime/duration[m])
    this.turn=0
    this.pitch=0
    this.yaw=restingYaw
    if(m==='jump'||m==='return'){
      const back=m==='return'
      const u=smooth(t,back?.28:.14,back?.78:.87)
      this.position.lerpVectors(back?pool:shelf,back?shelf:pool,u)
      this.position.y+=Math.sin(Math.PI*u)*(back?1.47:1.03)
      if(back)this.yaw+=Math.PI*(smooth(t,0,.28)+smooth(t,.78,1))
      this.pitch=(u-.37)*1.25*Math.sin(Math.PI*u)
      this.squat=pulse(t,0,.1,.14,.26)+pulse(t,.77,.87,.89,1)*.64
      this.kick=pulse(u,0,.26,.63,1)
    }else{
      const down=m==='dive'
      const u=smooth(t,down?0:.09,down?.93:1)
      this.position.lerpVectors(down?pool:mud,down?mud:pool,u)
      this.pitch=(down?1:-1)*1.32*pulse(t,0,.22,.68,.94)
      this.kick=(.55-.45*Math.cos(t*6*Math.PI))*pulse(t,0,.17,.72,1)
      this.dust=down?smooth(t,.76,1):1-smooth(t,.14,.57)
    }
    if((oldY<0)!==(this.position.y<0))this.ripple(this.position,.17)
    if(t>=1){
      this.site=endSite[m]
      this.motion=undefined
      this.nextMove=this.time+(this.site==='mud'?21+this.random()*9:
        this.site==='shelf'?(evening?39:70)+this.random()*52:28+this.random()*43)
    }
  }
  private aim(){
    this.rotation.set(this.pitch,this.yaw,0,'YXZ')
    this.mouth.set(0,.035,.76).applyAxisAngle(up,this.turn)
    this.mouth.y+=.11+.012*this.breath+.038*this.throat
    this.mouth.z+=.02
    this.mouth.applyEuler(this.rotation).add(this.position)
  }

  private hunt(){
    // Only commit to prey visible from the near lip, in the forward cone.
    let best=reach+.17
    for(const f of this.flies.flies){
      if(!f.alive || (f.flying && f.elapsed<f.duration*.92))continue
      const v=this.direction.subVectors(f.position,this.mouth).applyAxisAngle(up,-this.yaw)
      const d=v.length()
      if(d>best || v.z<.13 || v.y<-.42 || v.y>1.07 || Math.abs(v.x)>v.z+.31)continue
      if(this.surfaces.cast(this.mouth,f.position,this.time))continue
      best=d
      this.target.copy(f.position)
      this.preyId=f.id
      this.strikeTime=0
      this.hitTested=false
    }
  }

  private pose(dt:number){
    const t=this.time, s=this.strikeTime
    const float=this.site==='pool'
    this.position.copy(float?pool:this.site==='mud'?mud:shelf)
    this.yaw=restingYaw
    this.pitch=float?-.112+.016*Math.sin(t*2):0
    this.kick=this.squat=this.jaw=this.eyes=this.extension=0
    this.breath=Math.sin(t*3.2)*.5+.5
    this.throat=bellow(this.callTime)
    this.dust=this.site==='mud'?Math.max(0,this.dust-dt*.62):0
    if(this.site==='mud'){this.blink=Math.max(.12,this.blink);return}
    if(float){
      this.position.y+=.016*Math.sin(t*2.1)+.014*Math.sin(t*3.6)+.26*this.throat
      this.position.x+=.053*Math.sin(t*.8)
      this.kick=.13+.08*Math.sin(t*2.1)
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
      gaze=MathUtils.clamp(Math.atan2(d.x,d.z)-this.yaw,-.52,.52)
      this.extension=pulse(s,.32,.49,.51,.71)
    }
    this.position.y-=.075*this.squat
    this.turn=MathUtils.damp(this.turn,gaze,this.hunting?21:4.6,dt)
    this.aim()
    if(!this.hunting)return
    const to=this.direction.subVectors(this.target,this.mouth).clampLength(0,reach)
    if(s>=.49 && !this.hitTested){
      this.hitTested=true
      // Test the actual tip at peak extension even on a slow frame.
      this.tongue.copy(this.mouth).add(to)
      if(!this.surfaces.cast(this.mouth,this.tongue,t) && this.flies.consume(this.preyId,this.tongue,.142)){
        this.caught=this.flies.flies.find(f=>f.id===this.preyId)
        this.meals++
        this.today++
        this.temper=Math.max(0,this.temper-1)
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
    this.time+=dt
    this.strikeTime+=dt
    this.callTime+=dt
    const t=this.time
    if(evening!==this.wasEvening){
      this.wasEvening=evening
      this.nextCall=evening?t+2+this.random()*4:Infinity
    }
    if(this.motion){this.travel(dt,evening);return}
    if(this.site!=='mud' && this.temper && this.temper<3 && t>=this.calmAt){
      this.temper--
      this.calmAt=t+18
    }
    if(t>this.nextBlink+.32)this.nextBlink=t+3+this.random()*7
    this.blink=pulse(t-this.nextBlink,0,.08,.13,.32)
    if(t>=this.nextLook){
      this.glance=(this.random()-.5)*.43
      this.nextLook=t+2+this.random()*6
    }
    if(this.strikeTime>=1.65 && this.strikeTime!==Infinity){
      this.nextMeal=t+(this.caught?(evening?9:35)+this.random()*(evening?13:32):3)
      this.caught=undefined
      this.strikeTime=Infinity
    }
    this.pose(dt)
    if(this.hunting || this.calling)return
    if(this.site==='mud'){
      if(t>=this.nextMove)this.move('rise')
    }else if(this.temper===3 || t>=this.nextMove){
      this.move(this.site==='shelf'?'jump':this.temper===3?'dive':'return')
    }else if(t>=this.nextCall){
      this.callTime=0
      this.nextCall=t+18+this.random()*32
      if(this.site==='pool')this.ripple(this.position,.046)
    }else if(t>=this.nextMeal)this.hunt()
  }
}
