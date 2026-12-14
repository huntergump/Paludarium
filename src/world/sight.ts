import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { bed, type Habitat } from './habitat.ts'
import { MeshData } from './mesh.ts'
import { boulder, timber } from './terrain.ts'

const offsets=[[0,0,0],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]

// Reuse the rendered topology. The larger navigation boxes would give
// false cover between curved roots. Soft foliage does not guarantee cover.
export class Sight {
  private solids:Mesh[]=[]
  private ray=new Raycaster()
  constructor(layout:Habitat) {
    const material=new MeshBasicMaterial({side:DoubleSide})
    const add=(data:MeshData)=>{
      const geometry=data.build()
      geometry.computeBoundingSphere()
      geometry.computeBoundingBox()
      this.solids.push(new Mesh(geometry,material))
    }
    for(const stone of layout.rocks){
      if(stone.center.y-stone.radii.y>0)continue
      const data=new MeshData()
      boulder(data,stone)
      add(data)
    }
    for(const limb of layout.limbs){
      if(limb.points.every((p,i)=>p.y>limb.radii[i]))continue
      const data=new MeshData()
      timber(data,limb)
      add(data)
    }
  }

  blocked(from:Vector3,to:Vector3) {
    const dir=to.clone().sub(from)
    const distance=dir.length()
    if(distance<.001)return false
    this.ray.set(from,dir.divideScalar(distance))
    this.ray.far=distance
    for(const solid of this.solids){
      const box=solid.geometry.boundingBox!
      if(box.distanceToPoint(from)>distance || !this.ray.ray.intersectsBox(box))continue
      if(this.ray.intersectObject(solid,false).length)return true
    }
    const p=new Vector3()
    for(let d=.2;d<distance;d+=.2){
      this.ray.ray.at(d,p)
      if(p.y<bed(p.x,p.z))return true
    }
    return false
  }

  hidden(eye:Vector3,centre:Vector3,radius:number) {
    const p=new Vector3()
    return offsets.every(([x,y,z])=>this.blocked(eye,p.set(x,y,z).multiplyScalar(radius).add(centre)))
  }
}
