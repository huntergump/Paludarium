import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import type { Snapshot } from '../save.ts'
import { bed, randomSource, type Habitat, type Limb, type Stone } from './habitat.ts'
import { fishTypes, type FishType } from './fishData.ts'
import { Navigation } from './navigation.ts'
import { IceDrill } from './iceDrill.ts'
import type { Outfall } from './outfall.ts'
import { Speech } from './speech.ts'
import { SwimSpace } from './swim.ts'

type Airborne={readonly flying:boolean,readonly position:Vector3}
type Save=NonNullable<Snapshot['fish']>
const {sin,cos,atan2,hypot,PI}=Math
const {clamp,damp}=MathUtils
const tau=2*PI
const wrap=(a:number)=>atan2(sin(a),cos(a))
const rotation=new Euler()
const point=new Vector3(),delta=new Vector3(),forward=new Vector3(),probe=new Vector3()
const schools=new Set(['sprint','flash','mirror','ghost','relay','zigzag','eavesdrop','hover'])
const backUp=new Set(['hover','dig','probe'])

// The crab banks have underwater footings as well as walkable roots.
// Keep this extra clearance separate from the paths used to enter the forts.
export function schoolWater(layout:Habitat,banks:{roots:Limb[],rocks:Stone[]},pipe:Limb,outfall?:Outfall){
  return new SwimSpace({...layout,rocks:layout.rocks.concat(banks.rocks)},[...banks.roots,pipe],outfall)
}

// Independent locomotion. Positions are in the same volume as Octa and the
// shrimp. The skeleton reads the actual speed and turn rate, not clock time.
type Gesture='bow'|'flash'|'roll'|'nod'|'flare'|'peek'|'drum'
export class Fish {
  private gesture?:Gesture
  private gestureAge=0
  private gestureLength=0
  perform(gesture:Gesture,seconds=1.6){
    this.gesture=gesture
    this.gestureAge=0
    this.gestureLength=seconds
  }
  readonly type:FishType
  readonly speech=new Speech()
  course?:{path:Vector3[],goal:Vector3,pace:number,face:number,ready:boolean}
  activity=''
  evacuating=false
  pipeExit?:Vector3
  outing?:Vector3
  readonly radius:number
  readonly position=new Vector3()
  readonly facing=new Quaternion()
  readonly velocity=new Vector3()
  readonly avoid=new Vector3()
  readonly random:()=>number
  yaw:number
  pitch=0
  roll=0
  turn=0
  speed=0
  phase:number
  finPhase=0
  effort=0
  spread=0
  time=0
  rest=0
  sleep=0
  startled=0
  reversing=false
  route:Vector3[]=[]
  next=0
  leg=0
  private invert=0
  private partner?:Fish
  private airborne:readonly Airborne[]
  private blocked=0
  private duration=0
  private pace=1
  private sense=0

  constructor(type:FishType,space:SwimSpace,rng:()=>number,saved?:Save[number],airborne:readonly Airborne[]=[]){
    this.type=type
    this.airborne=airborne
    this.random=rng
    this.radius=type.length*(type.style==='drill'?.68:.57)
    this.phase=rng()*tau
    this.yaw=rng()<.5?0:PI
    this.invert=type.style==='invert'?PI:0
    this.roll=this.invert
    this.sense=rng()*.16
    this.rest=rng()*1.25
    if(saved){
      this.position.fromArray(saved)
      this.yaw=saved[3]
      this.pitch=saved[4]
    }
    if(!saved || space.obstacle(this.position,this.radius+.09))this.place(space)
    this.orient(0)
  }

  private layer(x:number,z:number,night:boolean){
    const {zone,style}=this.type,r=this.random()
    if(night){
      if(zone==='Surface')return -1.25-this.radius-r*.85
      if(zone==='Midwater'||this.type.adult)return -2.6-this.radius-r*2.15
      return bed(x,z)+1.22+this.radius*1.6+r*1.25
    }
    if(zone==='Surface'){
      if(style==='launch' && this.leg%3===1)return -1.85-r*.8
      return -.34-this.radius-r*.52
    }
    if(zone==='Bed')return bed(x,z)+.9+1.6*this.radius+r*(style==='patrol'?1.7:.78)
    if(zone==='Rock')return -2-r*4.3
    if(style==='aim' && this.leg%3===1)return -.48-this.radius
    return this.type.adult?-1.72-r*1.8:-1.14-r*3.95
  }

