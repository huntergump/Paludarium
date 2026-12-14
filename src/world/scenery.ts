import { Box3, BufferGeometry, Frustum, Mesh, Scene, Sphere, Vector3, type Material, type Matrix4 } from 'three'

// A grove is a tall slice of the whole habitat. Its original bounding
// sphere can overlap a close-up even when the grove is behind the lens.
// Split only the render indices. Fly perches and sight rays retain their
// original triangle offsets and the vertex buffers are shared on the GPU.
export class Scenery extends Scene {
  private batches:{mesh:Mesh,box:Box3}[]=[]
  private frustum=new Frustum()

  grove(source:BufferGeometry,material:Material){
    const {position,detail}=source.attributes
    const index=source.index!
    const groups=Array.from({length:5},()=>({indices:[] as number[],box:new Box3(),flex:0}))
    const point=new Vector3()
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
      const y=position.getY(a),v=position.getY(b),w=position.getY(c)
      // Separate triangles crossing the surface so the mirror can skip
      // entire banks above or below it. Keep distant forest separate.
      const layer=Math.min(y,v,w)>0?0:Math.max(y,v,w)<0?2:4
      const group=groups[layer===4?4:layer+(position.getZ(a)<-9?1:0)]
      group.indices.push(a,b,c)
      group.box.expandByPoint(point.fromBufferAttribute(position,a))
      group.box.expandByPoint(point.fromBufferAttribute(position,b))
      group.box.expandByPoint(point.fromBufferAttribute(position,c))
      group.flex=Math.max(group.flex,detail.getY(a),detail.getY(b),detail.getY(c))
    }
    for(const {indices,box,flex} of groups){
      if(!indices.length)continue
      const geometry=new BufferGeometry()
      Object.assign(geometry.attributes,source.attributes)
      geometry.setIndex(indices)
      // Match the extremes of leaf displacement in the painted shader.
      box.expandByVector(point.set(1.45*flex,0,.77*flex))
      geometry.boundingBox=box
      geometry.boundingSphere=box.getBoundingSphere(new Sphere())
      const mesh=new Mesh(geometry,material)
      mesh.frustumCulled=false // clip() tests the tighter box for each pass.
      this.batches.push({mesh,box})
      this.add(mesh)
    }
  }

  clip(view:Matrix4,side=0){
    this.frustum.setFromProjectionMatrix(view)
    for(const {mesh,box} of this.batches){
      mesh.visible=!(side>0 && box.max.y<0 || side<0 && box.min.y>0) && this.frustum.intersectsBox(box)
    }
  }
}
