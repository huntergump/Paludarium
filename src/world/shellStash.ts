import { Quaternion, Vector3 } from 'three'
import type { Fashion, Loose } from './fashion.ts'
import type { Reef } from './reef.ts'
import { footing } from './tideline.ts'
import { looseReserve, sand } from './fashionData.ts'

export type ShellTrip={
  item:Loose, pickup:Vector3[], delivery:Vector3[],
  pocket:Pick<Loose,'site'|'position'|'facing'>
}

// Leave room to curl the arm around a shell. The approach to a high
// shelf has to come from open water on one side of the lip.
function approach(reef:Reef,from:Vector3,p:Vector3){
  const high=p.y>0
  const target=p.clone().setY(p.y+.31)
  for(const [x,z] of high?[[0,1.6],[0,-1.6],[1.5,0],[-1.5,0]]:
    [[-.67,-.46],[.67,-.46],[0,-1.21],[0,1.21],[-1.2,.1],[1.2,.1]]){
    const node=new Vector3(p.x+x,high?-.8:p.y+1.84,p.z+z)
    if(node.distanceTo(target)>2.4 || reef.nav.space.obstacle(node,.56) || reef.sight.blocked(node,target))continue
    const route=reef.nav.plan(from,node)
    if(route)return route
  }
}

// The same sand verges used by the hermits. Keep the hides off the
// raised slate crossing, well apart, and within a short swim of the find.
export function planStash(f:Fashion):ShellTrip|undefined {
  const {reef,position}=f.lagoon.octa
  const visible=f.loose.filter(s=>!s.buried)
  if(visible.length<=looseReserve)return
  const candidates=visible.filter(s=>f.unclaimed(s) && position.distanceTo(s.position)<19)
    .map(item=>{
      const p=item.position
      const neighbours=visible.filter(s=>s!==item && s.position.distanceToSquared(p)<5).length
      // A detour up a bank costs more than clearing the sand nearby.
      return {item,cost:position.distanceTo(p)+(p.y>0?5:0)-neighbours*3}
    }).sort((a,b)=>a.cost-b.cost)
  if(!candidates.length)return
  const pockets=sand.flatMap(edge=>[.12,.29,.47,.66,.85].map(t=>{
    const site={edge,t},facing=new Quaternion()
    const position=footing(f.paths,site,-.32,new Vector3(),facing)
    return {site,facing,position}
  })).filter(p=>f.loose.every(s=>p.position.distanceToSquared(s.position)>.65))
  for(const {item} of candidates){
    const pickup=approach(reef,position,item.position)
    if(!pickup)continue
    const gap=(p:ShellTrip['pocket'])=>p.position.distanceTo(item.position)
    // Prefer a little separation over burying the shell at her feet.
    pockets.sort((a,b)=>Math.abs(gap(a)-4)-Math.abs(gap(b)-4))
    for(const pocket of pockets){
      if(gap(pocket)<1.6 || gap(pocket)>12)continue
      const delivery=approach(reef,pickup.at(-1)!,pocket.position)
      if(delivery)return {item,pickup,delivery,pocket}
    }
  }
}
