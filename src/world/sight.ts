import { DoubleSide, Mesh, MeshBasicMaterial, Ray, Raycaster, Vector3, type BufferGeometry } from 'three'
import { panels } from './campus.ts'
import { bed, type Habitat } from './habitat.ts'
import { MeshData } from './mesh.ts'
import { boulder, timber } from './terrain.ts'
import { ContactField } from './contactField.ts'

const offsets=[[0,0,0],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]

// Reuse the rendered topology. The larger navigation boxes would give
// false cover between curved roots. Soft foliage does not guarantee cover.
export class Sight {
  readonly field=new ContactField()
  private solids:Mesh[]=[]
  private ray=new Raycaster()
  private localRay=new Ray()
  constructor(layout:Habitat,extra:BufferGeometry[]=[]) {
    const material=new MeshBasicMaterial({side:DoubleSide})
    const add=(geometry:BufferGeometry,name:string)=>{
      geometry.computeBoundingSphere()
      geometry.computeBoundingBox()
      const mesh=new Mesh(geometry,material)
      mesh.name=name
      this.solids.push(mesh)
      this.field.add(geometry)
    }
    for(const stone of layout.rocks){
      if(stone.center.y-stone.radii.y>20)continue
      const data=new MeshData()
      boulder(data,stone)
      add(data.build(),'slate')
    }
    for(const limb of layout.limbs){
      if(limb.points.every((p,i)=>p.y-limb.radii[i]>20))continue
      const data=new MeshData()
      timber(data,limb)
      add(data.build(),'bark')
    }
    for(const geometry of extra)add(geometry,'slate')
  }

  // Closest hard surface on a finite segment, including submerged rock faces.
  contact(from:Vector3,to:Vector3){
    const direction=to.clone().sub(from)
    this.ray.far=direction.length()
    this.ray.set(from,direction.normalize())
    let result
    for(const solid of this.solids){
      const box=solid.geometry.boundingBox!
      if(box.distanceToPoint(from)>this.ray.far || !this.ray.ray.intersectsBox(box))continue
      const hit=this.ray.intersectObject(solid,false)[0]
      if(!hit?.face)continue
      const normal=hit.face.normal.clone()
      if(normal.dot(direction)>0)normal.negate()
      result={point:hit.point,normal,material:solid.name}
      this.ray.far=hit.distance
    }
    return result
  }

  blocked(from:Vector3,to:Vector3) {
    const dir=to.clone().sub(from)
    const distance=dir.length()
    if(distance<.001)return false
    this.ray.set(from,dir.divideScalar(distance))
    this.ray.far=distance
    // Opaque wreckage screens hiding fish. Bars and clear glass allow a
    // glimpse through to the other side.
    if(Math.min(from.y,to.y)<0){
      for(const {name,box,local} of panels){
        if(name==='Lobster trap'||name==='Principal’s jar'||box.distanceToPoint(from)>distance)continue
        const ray=local?this.localRay.copy(this.ray.ray).applyMatrix4(local.inverse):this.ray.ray
        const hit=ray.intersectBox(local?.box??box,dir)
        if(hit && ray.origin.distanceToSquared(hit)<distance*distance)return true
      }
    }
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
