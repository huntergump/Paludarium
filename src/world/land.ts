import { MathUtils, Vector3, Quaternion } from 'three'
import { Bough, type BranchFrame } from './bough.ts'
import type { Limb } from './habitat.ts'
import type { Route } from './scramble.ts'
import type { ContactField } from './contactField.ts'
import { Traverse } from './traverse.ts'
import { trailIds, type TrailId, type Trails } from './trails.ts'

// Locations use arc length on a named limb, independent of frame rate,
// mesh density and the number of animals using the network.
export type PathId=TrailId|`slate-${string}`|`drift-${number}`
export type Foothold={trail:PathId,at:number}
export type Perch=Foothold & {name:string}
export type ClimbingLimits={minRadius:number,maxSlope:number,rock?:boolean} // dm, radians
type Leg={trail:PathId,from:number,to:number}
type Journey={legs:Leg[],length:number}

export const refuge:Perch={trail:'loft',name:'Star blanket',at:15.8}
export const perches:Perch[]=[
  {trail:'cove',name:'Falls tip',at:1.55},
  {trail:'cove',name:'Low fork',at:4.42},
  {trail:'cove',name:'Fern bend',at:8.57},
  {trail:'cove',name:'High crook',at:11.84},
  {trail:'sunset',name:'West bank',at:5.3},
  {trail:'grove',name:'Fallen tree',at:.52},
  {trail:'orchid',name:'Orchid top',at:17.1},
  {trail:'grove',name:'Vine dip',at:10.2},
  {trail:'banyan',name:'Banyan',at:6.5},
  {trail:'falls',name:'Falls crown',at:3.2},
  {trail:'spray',name:'Spray arch',at:4.7},
  {trail:'fig',name:'Fig crown',at:17.4},
  {trail:'fig',name:'Fig elbow',at:7.8},
  {trail:'east',name:'Sun patch',at:6.7},
  {trail:'east',name:'East fork',at:15.3},
  {trail:'arches',name:'Twin arches',at:10.7},
  {trail:'lantern',name:'Lantern top',at:19.1},
  {trail:'moss',name:'Moss hook',at:4.3},
  {trail:'sunrise',name:'East bank',at:7.3},
  {trail:'westRoot',name:'West shelf',at:4.36},
  {trail:'eastRoot',name:'East shelf',at:1.57},
  refuge,
]

export class LandMap {
  readonly limbs=new Map<PathId,Bough|Traverse>()
  readonly perches=[...perches]
  readonly field?:ContactField
  private junctions=new Map<PathId,Map<number,Foothold[]>>()
  constructor(trails:Trails,routes:Route[]=[],field?:ContactField){
    if(routes.length && !field)throw new Error('Stone routes need a surface contact field')
    this.field=field
    const forks=new Map<string,Foothold[]>()
    for(const trail of trailIds){
      const wood=trails[trail]
      const b=new Bough(wood)
      this.limbs.set(trail,b)
      for(const at of [0,b.length]){
        // Catmull-Rom evaluation can round the final knot by a few ulps.
        const key=(at?wood.points.at(-1)!:wood.points[0]).toArray().map(n=>Math.round(n*1e6)).join(',')
        if(!forks.has(key))forks.set(key,[])
        forks.get(key)!.push({trail,at})
      }
    }
    for(const fork of forks.values()){
      const axis=new Vector3()
      for(const {trail,at} of fork){
        const b=this.limbs.get(trail)! as Bough
        axis.add(at?b.end:b.start)
      }
      this.connect(fork)
      axis.normalize()
      for(const {trail,at} of fork){
        const b=this.limbs.get(trail)! as Bough
        const tangent=at?b.end:b.start
        tangent.copy(axis)
      }
    }
    // Interior exits have their own distance along the parent branch.
    // Several entrances can also converge on one named rock.
    const rockForks=new Map<string,Foothold[]>()
    for(const route of routes){
      const {start,end}=route
      const entry=typeof start==='string'?start:start.trail+'-'+Math.round(start.at*100)
      const trail:PathId=`slate-${(entry+'-'+end).replaceAll(' ','-').toLowerCase()}`
      const path=new Traverse(route,typeof start==='string'?undefined:this.limbs.get(start.trail) as Bough,field!)
      this.limbs.set(trail,path)
      const add=(name:string,p:Foothold)=>{
        if(!rockForks.has(name))rockForks.set(name,[])
        rockForks.get(name)!.push(p)
      }
      const source={trail,at:path.reversed?path.length:0}
      if(typeof start==='string')add(start,source)
      else{
        const b=this.limbs.get(start.trail)!
        const others=start.at===0 || start.at===b.length ? this.neighbors(start.trail,start.at>0):[]
        this.connect([start,...others,source])
      }
      add(end,{trail,at:path.reversed?0:path.length})
    }
    for(const [name,sites] of rockForks){
      this.connect(sites)
      this.perches.push({name,...sites[0]})
    }
  }

