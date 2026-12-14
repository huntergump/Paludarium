import { Box3, Quaternion, Ray, Triangle, Vector3 } from 'three'
import { MeshData } from './mesh.ts'
import { boulder, timber } from './terrain.ts'
import type { Habitat, Limb, Stone } from './habitat.ts'
import type { ContactField } from './contactField.ts'
import { Bough } from './bough.ts'
import { Sight } from './sight.ts'
import { trailIds, type TrailId } from './trails.ts'

type Solid=Stone|Limb
type Face={tri:Triangle,box:Box3,normal:Vector3}
type Patch={solid:Solid,faces:Face[],box:Box3}
export type Step={point:Vector3,normal:Vector3,stone:boolean}
type Cell=Step & {patch:Patch,body:Vector3,edges?:Cell[],valid?:boolean}
export type Entry={trail:TrailId,at:number}
const tile=(x:number,y:number,z:number)=>(x*256+y)*256+z

// Use exactly the same faceted slate and irregular bark as the rendered mesh.
function patch(solid:Solid):Patch{
  const g=new MeshData()
  if('points' in solid)timber(g,solid)
  else boulder(g,solid)
  const vertices:Vector3[]=[]
  for(let i=0;i<g.xyz.length;i+=3)vertices.push(new Vector3().fromArray(g.xyz,i))
  const faces:Face[]=[]
  for(let i=0;i<g.indices.length;i+=3){
    const tri=new Triangle(vertices[g.indices[i]],vertices[g.indices[i+1]],vertices[g.indices[i+2]])
    const box=new Box3().setFromPoints([tri.a,tri.b,tri.c])
    if(box.max.y<0 || box.max.z< -11)continue
    faces.push({tri,box,normal:tri.getNormal(new Vector3())})
  }
  return {solid,faces,box:new Box3().setFromPoints(vertices)}
}

const ray=new Ray(),hit=new Vector3()
function cuts({a,b,c}:Triangle,t:Triangle){
  const edge=(u:Vector3,v:Vector3)=>{
    const d=ray.direction.subVectors(v,u).lengthSq()
    ray.origin.copy(u)
    return ray.intersectTriangle(t.a,t.b,t.c,false,hit) && hit.distanceToSquared(u)<=d+1e-8
  }
  return edge(a,b)||edge(b,c)||edge(c,a)
}

// Touching bounding boxes alone can leave air between two surfaces.
// Remember where their edges actually pierce each other in three dimensions.
function seams(a:Patch,b:Patch){
  const points:Vector3[]=[]
  if(a.box.intersectsBox(b.box))for(const f of a.faces){
    if(!b.box.intersectsBox(f.box))continue
    for(const g of b.faces){
      if(!f.box.intersectsBox(g.box))continue
      if((cuts(f.tri,g.tri)||cuts(g.tri,f.tri)) && hit.y>.01 &&
          !points.some(p=>p.distanceToSquared(hit)<.09))points.push(hit.clone())
    }
  }
  return points
}

