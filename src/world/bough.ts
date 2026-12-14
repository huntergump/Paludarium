import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import type { Limb } from './habitat.ts'
const axis=new Vector3(1,0,0)

export interface BranchFrame {
  frame(distance:number,center:Vector3,rotation?:Quaternion):number
  readonly onTraverse?:boolean
  plant?(point:Vector3,rotation:Quaternion,r:number,side:number):void
}
export class Bough {
  private wood:Limb
  private lengths=[0]
  private tangent=new Vector3()
  private side=new Vector3()
  private basis=new Matrix4()
  private normal=new Vector3()

  readonly start=new Vector3()
  readonly end=new Vector3()
  readonly maxSlope:number
  readonly minRadius:number
  get length(){return this.lengths.at(-1)!}

  constructor(wood:Limb){
    this.wood=wood
    this.minRadius=Math.min(...wood.radii)
    const {points}=wood
    let steepest=0
    for(let i=1;i<points.length;i++){
      const step=points[i].distanceTo(points[i-1])
      this.lengths.push(this.lengths[i-1]+step)
      steepest=Math.max(steepest,Math.abs(points[i].y-points[i-1].y)/step)
    }
    this.maxSlope=Math.asin(steepest)
    this.start.subVectors(points[1],points[0]).normalize()
    this.end.subVectors(points.at(-1)!,points.at(-2)!).normalize()
  }

  // Interpolate the same ring normals used to sweep the wood. This keeps
  // the grip on the outside of bends and follows the narrowing tip.
  frame(distance:number,center:Vector3,rotation?:Quaternion){
    const {points,radii}=this.wood
    const d=MathUtils.clamp(distance,0,this.lengths.at(-1)!)
    let i=1
    while(this.lengths[i]<d)i++
    const u=(d-this.lengths[i-1])/(this.lengths[i]-this.lengths[i-1])
    center.lerpVectors(points[i-1],points[i],u)
    if(rotation){
      const x=this.tangent.subVectors(points[i],points[Math.max(0,i-2)]).normalize()
      const y=this.normal.subVectors(points[Math.min(points.length-1,i+1)],points[i-1]).normalize()
      x.lerp(y,u).normalize()
      // Blend into a common tangent where several limbs share a fork.
      x.lerp(this.start,1-MathUtils.smoothstep(d,0,.85))
      x.lerp(this.end,1-MathUtils.smoothstep(this.length-d,0,.85)).normalize()
      // Roll onto the forward face on steep climbs. Projecting world up
      // alone would flip the body at a near-vertical bend.
      y.set(0,1,MathUtils.smoothstep(Math.abs(x.y),.58,.97))
      const z=this.side.crossVectors(x,y).normalize()
      y.crossVectors(z,x)
      rotation.setFromRotationMatrix(this.basis.makeBasis(x,y,z))
    }
    return MathUtils.lerp(radii[i-1],radii[i],u)
  }
}

// A hand stays at a fixed bark coordinate until its diagonal pair steps.
// All four hands can change ends when he pivots on a narrow part of the limb.
export class Grip {
  readonly point=new Vector3()
  readonly rotation=new Quaternion()
  private normal=new Vector3()
  private from=0
  private to=0
  private phase=1
  private last=-1
  private transfer=1
  private planted=new Vector3()
  private wrist=new Quaternion()
  private takeoff=new Vector3()
  private hinge=new Quaternion()
  private roll=new Quaternion()
  private lastPoint=new Vector3()
  private lastRotation=new Quaternion()
  private lateral=0
  private lastRadius=0
  distance=0
  radius=0
  lift=0
  get open(){return MathUtils.smoothstep(this.lift,.005,.106)}
  get reversed(){return this.side*this.lateral<0}
  front:number
  side:number

  constructor(front:number,side:number){
    this.front=front
    this.side=side
  }
  rebase(delta:number,turning:boolean){
    this.from+=delta
    this.to+=delta
    this.distance+=delta
    // At a Y turn the new branch diverges on the same side of the
    // shared knot. Transfer the grips one diagonal pair at a time.
    if(turning){
      this.planted.copy(this.point)
      this.wrist.copy(this.rotation)
      this.transfer=this.side===this.front?0:-.42
    }
  }
  update(wood:BranchFrame,at:number,turn:number,stride:number,dt:number,lead=0){
    this.lastPoint.copy(this.point)
    this.lastRotation.copy(this.rotation)
    const phase=Math.floor(stride+(this.side===this.front?0:.5))
    const goal=at+(this.front*.51+this.side*.105)*Math.cos(turn)+this.side*.12*Math.sin(turn)
    if(this.last<0 || !dt){
      this.distance=this.from=this.to=goal
      this.last=phase
      this.phase=this.transfer=1
      this.lateral=this.side*Math.cos(turn)
    }
    if(this.phase===1 && phase!==this.last){
      this.last=phase
      this.from=this.distance
      this.to=goal+lead
      this.phase=0
      this.lateral=this.side*Math.cos(turn)
      this.takeoff.copy(this.point)
      this.hinge.copy(this.rotation)
      this.lastRadius=this.radius
    }
    this.phase=Math.min(1,this.phase+dt*4.85)
    this.distance=MathUtils.lerp(this.from,this.to,MathUtils.smoothstep(this.phase,0,1))
    this.lift=.133*Math.sin(Math.PI*this.phase)
    // On irregular stone interpolate between planted world positions.
    // Sampling the nearest triangle mid-step can snap a wrist over a lip.
    const walking=wood.onTraverse
    this.radius=wood.frame(walking?this.to:this.distance,this.point,this.rotation)
    // Each wrist straddles its own side of the bough. Change sides
    // while airborne when turning, with the opposite grip left in place.
    if(!walking){
      this.rotation.multiply(this.roll.setFromAxisAngle(axis,this.lateral*.46))
    }
    this.normal.set(0,this.radius+.022+(walking?0:this.lift),0).applyQuaternion(this.rotation)
    this.point.add(this.normal)
    if(walking){
      wood.plant?.(this.point,this.rotation,this.radius,this.lateral)
      if(this.phase<1){
        const t=MathUtils.smoothstep(this.phase,0,1)
        this.point.lerp(this.takeoff,1-t)
        this.rotation.slerp(this.hinge,1-t)
        this.radius=MathUtils.lerp(this.lastRadius,this.radius,t)
        this.point.add(this.normal.set(0,this.lift,0).applyQuaternion(this.rotation))
      }
    }
    if(this.transfer<1){
      this.transfer=Math.min(1,this.transfer+dt*4.7)
      const t=MathUtils.smoothstep(this.transfer,0,1)
      this.point.lerp(this.planted,1-t)
      this.rotation.slerp(this.wrist,1-t)
      this.point.add(this.normal.set(0,.07*Math.sin(Math.PI*t),0).applyQuaternion(this.rotation))
    }
    if(dt){
      const distance=this.lastPoint.distanceTo(this.point)
      if(distance>4.9*dt)this.point.lerp(this.lastPoint,1-4.9*dt/distance)
      this.rotation.copy(this.lastRotation.rotateTowards(this.rotation,dt*9))
    }
  }
}
