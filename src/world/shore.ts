import { CurvePath, LineCurve3, QuadraticBezierCurve3, Vector3 } from 'three'
import { bed, mudHoles, type Habitat } from './habitat.ts'
import { Navigation } from './navigation.ts'
import type { FlightSurfaces } from './perches.ts'
import type { SwimSpace } from './swim.ts'

export type Rest = {
  site:'shelf'|'pool'|'mud'
  point:Vector3
  // A surface entry point and the safe underwater end of its dive.
  entry:Vector3
  node:Vector3
}
const radius=.84
// About 13 cm from snout to rump. Keep the swim planner's safety margin.
export const frogScale=.75
const surface=-.313*frogScale
const depth=-2.15
const footprint=[[0,.59],[0,-.59],[.56,0],[-.56,0],[.45,-.42],[-.45,-.42]]

export function leap(out:Vector3,land:Vector3,water:Vector3,t:number){
  out.lerpVectors(land,water,t)
  out.y+=Math.sin(Math.PI*t)*(1.06+.42*land.y)
  return out
}

// Resting places must have both room for a body and a way back to open water.
// Only the short vertical transitions can cross the swim planner's ceiling or bed.
export class Shore {
  readonly banks:Rest[]=[]
  readonly holes:Rest[]=[]
  readonly surfaces:FlightSurfaces
  private nav:Navigation
  get space(){return this.nav.space}

  constructor(layout:Habitat,space:SwimSpace,surfaces:FlightSurfaces){
    this.surfaces=surfaces
    this.nav=new Navigation(space,radius,[])
    for(const [x,z] of mudHoles){
      const y=bed(x,z)
      const entry=this.water(x,z)
      if(!entry || !this.column(x,z,y-.3))continue
      this.holes.push({site:'mud',point:new Vector3(x,y-.275,z),entry:entry.point,node:new Vector3(x,y+2.1,z)})
    }
    // Sample the crowns and shoulders of low stones and broad fallen limbs.
    for(const {center:p,radii:r} of layout.rocks){
      if(p.y+r.y<0 || p.y+.7*r.y>2.5)continue
      for(const dx of [0,-.32,.32,-.53,.53])for(const dz of [.52,.33,0,-.33])
        this.landing(p.x+dx*r.x,p.z+dz*r.z)
    }
    for(const {points,radii} of layout.limbs)points.forEach((p,i)=>{
      if(radii[i]>.52 && Math.abs(p.y)<2.4)this.landing(p.x,p.z)
    })
  }

  private column(x:number,z:number,bottom:number){
    const p=new Vector3(x,0,z)
    for(p.y=.22;p.y>bottom-.15;p.y-=.14)if(this.nav.space.solid(p,radius+.08))return false
    return true
  }

  water(x:number,z:number):Rest|undefined{
    if(Math.abs(x)>49 || z< -6 || z>6.9 || !this.column(x,z,depth))return
    const point=new Vector3(x,surface,z), node=new Vector3(x,depth,z)
    if(!this.nav.space.obstacle(node,radius+.07))return {site:'pool',point,entry:point,node}
  }

  // A surface stroke crosses the waterline, so check the whole body
  // against solids without applying the submerged navigation ceiling.
  paddle(from:Vector3,x:number,z:number){
    const to=this.water(x,z)
    if(!to)return
    const p=new Vector3()
    const steps=Math.ceil(from.distanceTo(to.point)/.18)
    for(let i=0;i<steps;i++){
      if(this.space.solid(p.lerpVectors(from,to.point,(i+.5)/steps),radius+.09))return
    }
    if(this.refuge(to.node))return to
  }

  private landing(x:number,z:number){
    if(Math.abs(x)>49 || z< -6.3 || z>5.4 ||
      this.banks.some(b=>Math.hypot(b.point.x-x,b.point.z-z)<.72))return
    const sample=(x:number,z:number)=>this.surfaces.cast(new Vector3(x,3.6,z),new Vector3(x,.005,z),0,true)
    const center=sample(x,z)
    if(!center || center.normal.y<.8 || center.point.y>2.4)return
    for(const [dx,dz] of footprint){
      const side=sample(x+dx,z+dz)
      if(!side || Math.abs(side.point.y-center.point.y)>.24 || side.normal.y<.6)return
    }
    const point=center.point.clone()
    point.y+=.374*frogScale
    // Avoid settling inside a plant or behind a solid wall of leaves.
    if(this.surfaces.cast(point,new Vector3(x,point.y+.53,z),0))return
    let open=0
    for(const dx of [-.43,0,.43])for(const dy of [0,.32]){
      if(!this.surfaces.cast(new Vector3(x+dx,point.y+dy,z+.12),new Vector3(x+dx,point.y+dy+.35,8),0))open++
    }
    if(open<4)return
    for(const d of [2.1,2.85,3.6,4.45,5.25])for(const a of [0,-.64,.64,-1.19,1.19,-1.8,1.8]){
      const pool=this.water(x+Math.sin(a)*d,z+Math.cos(a)*d)
      if(!pool || !this.clearLeap(point,pool.point) || !this.refuge(pool.node))continue
      this.banks.push({site:'shelf',point,entry:pool.point,node:pool.node})
      return
    }
  }

  private clearLeap(land:Vector3,water:Vector3){
    const a=new Vector3(),b=new Vector3()
    for(const [dx,dy] of [[0,0],[0,-.35*frogScale],[.5,0],[-.5,0]]){
      a.copy(land)
      a.x+=dx
      a.y+=dy
      for(let i=1;i<=10;i++){
        leap(b,land,water,i/10)
        b.x+=dx
        b.y+=dy
        if(this.surfaces.cast(a,b,0,true))return false
        a.copy(b)
      }
    }
    return true
  }

  route(start:Vector3,end:Vector3){
    return this.nav.plan(start,end)
  }

  // Cut the corner only where the whole frog fits. Travel the checked
  // chords by distance, keeping the original waypoint in tight passages.
  swimTrack(path:Vector3[]){
    const track=new CurvePath<Vector3>()
    let last=path[0]
    function line(p:Vector3){
      if(last.distanceToSquared(p)>1e-12)track.add(new LineCurve3(last,p))
      last=p
    }
    for(let i=1;i<path.length-1;i++){
      const a=path[i-1],b=path[i],c=path[i+1]
      const span=Math.min(1.45,.35*a.distanceTo(b),.35*c.distanceTo(b))
      const inset=(p:Vector3)=>p.clone().sub(b).setLength(span).add(b)
      const bend=new QuadraticBezierCurve3(inset(a),b,inset(c)).getPoints(6)
      if(bend.every((p,j)=>!j || this.space.clear(bend[j-1],p,radius)))bend.forEach(line)
      else line(b)
    }
    line(path.at(-1)!)
    return track
  }

  refuge(from:Vector3){
    const choices=this.holes.slice().sort((a,b)=>from.distanceToSquared(a.node)-from.distanceToSquared(b.node))
    for(const hole of choices){
      const path=this.route(from,hole.node)
      if(path)return {to:hole,path}
    }
  }
}
