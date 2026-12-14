import { MathUtils, Quaternion, Vector3 } from 'three'
import type { CrabPaths, Leg, Station } from './crabPaths.ts'
import { bed } from './habitat.ts'
import { beaches, floor } from './fashionData.ts'
import { pipe } from './shrimp.ts'
import { Speech } from './speech.ts'

const up=new Vector3(0,1,0),side=new Vector3(),turn=new Quaternion(),surface=new Quaternion()
const mouth=pipe.points.at(-1)!
export const outlet={edge:7,t:.45}

export function footing(paths:CrabPaths,site:Station,offset:number,p:Vector3,q:Quaternion){
  const edge=paths.edges[site.edge]
  paths.point(site,p,q)
  // Keep the two verges distinct on the sand. The roots narrow to one
  // set of footprints, and edge 8 crosses the raised slate bridge.
  const width=edge.lane==='root'?0:Math.min(1,Math.min(site.t,1-site.t)*edge.length*2)
  p.addScaledVector(side.set(0,0,1).applyQuaternion(q),width*offset)
  if(edge.lane==='sand' && site.edge!==8)p.y=bed(p.x,p.z)+.028
  return p
}

export class Walker {
  site:Station
  readonly position=new Vector3()
  readonly facing=new Quaternion()
  readonly paths:CrabPaths
  private offset:number
  private legs:Leg[]=[]
  direction=1
  stride=0
  speed=0
  time=0
  wait=0
  hunger=0
  meals=0
  constructor(paths:CrabPaths,site:Station,offset:number){
    this.paths=paths
    this.site={...site}
    this.offset=offset
    this.pose(0)
  }
  get walking(){return this.legs.length>0}
  get bank(){return beaches.includes(this.site.edge)}
  get sand(){return floor.includes(this.site.edge)}
  stop(){this.legs=[];this.speed=0}
  go(target:Station){
    this.legs=this.paths.route(this.site,target,undefined,-1,true)
  }
  pose(dt:number){
    footing(this.paths,this.site,this.offset,this.position,surface)
    // The local x axis follows the support. Quarter toward the glass at rest.
    const yaw=this.direction>0?0:Math.PI
    surface.multiply(turn.setFromAxisAngle(up,yaw-this.direction*(this.speed?.28:.69)))
    if(dt)this.facing.slerp(surface,1-Math.exp(-dt*10))
    else this.facing.copy(surface)
  }
  walk(dt:number,pace:number){
    this.time+=dt
    this.wait=Math.max(0,this.wait-dt)
    this.speed=0
    const leg=this.legs[0]
    if(leg && !this.wait && pace){
      this.direction=Math.sign(leg.t-leg.from)
      const path=this.paths.edges[leg.edge]
      if(this.site.edge!==leg.edge)this.site={edge:leg.edge,t:leg.from}
      const left=path.length*Math.abs(this.site.t-leg.t)
      const distance=Math.min(left,dt*pace)
      this.stride+=distance
      this.speed=pace
      if(distance===left){
        this.site.t=leg.t
        this.legs.shift()
      }else this.site.t+=this.direction*distance/path.length
    }
    this.pose(dt)
  }
}

export class Snail extends Walker {
  readonly speech=new Speech()
  shell=0
  entry=1
  goal=-1
  retreat=0
  grazing=0
  get alive(){return this.shell>0}
  get status(){
    return this.entry<1?'Leaving the pipe':this.retreat>.4?'Tucked inside':
      this.grazing>0?'Grazing on algae':this.walking?'Finding shelter':'Resting on the sand'
  }
  constructor(paths:CrabPaths){super(paths,outlet,.26)}
  spawn(id:number,site:Station,entry:number,hunger:number,meals=0){
    this.stop()
    this.speech.clear()
    this.shell=id
    this.site={...site}
    this.entry=entry
    this.hunger=hunger
    this.meals=meals
    this.wait=this.retreat=this.grazing=0
    this.goal=-1
    this.pose(0)
    if(entry<1)this.emerge(0)
  }
  // Crawl over the lip, down the outside of the elbow and onto the sand.
  emerge(dt:number){
    const t=this.entry=Math.min(1,this.entry+dt/11)
    const p=this.position
    this.time+=dt
    if(t===1){this.pose(0);return}
    const a=MathUtils.smoothstep(t,0,.17)*Math.PI/2
    const z=mouth.z-.08+.19*Math.sin(a)-.54*MathUtils.smoothstep(t,.18,.52)
    p.set(mouth.x,mouth.y-.145-.22*(1-Math.cos(a)),z)
    p.y=MathUtils.lerp(p.y,bed(p.x,p.z)+.028,MathUtils.smoothstep(t,.18,.52))
    this.facing.setFromAxisAngle(up,-Math.PI/2).multiply(turn.setFromAxisAngle(side.set(0,0,1),-a))
    if(t>.52){
      const end=footing(this.paths,outlet,.26,side.clone(),surface)
      p.lerp(end,(t-.52)/.48)
      p.y=bed(p.x,p.z)+.028
      this.facing.slerp(surface,MathUtils.smoothstep(t,.52,.64))
    }
  }
}
