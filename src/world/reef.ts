import { Vector3 } from 'three'
import { bed, burrow, type Habitat } from './habitat.ts'
import { Navigation } from './navigation.ts'
import type { Rest, Shore } from './shore.ts'
import type { Sight } from './sight.ts'

export type Mussels={point:Vector3,normal:Vector3,node:Vector3,regrow:number}
export type Step={point:Vector3,normal:Vector3}
export type Trip={path:Vector3[],walk:Step[]}
const V=(x:number,y:number,z:number)=>new Vector3(x,y,z)
export const facing=(yaw:number)=>V(Math.sin(yaw),0,Math.cos(yaw))
export const den=V(burrow[0],bed(...burrow)+.3,burrow[1])
export const doorstep=V(den.x,den.y+1.86,den.z)
// The same moving point drives the stone and the arm sweeping it aside.
export function rimStone(side:number,progress:number,out:Vector3){
  const x=den.x+side*(.19+.62*progress),z=den.z+.62-.24*progress
  return out.set(x,bed(x,z)+.078+.087*Math.sin(Math.PI*progress),z)
}
export const nursery=V(1.7,-3.26,3.3)

export class Reef {
  readonly nav:Navigation
  readonly sight:Sight
  readonly shore:Shore
  readonly beds:Mussels[]=[]
  constructor(layout:Habitat,shore:Shore,sight:Sight){
    this.shore=shore
    this.nav=new Navigation(shore.space,.48,[])
    this.sight=sight
    // Grow on exposed facets, each with a clear approach and arm's reach.
    for(const {center,radii} of layout.rocks){
      if(center.y-radii.y>-.75 || Math.abs(center.x)>24 || center.z< -8)continue
      const target=center.clone()
      target.y=Math.min(-1.2,center.y+.47*radii.y)
      for(const angle of [0,-1.23,1.23,-.72,.72,2.3,-2.3]){
        const from=target.clone().addScaledVector(facing(angle),Math.max(radii.x,radii.z)+2.4)
        from.y+=1.45
        const hit=sight.contact(from,target)
        if(!hit || hit.point.y>-.6 || hit.point.y<bed(hit.point.x,hit.point.z)+.5 ||
          this.beds.some(b=>b.point.distanceTo(hit.point)<1.9))continue
        const point=hit.point.addScaledVector(hit.normal,.085)
        const node=point.clone().lerp(from,Math.min(1,1.87/from.distanceTo(point)))
        node.y=Math.max(bed(node.x,node.z)+1.66,Math.min(node.y,-.81))
        if(point.distanceTo(node)>2.35 || shore.space.obstacle(node,.56) || sight.blocked(node,point))continue
        this.beds.push({point,normal:hit.normal,node,regrow:0})
        break
      }
    }
  }

  // A radial slice from the submerged flank over the lip to the crown.
  // Follow the same contact points backwards to re-enter navigable water.
  climb(start:Vector3,bank:Rest,angle:number,stop:number):Trip|undefined{
    const out=facing(angle), top=bank.point
    const inside=top.clone()
    inside.y=-.46
    const node=inside.clone()
    node.y=-1.1
    let d=1.6
    for(;d<6.1;d+=.32){
      node.copy(inside).addScaledVector(out,d)
      node.y=-1.1
      if(!this.nav.space.obstacle(node,.56) && !this.nav.space.solid(node.clone().setY(-.45),.52))break
    }
    if(d>=6.1)return
    const walk:Step[]=[]
    const field=this.sight.field
    let last=node
    const probe=new Vector3()
    for(let i=0;i<=48;i++){
      const theta=i*Math.PI/96
      const ray=inside.clone().addScaledVector(out,(d+.68)*Math.cos(theta))
      ray.y+=(top.y+1.84)*Math.sin(theta)
      const hit=field.sweep(ray,inside,.46)
      if(!hit){if(walk.length)return;continue}
      const {point:p,normal}=hit
      if(p.clone().sub(top).dot(out)<stop)break
      const distance=last.distanceTo(p)
      if(distance<.062)continue
      if(p.y>top.y+.7 || normal.y<-.54 || (walk.length && distance>.63))return
      // Check the entire chord, plus room above it for the tilted mantle.
      for(let step=0;step<=distance+.07;step+=.07){
        const u=Math.min(1,step/distance)
        probe.lerpVectors(last,p,u)
        if(field.distance(probe)<.414)return
        probe.addScaledVector(walk.at(-1)?.normal??normal,.36*(1-u)).addScaledVector(normal,.36*u)
        if(field.distance(probe)<.555)return
      }
      walk.push(hit)
      last=p
    }
    if(!walk.length || last.y<.12 || last.distanceTo(top)>Math.max(1,stop+.69))return
    const path=this.nav.plan(start,node)
    if(path)return {path,walk}
  }

  // Pick a hard backdrop at the camera's actual depth. A clear sightline
  // plus a route out makes a hiding spot both discoverable and escapable.
  hide(eye:Vector3,aim:Vector3){
    const hit=this.sight.contact(eye,aim)
    if(!hit || hit.point.y>-.85 || hit.point.y< -7.5)return
    const dir=eye.clone().sub(hit.point).normalize()
    for(let d=.68;d<2.5;d+=.24){
      const p=hit.point.clone().addScaledVector(dir,d)
      if(this.nav.space.obstacle(p,.56) || !this.nav.plan(p,doorstep))continue
      return {point:p,cover:hit.material==='bark'?'wood' as const:hit.normal.y>.48?'moss' as const:'slate' as const}
    }
  }
}