// The temporary survey is discarded once the shared routes have been built.
// Each sample has a real point of contact and space for a body outside it.
export class Survey{
  private field:ContactField
  private sight:Sight
  private sampled=new Set<number>()
  private cells=new Map<number,Cell[]>()
  private joins=new Map<Patch,Map<Patch,Vector3[]>>()
  private rocks:Patch[]=[]
  private roots:Patch[]=[]
  entries:{site:Entry,cell:Cell}[]=[]
  constructor(layout:Habitat,limbs:Map<TrailId,Bough>,sight:Sight){
    this.sight=sight
    this.field=sight.field
    const roots=layout.supports
    for(const rock of layout.rocks){
      const {center:p,radii:r}=rock
      if(p.y+r.y<.1 || p.z+r.z< -9.8 || Math.abs(p.x)>59)continue
      this.rocks.push(patch(rock))
    }
    for(const root of roots)this.roots.push(patch(root))
    for(const solid of [...this.rocks,...this.roots])this.sample(solid)
    for(const [trail,b] of limbs){
      const limb=layout.trails[trail],mesh=patch(limb)
      // A support starts on the exact knot of a through branch, including
      // intermediate knots. Multiple branches may share that fork.
      for(const root of this.roots){
        const start=(root.solid as Limb).points[0]
        const index=limb.points.findIndex(p=>p.distanceToSquared(start)<1e-9)
        if(index>=0){
          let at=0
          for(let i=1;i<=index;i++)at+=limb.points[i].distanceTo(limb.points[i-1])
          this.entry(trail,b,at,root)
        }
      }
      for(const rock of this.rocks){
        const contacts=seams(mesh,rock)
        if(!contacts.length)continue
        // Project each contact to the closest point along the wood. Keep
        // separate crossings when a long branch meets the same rock twice.
        const point=new Vector3()
        const sites:number[]=[]
        for(const c of contacts){
          let at=0,best=Infinity
          for(let d=0;d<b.length+.04;d+=.04){
            b.frame(d,point)
            const distance=c.distanceToSquared(point)
            if(distance<best){at=Math.min(d,b.length);best=distance}
          }
          if(at<.55)at=0
          if(at>b.length-.55)at=b.length
          if(!sites.some(s=>Math.abs(s-at)<.85)){
            sites.push(at)
            this.entry(trail,b,at,rock)
          }
        }
      }
    }
  }

  private entry(trail:TrailId,b:Bough,at:number,patch:Patch){
    const body=new Vector3(),q=new Quaternion()
    const radius=b.frame(at,body,q)
    body.add(new Vector3(0,radius+.44,0).applyQuaternion(q))
    let best=1.25,cell:Cell|undefined
    for(const c of this.near(body,1.25)){
      if(c.patch!==patch)continue
      const d=c.body.distanceTo(body)
      if(d<best && this.clear(c) && this.neighbors(c).length>3){best=d;cell=c}
    }
    if(cell)this.entries.push({site:{trail,at},cell})
  }

  private sample(patch:Patch){
    const stone='center' in patch.solid
    const p=new Vector3(),center=new Vector3()
    const u=new Vector3(),v=new Vector3()
    for(const {tri:{a,b,c},normal} of patch.faces){
      if(normal.y<-.18 || normal.y+normal.z<-.42)continue
      // Subdivide along the longest edge, then across its altitude.
      const l=a.distanceTo(b),m=b.distanceTo(c),n=c.distanceTo(a)
      const [start,end,tip]=l>=m && l>=n?[a,b,c]:m>=n?[b,c,a]:[c,a,b]
      const length=start.distanceTo(end)
      const height=u.subVectors(end,start).cross(v.subVectors(tip,start)).length()/length
      const rows=Math.max(1,Math.ceil(height/.23))
      for(let i=0;i<rows;i++){
        const t=(i+.35)/rows
        u.lerpVectors(start,tip,t)
        v.lerpVectors(end,tip,t)
        const columns=Math.ceil(length*(1-t)/.23)
        for(let j=0;j<columns;j++){
          p.lerpVectors(u,v,(j+.5)/columns)
          if(p.y<.11 || p.z< -9.8 || Math.abs(p.x)>56 || p.y>18)continue
          center.copy(p).addScaledVector(normal,.44)
          const key=tile(Math.floor(center.x*5),Math.floor(center.y*5),Math.floor(center.z*5))
          if(this.sampled.has(key))continue
          this.sampled.add(key)
          const k=tile(Math.floor(center.x*1.5),Math.floor(center.y*1.5),Math.floor(center.z*1.5))
          if(!this.cells.has(k))this.cells.set(k,[])
          this.cells.get(k)!.push({point:p.clone(),normal,patch,stone,body:center.clone()})
        }
      }
    }
  }

  private *near(p:Vector3,r:number){
    for(let x=Math.floor((p.x-r)*1.5);x<=Math.floor((p.x+r)*1.5);x++)
      for(let y=Math.floor((p.y-r)*1.5);y<=Math.floor((p.y+r)*1.5);y++)
        for(let z=Math.floor((p.z-r)*1.5);z<=Math.floor((p.z+r)*1.5);z++){
          const cell=this.cells.get(tile(x,y,z))
          if(cell)yield*cell
        }
  }
  private clear(c:Cell){
    return c.valid??=this.field.distance(c.body,.34)>.332
  }