  // Fallen limbs end at the water. Enter at the actual ring on the
  // parent, so moving onto one uses the same grip and gait as every fork.
  attachDriftwood(id:number,entry:Foothold,wood:Limb):Foothold{
    const trail:PathId=`drift-${id}`
    let b=this.limbs.get(trail)
    if(!b){
      b=new Bough(wood)
      const axis=new Quaternion()
      this.limbs.get(entry.trail)!.frame(entry.at,new Vector3(),axis)
      b.start.set(1,0,0).applyQuaternion(axis)
      this.limbs.set(trail,b)
      this.connect([entry,{trail,at:0}])
    }
    return {trail,at:b.length}
  }

  private connect(fork:Foothold[]){
    for(const site of fork){
      if(!this.junctions.has(site.trail))this.junctions.set(site.trail,new Map())
      const links=this.junctions.get(site.trail)!
      if(!links.has(site.at))links.set(site.at,[])
      const adjacent=links.get(site.at)!
      for(const other of fork){
        if(other.trail!==site.trail && !adjacent.some(e=>e.trail===other.trail && e.at===other.at))adjacent.push(other)
      }
    }
  }
  neighbors(trail:PathId,end:boolean){
    return this.junctions.get(trail)?.get(end?this.limbs.get(trail)!.length:0)??[]
  }

  point(site:Foothold,out:Vector3){
    this.limbs.get(site.trail)!.frame(site.at,out)
    return out
  }

  // Dijkstra over every reachable fork and surface contact. Source and target
  // can be anywhere along their respective limbs, including mid-climb.
  plan(from:Foothold,to:Foothold,limits:ClimbingLimits):Journey|undefined{
    for(const p of [from,to]){
      if(!this.limbs.has(p.trail) || !Number.isFinite(p.at) || p.at<0 || p.at>this.limbs.get(p.trail)!.length)return
    }
    const queue=[{trail:from.trail,at:from.at,length:0,legs:[] as Leg[]}]
    const closed=new Set<string>()
    while(queue.length){
      queue.sort((a,b)=>b.length-a.length)
      const {trail,at,length,legs}=queue.pop()!
      const b=this.limbs.get(trail)!
      const key=trail+':'+at
      if(closed.has(key) || (b instanceof Traverse && limits.rock===false) || b.minRadius<limits.minRadius || b.maxSlope>limits.maxSlope)continue
      closed.add(key)
      if(trail===to.trail){
        // Approach from the other end may still be cheaper.
        if(at===to.at){
          // A destination exactly at a shared ring still has a named
          // limb. Finish on that limb so a saved foothold is unambiguous.
          if(legs.length && legs.at(-1)!.trail!==trail)legs.push({trail,from:at,to:at})
          return {length,legs}
        }
        queue.push({...to,length:length+Math.abs(at-to.at),legs:[...legs,{trail,from:at,to:to.at}]})
      }
      for(const [end,connections] of this.junctions.get(trail)??[]){
        // All other exits at this fork were enqueued together. Entering
        // an unused limb for zero distance would move the planted feet.
        if(legs.length && at===end)continue
        for(const next of connections){
          if(closed.has(next.trail+':'+next.at))continue
          queue.push({...next,length:length+Math.abs(end-at),legs:[...legs,{trail,from:at,to:end}]})
        }
      }
    }
  }
}

