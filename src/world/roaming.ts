import { MathUtils, Quaternion, Vector3 } from 'three'
import { Navigation } from './navigation.ts'
import type { Place } from './places.ts'
import type { Sight } from './sight.ts'

export type Body = {radius:number,speed:number,turnRate:number}
type Neighbour = {position:Vector3,radius:number}
const forward=new Vector3(0,0,1)

// Motion and choices are independent of the marker meshes. Distances are
// decimetres, speeds per second and turn rates in radians per second.
export class Swimmer {
  readonly position:Vector3
  readonly heading=new Quaternion()
  readonly body:Body
  readonly navigator:Navigation
  readonly places:Place[]
  readonly visits=new Map<string,number>()
  private random:()=>number
  private rest=0
  private stall=0
  private speed=0
  private index=1
  private previous=''
  private targetRotation=new Quaternion()
  private vector=new Vector3()
  destination?:Place
  route:Vector3[]=[]
  hiding=false
  recoveries=0

  constructor(start:Vector3,nav:Navigation,sites:Place[],body:Body,random=Math.random){
    if(body.radius!==nav.radius || nav.space.obstacle(start,body.radius))throw new Error('Invalid starting clearance')
    this.position=start.clone()
    this.body=body
    this.navigator=nav
    this.places=sites.filter(site=>site.medium==='water')
    this.random=random
  }

  get radius(){return this.body.radius}
  get moving(){return this.index<this.route.length}
  get next(){return this.index}

  goTo(place:Place,avoid?:Neighbour){
    if(place.medium!=='water')return false
    const path=this.navigator.plan(this.position,place.position,avoid)
    if(!path)return false
    this.route=path
    this.destination=place
    this.index=1
    this.rest=this.stall=0
    this.hiding=false
    return true
  }

  // Choose shelter from the observer's current eye, not from the camera.
  // Visibility is checked again on arrival because that eye may move.
  seekCover(other:Neighbour,sight:Sight){
    const options=this.places.filter(p=>p.position.distanceTo(this.position)>1.25)
    options.sort((a,b)=>a.position.distanceTo(this.position)-b.position.distanceTo(this.position))
    for(const site of options){
      if(!sight.hidden(other.position,site.position,this.radius))continue
      if(this.goTo(site,other)){
        this.hiding=true
        return true
      }
    }
    return false
  }

  private choose(other:Neighbour,sight:Sight,night:boolean){
    if(this.random()<(night?.56:.28) && this.seekCover(other,sight))return
    const choices=this.places.filter(p=>p.id!==this.destination?.id && p.id!==this.previous)
      .map(site=>{
        const d=this.position.distanceTo(site.position)
        const preference=night && (site.kind==='cave'||site.kind==='wood')?2:1
        return {site,score:this.random()*preference/(1+d*.068+(this.visits.get(site.id)??0)*.12)}
      }).sort((a,b)=>b.score-a.score)
    for(const {site} of choices.slice(0,4)){
      // Open patches have room to wander. Keep tight passage entrances
      // precise and fall back to the known approach if the offset is blocked.
      if(site.kind==='open' || site.kind==='plants' || site.kind==='sand'){
        const span=site.kind==='open'?3:.85
        const p=site.position.clone()
        p.x+=(this.random()*2-1)*span
        p.z+=(this.random()*2-1)*span*.65
        p.y+=(this.random()-.5)*1.4
        if(this.goTo({...site,position:p},other))return
      }
      if(this.goTo(site,other))return
    }
    this.rest=.4+this.random()
  }

  update(dt:number,other:Neighbour,sight:Sight,night=false){
    if(dt<=0)return
    if(!this.moving){
      this.rest-=dt
      if(this.rest<=0)this.choose(other,sight,night)
      return
    }
    const p=this.route[this.index]
    const direction=this.vector.subVectors(p,this.position)
    const distance=direction.length()
    this.targetRotation.setFromUnitVectors(forward,direction.normalize())
    this.heading.rotateTowards(this.targetRotation,dt*this.body.turnRate)
    // Brake before tight corners. Pivot in place until the next swept
    // segment is aligned, so a slow turn cannot cut through a rock.
    const aligned=this.heading.angleTo(this.targetRotation)<.012
    const cruising=this.body.speed*(night?.74:1)
    this.speed=MathUtils.damp(this.speed,Math.min(cruising,Math.sqrt(8*distance)),6,dt)
    const step=aligned?Math.min(distance,dt*this.speed):0
    const next=direction.multiplyScalar(step).add(this.position)
    const clear=next.distanceTo(other.position)>this.radius+other.radius+.02
    if(!aligned){
      this.speed=0
      return
    }
    if(!clear || !this.navigator.space.clear(this.position,next,this.radius)){
      this.stall+=dt
      if(this.stall>.55){
        this.recoveries++
        this.stall=0
        const goal=this.destination
        const hidden=this.hiding
        if(goal && this.goTo(goal,other))this.hiding=hidden
        else {
          this.route=[]
          this.rest=this.random()*.5
          this.speed=0
        }
      }
      return
    }
    this.stall=0
    this.position.copy(next)
    if(step>=distance){
      this.index++
      if(!this.moving && this.destination){
        this.speed=0
        const key=this.destination.id
        this.visits.set(key,(this.visits.get(key)??0)+1)
        const concealed=this.hiding && sight.hidden(other.position,this.position,this.radius)
        this.rest=(concealed?2.4:.72)+this.random()*(night?3.1:1.7)
        this.previous=key
      }
    }
  }
}
