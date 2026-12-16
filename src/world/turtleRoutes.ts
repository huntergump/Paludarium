import { MathUtils, Quaternion, Vector3 } from 'three'
import type { CrabPaths, Station } from './crabPaths.ts'
import type { SwimSpace } from './swim.ts'
import { Navigation } from './navigation.ts'
import { exits } from './fashionData.ts'
import { at } from './drainData.ts'

// The six roots are the boundary between terrestrial routes and free swimming.
// The offset carries a shell over the lip of the root and into clear water.
export function launch(site:Station,point:Vector3,time=0){
  const outer=site.edge>16
  const bottom=MathUtils.smoothstep(site.t,.72,1)
  const k=MathUtils.smoothstep(site.t,outer?.09:.145,outer?.24:.32)*(1-bottom)
  // Meet the seabed route at the same height and depth in both directions.
  point.y+=.15+.13*k+bottom*(.32+.1*Math.sin(time*2.1))
  point.z+=(outer?.98:1.19)*k+.32*bottom
  return point
}

type Dock={site:Station,point:Vector3}
export type Voyage={start:Station,end:Station,course:Vector3[],underway:boolean}

export class TurtleRoutes {
  readonly nav:Navigation
  readonly docks:Dock[]
  private paths:CrabPaths
  constructor(paths:CrabPaths,space:SwimSpace){
    this.paths=paths
    this.nav=new Navigation(space,.42,[])
    this.docks=exits.map(edge=>{
      const site=at(edge,edge>16?.24:.32)
      return {site,point:launch(site,paths.point(site))}
    })
  }
  nearest(site:Station){
    return this.nearestPoint(this.paths.point(site))
  }
  nearestPoint(p:Vector3){
    return this.docks.reduce((best,d)=>d.point.distanceToSquared(p)<best.point.distanceToSquared(p)?d:best)
  }
  // Try a deeper waypoint in the open pool. The route planner sweeps
  // each segment against rock, wood, bed and the boundaries of the water.
  cruise(from:Station,to:Station,index:number,here?:Vector3,via?:Vector3):Voyage|undefined{
    const a=this.nearest(from),b=this.nearest(to)
    if(!here && !via && a===b)return
    const start=here??a.point
    let course:Vector3[]|null=null
    if(via || !here && start.distanceTo(b.point)>6){
      const x=(start.x+b.point.x)*.5
      const p=via??new Vector3(x,-2.6-index*.76,5.35+index*.49)
      for(const z of [p.z,7.24]){
        const mid=new Vector3(p.x,p.y,z)
        const first=this.nav.plan(start,mid)
        if(!first)continue
        const last=this.nav.plan(mid,b.point)
        if(last){course=first.concat(last.slice(1));break}
      }
    }
    course??=this.nav.plan(start,b.point)
    if(!course)return
    return {start:{...a.site},end:{...b.site},course:course.slice(1),underway:!!here}
  }
}

const up=new Vector3(0,1,0),side=new Vector3(0,0,1)
const delta=new Vector3(),target=new Quaternion(),pitch=new Quaternion()

// Sweep the front paddles together, then coast between power strokes.
export function stroke(position:Vector3,facing:Quaternion,course:Vector3[],phase:number,pace:number,dt:number){
  const point=course[0]
  delta.subVectors(point,position)
  const length=delta.length()
  const yaw=Math.atan2(-delta.z,delta.x)
  const incline=Math.atan2(delta.y,Math.hypot(delta.x,delta.z))
  target.setFromAxisAngle(up,yaw).multiply(pitch.setFromAxisAngle(side,incline*.82))
  facing.rotateTowards(target,dt*5.5)
  const distance=Math.min(length,dt*pace*(1+.29*Math.sin(phase))*
    MathUtils.clamp(1-facing.angleTo(target)*.38,.18,1))
  if(distance>=length){position.copy(point);course.shift()}
  else position.addScaledVector(delta,distance/length)
  return distance
}