  private place(space:SwimSpace){
    const {home,adult}=this.type,p=this.position
    for(let i=0;i<80;i++){
      const x=home+(this.random()-.5)*(adult?2:6),z=1.5+this.random()*4.5
      p.set(x,this.layer(x,z,false),z)
      if(!space.obstacle(p,this.radius+.1))return
    }
    // The teaching stations are tested open lanes even for the largest adult.
    p.set(home< -23?-48:home>23?46:2,-2.5,2)
  }

  get status(){
    if(this.startled>0)return 'Darting away'
    if(this.sleep>.55)return 'Resting in cover'
    if(this.activity)return this.activity
    if(this.reversing)return 'Backing up'
    if(this.partner && this.route.length && this.type.style==='mirror')return 'Matching '+this.partner.type.name
    if(this.type.style==='bow' && this.rest>0)return 'Taking a bow'
    if(this.type.style==='invert')return this.roll>1.6?'Belly up':'Rolling upright'
    if(this.type.style==='measure')return 'Measuring the surface'
    if(this.rest>0){
      if(this.type.zone==='Bed')return 'Searching the bottom'
      if(this.type.zone==='Rock')return 'Holding near cover'
      return this.type.zone==='Surface'?'Watching the surface':'Hovering'
    }
    return this.effort>1.23?'Dashing':this.type.adult?'On patrol':'Swimming'
  }

  startle(){
    if(this.startled>0 || this.outing || this.evacuating)return
    this.course=undefined
    this.startled=.85
    this.rest=this.sleep=0
    this.route.length=0
  }

  // Probe several real destinations. Most trips need just one clear segment.
  // Use the shared roadmap for a detour, never a straight line through a rock.
  private choose(space:SwimSpace,map:Navigation,neighbours:Fish[],night:boolean){
    const p=this.position,{style,home,adult,zone,length}=this.type,rand=this.random
    const hiding=night && !this.startled
    this.leg++
    const sign=this.leg%2?1:-1
    const drive=this.startled?1:rand()
    let range=adult?3.2:2+rand()*4.6
    if(style==='inspect')range=13
    if(style==='patrol')range=8
    if(style==='zigzag'||style==='feint'||style==='hover')range*=.54
    if(hiding)range=3
    let best=Infinity,detour:Vector3|undefined
    const goal=new Vector3()
    const companion=!hiding && !this.startled && schools.has(style)?this.nearest(neighbours):undefined
    this.partner=companion
    // Ticker follows a passing fly from below. Only its current position
    // is sampled, so a quick turn can leave the commentator behind.
    let fly:Vector3|undefined
    if(style==='lookout' && !hiding && !this.startled){
      let best=36
      for(const f of this.airborne){
        const d=p.distanceToSquared(f.position)
        if(f.flying && d<best && f.position.y>0){fly=f.position;best=d}
      }
    }
    for(let i=0;i<10;i++){
      const roaming=!adult || style==='inspect'
      const around=roaming?p.x:home
      const direction=style==='drill'||style==='patrol'?sign:cos(this.yaw+rand()*2.1-1.05)
      let x=around+range*(i<4?direction:(rand()*2-1))
      let z=clamp(p.z+(rand()-.5)*range, -3.5,6.5)
      if(i<2 && fly){
        x=fly.x
        z=fly.z
      }
      if(i<4 && companion){
        const c=companion.position
        x=c.x+clamp(companion.velocity.x,-1,1)*1.4+(rand()-.5)*1.7
        z=c.z+sign*(.65+rand()*.42)
      }
      if(adult){
        x=clamp(x,home-range,home+range)
        z=clamp(z,1,5)
      }
      if(style==='inspect' && i<3)x=home+sign*range
      if(i<4 && (Math.abs(p.x)>48 || Math.abs(p.x-home)>23))x=p.x+Math.sign(home-p.x)*range
      x=clamp(x,-52,52)
      z=clamp(z,-4,6.6)
      let y=this.layer(x,z,hiding)
      if(i<4 && companion && zone==='Midwater')y=clamp(companion.position.y+(rand()-.5)*.8,-4.95,-1.2)
      if(i>6)y=p.y+rand()*1.5-.75
      const v=point.set(x,y,z)
      const distance=v.distanceTo(p)
      if(distance<.5 || space.obstacle(v,this.radius+.09))continue
      const cover=hiding || zone==='Rock' || style==='ribbon'
      const near=cover && space.solid(v,this.radius+1.3)
      const cost=i*.17+(cover && !near?2:0)+Math.abs(y-p.y)*.045
      if(cost>=best)continue
      if(!space.clear(p,v,this.radius+.02)){
        if(!detour && !this.startled && !space.obstacle(v,map.radius+.07))detour=v.clone()
        continue
      }
      best=cost
      goal.copy(v)
      if(!cover || near)break
    }
    if(best<Infinity)this.route=[goal]
    else if(detour && !space.obstacle(p,map.radius))this.route=map.plan(p,detour)?.slice(1)??[]
    if(!this.route.length){
      // Short moves in tight pockets give larger fish room to turn around.
      for(let i=0;i<14;i++){
        const a=i*2.4
        point.set(p.x+.73*cos(a),p.y+.46*sin(a*.7),p.z+.73*sin(a))
        if(!space.obstacle(point,this.radius+.13) && space.clear(p,point,this.radius)){
          this.route=[point.clone()]
          break
        }
      }
    }
    if(!this.route.length){
      this.rest=.26+rand()*.85
      return
    }
    this.pace=length*this.type.pace*(.78+drive*.47)
    this.next=this.time+Math.min(28,6+p.distanceTo(this.route[0])/this.pace*2.6)
    this.duration=0
    this.blocked=0
  }

