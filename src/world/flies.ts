import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import type { Habitat } from './habitat.ts'
import type { Rest } from './shore.ts'
import { Speech } from './speech.ts'
import { FlightSurfaces, samplePerch, type Perch } from './perches.ts'

const up=new Vector3(0,1,0)
const clamp=MathUtils.clamp
const basis=new Matrix4(),right=new Vector3(),forward=new Vector3()
function orient(rotation:Quaternion,heading:Vector3,normal:Vector3){
  right.crossVectors(normal,heading)
  if(right.lengthSq()<1e-7)right.set(Math.abs(normal.x)<.9?1:0,0,Math.abs(normal.x)<.9?0:1).cross(normal)
  right.normalize()
  forward.crossVectors(right,normal)
  rotation.setFromRotationMatrix(basis.makeBasis(right,normal,forward))
}

export class Fly {
  id:number
  readonly speech=new Speech()
  readonly position=new Vector3()
  readonly rotation=new Quaternion()
  readonly home:number
  readonly size:number
  readonly wingHz:number
  perch?:Perch
  readonly heading=new Vector3(0,0,1)
  readonly start=new Vector3()
  readonly control=new Vector3()
  readonly target=new Vector3()
  elapsed=0
  duration=0
  untilLanding=0
  rest=0
  absent=0
  hover=0
  carried=false
  get alive(){return this.absent<=0}
  get flying(){return this.alive && !this.perch}

  constructor(id:number,home:number,random:()=>number){
    this.id=id
    this.home=home
    this.size=.83+random()*.28
    this.wingHz=176+random()*55
  }
}

// These insects have no character data. Each slot can supply a fresh
// prey item after a quiet interval, with a new identity on each return.
export class FlyPopulation {
  readonly flies:Fly[]=[]
  private targets:Vector3[]
  private banks:Rest[]
  private random:()=>number
  private surfaces:FlightSurfaces
  private serial=0
  private night=false
  private time=0
  private next=new Vector3()
  private aim=new Quaternion()

  constructor(layout:Habitat,surfaces:FlightSurfaces,random=Math.random,banks:Rest[]=[],lastId=0){
    this.serial=lastId
    this.banks=banks
    this.surfaces=surfaces
    this.random=random
    this.targets=[
      ...layout.rocks.map(r=>r.center.clone().addScaledVector(up,r.radii.y*.68)),
      ...layout.limbs.flatMap(l=>l.points.filter((_,i)=>i%6===0)),
      ...layout.plants.filter(p=>p.kind!=='grass').map(p=>p.p),
    ].filter(p=>p.y>.23 && p.y<14 && p.z> -5.8 && p.z<5.5)
    // A second fly visits each low crossing. The three damp patches
    // stay productive even while a previous catch is replenishing.
    const crossings=[-33,1,34]
    for(const x of [-48,-34,-22,-14,-9,-5,-1,3,7,11,18,29,35,51,...crossings]){
      const fly=new Fly(++this.serial,x,random)
      this.spawn(fly)
      this.flies.push(fly)
    }
  }

  private spawn(f:Fly){
    const r=this.random
    f.speech.clear()
    f.position.set(f.home+2*r()-1,.6+r()*6,5.2+r()*1.4)
    f.untilLanding=1+r()*9
    f.duration=0
    f.carried=false
    f.absent=0
    f.perch=undefined
    this.dart(f)
  }

  nearest(point:Vector3,range:number){
    let found:Fly|undefined
    for(const f of this.flies){
      if(!f.alive)continue
      const d=f.position.distanceTo(point)
      if(d<=range){range=d;found=f}
    }
    return found
  }

  consume(id:number,mouth:Vector3,reach:number){
    const fly=this.flies.find(f=>f.id===id && f.alive)
    if(!fly || !(mouth.distanceTo(fly.position)<=reach))return false
    fly.absent=60+120*this.random()
    fly.speech.clear()
    fly.perch=undefined
    return true
  }

  // A bloom can tempt a hovering fly. Keep normal flight, contact and
  // escape rules, and leave landed insects and active approaches alone.
  entice(f:Fly,blossom:Vector3){
    if(!f.flying || f.carried || f.speech.text || f.elapsed<f.duration ||
      this.surfaces.cast(f.position,blossom,this.time))return false
    f.start.copy(f.position)
    f.target.copy(blossom)
    f.control.lerpVectors(f.start,f.target,.5)
    f.duration=Math.max(.18,f.start.distanceTo(blossom)/4.4)
    f.elapsed=0
    f.hover=.94
    return true
  }

