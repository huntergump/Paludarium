import type { Knot, Limb, Plant, XYZ } from './habitat.ts'

export type Crown = {lower:XYZ, upper:XYZ}

type Garden = {
  rock: (x:number,y:number,z:number,w:number,h:number,d:number,moss?:number)=>void
  plant: (kind:Plant['kind'],x:number,y:number,z:number,size:number)=>void
  wood: (...path:Knot[])=>Limb
  rng: ()=>number
}

// Plant small epiphyte gardens where the limbs fork, and let their vines
// descend into the space between tiers. Coordinates are in decimetres.
export function canopy({rock,plant,wood,rng}:Garden, islets:XYZ[], crowns:Crown[]) {
  function fork(x:number,y:number,z:number,size:number,trail:number,bloom=false) {
    plant('palm',x,y,z-.28,size)
    plant('fern',x,y+.15,z+.08,size*.75)
    if(trail)plant('vine',x,y,z+.27,trail)
    if(bloom)plant('flame',x-.21,y+.07,z+.51,size*.48)
  }

  // Two high, stepped shelves feed the existing falls. Keep the stream
  // open along the outer edge, with a planted spur on either bank.
  rock(-10.39,6.12,-9.3,5.1,4.12,2.8,.88)
  rock(-8.58,8.48,-8.57,3.93,.85,2.42,.98)
  rock(-11.53,10.78,-11.98,4.12,3.94,3.05,.73)
  rock(-10.55,13.74,-10.67,3.37,.61,2.15,.97)
  rock(-14.72,8.34,-8.34,2.86,6.71,2.35,.94)
  rock(-13.05,13.69,-9.85,2.32,2.78,2.8,.78)
  rock(-16.28,7.93,-6.23,3.56,1.68,2.74,.97)
  rock(-6.34,5.72,-7.73,1.72,2.01,1.51,.86)
  rock(-6.12,7.01,-7.34,1.74,.57,1.72,.94)
  fork(-5.43,7.41,-6.63,2.43,3.06,true)
  fork(-10.44,9,-7.09,3.44,2.71,true)
  fork(-13.47,15.62,-9.11,5.6,5.34)
  fork(-8.52,14.07,-10.02,3.42,3.8)
  fork(-15.21,9.02,-5.09,3.65,4.08,true)
  plant('vine',-12.36,14.68,-7.4,4.17)
  plant('fern',-12.36,14.72,-7.4,2.75)
  plant('flame',-12.21,14.81,-7.19,1.94)
  plant('vine',-6.12,8.94,-7.19,2.13)
  plant('fern',-5.8,8.94,-7.19,1.89)
  plant('palm',-10.2,13.82,-12.36,5.6)

  // The right-hand tree reaches over the glade and back into the forest.
  wood([8.44,11.57,-1.91,.51],[8.4,12,-2,.48],[9.5,14.63,-2.32,.44],
    [9.34,16.4,-2.04,.36],[7,19.31,-2,.29],[6.4,23,-2.78,.15],[7.28,25,-3,.035])
  // Continue the overhanging bough down to the fork of the fig tree.
  const loft=wood([7.41,3.97,2.34,.27],[7.62,4.7,.94,.18],[6.57,6.55,.72,.18],
    [7.45,8.14,.53,.29],[7.37,9.36,.33,.38],[5.72,10.24,.18,.45],[3.9,11.34,.67,.37],
    [3.18,12.61,.83,.25],[1.68,13.92,.55,.178],[.5,14.08,.54,.155],[-.88,14.07,.58,.099],[-1.55,14.32,.65,.026])
  wood([4.95,10.61,.49,.27],[3,10.32,.8,.17],[1.19,10.74,1.51,.091],[.31,11.77,1.67,.014])
  wood([3.17,12.59,.83,.19],[3.23,13.61,.38,.12],[4.15,15.07,.44,.018])
  wood([8.4,11.62,-1.78,.45],[10.41,12.87,-1.84,.39],[12.96,12.7,-1.26,.32],
    [14.33,13.22,-.64,.2],[16.48,15.53,-.36,.044])
  wood([9.41,15.74,-2,.38],[8.06,16.32,-.92,.3],[5.43,16.76,-.66,.23],[2.85,18.56,.57,.08])
  fork(6.17,10.49,.1,2.82,3.52,true)
  fork(3.21,12.7,.69,2.67,2.46)
  fork(8.46,16.58,-1.13,4.6,4.18)
  fork(12.12,12.93,-1.53,3.55,3.07,true)
  plant('vine',2.69,10.37,.91,2.09)
  plant('vine',7,10.32,-.12,4.83)
  plant('vine',9.63,14.52,-2,3.64)
  plant('palm',9.38,14.49,-2.48,3.68)
  plant('palm',6.85,19.46,-2.2,5.54)
  plant('fern',6.4,16.8,-.74,2.95)
  plant('vine',5.66,16.74,-.53,2.72)
  plant('vine',13.8,7.79,1.2,3.4)
  plant('fern',13.36,7.78,1.12,1.72)

  // Crown the old islet trees and bring taller trees forward from the
  // far bank, alternating open gaps, cliffs and arching boughs.
  for (const [i,[x,h,z]] of islets.entries()){
    const n=i%9
    if(n%2===0){
      const top=h+7
      wood([x+.75,top-.32,z-1.94,.17],[x+1,top,z-2,.15],
        [x+1.81,top+1.7,z-2.48,.11],[x+1.5,top+3.4,z-3,.018])
      fork(x+.98,top-.09,z-2,2.65+rng()*1.82,2+rng()*3,n===2 || n===6)
      plant('fern',x-2,h+2.94,z-1,2.44)
      plant('vine',x-3,h+.74,z,2.77)
    }
    if(n%3===1 || (x>0 && n===0)){
      const high=10+rng()*6
      rock(x,high*.56,-11.68,4.45,high*.62,3.57,.91)
      rock(x+1.47,high*.68,-9.93,3.34,high*.18,3.12,.89)
      rock(x-2.78,high*.37,-9.17,2.53,high*.43,2.46,.92)
      fork(x,high,-10.97,5.56,0)
      fork(x+1.54,high*.81,-8.2,3.67,4.13,n===4)
      fork(x-2.86,high*.69,-8.74,3.94,4.7)
    }
    if(n===0)continue
    const dir=rng()>.5?1:-1, base=z-5, y=10+rng()*10
    const a=x+dir*(1+rng()*3.3)
    const b=a-dir*(3.3+rng()*3.4)
    const r=.82+rng()*.8
    wood([x,1,base,r*1.3],[x-dir,5,base-1,r],[a,y-3,base,r*.84],
      [a,y,base,r*.78],[a-dir*3,y+6,base-1,r*.6],[a+dir*2,y+19,base-3,r*.37],
      [a,y+30,base-2,r*.13])
    wood([a,y-.3,base,.66*r],[a-dir*2,y+.91,base+1,.53*r],
      [b,y+1.62,base+1.39,.39*r],[b-dir*2,y+3.44,base+2,.26*r],[b-dir*3,y+7.2,base+1,.032])
    wood([a,y-2,base,.54*r],[a+dir*2.67,y+.36,base,.34*r],
      [a+dir*5.3,y+.1,base+1,.23*r],[a+dir*8,y+2,base+1.7,.033])
    fork(b,y+1.82,base+1.38,3.26+rng()*3,3+rng()*3,n===1 || n===5)
    fork(a+dir*4.62,y+.28,base+.8,3.41,3.3)
    plant('palm',a,y+1,base,5.62)
    plant('palm',a-dir*3,y+6,base-1,6.4)
    plant('vine',a-dir*2,y+1,base+1,4.83)
    plant('fern',a,y-2,base+.4,3.3)
  }

  // Let sunlight through the high forest above the middle channel.
  for(const {lower:[x,y,z]} of crowns){
    const dir=rng()<.5?1:-1
    const spread=dir*(3+rng()*5)
    const rise=2+rng()*7
    wood([x,y,z,.51],[x+spread*.58,y+rise*.31,z+1,.35],
      [x+spread,y+rise,z+2,.21],[x+spread*1.43,y+rise+2,z+2,.027])
    plant('palm',x,y,z,5+rng()*4)
    plant('palm',x+spread,y+rise,z+2,6+rng()*5)
    if(z>-23)plant('vine',x+spread*.58,y+rise*.31,z+1,3+rng()*5)
  }

  // A higher tier is revealed when panning up, above the home view.
  for(const {upper:[x,y,z]} of crowns){
    if(z<-29)continue
    const dir=rng()<.5?1:-1
    const reach=(5+4*rng())*dir
    wood([x,y,z,.43],[x+reach*.5,y+3,z+2,.34],[x+reach,y+4,z+3,.21],
      [x+reach*1.2,y+8,z+4,.06])
    plant('palm',x+reach,y+4,z+3,8+rng()*5)
  }
  return loft
}