  private nearest(others:Fish[]){
    let best=6*6,fish:Fish|undefined
    for(const other of others){
      if(other===this || other.type.adult || other.sleep>.1)continue
      const d=this.position.distanceToSquared(other.position)
      if(d<best && d>1 && Math.abs(other.position.y-this.position.y)<2){
        best=d
        fish=other
      }
    }
    return fish
  }

  private stop(night:boolean){
    const {style}=this.type
    this.route.length=0
    const hover=style==='ghost'||style==='lookout'||style==='wing'||style==='aim'||style==='graze'||style==='cling'
    this.rest=night?24+this.random()*34:hover?1.8+this.random()*3.7:.32+this.random()*1.48
    if(!night && (style==='sprint'||style==='flash'||style==='relay'))this.rest*=.42
    if(!night && style==='invert' && this.leg%3===0)this.rest=3.1
    if(backUp.has(style))this.rest+=.75
  }

  private orient(dt:number){
    const {style}=this.type
    const beat=sin(this.finPhase*.5)
    const upright=style==='invert' && this.sleep<.1 && this.rest>.48 && this.leg%3===0
    this.invert=damp(this.invert,style==='invert'&&!upright?PI:0,3.5,dt)
    let pitch=this.pitch,bank=0
    if(style==='measure')pitch=.48+pitch*.54+.08*beat
    if(style==='aim'||style==='lookout')pitch+=this.rest?.32:.11
    if(style==='sift'||style==='dig'||style==='probe')pitch-=this.rest?.46+.11*beat:.09
    if(style==='lecture')pitch+=.15*beat
    if(style==='bow')pitch+=this.rest?-.39*sin(PI*clamp(this.rest/1.25,0,1)):.09*beat
    if(style==='flash'||style==='display')bank=.29*sin(this.time*3.3)
    if(style==='cling'||style==='graze')bank=.48*sin(this.time*.85)
    // Gestures ride on the swimming rig. Never move the collision centre.
    let swivel=0
    if(this.gesture){
      const f=this.gestureAge/this.gestureLength,weight=sin(PI*f)
      if(this.gesture==='bow')pitch-=.84*weight
      if(this.gesture==='flash')bank+=.97*sin(4*PI*f)*weight
      if(this.gesture==='roll')bank+=PI*weight
      if(this.gesture==='nod')pitch+=.52*sin(4*PI*f)*weight
      if(this.gesture==='drum')pitch+=.18*sin(16*PI*f)*weight
      if(this.gesture==='peek')swivel=.84*weight
      if(this.gesture==='flare')bank+=.37*weight
    }
    const desired=this.invert+(-.42*this.turn+bank)*(1-this.sleep)
    this.roll=damp(this.roll,desired,5,dt)
    this.facing.setFromEuler(rotation.set(this.roll,-this.yaw+swivel,pitch,'YZX'))
  }