  private joined(a:Cell,b:Cell){
    if(a.patch===b.patch)return true
    let near=this.joins.get(a.patch)?.get(b.patch)
    if(!near){
      near=seams(a.patch,b.patch)
      for(const [p,q] of [[a.patch,b.patch],[b.patch,a.patch]]){
        if(!this.joins.has(p))this.joins.set(p,new Map())
        this.joins.get(p)!.set(q,near)
      }
    }
    return near.some(p=>a.point.distanceToSquared(p)<1 && b.point.distanceToSquared(p)<1)
  }
  // Grow from actual connections to the trunk network. A nearby but
  // detached island never becomes a destination.
  routes(){
    const entrances=new Set<Cell>(),entries=new Map<Patch,{site:Entry,cell:Cell}[]>()
    for(const {site,cell} of this.entries){
      if(!entries.has(cell.patch))entries.set(cell.patch,[])
      const ports=entries.get(cell.patch)!
      if(ports.some(e=>e.cell.body.distanceTo(cell.body)<.9))continue
      ports.push({site,cell})
      entrances.add(cell)
    }
    const view=new Vector3(),probe=new Vector3()
    const choices=Object.entries(lookouts).map(([name,point])=>({
      name,goal:new Vector3(...point),best:1.45,cell:undefined as Cell|undefined,
    }))
    const roomy=(cell:Cell)=>{
      const {body}=cell,x=probe.set(1,0,0).projectOnPlane(cell.normal).normalize()
      return this.field.distance(body,.43)>=.398 &&
        this.field.distance(body.clone().addScaledVector(x,.67),.32)>=.28 &&
        this.field.distance(body.clone().addScaledVector(x,-.67),.32)>=.28 &&
        !this.sight.blocked(view.set(body.x,body.y*.55-1.1,23),body)
    }
    const unnamed=new Map<string,Cell>()
    for(const first of entrances){
      const open=new Set([first])
      for(const cell of open){
        entrances.delete(cell)
        for(const next of this.neighbors(cell))open.add(next)
        if(!cell.stone || cell.normal.z<-.2 || cell.point.y<.25)continue
        for(const pick of choices){
          const d=cell.point.distanceTo(pick.goal)+.26*(1-cell.normal.y)
          if(d>=pick.best || !roomy(cell))continue
          pick.best=d
          pick.cell=cell
        }
      }
      // Newly added rocks can become usable without an authored landmark.
      if(!choices.some(p=>p.cell && open.has(p.cell))){
        let best=1,stop:Cell|undefined
        for(const c of open){
          if(!c.stone || c.point.y<.25)continue
          const score=c.normal.y+.25*c.normal.z+Math.min(1,c.point.distanceTo(first.point)/2)
          if(score>best && roomy(c)){best=score;stop=c}
        }
        if(stop)unnamed.set('Outcrop '+(unnamed.size+1),stop)
      }
    }
    // Nearest rest site along the surface, with a small penalty for
    // tight corners. Where searches meet, retain the shortest pass.
    const reached=new Map<Cell,{cost:number,name:string,prev?:Cell}>()
    const queue:{cell:Cell,cost:number}[]=[]
    function add(cell:Cell,cost:number,name:string,prev?:Cell){
      reached.set(cell,{cost,name,prev})
      let i=queue.length
      while(i && queue[(i-1)>>1].cost>cost){
        queue[i]=queue[(i-1)>>1]
        i=(i-1)>>1
      }
      queue[i]={cell,cost}
    }
    const passes=new Map<string,{a:Cell,b:Cell,cost:number}>()
    for(const {name,cell} of choices)if(cell)add(cell,0,name)
    for(const [name,cell] of unnamed)add(cell,0,name)
    while(queue.length){
      const {cell,cost}=queue[0],tail=queue.pop()!
      if(queue.length){
        let i=0
        while(i*2+1<queue.length){
          let j=i*2+1
          if(j+1<queue.length && queue[j+1].cost<queue[j].cost)j++
          if(queue[j].cost>=tail.cost)break
          queue[i]=queue[j];i=j
        }
        queue[i]=tail
      }
      const current=reached.get(cell)!
      if(current.cost!==cost)continue
      for(const next of this.neighbors(cell)){
        const step=cell.body.distanceTo(next.body)+.21*(1-cell.normal.dot(next.normal))+.04
        const other=reached.get(next)
        if(!other || cost+step<other.cost)add(next,cost+step,current.name,cell)
        else if(other.name!==current.name && other.cost<=cost && cell.stone && next.stone){
          const key=[current.name,other.name].sort().join('/')
          const sum=cost+step+other.cost
          if(sum<(passes.get(key)?.cost??Infinity))passes.set(key,{a:cell,b:next,cost:sum})
        }
      }
    }
    function path(c:Cell){
      const cells=[c]
      while(reached.get(c)?.prev){c=reached.get(c)!.prev!;cells.push(c)}
      return cells
    }
    const routes:Route[]=[]
    for(const ports of entries.values())for(const {site,cell} of ports){
      const d=reached.get(cell)
      if(d)routes.push(route(site,d.name,path(cell)))
    }
    for(const {a,b} of passes.values()){
      routes.push(route(reached.get(a)!.name,reached.get(b)!.name,[...path(a).reverse(),...path(b)]))
    }
    return routes
  }

