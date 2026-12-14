import { Vector3 } from 'three'
import { type Habitat } from './habitat.ts'

export type PlaceKind='cave'|'wood'|'plants'|'open'|'falls'|'sand'|'rock'
export type Place={
  id:string, name:string, kind:PlaceKind, position:Vector3, medium:'water'|'land'
}

// IDs are stable keys for a resident's memories. Points mark a usable
// approach, not a command to swim straight to the centre of an object.
export function places(layout:Habitat):Place[] {
  const sites:Place[]=[]
  function water(id:string,name:string,kind:PlaceKind,x:number,y:number,z:number) {
    sites.push({id,name,kind,position:new Vector3(x,y,z),medium:'water'})
  }
  water('slate','Slate hollow','cave',-5.08,-5.94,-2.85)
  water('tunnel','Slate tunnel','cave',-7.12,-5.58,.42)
  water('roots','Root hollow','wood',8.88,-4.54,.54)
  water('fork','Root arch','wood',5.37,-4.36,.67)
  water('spray','Waterfall basin','falls',-6.25,-1.17,2.89)
  water('shallows','Sunlit shallows','open',.55,-1.3,-5)
  water('sand','Golden sand','sand',.16,-6.58,.55)
  water('grass','Sword garden','plants',-3.52,-5.03,.76)
  water('thicket','Reed thicket','plants',10.5,-3.81,3.34)
  water('deep','Deep channel','open',2,-5.22,-3.61)
  water('pool','Front pool','open',-1.5,-2,5)
  water('west','West bank','plants',-11.97,-3.4,5)
  water('fern','Fern island','plants',-15.47,-2.84,3.34)
  water('shelf','West sandbar','sand',-23,-5.92,4)
  water('trunk','Fallen trunk','wood',-39,-5.6,2.23)
  water('crown','Sunken crown','wood',-40,-1.32,2.4)
  water('east','East bank','plants',12.9,-2.8,4.15)
  water('flat','East sandbar','sand',22,-5,4.5)
  water('inlet','Quiet inlet','open',25,-1.3,2)
  water('bridge','Twin arches','cave',36.88,-5.07,3)
  // A boulder's centre vertex is the actual crest of its top face.
  for(const [x,id,name] of [[-10.53,'moss','Moss landing'],[-2.5,'island','Back islet'],
    [4.7,'lookout','Sun shelf'],[34.09,'spire','Arch lookout']] as const) {
    const rock=layout.rocks.find(r=>r.center.x===x)!
    const position=rock.center.clone()
    position.y+=rock.radii.y*.93
    sites.push({id,name,kind:'rock',position,medium:'land'})
  }
  return sites
}