  // School journeys use swept, connected segments. Offset parallel traffic
  // around a centreline only where the resulting sweep is also clear.
  private commute(dt:number,space:SwimSpace,others:Fish[]){
    const c=this.course!,p=this.position,t=this.type
    const target=c.path[0]??c.goal
    const distance=p.distanceTo(target)
    const last=c.path.length<=1
    let heading=c.face,tilt=0
    const index=t.index
    if(distance>.014 && c.path.length){
      delta.subVectors(target,p).normalize()
      heading=atan2(delta.z,delta.x)
      tilt=clamp(atan2(delta.y,hypot(delta.x,delta.z)),-1.16,1.16)
      const ahead=Math.max(.12,cos(heading-this.yaw))
      const cruise=c.pace*(1+.055*sin(this.time*3+index))
      this.speed=damp(Math.max(this.speed,0),Math.min(cruise,last?distance*4:cruise)*ahead,9,dt)
      const step=Math.min(distance,this.speed*dt)
      if(!this.pipeExit && (this.sense-=dt)<=0){
        this.sense=.085+index%5*.009
        this.avoid.setScalar(0)
        for(const f of others){
          if(f===this || p.distanceToSquared(f.position)>3.6)continue
          probe.subVectors(p,f.position).addScaledVector(delta,this.speed*.22).addScaledVector(f.velocity,-.22)
          const gap=probe.length(),radius=this.radius+f.radius+.12
          if(gap>=radius)continue
          probe.addScaledVector(delta,-probe.dot(delta))
          if(probe.lengthSq()<.0001)probe.set(0,index>f.type.index?1:-1,0)
          this.avoid.addScaledVector(probe.normalize(),.94*(1-gap/radius))
        }
      }
      forward.copy(delta).addScaledVector(this.avoid,Math.min(1,distance*.61)).normalize()
      probe.copy(p).addScaledVector(forward,step)
      // Never let a passing manoeuvre lose the line back to this waypoint.
      if(this.avoid.lengthSq() && (!space.clear(p,probe,this.radius) ||
          !space.clear(probe,target,this.radius)))forward.copy(delta)
      probe.copy(p).addScaledVector(forward,step)
      if(this.pipeExit || space.clear(p,probe,this.radius)){
        p.copy(probe)
        this.velocity.copy(forward).multiplyScalar(this.speed)
      }else{
        this.course=undefined
        this.speed=0
        this.velocity.setScalar(0)
      }
    }else{
      if(c.path.length)c.path.shift()
      if(last){this.speed=0;this.velocity.setScalar(0)}
    }
    c.ready=last && distance<.23
    if(c.ready){
      // Let the class breathe, with each fish sculling in its own rhythm.
      if(!c.path.length){
        point.copy(c.goal)
        point.y+=.061*sin(this.time*1.33+index)
        point.z+=.055*sin(this.time*1.19+3*index)
        if(!space.obstacle(point,this.radius+.06))p.lerp(point,1-Math.exp(-dt*1.4))
      }
      heading=c.face+.075*sin(this.time*1.76+index)
      tilt=.05*sin(this.time*1.35+index)
      if(t.style==='bow' || t.style==='measure')tilt+=.08
    }
    const steering=clamp(wrap(heading-this.yaw)*6.4,-5.3,5.3)
    this.yaw=wrap(this.yaw+steering*dt)
    this.pitch=damp(this.pitch,tilt,7,dt)
    this.turn=damp(this.turn,steering/5.3,7,dt)
    this.rest=0
    this.reversing=false
    this.sleep=damp(this.sleep,0,4,dt)
  }