  neighbors(a:Cell){
    if(a.edges)return a.edges
    const links:Cell[]=[]
    for(const b of this.near(a.body,.69)){
      if(b===a || a.body.distanceToSquared(b.body)>.69**2 || a.point.distanceToSquared(b.point)>.78**2 ||
         a.normal.dot(b.normal)<.06 || !this.clear(b) || !this.joined(a,b))continue
      links.push(b)
    }
    return a.edges=links
  }
}

export type Sample=[number,number,number,number,number,number,number]
export type Route={start:Entry|string,end:string,samples:Sample[],woodRadius?:number}

// A hint picks an interesting place to rest. The mesh determines the exact
// location, reachable entrances, path around obstructions and surface normals.
const lookouts:Record<string,[number,number,number]>={
  'Sunset bluff':[-50.3,3.57,-5.46],
  'Orchid cliff':[-37.44,10.81,-7.26],
  'Cedar wall':[-31.32,3.25,-.49],
  'Moss step':[-31.87,.9,1.44],
  'Banyan bank':[-22.98,.47,-1.65],
  'Mist shelf':[-17.15,9.28,-4.78],
  'Falls wall':[-12.68,2.56,-.8],
  'Lily ledge':[-9.38,1.17,2.56],
  'Sun stone':[14.13,5.31,-2.59],
  'Reed bank':[19.34,.71,-5.42],
  'Arch stone':[35.42,.41,2.93],
  'Lantern bluff':[33.47,4.28,-5.29],
  'Fern rock':[36.71,.65,-2.01],
  'Cliff edge':[44.46,6.06,-5.94],
  'Amber shelf':[50.79,2.97,-5.15],
}

function route(start:Entry|string,end:string,cells:Cell[]):Route{
  let woodRadius:number|undefined
  for(const {solid} of new Set(cells.map(c=>c.patch))){
    if('radii' in solid && 'points' in solid)woodRadius=Math.min(woodRadius??Infinity,...solid.radii)
  }
  const samples=cells.map(c=>[...c.point.toArray(),...c.normal.toArray(),Number(c.stone)]
    .map(n=>Math.round(n*1000)/1000) as Sample)
  return {start,end,samples,woodRadius}
}

// Run when Vite builds the static habitat. Ship only the compact paths,
// so every animal shares the survey without repeating it on page load.
export function survey(layout:Habitat){
  const limbs=new Map(trailIds.map(id=>[id,new Bough(layout.trails[id])]))
  return new Survey(layout,limbs,new Sight(layout)).routes()
}
