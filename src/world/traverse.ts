import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import type { Bough } from './bough.ts'
import type { ContactField } from './contactField.ts'
import type { Route } from './scramble.ts'

type Pose={body:Vector3,q:Quaternion,r:number}
type Bearing={body:Vector3,up:Vector3,r:number}

function align(axis:Vector3,normal:Vector3){
  const side=new Vector3().crossVectors(axis,normal).normalize()
  if(side.lengthSq()<.5)side.crossVectors(new Vector3(1,0,0),normal).normalize()
  axis.crossVectors(normal,side)
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(axis,normal,side))
}

// Arc length follows the outside of a rounded shoulder. A chameleon's
// centre travels farther than its toes when it crests a sharp facet.
export class Traverse {
  private steps:Pose[]=[]
  private normal=new Vector3()
  private rotation=new Quaternion()
  length=0
  maxSlope=0
  minRadius=Infinity
  reversed=false
  constructor(route:Route,wood:Bough|undefined,field:ContactField){
    const points:Bearing[]=route.samples.map(([x,y,z,a,b,c,stone])=>{
      const up=new Vector3(a,b,c).normalize()
      return {body:new Vector3(x,y,z).addScaledVector(up,.44),up,r:stone?0:.155}
    })
    const first=points[0],last=points.at(-1)!
    const east=new Vector3(1,0,0)
    let start=align(east.clone(),first.up)
    const end=align(east.clone(),last.up)
    if(wood && typeof route.start!=='string'){
      const body=new Vector3()
      const r=wood.frame(route.start.at,body,start)
      const up=new Vector3(0,1,0).applyQuaternion(start)
      body.addScaledVector(up,r+.44)
      points.unshift({body,up,r})
      this.minRadius=Math.min(r,route.woodRadius??Infinity)
    }
    const arc=[0]
    for(let i=1;i<points.length;i++)arc.push(arc[i-1]+points[i-1].body.distanceTo(points[i].body))
    const length=this.length=arc.at(-1)!
    const count=Math.ceil(length/.085)
    const sample=(d:number)=>{
      if(d<=0)return points[0]
      if(d>=length)return last
      const i=arc.findIndex(a=>a>=d),a=points[i-1],b=points[i]
      const t=(d-arc[i-1])/(arc[i]-arc[i-1])
      return {body:a.body.clone().lerp(b.body,t),up:a.up.clone().lerp(b.up,t).normalize(),r:MathUtils.lerp(a.r,b.r,t)}
    }
    const bearing=(d:number)=>sample(d+.68).body.clone().sub(sample(d-.68).body).normalize()
    const direction=bearing(0).dot(east.clone().applyQuaternion(start))+
      bearing(length).dot(east.clone().applyQuaternion(end))
    this.reversed=direction<0
    const outward=new Vector3()
    for(let i=0;i<=count;i++){
      const d=i*length/count
      const {body,up,r}=sample(d)
      const blend=MathUtils.smoothstep(Math.min(d,length-d),0,.75)
      const before=sample(d-.4),after=sample(d+.4)
      const center=body.clone().lerp(before.body.clone().lerp(after.body,.5),blend*.46)
      const normal=up.clone().lerp(before.up.clone().lerp(after.up,.5),blend*.65).normalize()
      // Correct chords across ridges and keep the belly close to the
      // surface. Do not move either end away from its matching fork.
      const clearance=field.distance(center,.62,outward)
      if(clearance<.62)center.addScaledVector(outward,(.44-clearance)*blend)
      const axis=bearing(d)
      this.maxSlope=Math.max(this.maxSlope,Math.asin(Math.min(1,Math.abs(axis.y))))
      if(!r)this.maxSlope=Math.max(this.maxSlope,Math.acos(MathUtils.clamp(normal.y,0,1)))
      if(this.reversed)axis.negate()
      const q=align(axis,normal)
      const fade=Math.min(1.32,length*.48)
      if(d<fade)q.slerp(start,1-MathUtils.smoothstep(d,0,fade))
      if(length-d<fade)q.slerp(end,1-MathUtils.smoothstep(length-d,0,fade))
      this.steps.push({body:center,q,r})
    }
    // Ease the roll from one facet to the next, then fit the body in both
    // directions of travel. On an inside corner his nose can meet the next
    // face well before his chest does.
    const forward=new Vector3(),left=new Vector3(),right=new Vector3()
    const turn=new Quaternion(),aim=new Vector3()
    for(let pass=0;pass<5;pass++){
      for(let i=1;i<count;i++){
        const a=this.steps[i-1],b=this.steps[i+1],pose=this.steps[i]
        pose.q.slerp(turn.slerpQuaternions(a.q,b.q,.5),.72)
        pose.body.lerp(aim.lerpVectors(a.body,b.body,.5),.6)
        const {q,body}=pose
        forward.set(1,0,0).applyQuaternion(q)
        right.copy(body).addScaledVector(forward,.64)
        left.copy(body).addScaledVector(forward,-.64)
        field.project(right,.26)
        field.project(left,.26)
        body.lerp(aim.lerpVectors(left,right,.5),.83)
        q.premultiply(turn.setFromUnitVectors(forward,aim.subVectors(right,left).normalize()))
        field.project(body,.406)
      }
    }
    if(this.reversed)this.steps.reverse()
  }

  frame(at:number,center:Vector3,rotation?:Quaternion){
    const f=MathUtils.clamp(at/this.length,0,1)*(this.steps.length-1)
    const i=Math.min(this.steps.length-2,Math.floor(f))
    const a=this.steps[i],b=this.steps[i+1],t=f-i
    const r=MathUtils.lerp(a.r,b.r,t)
    const q=(rotation??this.rotation).slerpQuaternions(a.q,b.q,t)
    center.lerpVectors(a.body,b.body,t)
    const extra=at-MathUtils.clamp(at,0,this.length)
    if(extra)center.add(this.normal.set(extra,0,0).applyQuaternion(q))
    center.add(this.normal.set(0,-.44-r,0).applyQuaternion(q))
    return r
  }
}
