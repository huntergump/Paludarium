import { CatmullRomCurve3, Vector3 } from 'three'
import type { LandMap, Foothold } from './land.ts'
import type { Limb } from './habitat.ts'
import type { CrabPaths } from './crabPaths.ts'
import { rafts } from './drainData.ts'

export type Landing={pad:Vector3,bank:Vector3,wood?:Limb,end?:Foothold}
const roots=[
  ['westRoot',.92],null,['cove',.32],['east',.31],null,['eastRoot',.09],
] as const
const offsets=[[-.76,1.18],[.51,1.38],[-.08,3.72],[.68,1.41],[-.42,1.37],[.9,1.13]]

// The renderer and the two land navigation networks use the same
// attachment points. Branch tips rest on the floating timber.
export function refuges(paths:CrabPaths,map:LandMap){
  return rafts.map((site,i):Landing=>{
    const bank=paths.point(site)
    const pad=new Vector3(bank.x+offsets[i][0],.125,bank.z+offsets[i][1])
    const root=roots[i]
    if(!root)return {bank,pad}
    const [trail,t]=root,b=map.limbs.get(trail)!
    const entry={trail,at:b.length*t}
    const p=new Vector3()
    const radius=b.frame(entry.at,p)
    const q=pad.clone().add(new Vector3(.22,.01,-.05))
    const bend=p.clone().lerp(q,.4)
    bend.x+=(i%2?1:-1)*.37
    bend.z+=.28
    const tip=q.clone().add(new Vector3(-.37,.015,-.06))
    const points=new CatmullRomCurve3([p,bend,p.clone().lerp(tip,.78),tip,q]).getSpacedPoints(26)
    const radii=points.map((_,j)=>.13+(radius-.13)*(1-j/26)**2)
    const wood={points,radii,seed:871+i}
    return {pad,bank,wood,end:map.attachDriftwood(i,entry,wood)}
  })
}
