import { Ray, Triangle, Vector3, type BufferGeometry } from 'three'
import { ROCK, BARK, LEAF, END } from './mesh.ts'

// A perch references an actual rendered triangle. Barycentric weights keep
// a fly fixed to its landing spot even on a bending leaf.
export type Perch={
  geometry:BufferGeometry, offset:number, weights:Vector3, side:number,
  kind:'leaf'|'stone'|'wood', point:Vector3, normal:Vector3
}

function vertex(g:BufferGeometry,offset:number,t:number,p:Vector3){
  const i=g.index!.getX(offset)
  p.fromBufferAttribute(g.attributes.position,i)
  const flex=g.attributes.detail.getY(i)
  if(flex>0){
    // Match the leaf displacement in the painted material's vertex shader.
    const phase=t*(p.y>0?1.26:.84)+p.x*.91+p.y*.77
    p.x+=flex*(Math.sin(phase)+.44*Math.sin(t+p.z*2))
    p.z+=flex*(.76*Math.cos(phase*.85))
  }
}

const key=(x:number,y:number,z:number)=>(x*64+y)*64+z
const a=new Vector3(), b=new Vector3(), c=new Vector3()
function triangle(g:BufferGeometry,i:number,t:number){
  vertex(g,i,t,a)
  vertex(g,i+1,t,b)
  vertex(g,i+2,t,c)
}

export function samplePerch(p:Perch,t:number){
  triangle(p.geometry,p.offset,t)
  p.point.copy(a).multiplyScalar(p.weights.x).addScaledVector(b,p.weights.y).addScaledVector(c,p.weights.z)
  Triangle.getNormal(a,b,c,p.normal).multiplyScalar(p.side)
}

// Reuse the habitat's indexed buffers. The grid only covers the above-water
// foreground. Include the full range of leaf motion in each cell lookup.
export class FlightSurfaces {
  private geometry:BufferGeometry[]=[]
  private cells=new Map<number,number[]>()
  private ray=new Ray()
  private hit=new Vector3()
  private end=new Vector3()

  add(g:BufferGeometry){
    const id=this.geometry.push(g)-1
    const {position,detail}=g.attributes
    const index=g.index!
    for(let i=0;i<index.count;i+=3){
      const ia=index.getX(i), ib=index.getX(i+1), ic=index.getX(i+2)
      const k=detail.getX(ia)
      if(k!==ROCK && k!==BARK && k!==END && k!==LEAF)continue
      a.fromBufferAttribute(position,ia)
      b.fromBufferAttribute(position,ib)
      c.fromBufferAttribute(position,ic)
      const flex=Math.max(detail.getY(ia),detail.getY(ib),detail.getY(ic))*1.45
      const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y)))
      const y1=Math.min(18,Math.floor(Math.max(a.y,b.y,c.y)))
      const z0=Math.max(-7,Math.floor(Math.min(a.z,b.z,c.z)-flex))
      const z1=Math.min(8,Math.floor(Math.max(a.z,b.z,c.z)+flex))
      if(y0>y1 || z0>z1)continue
      const x0=Math.floor(Math.min(a.x,b.x,c.x)-flex)
      const x1=Math.floor(Math.max(a.x,b.x,c.x)+flex)
      for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++){
        const k=key(x,y,z)
        let cell=this.cells.get(k)
        if(!cell)this.cells.set(k,cell=[])
        cell.push(id,i)
      }
    }
  }

  // Stop at the nearest surface along a flight segment. A longer ray can
  // also be used to find a landing target through gaps in the vegetation.
  cast(from:Vector3,to:Vector3,t:number,solidOnly=false):Perch|undefined{
    const ray=this.ray
    const length=ray.direction.subVectors(to,from).length()
    if(length<1e-7)return
    ray.direction.divideScalar(length)
    ray.origin.copy(from)
    const steps=Math.ceil(length)
    const step=length/steps
    for(let j=0;j<steps;j++){
      const start=ray.origin, end=ray.at(step,this.end)
      let nearest=step, contact:Perch|undefined
      for(let x=Math.floor(Math.min(start.x,end.x));x<=Math.max(start.x,end.x);x++)
        for(let y=Math.floor(Math.min(start.y,end.y));y<=Math.max(start.y,end.y);y++)
          for(let z=Math.floor(Math.min(start.z,end.z));z<=Math.max(start.z,end.z);z++){
            const cell=this.cells.get(key(x,y,z))
            if(!cell)continue
            for(let n=0;n<cell.length;n+=2){
              const g=this.geometry[cell[n]], offset=cell[n+1]
              const k=g.attributes.detail.getX(g.index!.getX(offset))
              if(solidOnly && k===LEAF)continue
              triangle(g,offset,t)
              const hit=ray.intersectTriangle(a,b,c,false,this.hit)
              if(!hit)continue
              const dist=start.distanceTo(hit)
              if(dist>nearest)continue
              const normal=Triangle.getNormal(a,b,c,new Vector3())
              const side=normal.dot(ray.direction)>0?-1:1
              const weights=Triangle.getBarycoord(hit,a,b,c,new Vector3())
              if(!weights)continue
              contact={geometry:g,offset,side,weights,point:hit.clone(),normal:normal.multiplyScalar(side),
                kind:k===LEAF?'leaf':k===ROCK?'stone':'wood'}
              nearest=dist
            }
          }
      if(contact)return contact
      ray.origin.copy(end)
    }
  }
}
