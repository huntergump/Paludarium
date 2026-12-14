import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'

export const SAND=0, ROCK=1, BARK=2, LEAF=3, END=4, STEM=5, PEBBLE=6
export const V = (x:number,y:number,z:number)=>new Vector3(x,y,z)

// Batch by grove. Positions are in world space. The last four entries
// describe surface material, leaf flex, and the local UV coordinates.
export class MeshData {
  xyz:number[] = []
  rgb:number[] = []
  info:number[] = []
  indices:number[] = []
  point(p:Vector3,color:number,kind:number,u=0,v=0,flex=0,shade=1) {
    this.xyz.push(p.x,p.y,p.z)
    const l=shade/255
    this.rgb.push((color>>16)*l, (color>>8&255)*l, (color&255)*l)
    this.info.push(kind,flex,u,v)
    return this.xyz.length/3-1
  }
  quad(a:number,b:number,c:number,d:number) {
    this.indices.push(a,b,c,c,d,a)
  }
  build() {
    const geo = new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('tint',new Float32BufferAttribute(this.rgb,3))
    geo.setAttribute('detail',new Float32BufferAttribute(this.info,4))
    geo.setIndex(this.indices)
    geo.computeVertexNormals()
    return geo
  }
}

// Rounded tubes use parallel-transport frames, keeping the bark grain continuous
// through bends. Irregular ridges twist around the axis as a root tapers.
export function sweep(g:MeshData, points:Vector3[], radii:number[], sides:number, tint:number,
                      kind:number, phase:number, flex=0) {
  const start = g.xyz.length/3
  const last = points.length-1
  const across = V(1,0,0)
  let along=0
  for(let i=0;i<=last;i++){
    const p=points[i], t=i/last
    const dir=points[Math.min(i+1,last)].clone().sub(points[Math.max(i-1,0)]).normalize()
    if(i===0 && Math.abs(dir.x)>.86) across.set(0,0,1)
    across.addScaledVector(dir,-across.dot(dir)).normalize()
    const up=dir.clone().cross(across)
    if(i) along+=p.distanceTo(points[i-1])
    for(let j=0;j<=sides;j++){
      const angle=j/sides*Math.PI*2
      const turn=angle+.42*Math.sin(t*5+phase)
      const radius = radii[i]*(kind===BARK?
        .974+.077*Math.cos(angle*4+phase+t*2)+.057*Math.cos(angle*7+t*4-phase):1)
      const ring=p.clone().addScaledVector(across,radius*Math.cos(turn)).addScaledVector(up,radius*Math.sin(turn))
      const id=g.point(ring,tint,kind,j/sides,along/5,flex*t,1+.08*Math.sin(angle*5+t*3))
      if(i && j) g.quad(id-sides-2,id-sides-1,id,id-1)
    }
  }
  if(kind===BARK) {
    for (const end of [0,last]){
      const center=g.point(points[end],0xc98a4c,END)
      for(let j=0;j<=sides;j++){
        const ring=start+end*(sides+1)+j
        const id=g.point(new Vector3().fromArray(g.xyz,ring*3),0xd9a05f,END,
          Math.cos(6.283*j/sides),Math.sin(6.283*j/sides))
        if(j) g.indices.push(center,id-1,id)
      }
    }
  }
}
