import { Box3, Triangle, Vector3, type BufferGeometry } from 'three'

type Face={triangle:Triangle,box:Box3,normal:Vector3}
type Solid={geometry:BufferGeometry,faces?:Face[],tree?:Patch}
type Patch={faces:Face[],blocks:Block[]}

// Dense props (especially the rivets and rim on the shrimp pipe) can put
// thousands of triangles in one cell. Bound contiguous runs so a query
// can skip whole subtrees without reordering shared-edge tie breaks.
type Block={box:Box3,start:number,end:number,next:number}
function contactTree(faces:Face[]):Patch{
  const blocks:Block[]=[]
  function split(start:number,end:number){
    const block={box:new Box3(),start,end,next:0}
    blocks.push(block)
    if(end-start>8){
      const mid=(start+end)>>>1
      block.box.union(split(start,mid)).union(split(mid,end))
      block.end=start
    }else for(let i=start;i<end;i++)block.box.union(faces[i].box)
    block.next=blocks.length
    return block.box
  }
  split(0,faces.length)
  return {faces,blocks}
}

function outside(p:Vector3,box:Box3,limit:number){
  const {min,max}=box
  const x=Math.max(0,min.x-p.x,p.x-max.x)
  const y=Math.max(0,min.y-p.y,p.y-max.y)
  const z=Math.max(0,min.z-p.z,p.z-max.z)
  return x*x+y*y+z*z>limit
}

// Cache just the triangles near visited 0.5 dm cells. There are many more
// triangles in the forest than can be reached by any one arm.
export class ContactField {
  private solids:Solid[]=[]
  private tiles=new Map<number,{wide:Patch[],near:Patch[]}>()
  private closest=new Vector3()
  private delta=new Vector3()
  private normal=new Vector3()

  add(geometry:BufferGeometry){
    this.solids.push({geometry})
  }

  private tile(x:number,y:number,z:number,key:number){
    const region=new Box3(new Vector3(x,y,z).multiplyScalar(.5),new Vector3(x+1,y+1,z+1).multiplyScalar(.5))
    region.expandByScalar(.68)
    const wide:Patch[]=[],near:Patch[]=[]
    const small=region.clone().expandByScalar(-.43)
    // Collect sparse surfaces in order, sharing a dense surface's tree
    // across all its cells and both query radii.
    let tile:Face[]=[]
    function flush(){
      if(!tile.length)return
      wide.push({faces:tile,blocks:[]})
      const close=tile.filter(f=>small.intersectsBox(f.box))
      if(close.length)near.push({faces:close,blocks:[]})
      tile=[]
    }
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
      if(!solid.tree){
        const start=tile.length
        for(const f of solid.faces)if(region.intersectsBox(f.box))tile.push(f)
        if(tile.length-start<=128)continue
        tile.length=start
        solid.tree=contactTree(solid.faces)
      }
      flush()
      wide.push(solid.tree)
      if(small.intersectsBox(g.boundingBox!))near.push(solid.tree)
    }
    flush()
    const lists={wide,near}
    this.tiles.set(key,lists)
    return lists
  }

  // Local signed clearance. Callers advance from a free point in steps
  // shorter than the query range, including at an edge between two faces.
  distance(p:Vector3,range=.66,out?:Vector3){
    const x=Math.floor(p.x*2),y=Math.floor(p.y*2),z=Math.floor(p.z*2)
    const key=(x*256+y)*256+z
    const lists=this.tiles.get(key)??this.tile(x,y,z,key)
    let best=range*range,alignment=0,found=false
    for(const {faces,blocks} of range<=.24?lists.near:lists.wide){
      // A sparse patch is one run. In a tree, internal nodes have empty
      // runs. Descend to the next block on a hit or skip its descendants.
      let i=0,end=blocks.length?0:faces.length,node=0
      while(i<faces.length){
        if(i===end){
          if(node===blocks.length)break
          const block=blocks[node++]
          if(outside(p,block.box,best+1e-10)){node=block.next;continue}
          i=block.start
          end=block.end
          continue
        }
        const {triangle,box,normal}=faces[i++]
        if(p.x<box.min.x-range || p.x>box.max.x+range || p.y<box.min.y-range ||
          p.y>box.max.y+range || p.z<box.min.z-range || p.z>box.max.z+range ||
          outside(p,box,best+1e-10))continue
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