// Each animal carries its own itinerary and pose. Nothing about the
// resident's skeleton, appetite or behaviour belongs in the shared map.
export class Climber implements BranchFrame {
  readonly map:LandMap
  readonly limits:ClimbingLimits
  trail:PathId
  at:number
  remaining=0
  private legs:Leg[]=[]
  private previous?:Leg
  private up=new Vector3()
  private normal=new Vector3()
  private shift=new Vector3()
  private aim=new Quaternion()
  constructor(map:LandMap,limits:ClimbingLimits,home:Foothold){
    this.map=map
    this.limits=limits
    this.trail=home.trail
    this.at=home.at
  }

  get moving(){return this.legs.length>0}
  get gap(){return this.moving?this.legs[0].to-this.at:0}
  stop(){
    this.legs=[]
    this.remaining=0
  }
  restore(where:Foothold){
    this.stop()
    this.previous=undefined
    this.trail=this.map.limbs.has(where.trail)?where.trail:'cove'
    this.at=MathUtils.clamp(where.at,0,this.map.limbs.get(this.trail)!.length)
  }
  go(where:Foothold){
    const trip=this.map.plan(this,where,this.limits)
    if(!trip || !trip.length)return false
    this.legs=trip.legs
    this.remaining=trip.length
    return true
  }

  // Rebase planted feet by the returned offset at the shared ring. The
  // next leg can require a turn, so finish the current step at that ring.
  advance(distance:number){
    const leg=this.legs[0]
    if(!leg)return 0
    const gap=this.gap
    if(Math.abs(gap)>distance){
      this.at+=Math.sign(gap)*distance
      this.remaining-=distance
      return 0
    }
    this.at=leg.to
    this.legs.shift()
    if(!this.legs.length){this.remaining=0;return 0}
    this.remaining-=Math.abs(gap)
    const next=this.legs[0]
    this.previous=leg
    this.trail=next.trail
    this.at=next.from
    return this.at-leg.to
  }

  ahead(distance:number,out:Vector3){
    for(const [i,leg] of this.legs.entries()){
      const from=i?leg.from:this.at
      const gap=leg.to-from
      if(distance<=Math.abs(gap)){
        this.map.limbs.get(leg.trail)!.frame(from+Math.sign(gap)*distance,out)
        return out
      }
      distance-=Math.abs(gap)
    }
    const end=this.legs.at(-1)
    if(end)this.map.limbs.get(end.trail)!.frame(end.to,out)
    else this.frame(this.at,out)
    return out
  }

  get onTraverse(){return this.map.limbs.get(this.trail) instanceof Traverse}
  plant(point:Vector3,rotation:Quaternion,r:number,side:number){
    const field=this.map.field
    if(!field || !this.onTraverse)return
    // Mitten feet wrap a limb but straddle the centreline on broad slate.
    // Sample separately under each wrist so a ledge can support one pair
    // while the other pair is still on the climbing root.
    const spread=1-MathUtils.smoothstep(r,0,.155)
    this.up.set(0,1,0).applyQuaternion(rotation)
    const offset=this.shift.set(0,.19,.235*spread*side).applyQuaternion(rotation)
    point.add(offset)
    const gap=field.distance(point,.65,this.normal)
    if(gap>=.65 || this.normal.dot(this.up)<-.05){
      point.sub(offset)
      return
    }
    point.addScaledVector(this.normal,.025-gap)
    rotation.premultiply(this.aim.setFromUnitVectors(this.up,this.normal))
  }

  frame(at:number,center:Vector3,rotation?:Quaternion){
    const limb=this.map.limbs.get(this.trail)!
    // A hand or tail can cross a fork before or after the body does.
    if(!(limb instanceof Traverse) && (at<0 || at>limb.length)){
      const end=at>limb.length
      const options=this.map.neighbors(this.trail,end).filter(p=>!!p.at!==end && !(this.map.limbs.get(p.trail) instanceof Traverse))
      const other=options.find(p=>p.trail===this.legs[1]?.trail)
        ??options.find(p=>p.trail===this.previous?.trail)??options[0]
      if(other)return this.map.limbs.get(other.trail)!.frame(other.at+at-(end?limb.length:0),center,rotation)
    }
    return limb.frame(at,center,rotation)
  }
}
