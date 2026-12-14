import * as z from 'zod/mini'
import { trailIds } from './world/trails.ts'
import { edgeCount, sites } from './world/crabSites.ts'

const range=(from:number,to:number)=>z.number().check(z.gte(from),z.lte(to))
const component=range(-1.001,1.001)
const stone=z.tuple([range(-60,60),range(-16,8),component,component,component,component])
const count=z.int().check(z.gte(0),z.lte(1e9))
const edge=z.int().check(z.gte(0),z.lt(edgeCount))
const station=z.strictObject({edge,t:range(0,1)})
const site=z.int().check(z.gte(0),z.lt(sites.length))
const sergeant=z.strictObject({
  site:station,goal:station,trap:z.optional(station),drop:z.optional(station),
  base:z.optional(site),known:z.optional(z.union([site,z.literal(-1)])),moves:z.optional(count),
  checked:z.optional(z.int().check(z.gte(0),z.lt(1<<sites.length))),
  job:z.enum(['brief','set','guard','raid','haul','retreat','recover','search','return','intercept','patrol','move','scout']),
  lane:z.enum(['bank','tree','sand','root']),loot:z.enum(['none','stolen','own','new']),
  shells:count,captures:count,tags:count,sprung:count,plan:z.int().check(z.gte(0),z.lte(5)),
  balance:range(-60,60),wait:range(0,10),pause:range(0,6),dive:range(0,4),lastTrap:z.int().check(z.gte(-1),z.lte(16)),
})
const climb=z.union([z.enum(trailIds),z.custom<`slate-${string}`>(s=>
  typeof s==='string' && /^slate-[a-z0-9-]{3,64}$/.test(s))])

// Shared by the browser and Node. Only durable habitat state crosses the wire.
export const snapshot=z.strictObject({
  format:z.literal(1),
  camera:z.strictObject({
    mode:z.enum(['habitat','aquarium','ambient','manual','gus']),
    x:range(-60,60),y:range(-9,22),turn:range(-48,48),zoom:range(1,5),tour:range(0,1e9),
  }),
  clock:z.strictObject({
    mode:z.enum(['cycle','local','fixed']),weather:z.enum(['auto','clear','rain','mist']),
    hour:z.number().check(z.gte(0),z.lt(24)),day:z.int().check(z.gte(1),z.lte(1e9)),
  }),
  settings:z.strictObject({motion:z.boolean(),bubbles:z.boolean(),paused:z.boolean()}),
  stones:z.array(stone).check(z.length(6)),
  crabs:z.optional(z.tuple([sergeant,sergeant])),
  gandalf:z.optional(z.strictObject({
    trail:z.optional(climb),perch:range(0,37),left:z.boolean(),hunger:range(0,100),embarrassment:range(0,100),
    unseen:range(0,1e9),best:range(0,1e9),leaf:range(0,20),
    day:z.int().check(z.gte(1)),today:count,meals:count,record:count,gusRecord:count,
    wins:count,gusWins:count,clears:count,attempts:count,
  }).check(z.refine(s=>s.trail!==undefined || (s.perch>=1 && s.perch<=13)))),
  octa:z.optional(z.strictObject({
    spot:z.tuple([range(-60,60),range(-12,4),range(-16,8)]),
    hunger:range(0,100),fun:range(0,100),meals:count,streak:count,best:count,pokes:count,
    spotted:count,games:count,wins:count,cooldown:range(0,200),
    beds:z.array(range(0,215)).check(z.maxLength(100)),
  })),
  gus:z.optional(z.strictObject({
    site:z.enum(['shelf','pool','mud']),
    temper:z.optional(z.int().check(z.gte(0),z.lte(3))), // First-generation saves
    hunger:z.optional(range(0,100)),crankiness:z.optional(range(0,100)),quiet:z.optional(range(0,20)),
    spot:z.optional(z.tuple([range(-49,49),range(-7,7),range(-Math.PI,Math.PI)])),
    day:z.int().check(z.gte(1)),today:z.int().check(z.gte(0)),meals:z.int().check(z.gte(0)),
  })),
})
export type Snapshot=z.infer<typeof snapshot>

export const saveRequest=z.strictObject({
  revision:z.int().check(z.gte(0),z.lt(2147483647)),state:snapshot,
})
