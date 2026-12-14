import { type Vector3 } from 'three'
import { MeshData, SAND, BARK, ROCK, PEBBLE, sweep, V } from './mesh.ts'
import { bed, randomSource, tau, type Habitat, type Stone, type Limb } from './habitat.ts'

export function boulder(g:MeshData, {center,radii:r,moss,seed}:Stone, color=0xffffff) {
  const rng=randomSource(seed)
  const broad=Math.max(r.x,r.y,r.z)>.62
  const layers = broad ? [[-.99,.61],[-.74,.93],[.35,.99],[.77,.88],[.99,.58]] : [[-.83,.57],[-.1,1],[.61,.8],[1,.32]]
  const count = broad? 11 : 7
  const tilt = rng()*.38-.19
  const offset = tau*rng()
  const rings:number[][]=[]
  const facet = Array.from({length:count},(_,i)=>{
    const a=(i+.25*rng())/count*tau+offset
    const round=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),broad?.45:.85)
    return [round(Math.cos(a)),round(Math.sin(a)),.76+rng()*.24]
  })
  const material=broad?ROCK:PEBBLE
  const shade=.86+rng()*.22
  for(const [y,extent] of layers){
    const ring:number[]=[]
    for(const [x,z,f] of facet){
      const amp = extent*f
      const p = V((x*amp+(rng()-.5)*.09)*r.x,
        (y*.82+(.5-rng())*.12+tilt*x*amp)*r.y, (z*amp+(rng()-.5)*.09)*r.z).add(center)
      ring.push(g.point(p,color,material,moss,y,0,shade))
    }
    rings.push(ring)
  }
  for(let i=1;i<rings.length;i++){
    for(let j=0;j<count;j++){
      const k=(j+1)%count
      g.quad(rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k])
    }
  }
  for(const bottom of [true,false]){
    const side=bottom?-1:1
    const ring=bottom?rings[0]:rings[rings.length-1]
    const id=g.point(V(center.x,center.y+r.y*.93*side,center.z),color,material,moss,side,0,shade)
    for(let i=0;i<count;i++) g.indices.push(id,ring[i],ring[(i+count-side)%count])
  }
}

function ground(g:MeshData,x0:number,x1:number) {
  const start=g.xyz.length/3
  const nx=Math.round((x1-x0)*3), nz=141
  for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++){
    const x=x0+i/3,z=j/3-25
    const n=g.point(V(x,bed(x,z),z),0xf2ce8d,SAND)
    if(i && j) g.quad(n-nx-2,n-1,n,n-nx-1)
  }
  // The front cut of the bank continues down past the glass.
  for(let i=0;i<=nx;i++){
    const a=start+nz*(nx+1)+i
    const j=g.point(V(x0+i/3,-25,22),0x54422e,SAND)
    if(i)g.quad(a-1,j-1,j,a)
  }
}

const pebbleColors = [0x75858a,0x4e5665,0xb38054,0xb9ad8d,0x846d5b,0xdbbd8b,0x383d48]
function shingle(g:MeshData, p:Vector3, size:number,rng:()=>number){
  boulder(g,{center:p,radii:V(size,size*(.36+rng()*.53),size*(.52+rng()*.44)),seed:rng()*1e8,moss:0},
    pebbleColors[Math.floor(rng()*pebbleColors.length)])
}

export function timber(g:MeshData, limb:Limb) {
  sweep(g,limb.points,limb.radii,limb.points[0].z<-12?7:16,0xffffff,BARK,limb.seed)
}

export function hardscape(layout:Habitat, x0:number,x1:number){
  const g=new MeshData()
  const belongs=(p:Vector3)=>p.x>=x0 && p.x<x1
  ground(g,x0,x1)
  for(const s of layout.rocks){
    if(!belongs(s.center))continue
    boulder(g,s)
    const rng=randomSource(s.seed+4)
    if(s.center.z<-13 || s.center.y>6)continue
    for(let i=0;i<28;i++){
      const a=tau*rng(), d=.86+rng()*.6
      const x=s.center.x+Math.cos(a)*s.radii.x*d
      const z=s.center.z+Math.sin(a)*s.radii.z*d
      shingle(g,V(x,bed(x,z),z),.064+.49*rng()**3,rng)
    }
  }
  for (const limb of layout.limbs) {
    if(!belongs(limb.points[0]))continue
    timber(g,limb)
  }
  const rng=randomSource(5965+x0)
  for(let i=0;i<240;i++){
    const x=x0+(x1-x0)*rng(),z=8-19*rng()
    const size=.034+.17*rng()**3
    shingle(g,V(x,bed(x,z),z),size,rng)
  }
  return g.build()
}
