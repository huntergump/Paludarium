import { doorways } from './campus.ts'
import { Vector3 } from 'three'
import { SwimSpace, passages } from './swim.ts'
import type { Place } from './places.ts'

// A sparse 3D roadmap, with extra samples where the coarse spacing would
// miss the narrow passages. Edges are swept lazily for this body size.
export class Navigation {
  readonly space:SwimSpace
  readonly radius:number
  obstacle?:{position:Vector3,radius:number}
  private nodes:Vector3[]=[]
  private adjacency=new Map<number,number[]>()
  private edges=new Map<number,boolean>()

  constructor(space:SwimSpace, radius:number, sites:Place[], via:readonly Vector3[]=[]) {
    this.space=space
    this.radius=radius
    const add=(p:Vector3)=>{
      if(!space.obstacle(p,radius+.061))this.nodes.push(p)
    }
    for(let x=-56;x<=56;x+=2)for(const y of [-1.25,-3.35,-5.55]){
      for(let z=-9;z<=7;z+=2)add(new Vector3(x,y,z))
    }
    for(const path of passages())path.points.forEach((p,i)=>{if(i%12===0)add(p)})
    for(const p of via)add(p)
    for(const p of doorways)add(p)
    for(const place of sites)if(place.medium==='water')add(place.position.clone())
  }

  private near(p:Vector3){
    const ids:number[]=[]
    for(let i=0;i<this.nodes.length;i++){
      if(p.distanceToSquared(this.nodes[i])<13.6)ids.push(i)
    }
    return ids
  }

  // A* can start or stop off the roadmap. Return null for an unreachable
  // goal so behaviour can choose another place without teleporting.
  plan(start:Vector3,goal:Vector3,avoid?:{position:Vector3,radius:number}):Vector3[]|null {
    const {space,radius,nodes}=this
    if(space.obstacle(start,radius) || space.obstacle(goal,radius))return null
    const delta=new Vector3(),foot=new Vector3()
    const overlaps=(a:Vector3,b:Vector3,object:typeof avoid)=>{
      if(!object)return false
      delta.subVectors(b,a)
      const t=foot.subVectors(object.position,a).dot(delta)/Math.max(.00001,delta.lengthSq())
      foot.copy(a).addScaledVector(delta,Math.max(0,Math.min(1,t)))
      return foot.distanceTo(object.position)<radius+object.radius+.02
    }
    const occupied=(a:Vector3,b:Vector3)=>overlaps(a,b,avoid) || overlaps(a,b,this.obstacle)
    if(occupied(goal,goal))return null
    const ok=(a:Vector3,b:Vector3)=>!occupied(a,b) && space.clear(a,b,radius)
    if(ok(start,goal))return [start.clone(),goal.clone()]
    const source=nodes.length
    const open=new Set([source]), costs=new Map([[source,0]]), scores=new Map([[source,0]])
    const parent=new Map<number,number>()
    const point=(i:number)=>i===source?start:nodes[i]
    while(open.size){
      let current=source, best=Infinity
      for(const i of open)if(scores.get(i)!<best){current=i;best=scores.get(i)!}
      open.delete(current)
      const p=point(current)
      if(p.distanceToSquared(goal)<13.6 && ok(p,goal)){
        const path=[goal.clone()]
        while(current!==source){
          path.push(nodes[current])
          current=parent.get(current)!
        }
        path.push(start.clone())
        const route=[path.pop()!]
        while(path.length){
          let i=0
          while(i<path.length-1 && !ok(route.at(-1)!,path[i]))i++
          route.push(path[i].clone())
          path.length=i
        }
        return route
      }
      const nearby=this.adjacency.get(current) ?? this.near(p)
      if(current!==source)this.adjacency.set(current,nearby)
      for(const i of nearby){
        const cost=costs.get(current)!+p.distanceTo(nodes[i])
        if(cost>=(costs.get(i)??Infinity))continue
        const key=Math.min(i,current)*source+Math.max(i,current)
        // Cache only the static rock/wood test. A neighbour can move
        // between any two requests for the same edge.
        if(occupied(p,nodes[i]))continue
        const cacheable=current!==source
        let valid=cacheable?this.edges.get(key):undefined
        if(valid===undefined){
          valid=space.clear(p,nodes[i],radius)
          if(cacheable)this.edges.set(key,valid)
        }
        if(!valid)continue
        parent.set(i,current)
        costs.set(i,cost)
        scores.set(i,cost+nodes[i].distanceTo(goal))
        open.add(i)
      }
    }
    return null
  }
}
