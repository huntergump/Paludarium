import { cabinPose, salvageSolids } from './raceSalvage.ts'
import { panels, type Panel } from './campus.ts'
import type { Outfall } from './outfall.ts'
import { Box3, CatmullRomCurve3, Line3, Vector3 } from 'three'
import { bed, bedCeiling, bounds, type Habitat, type Limb, type XYZ } from './habitat.ts'

type Solid = Panel & {axis?:Line3}
const cell=4
const ceiling=-.18

// Clearance is conservative. Swept segments enclose the thickest bark ridge,
// and stone boxes enclose all five irregular courses of each boulder.
// Soft leaves can be brushed aside. Pebbles are included in the bed margin.
export class SwimSpace {
  private grid = new Map<number,Solid[]>()
  private closest = new Vector3()
  private midpoint = new Vector3()

  readonly outfall?:Outfall
  constructor(layout:Habitat,extra:Limb[]=[],outfall?:Outfall){
    this.outfall=outfall
    for(const panel of panels)this.insert(panel)
    if(outfall)extra=extra.concat(outfall.wall)
    // Two missing doors, with the windscreen, bonnet and engine still solid.
    const inverse=cabinPose.clone().invert()
    const panel=(x:number,y:number,z:number,w:number,h:number,d:number)=>{
      const box=new Box3().setFromCenterAndSize(new Vector3(x,y,z),new Vector3(w,h,d))
      this.insert({box:box.clone().applyMatrix4(cabinPose),local:{box,inverse},radius:0,name:'Beetle'})
    }
    panel(0,-.1,0,4,.4,1.48)
    for(const end of [-1,1]){
      panel(1.33*end,.4,0,1.24,1.38,1.82)
      panel(1.98*end,.13,0,.26,.32,1.25)
      panel(1.02*end,1.43,0,.59,.99,1.22)
      panel(0,2.075,.51*end,1.52,.1,.1)
    }
    layout.rocks.forEach(({center,radii},i)=>{
      const box=new Box3().setFromCenterAndSize(center,radii.clone().multiplyScalar(2.10))
      this.insert({box,radius:0,name:'rock '+i})
    })
    layout.limbs.concat(extra,salvageSolids).forEach(({points,radii},i)=>{
      for(let j=1;j<points.length;j++){
        const axis = new Line3(points[j-1],points[j])
        const radius = Math.max(radii[j-1],radii[j])*1.11
        const box = new Box3().setFromPoints([axis.start,axis.end]).expandByScalar(radius)
        this.insert({box,axis,radius,name:'root '+i})
      }
    })
  }

  private insert(item:Solid) {
    const {min,max}=item.box
    // The index groups by x and z. Skip the entire dry canopy here so
    // none of its high branches need to be checked by a swimmer.
    if(min.y>ceiling)return
    for(let x=Math.floor(min.x/cell);x<=Math.floor(max.x/cell);x++){
      for(let z=Math.floor(min.z/cell);z<=Math.floor(max.z/cell);z++){
        const k=x*100+z
        if(!this.grid.has(k))this.grid.set(k,[])
        this.grid.get(k)!.push(item)
      }
    }
  }

  obstacle(p:Vector3,r:number):string | null {
    if(!Number.isFinite(r) || r<0 || !Number.isFinite(p.x+p.y+p.z)) return 'invalid volume'
    if(p.y+r>ceiling || p.x-r<bounds.left || p.x+r>bounds.right ||
      p.z-r<bounds.back || p.z+r>bounds.front)return 'water boundary'
    // Skip the sand height calculation for mid-water probes that are
    // above even the highest possible bed at this depth.
    const floor=p.y-.68-1.48*r
    if(floor<bedCeiling(p.z) && p.y<bed(p.x,p.z)+.68+1.48*r)return 'bed'
    return this.solid(p,r)
  }

  // Loose objects can touch the bed and cross the waterline.
  solid(p:Vector3,r:number):string|null {
    for(let x=Math.floor((p.x-r)/cell);x<=Math.floor((p.x+r)/cell);x++){
      for(let z=Math.floor((p.z-r)/cell);z<=Math.floor((p.z+r)/cell);z++){
        const bucket=this.grid.get(x*100+z)
        if(!bucket)continue
        for(const solid of bucket){
          const {min,max}=solid.box
          if(p.y>max.y+r || p.y<min.y-r || p.x>max.x+r || p.x<min.x-r ||
            p.z>max.z+r || p.z<min.z-r || solid.box.distanceToPoint(p)>r)continue
          const local=solid.local
          if(local && local.box.distanceToPoint(this.closest.copy(p).applyMatrix4(local.inverse))>r)continue
          if(!solid.axis)return solid.name
          solid.axis.closestPointToPoint(p,true,this.closest)
          if(p.distanceToSquared(this.closest)<=(r+solid.radius)**2)return solid.name
        }
      }
    }
    return null
  }

  // Midpoint probes cover each complete subsegment, including the spaces
  // between samples. A fast-moving swimmer cannot skip through a thin root.
  clear(a:Vector3,b:Vector3,r:number) {
    const len=a.distanceTo(b)
    const count=Math.max(1,Math.ceil(len/.12))
    const p=this.midpoint
    for(let i=0;i<count;i++){
      p.lerpVectors(a,b,(i+.5)/count)
      if(this.obstacle(p,r+len/(2*count)))return false
    }
    return true
  }
}

export const bodyRadius=.30  // Six centimetres in diameter
const routes: {name:string, via:XYZ[], hide:XYZ}[] = [
  {
    name:'Slate passage',
    via:[[-1,-3.7,4],[-4.95,-4.94,3.15],[-7.12,-5.29,2.87],[-7.12,-5.73,.3],
      [-7.12,-5.96,-1.56],[-6.88,-5.99,-2.58],[-5.08,-5.94,-2.85],[-3.33,-5.65,-2.62],
      [-2.33,-4.87,-.8],[-1.21,-4.15,1.2]],
    hide:[-5.08,-5.94,-2.85],
  },
  {
    name:'Root arch',
    via:[[.38,-3.52,3.2],[2.15,-4.21,4.42],[4.94,-4.76,3.39],[5.37,-4.36,.67],
      [5.72,-4.52,-.71],[7.28,-4.62,.1],[8.88,-4.54,.54],
      [9.78,-4.78,1.56],[9.69,-4.76,3.57],[8.36,-4.56,4.38],
      [5.8,-4.23,5.1],[2.22,-4.47,5.61],[.42,-4.08,4.81]],
    hide:[8.88,-4.54,.54],
  }
]

export function passages(){
  return routes.map(({name,via,hide})=>{
    const curve=new CatmullRomCurve3(via.map(x=>new Vector3(...x)),true)
    return {name,hide:new Vector3(...hide),points:curve.getSpacedPoints(360)}
  })
}
