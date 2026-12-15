import { Box3, Triangle, Vector3, type BufferGeometry } from 'three'

type Face={triangle:Triangle,box:Box3,normal:Vector3}
type Solid={geometry:BufferGeometry,faces?:Face[]}

// Cache just the triangles near visited 0.5 dm cells. There are many more
// triangles in the forest than can be reached by any one arm.
export class ContactField {
  private solids:Solid[]=[]
  private tiles=new Map<number,{wide:Face[],near:Face[]}>()
  private closest=new Vector3()
  private delta=new Vector3()
  private normal=new Vector3()

  add(geometry:BufferGeometry){
    this.solids.push({geometry})
  }

  private tile(x:number,y:number,z:number,key:number){
    const region=new Box3(new Vector3(x,y,z).multiplyScalar(.5),new Vector3(x+1,y+1,z+1).multiplyScalar(.5))
    region.expandByScalar(.68)
    const tile:Face[]=[]
    for(const solid of this.solids){
      const {geometry:g}=solid
      if(!region.intersectsBox(g.boundingBox!))continue
      if(!solid.faces){
        solid.faces=[]
        const vertex=(i:number)=>new Vector3().fromBufferAttribute(g.attributes.position,g.index!.getX(i))
        for(let i=0;i<g.index!.count;i+=3){
          const triangle=new Triangle(vertex(i),vertex(i+1),vertex(i+2))
          const normal=triangle.getNormal(new Vector3())
          if(normal.lengthSq()<.99)continue
          const box=new Box3().setFromPoints([triangle.a,triangle.b,triangle.c])
          solid.faces.push({triangle,box,normal})
        }
      }
      for(const f of solid.faces)if(region.intersectsBox(f.box))tile.push(f)
    }
    // Hundreds of arm points probe the same cells with a much shorter
    // radius than the body and grip sweeps. Keep exactly the same face order.
    region.expandByScalar(-.43)
    const lists={wide:tile,near:tile.filter(face=>region.intersectsBox(face.box))}
    this.tiles.set(key,lists)
    return lists
  }

  // Local signed clearance. Callers advance from a free point in steps
  // shorter than the query range, including at an edge between two faces.
  distance(p:Vector3,range=.66,out?:Vector3){
    const x=Math.floor(p.x*2),y=Math.floor(p.y*2),z=Math.floor(p.z*2)
    const key=(x*256+y)*256+z
    const lists=this.tiles.get(key)??this.tile(x,y,z,key)
    const faces=range<=.24?lists.near:lists.wide
    let best=range*range,alignment=0,found=false
    for(let i=0;i<faces.length;i++){
      const {triangle,box,normal}=faces[i]
      if(p.x<box.min.x-range || p.x>box.max.x+range || p.y<box.min.y-range ||
        p.y>box.max.y+range || p.z<box.min.z-range || p.z>box.max.z+range)continue
      triangle.closestPointToPoint(p,this.closest)
      const d=this.delta.subVectors(p,this.closest).lengthSq()
      if(d>best+1e-10)continue
      // Two faces can share the closest edge or vertex. Use the more
      // directly facing plane instead of letting triangle order pick a side.
      const dot=this.delta.dot(normal)
      if(d>=best-1e-10 && Math.abs(dot)<=Math.abs(alignment))continue
      best=d
      found=true
      alignment=dot
      if(out){
        if(d<1e-10)out.copy(normal)
        else out.copy(this.delta).multiplyScalar(dot<0?-1:1)
      }
    }
    if(!found)return range
    if(out)out.normalize()
    return (alignment<0?-1:1)*Math.sqrt(best)
  }

  project(p:Vector3,r:number){
    const d=this.distance(p,Math.max(.19,r+.08),this.normal)
    if(d<r)p.addScaledVector(this.normal,r-d)
  }

  // Trace a sphere toward the bank. Stopping at the first contact keeps
  // the centre outside overlapping boulders, even under a dry overhang.
  sweep(from:Vector3,to:Vector3,r:number){
    const direction=to.clone().sub(from),length=direction.length()
    direction.normalize()
    const normal=new Vector3(),point=from.clone()
    for(let i=0,along=0;i<100 && along<length;i++){
      point.copy(from).addScaledVector(direction,along)
      const gap=this.distance(point,.66,normal)-r
      if(gap<-.003)return
      if(gap<.002)return {point,normal}
      along+=gap
    }
  }
}
