import { CatmullRomCurve3, Vector3 } from 'three'
import type { Limb } from './habitat.ts'

const v=(x:number,y:number,z:number)=>new Vector3(x,y,z)
const pipe=new CatmullRomCurve3([
  v(0,.37,.05),v(.03,.38,-1.5),v(1,.31,-2.97),v(3.58,.03,-3.45),
  v(5.63,-1.2,-3.74),v(6.73,-4.76,-3.9),v(8.62,-6.1,-3.7),v(12.2,-6.3,-3.72)])
export const rows=64,sides=48
const frames=pipe.computeFrenetFrames(rows,false)
// The broken panel on the front of the submerged bend. The rim, bubbles,
// crossing plane and bunks all use the ironwork's own transported frame.
export const panel=[44,37,3.45,5.6] as const
const axis=(i:number)=>pipe.getPointAt(i/rows)
export function ring(i:number,j:number,r:number){
  const a=Math.PI*2*j/sides
  return axis(i).addScaledVector(frames.normals[i],r*Math.cos(a)).addScaledVector(frames.binormals[i],r*Math.sin(a))
}

export class Outfall {
  readonly lip:Vector3
  readonly entrance:Vector3
  readonly pillow:Vector3
  readonly wall:Limb
  readonly bunks:Vector3[]
  constructor(origin:Vector3){
    const [i,j]=panel
    this.lip=ring(i,j,1.2).add(origin)
    this.entrance=ring(i,j,2.55).add(origin)
    this.entrance.y-=.32
    this.pillow=ring(i,j,.36).add(origin).add(v(0,-.12,0))
    // Only the dedicated entrance manoeuvre can cross this solid envelope.
    const points=Array.from({length:15},(_,k)=>axis(36+k*2).add(origin))
    this.wall={points,radii:points.map(()=>1.18),seed:292}
    this.bunks=Array.from({length:28},(_,k)=>{
      const row=42+Math.floor(k/4)*1.58
      const angle=j+6+12*(k%4)
      return ring(Math.floor(row),angle,.62).lerp(ring(Math.ceil(row),angle,.62),row%1).add(origin)
    })
  }
}
