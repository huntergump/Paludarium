import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import type { Limb } from './habitat.ts'
import { V } from './mesh.ts'

// Distances along the actual bark sweep, in decimetres.
export const perches=[
  {name:'Falls tip',at:1.55},
  {name:'Low fork',at:4.42},
  {name:'Fern bend',at:8.57},
  {name:'High crook',at:11.84},
]
const up=V(0,1,0)
export class Bough {
  private wood:Limb
  private lengths=[0]
  private tangent=new Vector3()
  private side=new Vector3()
  private basis=new Matrix4()
  private normal=new Vector3()

  constructor(wood:Limb){
    this.wood=wood
    for(let i=1;i<wood.points.length;i++)
      this.lengths.push(this.lengths[i-1]+wood.points[i].distanceTo(wood.points[i-1]))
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
      const z=this.side.crossVectors(x,up).normalize()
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
  distance=0
  radius=0
  lift=0
  front:number
  side:number

  constructor(front:number,side:number){
    this.front=front
    this.side=side
  }
  update(wood:Bough,at:number,turn:number,stride:number,dt:number){
    const phase=Math.floor(stride+(this.side===this.front?0:.5))
    const goal=at+this.front*.51*Math.cos(turn)+this.side*.12*Math.sin(turn)
    if(this.last<0 || !dt){
      this.distance=this.from=this.to=goal
      this.last=phase
      this.phase=1
    }
    if(this.phase===1 && (phase!==this.last || Math.abs(goal-this.to)>.36)){
      this.last=phase
      this.from=this.distance
      this.to=goal
      this.phase=0
    }
    this.phase=Math.min(1,this.phase+dt*4.7)
    this.distance=MathUtils.lerp(this.from,this.to,MathUtils.smoothstep(this.phase,0,1))
    this.lift=.133*Math.sin(Math.PI*this.phase)
    this.radius=wood.frame(this.distance,this.point,this.rotation)
    this.normal.set(0,this.radius+.022+this.lift,this.side*.05*Math.cos(turn)).applyQuaternion(this.rotation)
    this.point.add(this.normal)
  }
}
