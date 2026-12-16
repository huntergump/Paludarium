import { Bullfrog } from '../src/world/bullfrog.ts'
import { FlyPopulation } from '../src/world/flies.ts'
import { habitat, randomSource } from '../src/world/habitat.ts'
import { Octopus } from '../src/world/octopus.ts'
import { pebbles } from '../src/world/pebbles.ts'
import { FlightSurfaces } from '../src/world/perches.ts'
import { garden } from '../src/world/plants.ts'
import { Reef } from '../src/world/reef.ts'
import { Shore } from '../src/world/shore.ts'
import { Sight } from '../src/world/sight.ts'
import { SwimSpace } from '../src/world/swim.ts'
import { hardscape } from '../src/world/terrain.ts'
import { CrabPaths, crabTerrain } from '../src/world/crabPaths.ts'
import { pipe } from '../src/world/shrimp.ts'
import { pipeGeometry } from '../src/world/shrimpModel.ts'

export const crabPaths=new CrabPaths(),banks=crabTerrain(crabPaths)
export const layout=habitat(),surfaces=new FlightSurfaces(),water=new SwimSpace(layout,[...banks.roots,pipe])
for(let x=-60;x<60;x+=10){
  surfaces.add(hardscape(layout,x,x+10))
  surfaces.add(garden(layout,x,x+10))
}
for(const geometry of [...banks.sections,banks.leaves])surfaces.add(geometry)
export const shore=new Shore(layout,water,surfaces),sight=new Sight(layout,[...banks.sections,pipeGeometry()])
export function make(seed=7,space=water){
  const bank=space===water?shore:new Shore(layout,space,surfaces)
  const flies=new FlyPopulation(layout,surfaces,randomSource(364),shore.banks)
  const gus=new Bullfrog(flies,shore,()=>{},randomSource(seed))
  const reef=new Reef(layout,bank,sight)
  const stones=pebbles(space,sight,null)
  const o=new Octopus(reef,gus,stones,()=>{},randomSource(seed+21))
  return {gus,reef,o,stones,flies}
}