  step(dt:number,night:boolean,space:SwimSpace,map:Navigation,others:Fish[]){
    const p=this.position,t=this.type,style=t.style
    this.time+=dt
    this.startled=Math.max(0,this.startled-dt)
    this.duration+=dt
    if(this.outing){
      this.animate(dt,false)
      return
    }
    if(this.course){
      this.commute(dt,space,others)
      this.animate(dt,false)
      return
    }
    if(!night && (this.sleep>.1 || this.rest>6))this.rest=0
    this.rest=Math.max(0,this.rest-dt)
    if(this.route.length && this.time>this.next)this.stop(night)
    if(!this.rest && !this.route.length)this.choose(space,map,others,night)
    const target=this.route[0]
    const distance=target?p.distanceTo(target):0
    if(target && distance<Math.max(.105,dt*this.speed*1.6)){
      this.route.shift()
      if(!this.route.length)this.stop(night)
    }
    if((this.sense-=dt)<=0){
      this.sense=.11+this.random()*.045
      this.avoid.set(0,0,0)
      for(const f of others){
        if(f===this)continue
        const gap=this.radius+f.radius+.24
        if(p.distanceToSquared(f.position)>4*gap*gap)continue
        delta.subVectors(p,f.position).addScaledVector(this.velocity,.3).addScaledVector(f.velocity,-.3)
        const d=delta.length()
        if(d<gap && d>.001)this.avoid.addScaledVector(delta,2.4*(1-d/gap)/d)
      }
    }

    this.sleep=damp(this.sleep,night && !this.startled && this.rest>0?1:0,1.7,dt)
    this.reversing=!night && this.rest>.1 && this.rest<.75 && backUp.has(style)
    let heading=this.yaw,tilt=0,thrust=0
    if(this.route.length){
      delta.subVectors(this.route[0],p).normalize().add(this.avoid)
      if(style==='mirror' && this.partner && distance>.5 && !night){
        const lead=this.partner
        if(p.distanceToSquared(lead.position)<6.25 && lead.speed>.08){
          // Match a neighbour's heading at close range and peel off if
          // following it would take Kite away from the chosen lane.
          forward.copy(lead.velocity).normalize()
          if(delta.dot(forward)>-.25)delta.addScaledVector(forward,.87)
        }
      }
      const span=hypot(delta.x,delta.z)
      heading=atan2(delta.z,delta.x)
      tilt=clamp(atan2(delta.y,span),-1.15,1.15)
      if(style==='zigzag'||style==='feint')heading+=.55*sin(this.duration*(style==='zigzag'?5:3.2))
      if(style==='ribbon'||style==='relay')heading+=.18*sin(this.duration*3.5)
      const pulse=sin(this.duration*3.9)
      const burst=style==='sprint'||style==='launch'||style==='feint'||style==='hover'
      thrust=this.pace*(burst?1+.59*pulse:1+.13*pulse)
      if(style==='launch' && this.leg%3===2)thrust*=1.65
      if(this.startled)thrust*=2.2
      else if(night)thrust*=.64
      const lineUp=Math.max(.03,cos(heading-this.yaw))
      thrust*=lineUp*Math.min(1,distance*2.7)
    }else if(this.reversing)thrust=-t.length*.72
    else if(style==='display'||style==='bow'){
      heading=cos(this.yaw)>0?0:PI
      if(style==='display')heading+=.43*sin(this.time*3)
    }
    else if(style==='inspect'||style==='probe')heading+=.28*sin(this.time*4)

    const turnSpeed=t.adult?2.05:style==='hover'?6.8:4.35
    const steer=clamp(wrap(heading-this.yaw)*3.8,-turnSpeed,turnSpeed)
    this.yaw=wrap(this.yaw+steer*dt)
    this.turn=damp(this.turn,steer/turnSpeed,6,dt)
    this.pitch=damp(this.pitch,tilt,4.2,dt)
    this.speed=damp(this.speed,thrust,thrust?4.6:7,dt)
    forward.set(cos(this.yaw)*cos(this.pitch),sin(this.pitch),sin(this.yaw)*cos(this.pitch))
    this.velocity.copy(forward).multiplyScalar(this.speed)
    const step=this.speed*dt
    // A sphere at the midpoint encloses this entire short sweep.
    probe.copy(p).addScaledVector(forward,step*.5)
    // Leave room for the swept first segment of the next route, including
    // after a backwards scull or braking drift against a rock.
    if(!space.obstacle(probe,this.radius+Math.abs(step)*.5) &&
       !space.obstacle(probe.addScaledVector(forward,step*.5),this.radius+.09)){
      p.addScaledVector(forward,step)
      this.blocked=0
    }else{
      this.speed=0
      this.velocity.setScalar(0)
      if((this.blocked+=dt)>.23){
        // Scull along the checked path while the body finishes the turn.
        // This keeps broadside fish from repeatedly steering into a hinge.
        const next=this.route[0]
        if(next && space.clear(p,next,this.radius)){
          probe.copy(p).lerp(next,Math.min(1,dt*.76/p.distanceTo(next)))
          if(!space.obstacle(probe,this.radius+.06)){
            this.velocity.subVectors(probe,p).divideScalar(dt)
            p.copy(probe)
            this.blocked=.23
            this.avoid.setScalar(0)
            this.animate(dt,true)
            return
          }
        }
        this.route.length=0
        this.rest=.08
        this.blocked=0
      }
    }
    this.animate(dt,true)
  }