  private dart(f:Fly,takeoff?:Vector3){
    const r=this.random, p=f.position
    f.start.copy(p)
    const goal=f.target
    f.hover=.055
    if(takeoff){
      // Prefer an escape along the surface normal. In dense fronds also
      // try the arrival corridor and several outward launch angles.
      let clear=false
      for(let i=0;i<10;i++){
        if(i===0)goal.copy(takeoff)
        else if(i===1)goal.copy(f.heading).negate()
        else goal.set(r()-.5,r()-.4,r()-.39).normalize()
        if(goal.dot(takeoff)<.08)continue
        goal.multiplyScalar(.48+r()*.68).add(p).clamp(minFlight,maxFlight)
        if(goal.distanceTo(p)>.22 && !this.surfaces.cast(p,goal,this.time)){
          clear=true
          break
        }
      }
      if(!clear)return false
    }else if(f.untilLanding<=0){
      // Aim through a nearby leaf, stone or branch. The first surface
      // encountered on the way in becomes the actual landing point.
      const near=this.targets.filter(v=>Math.abs(v.x-p.x)<7 && Math.abs(v.x-f.home)<11)
      const dest=near[Math.floor(r()*near.length)]
      if(dest)goal.copy(dest)
      else goal.set(f.home,1,-4)
      goal.y-=.33
      goal.z-=.45
    }else if(r()<(this.night?.34:.18)){
      // Visit damp banks and open water independently of any predators.
      const near=this.banks.filter(b=>Math.abs(b.point.x-f.home)<7)
      const bank=near[Math.floor(r()*near.length)]
      if(bank && r()<.5){
        goal.lerpVectors(bank.point,bank.entry,.25+r()*.28)
        goal.y=bank.point.y+.15+r()*.6
        goal.x+=r()*1.6-.8
      }else goal.set(f.home+(r()-.5)*6,.17+r()*1.19,2+r()*4)
      f.hover=.68+r()*1.03
    }else{
      const hop=.33+2.67*r()**1.5
      goal.set(p.x+(r()-.5)*hop*2+(f.home-p.x)*.095,
        p.y+(r()-.5)*hop*1.44+(.5-r()*.69),
        p.z+(r()-.5)*hop*1.42+(3-p.z)*.16)
    }
    goal.clamp(minFlight,maxFlight)
    const length=p.distanceTo(goal)
    // A bowed dart, with rapid acceleration and a short hover between turns.
    f.control.lerpVectors(p,goal,.5)
    if(!takeoff){
      const bow=Math.min(.76,length*.46)
      f.control.x+=(r()-.5)*bow*2
      f.control.y+=(r()-.22)*bow
      f.control.z+=(r()-.5)*bow
      f.control.clamp(minFlight,maxFlight)
    }
    f.duration=Math.max(.13,length/(3.6+4.2*r()))
    f.elapsed=0
    return true
  }

  private step(f:Fly,dt:number,rain:number,night:boolean){
    if(!f.alive){
      f.absent-=dt
      if(f.absent<=0){f.id=++this.serial;this.spawn(f)}
      return
    }
    if(f.perch){
      samplePerch(f.perch,this.time)
      f.position.copy(f.perch.point).addScaledVector(f.perch.normal,.019*f.size)
      orient(f.rotation,f.heading,f.perch.normal)
      f.rest-=dt
      if(f.rest>0 || f.speech.text)return
      f.untilLanding=(3+this.random()*9)*(1-rain*.63)*(night?.51:1)
      if(!this.dart(f,f.perch.normal)){
        f.rest=.45+this.random()
        return
      }
      f.perch=undefined
    }
    f.untilLanding-=dt
    f.elapsed+=dt
    const u=Math.min(1,f.elapsed/f.duration)
    const t=u*u*(3-2*u)
    this.next.copy(f.start).multiplyScalar((1-t)**2)
      .addScaledVector(f.control,2*t*(1-t)).addScaledVector(f.target,t*t)
    const contact=this.surfaces.cast(f.position,this.next,this.time)
    if(contact && contact.point.y>.12){
      f.perch=contact
      f.position.copy(contact.point).addScaledVector(contact.normal,.019*f.size)
      orient(f.rotation,f.heading,contact.normal)
      f.rest=(2.8+this.random()**1.4*11)*(1+rain*1.3)*(night?2.1:1)
      return
    }
    if(this.next.distanceToSquared(f.position)>1e-10){
      f.heading.subVectors(this.next,f.position).normalize()
      orient(this.aim,f.heading,up)
      f.rotation.slerp(this.aim,1-Math.exp(-dt*28))
      f.position.copy(this.next)
    }
    // Finish the escape dart, then hover for the punchline.
    if(u===1 && f.elapsed>f.duration+f.hover && !f.speech.text)this.dart(f)
  }

  update(dt:number,rain:number,night:boolean){
    this.night=night
    for(const fly of this.flies)fly.speech.update(dt)
    // Cap the distance between contact tests on slower frames.
    const n=Math.ceil(dt*60)
    for(let i=0;i<n;i++){
      this.time+=dt/n
      for(const fly of this.flies)this.step(fly,dt/n,clamp(rain,0,1),night)
    }
  }
}

const minFlight=new Vector3(-56,.15,-6.5)
const maxFlight=new Vector3(56,16.5,7.3)
