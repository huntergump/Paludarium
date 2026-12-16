import { Vector3, type Ray } from 'three'
import { bed, bounds, burrow } from './habitat.ts'
import { rim } from './foodJar.ts'
import type { Reef } from './reef.ts'
import type { pebbles } from './pebbles.ts'

const V=(x:number,y:number,z:number)=>new Vector3(x,y,z)
export const coves=[
  {name:'West shallows',x:-46.5,z:6.89},
  {name:'Sunken grove',x:-42.2,z:1.51},
  {name:'Slate canyon',x:-26.3,z:5},
  {name:'Banyan roots',x:-21.3,z:6.5},
  {name:'Reed garden',x:-16.7,z:6.6},
  {name:'Pebble hollow',x:-1,z:-2.5},
  {name:'Driftwood bend',x:-.45,z:3.9},
  {name:'Mussel bank',x:3.4,z:5.7},
  {name:'Root tunnel',x:5.5,z:-2.5},
  {name:'Sunlit sand',x:16,z:7.22},
  {name:'Amber grove',x:20,z:6.8},
  {name:'Ribbon grass',x:24.6,z:7.16},
  {name:'East arch',x:27.8,z:6.6},
  {name:'Moss landing',x:36.8,z:6.55},
  {name:'Lantern bend',x:46.1,z:6.62},
  {name:'East shallows',x:50,z:6.84},
]

// Walk the pick ray to its first sand intersection. A rock or a root
// in front of that point mustn't let a click go through to the far side.
export function pickSand(ray:Ray,reef:Reef){
  const p=new Vector3()
  for(let d=0;d<60;d+=.1){
    ray.at(d,p)
    if(p.y>bed(p.x,p.z))continue
    if(p.z>bounds.front || p.z<bounds.back || Math.abs(p.x)>bounds.right)return
    const above=p.clone().setY(p.y+.08)
    if(reef.sight.blocked(ray.origin,above))return
    return p
  }
}

// Room for the body, lifted lid, discarded lid and reaching arm.
// Overhangs above that space make good hiding places.
const envelope=[[0,.52,0,.57],[0,1.2,0,.62],[0,1.87,0,.6],[.98,1.86,-.33,.57],[1.18,.7,-.34,.57]]
export function clearOfJar(p:Vector3,r:number,base:Vector3){
  const dx=p.x-base.x,dz=p.z-base.z
  return Math.hypot(dx,dz)>=r+.57 && Math.hypot(dx-1.22,dz+.34)>=r+.5
}

export function planJar(reef:Reef,from:Vector3,stones:ReturnType<typeof pebbles>,gus:Vector3,x:number,z:number){
  if(!Number.isFinite(x+z) || x<bounds.left+2 || x>bounds.right-2 || z<bounds.back+2 || z>bounds.front-.65)return
  const y=bed(x,z),base=V(x,y,z)
  const center=V(x,y+.85,z),visit=V(x-.98,y+1.66,z-.71)
  const avoid={position:center,radius:.67}
  if(center.distanceTo(from)<1.85 || center.distanceTo(gus)<1.62 ||
    Math.hypot(x-burrow[0],z-burrow[1])<1.22 || reef.nav.space.obstacle(visit,.52))return
  for(const {mesh,r} of stones.stones){
    if(!clearOfJar(mesh.position,r,base))return
  }
  const eye=V(x-.42,-3,23)
  const lid=V(x,y+rim,z)
  if(reef.sight.blocked(eye,visit) || reef.sight.blocked(eye,lid) ||
    reef.sight.blocked(V(visit.x,visit.y+.15,visit.z),lid))return
  for(const [dx,dy,dz,r] of envelope){
    const p=V(x+dx,y+dy,z+dz)
    if(reef.nav.space.solid(p,r) || reef.sight.blocked(visit,p))return
  }
  if(!reef.nav.plan(from,visit,avoid))return
  return {base,visit,avoid,lid}
}

export type JarSite=NonNullable<ReturnType<typeof planJar>>

// Follow the scent to nearby patches, stopping to scan at each one.
// A clear, close sightline to the lid is what ends the hunt.
export class JarHunt {
  private reef:Reef
  private site:JarSite
  private random:()=>number
  private age=0
  private scans=0
  private check=0
  private scan=0
  private eye=new Vector3()
  found=false
  get looking(){return this.scan>0}
  get turn(){return 2.45*Math.sin(this.scan*4.65)}
  constructor(reef:Reef,site:JarSite,random:()=>number){
    this.reef=reef
    this.site=site
    this.random=random
  }

  private sees(p:Vector3,yaw:number){
    const {lid}=this.site
    const dx=lid.x-p.x,dz=lid.z-p.z
    const range=Math.hypot(dx,dz)
    if(p.distanceTo(lid)>4.5 || dx*Math.sin(yaw)+dz*Math.cos(yaw)<.16*range)return false
    this.eye.copy(p)
    this.eye.y+=.15
    return !this.reef.sight.blocked(this.eye,lid)
  }

  update(dt:number,p:Vector3,yaw:number,swimming:boolean){
    this.age+=dt
    this.check-=dt
    if(!swimming)this.scan+=dt
    const {avoid,visit}=this.site
    const {nav}=this.reef
    if(this.age>1.7 && this.check<=0){
      this.check=.1
      if(this.sees(p,yaw)){
        const path=nav.plan(p,visit,avoid)
        if(path){this.found=true;return path.slice(1)}
      }
    }
    if(swimming || this.scan<1.39)return
    this.scan=0
    if(this.scans++<2 && p.distanceTo(visit)>2.5){
      // Sample different points on the approach, including lateral probes.
      // Check the way out too so she can't get stranded behind the jar.
      for(let i=0;i<10;i++){
        const q=p.clone().lerp(visit,this.scans===1?.44:.8)
        q.x+=this.random()*5-2.5
        q.z+=this.random()*4-2
        q.y=-3.3-this.random()*2.15
        if(q.distanceTo(p)<1.9 || q.distanceTo(visit)>p.distanceTo(visit)+.6)continue
        const route=nav.plan(p,q,avoid)
        if(route && nav.plan(q,visit,avoid))return route.slice(1)
      }
    }
    // The final scent trail ends at the prevalidated viewing position.
    return nav.plan(p,visit,avoid)?.slice(1)
  }
}