  private animate(dt:number,roaming:boolean){
    const t=this.type,style=t.style
    const drive=Math.abs(this.speed)/(t.length*t.pace)
    const glide=roaming && (style==='wing'||style==='launch'||style==='sprint') && sin(this.duration*3.9)<-.42
    this.effort=damp(this.effort,glide?.14:Math.min(1.75,drive+.3*Math.abs(this.turn)),8,dt)
    this.phase=(this.phase+dt*tau*t.frequency*(.22+.75*this.effort)*(1-.78*this.sleep))%tau
    const scull=style==='hover'?6.8:style==='hum'?(sin(this.time*6)>.35?5.5:1.6):1.25+.4*t.pace
    this.finPhase=(this.finPhase+dt*tau*scull*(1-.83*this.sleep))%tau
    if(this.gesture){
      this.gestureAge+=dt
      if(this.gestureAge>=this.gestureLength||this.evacuating||this.sleep>.2)this.gesture=undefined
    }
    const flare=this.gesture==='flare'||this.gesture==='flash'||(style==='display'||style==='wing'||style==='launch'||style==='inspect') && (this.rest>0||glide)
    this.spread=damp(this.spread,(flare?1:.34+.2*Math.abs(this.turn))*(1-this.sleep),6,dt)
    this.orient(dt)
  }
}

// The two crab forts leave a slim diagonal exit between the stacked
// slabs and the front glass. It falls between the regular roadmap samples.
export const gaps=[-31,31,-37,37,-41,41,-27,27].flatMap(x=>[-1.02,-3.15,-4,-4.62,-5.73].flatMap(y=>
  [1.61,3.7,5.6,6.36,7].map(z=>new Vector3(x,y,z))))

export class FishSchool {
  readonly drill?:IceDrill
  readonly fish:Fish[]
  readonly water:SwimSpace
  private students:Navigation
  private staff:Navigation
  constructor(water:SwimSpace,save?:Save,seed=729,airborne:readonly Airborne[]=[]){
    this.water=water
    if(water.outfall)this.drill=new IceDrill(this,water.outfall)
    this.students=new Navigation(water,.53,[],gaps)
    this.staff=new Navigation(water,.7,[],gaps)
    this.fish=fishTypes.map(t=>new Fish(t,water,randomSource(seed+7919*t.index),save?.[t.index],airborne))
  }
  private routes=new Map<number,Navigation>()
  direct(f:Fish,goal:Vector3,pace:number,face=0){
    const space=this.water
    const r=f.radius
    if(space.obstacle(goal,r+.055))return false
    let path:Vector3[]|undefined
    if(space.clear(f.position,goal,r))path=[goal.clone()]
    else{
      // Share roadmap caches by clearance. A smaller fish that has been
      // exploring a narrow gap needs a route starting at its own radius.
      const base=r>.54?this.staff:this.students
      const radius=Math.ceil(r*20)/20
      let map=base
      if(space.obstacle(f.position,base.radius+.06)||space.obstacle(goal,base.radius+.06)){
        map=this.routes.get(radius)??new Navigation(space,radius,[],gaps)
        this.routes.set(radius,map)
      }
      path=map.plan(f.position,goal)?.slice(1)
    }
    if(!path?.length)return false
    f.course={goal:goal.clone(),path,pace,face,ready:false}
    f.route.length=0
    f.avoid.setScalar(0)
    return true
  }

  update(dt:number,night:boolean,hour=0){
    if(dt<=0)return
    this.drill?.update(dt)
    const steps=Math.ceil(dt*30)
    for(let i=0;i<steps;i++)for(const f of this.fish){
      const late=f.type.adult && hour>=18 && hour<(f.type.style==='inspect'?22:21)
      f.step(dt/steps,night && !late,this.water,f.type.adult?this.staff:this.students,this.fish)
    }
  }
  snapshot():Save{
    return this.fish.map(({position,outing,pipeExit,yaw,pitch})=>{
      const p=outing??pipeExit??position
      return [p.x,p.y,p.z,outing?0:yaw,outing?0:pitch]
    })
  }
}
