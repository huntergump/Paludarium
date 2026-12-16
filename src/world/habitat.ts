import { CatmullRomCurve3, Vector3 } from 'three'
import { canopy, type Crown } from './canopy.ts'
import { climbingWood } from './trails.ts'

// Decimetres. The usable water volume is 12 m wide and 2.4 m front to back.
// The planted banks and distant woodland continue beyond that volume.
export const bounds = { left:-60, right:60, front:8, back:-16 }
export const fall = { x:-6.25, z:-.4 }
// Soft patches shared by the bed material and burrowing residents.
export const mudHoles = [[-47,6.12],[-25.6,5.22],[.88,4.95],[28,6.75],[48.5,5.98]] as const
// Each lip gives x, elevation, depth and sheet width. The next lip is
// the landing point, shared by the spray and the moving sheet.
export const lips = [
  [-10.34,14.25,-9.35,2.02],
  [-7.7,9.18,-6.82,2.47],
  [-6.84,4.77,-3.61,2.13],
  [-6.53,2.14,-2.26,2.95],
] as const
export const tau = Math.PI*2
export type XYZ = [number,number,number]
export type Knot = [...XYZ,number]
export type Stone = { center:Vector3, radii:Vector3, moss:number, seed:number }
export type Limb = { points:Vector3[], radii:number[], seed:number }
export type Plant = {kind:'fern'|'vine'|'sword'|'lotus'|'flame'|'palm'|'grass', p:Vector3, size:number, seed:number}

export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export const burrow=[-1.36,1.82] as const
// Upper bound for swim collision checks. The three ripples total .64.
// On either side of x=0, one mound contributes at most .05, so the
// combined rise is always below 1.71, even before the hollows.
export function bedCeiling(z:number){
  const back=Math.max(0,-z-2)
  return -8.28+.64+1.71+.017*back*back
}
export function bed(x:number,z:number) {
  return -8.28 + .27*Math.sin(.71*x+.15*z) + .24*Math.sin(z*.76+.43*x)
    + .13*Math.sin(x*1.55-z*.9) + 1.65*Math.exp(-((x+9)**2+(z-1)**2)/23)
    - 1.17*Math.exp(-((x+7.1)**2*.62+z*z*.14))
      - .32*Math.exp(-3.7*((x-burrow[0])**2+(z-burrow[1])**2))
    + 1.12*Math.exp(-((x-10)**2+z*z)/21) + .017*Math.max(0,-z-2)**2
}

export function habitat() {
  const rng = randomSource(174)
  const rocks:Stone[] = [], limbs:Limb[] = [], plants:Plant[] = []
  const seed = () => Math.floor(rng()*1e8)
  function rock(x:number,y:number,z:number,w:number,h:number,d:number,moss=.5) {
    rocks.push({center:new Vector3(x,y,z),radii:new Vector3(w,h,d),moss,seed:seed()})
  }
  function plant(kind:Plant['kind'],x:number,y:number,z:number,size:number) {
    plants.push({kind,p:new Vector3(x,y,z),size,seed:seed()})
  }
  function wood(...path:Knot[]) {
    const curve = new CatmullRomCurve3(path.map(([x,y,z])=>new Vector3(x,y,z)))
    const points = curve.getPoints((path.length-1)*5)
    const radii = points.map((_,i)=>{
      const n = Math.min(path.length-2,Math.floor(i/5))
      return path[n][3]+(path[n+1][3]-path[n][3])*(i/5-n)
    })
    const limb={points,radii,seed:seed()}
    limbs.push(limb)
    return limb
  }

  // The lower falls. The submerged lintel spans two
  // buttresses, leaving a passage from the front pool to the rear channel.
  rock(-9,-1.48,-4.75,4.35,3.68,3.13,.74)
  rock(-8,1.55,-5,3.7,1.38,2.1,.97)
  rock(-7.3,3.29,-5.4,3.28,1.6,1.86,.96)
  rock(-6.8,4.32,-4.8,2.97,.52,1.93,.91)
  rock(-6.51,1.56,-3.03,2.88,.75,1.54,.78)
  rock(-7.1,.33,-3.5,3.81,1.11,1.85,.77)
  rock(-9.8,-2.65,-.3,1.85,4.5,2.39,.86)
  rock(-5.2,-5.61,.18,1.15,2.09,1.58,.33)
  rock(-7.46,-3.32,.2,3.28,.78,1.65,.61)
  rock(-8.66,-2.18,.02,2.6,.76,1.94,.52)
  rock(-10.53,.37,1.67,2.42,1.29,1.82,.97)
  rock(-10.7,-5.27,2.4,2.44,1.43,2.11,.39)
  rock(-11.58,-4.08,3.21,1.42,.65,1.17,.62)
  rock(-11.8,1.7,-2.65,2.31,2.5,2.4,.92)
  rock(-10.3,2.88,-4.52,1.68,2.92,1.71,.93)
  rock(-12.25,4.98,-6.8,2.86,2.71,2.64,.69)
  rock(-4.41,-.56,-5.74,1.94,1.09,1.85,.87)
  rock(-2.5,-.3,-7.51,1.4,.8,1.5,.88)
  rock(-4.11,-7.25,1.36,1.01,.79,.94,.26)

  // Stump island. Each root is a separate tapered, closed sweep.
  rock(10,-1.56,-3.26,3.11,3.76,2.22,.88)
  rock(8.9,.23,-2.74,3.14,1.29,2.06,.85)
  rock(12.2,1.92,-5.37,2.16,2.25,2.5,.91)
  rock(11,-5.2,-1.75,1.36,2.12,2,.37)
  rock(9.45,-6.95,2.4,2.4,1.43,1.77,.56)
  rock(6.4,-7.58,2,1.84,.97,1.37,.38)
  rock(4.1,-7.81,1.9,1.25,.58,.95,.17)
  rock(4.7,-.68,-6.22,1.95,1.26,1.71,.79)
  rock(6.4,-.76,-5.2,1.5,1.73,1.66,.91)
  wood([9.75,-5,-2,1.17],[8.4,-1,-1.3,1.53],[8.8,1.7,-1,1.22],
       [9.9,3.4,-1.86,1.03],[9.2,5.24,-2,.89],[8.28,6.34,-1.25,.79],[8.7,9,-1.42,.6],[8.4,12,-2,.44])
  wood([9.3,4.15,-1.8,.87],[7.94,4.34,-.54,.76],[6.2,4.3,-.01,.51],
       [4.6,4.9,-.13,.36],[3.1,6.7,-.97,.22],[2.81,7.88,-1,.07])
  wood([5.99,4.34,-.1,.4],[4.63,4.2,1.12,.22],[3.57,4.24,1.58,.14],[2.43,4.94,1.86,.018])
  wood([8.44,5.6,-1,.51],[10.68,6.65,-.24,.42],[11.88,7.43,.75,.32],
    [13.9,7.74,1.2,.16],[15.45,8.8,.66,.035])
  wood([8.96,1.51,-1.2,.9],[7.06,.77,-.95,.61],[5.41,.48,-.14,.36],[3.1,-.21,.4,.18],[2.38,-.85,.73,.12],[1.68,-.94,.8,.017])
  wood([8.7,.47,-1.09,1.13],[7.26,-1.41,.02,1.03],[6,-2.18,1.08,.82],
       [3.86,-2.56,1.55,.58],[2.61,-4.21,1.57,.46],[2.18,-5.37,2.22,.29],
       [.95,-6.24,2.48,.16],[.64,-8.42,2.54,.055])
  wood([6.5,-1.98,.55,.75],[7.54,-2.82,1.49,.76],[8.33,-4.25,2.05,.69],
       [8.26,-5.35,2.65,.49],[7.24,-6.54,3.88,.31],[7.71,-8.4,4.85,.04])
  wood([7.41,-1.37,.13,.75],[9.32,-2.26,1.63,.53],[10.43,-3.7,2.04,.46],[11.85,-4.1,2.3,.21],[12,-6.9,2.92,.07])
  wood([5.75,-2.23,1,.63],[4.23,-1.68,.76,.39],[2.97,-1.89,.17,.23],[1.3,-2.01,-.32,.15],[.53,-2.49,-.42,.082],[-.59,-2.61,-.44,.024])
  wood([3.54,-1.89,.54,.21],[2.41,-1.58,1.23,.14],[1.26,-1.46,1.59,.022])
  wood([4.01,-2.46,1.5,.46],[3.95,-3.62,.27,.32],[3.34,-4.11,-.32,.21],[3.63,-5.79,-1.64,.085],[3.3,-7.9,-2.35,.014])
  wood([2.54,-4.23,1.57,.29],[1.65,-4.6,1.82,.19],[.57,-4.63,1.96,.12],[-.14,-5.1,2.08,.02])
  wood([8.25,-.76,-.86,.85],[7.49,-2.04,-2.27,.63],[6.82,-3.81,-3.3,.41],[5.93,-5.32,-3.57,.27],[4.49,-7.95,-3.73,.09])
  wood([8.27,-4.32,2.09,.29],[9.22,-5.08,2.87,.16],[9.38,-6.15,3.37,.07],[10.28,-6.85,3.44,.024])
  wood([-11,4,-4,.65],[-9.9,5.6,-3,.52],[-9.08,6.9,-1.7,.4],
    [-7.74,7.32,-.3,.21],[-7.12,8.74,-.5,.11],[-7.39,9.41,-.71,.016])

  // Beyond the main cove the bank breaks into separate islets, stacks,
  // fallen trunks and a long open sand channel.
  const islets:XYZ[] = [], crowns:Crown[] = []
  for (const side of [-1,1]) {
    for (let i=0; i<9; i++) {
      const x=side*(15+i*5.7), z=rng()*8-8, h=2+rng()*5
      islets.push([x,h,z])
      rock(x,-4.1,z,2.55,5.84,2.93,.75)
      if(i%3!==1) rock(x,h*.47,z-1.76,2.66,h*.75,2.4,.85)
      rock(x-2,-.6,z+2.81,1.87,1.3,1.8,.81)
      rock(x+1.4,-7,z+3,2.1,2.5,1.93,.53)
      if(i%2===0) {
        wood([x+1,-7.8,z+2,.66],[x+2,-2,z+1,.8],[x,1.3,z,.87],
          [x-1,h,z-.5,.62],[x-2,h+3,z-1,.32],[x+1,h+7,z-2,.15])
        wood([x,.5,z,.62],[x-2,-1,z+2,.5],[x-4,-2,z+3,.34],[x-4.7,-6,z+2,.19],[x-6,-7.9,z+1,.06])
        wood([x-1,h,z-.5,.41],[x-3,h+.7,z,.31],[x-4,h+1,z+2,.11],[x-6,h+2,z+3,.024])
      } else {
        wood([x-3,-8,z+6,.21],[x-1,-4,z+5,.46],[x+2,-2.8,z+4,.34],[x+3,.6,z+2,.17])
      }
      plant('palm',x,.8,z,3.9)
      plant(i%3===1?'flame':'lotus',x-1.86,.39,z+2.83,1.23+.4*Math.sin(x))
      const top=i%3===1 ? .76 : h
      plant('fern',x-1.1,top,z-1.4,2.32)
      plant('vine',x-1,top,z+.21,3)
    }
  }

  // Rear layers are real forest geometry. Mist pushes the crowns into the distance.
  for(let i=0;i<58;i++){
    const x=rng()*153-76, z=-14-rng()*21
    rock(x,-3.4,z,3+rng()*4,4.1+rng()*3,3.9,.95)
    const bend=rng()*7-3
    const lower:XYZ=[x+bend*1.4,17,z], upper:XYZ=[x+bend*.8,26,z-2]
    wood([x,-4,z,1.2],[x,2,z,.94],[x+bend,8,z+1,.68],[...lower,.61],
      [...upper,.49],[x+bend*2,53,z,.28])
    crowns.push({lower,upper})
    wood([x+bend,8,z+1,.52],[x+bend+3,10,z+1,.38],
      [x+bend+6,12+bend*.42,z+3,.19],[x+bend+6.75,15+bend*.42,z+2,.022])
    plant('palm',x,1.4,z,3.6+rng()*3.6)
    plant('palm',x+bend,7,z,3+rng()*4)
  }
  for(let i=0;i<52;i++){
    const x=rng()*140-70, z=-9-rng()*4
    const h=1+rng()*2
    const w=1+rng()*1.8
    rock(x,-3.94,z,w,5.15,2,.94)
    plant('fern',x,.54,z,1.25+rng()*1.8+h*.1)
    plant('sword',x,bed(x,z+1.85),z+1.85,1.36+rng()*1.7)
  }

  for (const [x,y,z,s] of [[-9.95,1.3,1.6,2.26],[-4.24,.31,-4.7,1.05],[10,1.24,-1.38,1.83],
    [7.24,4.62,.2,1.06],[-8,4.61,-4.35,1.67],[-12,3.5,-2.1,1.6]]) plant('flame',x,y,z,s)
  for (const [x,y,z,s] of [[-10.22,4.45,-3.24,3.9],[-11.81,1.42,1.3,3.39],[-9.65,1.08,-1.35,2.34],
    [-4.27,.27,-5.66,2.36],[7.12,.67,-3.27,2.72],[9.9,1.23,-2,3.77],[12.12,2.8,-3.5,5],
    [11.23,5.8,-.5,3.61],[-5.19,4.28,-5.65,2.62],[-10.4,5.03,-5,6.55]]) plant('palm',x,y,z,s)
  for(const [x,y,z,s] of [[-9,4.65,-3.07,2.3],[-4.43,4.54,-4.26,2.65],[-4.28,2,-2.8,1.35],
    [-9,1.23,.2,1.52],[5.37,.54,-5.33,2.63],[8.36,4.55,.03,2.2],[10.34,1.73,-2,2.8],
    [-8.2,6.92,-1.2,2.6],[2.1,.16,-10,1.3],[10.7,5.94,-.4,2.78]]) plant('fern',x,y,z,s)
  for (const [x,y,z,s] of [[-8.9,4.7,-3.06,3],[-4.14,4.55,-3.29,2.28],[4.4,4.64,.04,2.81],
    [5.7,4.38,.12,3.83],[8.13,4.43,.06,2.7],[3.84,4.41,1.35,1.49],[-7.81,7.02,.1,2.19],
    [9.16,-1.47,1.17,2.02],[5.33,-2.15,1.75,1.51],[-8,-2.96,1.76,1.61]]) plant('vine',x,y,z,s)

  // Underwater garden, tall at the banks and low at the passage entrances.
  for (const [x,z,s] of [[-10.5,3.7,3.36],[-9.2,2.22,2.36],[-4.98,-2.65,4.45],[-3.52,.58,3.21],
    [-8.81,3.81,1.67],[4.22,-2.53,2.51],[7.36,-1.74,3.36],[10.6,1.11,4.84],[11.51,3.7,3.11],
    [-2.17,-6.34,2.8],[2.61,-7.35,3.1],[-6.55,4.4,1.07],[6.04,4.48,1.44]]) {
    plant('sword',x,bed(x,z)-.12,z,s)
  }
  for (const [x,y,z,s] of [[-8.72,-2.0,1.49,2],[-9.12,-4.51,3.12,1.37],
    [-5.4,-3.2,1.73,1.43],[9.45,-5.94,2.91,1.31],[-7.42,-2.81,.7,1.62]]) plant('lotus',x,y,z,s)
  for(let i=0;i<450;i++){
    const x=rng()*126-63, z=rng()*17-10
    if(Math.abs(x)<5 && z>-4 || Math.abs(x)<11 && z>4.9) continue
    const gap=Math.abs(x+7)<1.4 && z>-3
    plant(i%4===0?'sword':i%4===1?'lotus':'grass',x,bed(x,z)-.07,z,(gap?.39:i%4===0?3:1.45)*(.48+rng()*.78))
  }
  // Tapering branchlets around the main arch leave the centre open.
  wood([8.23,1.34,-.48,.48],[7.26,1.05,.05,.34],[6.32,1.34,.07,.18],[5.96,1.87,-.21,.028])
  wood([4.8,4.85,-.19,.19],[4.53,5.66,.33,.13],[4.94,6.33,.51,.022])
  wood([4,4.28,1.38,.12],[3.19,4.03,1.17,.091],[2.42,4.12,.97,.018])
  wood([2.94,-1.85,.12,.13],[1.8,-2.49,.17,.085],[1.04,-2.89,.44,.025])
  wood([2.39,-4.45,1.37,.19],[2.14,-5.64,.75,.136],[2.38,-6.52,.58,.06],[1.87,-8.31,-.04,.011])
  wood([3.49,-3.17,1.27,.22],[2.78,-3.67,1.82,.14],[2.03,-3.64,2.19,.07],[1.5,-3.93,2.22,.019])
  wood([7.61,-2.96,1.58,.29],[7.43,-3.82,2.18,.2],[7.69,-4.56,2.42,.137],[7.4,-5.22,2.75,.032])
  wood([9.47,-2.49,1.74,.22],[9.94,-3.15,2.67,.17],[9.8,-3.75,2.99,.022])
  wood([10.75,-3.9,2,.24],[11.46,-4.43,2.61,.13],[11.77,-5.18,2.46,.028])
  // Broken slate and a foreground shingle shelf anchor the near edges.
  for (const [x,z,r] of [[-9,5.31,1.84],[-7.42,5.71,1.32],[-5.79,5.71,.74],[-4.66,6.57,.94],
    [7.99,6.48,1.53],[9.37,5.21,1.71],[6.31,6.44,.85],[11.27,3.14,1.54],
    [-9,2.81,1.61],[-11.34,4.54,2.02],[-3.3,-1.72,1.13],[3.84,-.44,1.41]]){
    rock(x,bed(x,z),z,r,r*.61,r*.86,.48)
    plant('lotus',x+.13,bed(x,z)+r*.45,z,.43+r*.37)
  }
  for (const [x,y,z,s] of [[-10.87,.95,1.65,1.6],[-8.74,1.04,1.21,1.29],[-7.97,2.06,-2.24,.85],
    [-9,4.21,-3.87,1.76],[-4.71,4.51,-3.71,1.4],[9.66,1.6,-1.15,1.83],[8.9,4.98,-.82,2.09],
    [8.25,.46,.14,1.62],[4.39,.41,-5.78,1.7],[10.3,1.62,-1.33,1.59],[-3.72,.16,-5.11,1.16]]){
    plant('fern',x,y,z,s)
    plant('lotus',x+.22,y-.08,z+.33,s*.68)
  }
  plant('flame',-9.74,1.47,2.23,1.67)
  plant('flame',8.89,1.47,-.74,1.93)
  plant('vine',-9.13,.83,2.77,2.09)
  plant('vine',-8.3,7.17,-1.44,2.46)
  plant('vine',4.25,4.23,1.51,1.69)
  for(let i=0;i<76;i++){
    const x=(rng()>.5?-1:1)*(5.34+rng()*6.67), z=2.2+rng()*4.05
    plant(i%2?'lotus':'grass',x,bed(x,z)-.1,z,.43+rng()*.75)
  }
  for(const side of [-1,1]){
    // Turn the escarpment back along each end of the pool. The near cap
    // hides the ends of the sand and surface even at an oblique viewpoint.
    for(let j=0;j<9;j++) {
      const x=side*(61+rng()*2), z=7-j*3.7
      rock(x,-3,z,3.15,7,4.34,.72)
      rock(x,4.5,z-1,3.36,4.95+rng()*4,4.6,.89)
      plant('palm',x-side*1.6,3.41,z,4.9)
      plant('fern',x-side*2.15,1.42,z,3.64)
      plant('vine',x-side*2.16,2.68,z,3.53)
      plant('sword',x-side*3.47,bed(x,z),z,4.25)
    }
    for(let i=0;i<60;i++){
      const x=side*(14+rng()*43),z=rng()*9-3
      const a=.6+rng()*1.32
      rock(x,bed(x,z)+.03,z,a,a*(.32+rng()*.53),a*.85,.29+rng()*.46)
      plant('sword',x-.9*a,bed(x,z),z+.24,a*1.65)
    }
  }
  // The western lagoon is crossed by a fallen, forked trunk.
  wood([-48,-6.81,3.4,1.04],[-45,-4.18,2.87,1.24],[-41,-3.35,1.47,1.13],
    [-38,-3.08,1.58,.81],[-35.43,-.37,1.42,.5],[-33.54,1.82,1.31,.25])
  wood([-41,-3.4,1.39,.68],[-40.19,-1.53,-.29,.53],[-38.63,.31,-1.24,.32],
    [-37.21,1.01,-1.26,.22],[-35.36,1.23,-2.53,.017])
  wood([-45,-4.16,2.93,.69],[-43.24,-4.46,3.74,.43],[-40.24,-5.81,4.52,.27],[-39,-8.04,4.21,.11])
  wood([-42.9,-3.82,1.84,.62],[-44.64,-5.8,-.43,.43],[-42.45,-8.03,-2.31,.14])
  wood([-31.67,2.7,-1.24,.81],[-33.08,4.72,-1.13,.64],[-35.95,4.43,.12,.46],[-38.74,4.51,.9,.24],[-41.75,6.4,-.1,.083])
  plant('vine',-36.91,4.5,.31,4.1)
  plant('vine',-38.39,4.45,.9,2.2)
  plant('fern',-35.23,4.78,.15,1.94)
  for(const [x,y,z] of [[-44,-3.01,2.81],[-42,-2.56,1.74],[-38,-2.46,1.82],[-45.52,-3.75,3.24]]){
    plant('lotus',x,y,z,1.21)
    plant('grass',x-.52,y-.3,z,1.38)
  }
  // Offset pillars form two adjoining arches on the eastern sand flat.
  for(const [x,w,y] of [[28.42,1.49,-5.61],[34.12,1.39,-5.13],[40.78,1.92,-5.6]]){
    rock(x,y,3,w,3.53,1.69,.5)
    rock(x-.5,y+.41,3.14,w+.45,.91,1.84,.56)
    plant('lotus',x-.91,y+1.17,3.94,1.33)
    plant('sword',x+1.08,bed(x,3.5),3.82,2.28)
  }
  rock(31.43,-2.86,2.67,4.46,.71,2.14,.62)
  rock(37.36,-2.1,3.04,4.89,.89,1.82,.48)
  rock(34.48,-1.14,2.32,2.71,.89,1.86,.58)
  rock(34.09,-.16,2.31,2.36,.84,1.47,.98)
  plant('flame',33.77,.36,2.47,2.14)
  plant('fern',34.68,.36,2.31,1.93)
  for(const x of [29.44,30.22,31.29,36.22,38.83]){
    plant('vine',x,x<33?-2.5:-1.79,4.14,1.37+rng())
    plant('lotus',x,x<33?-2.38:-1.76,3.52,1.09)
  }
  const loft=canopy({wood,rock,plant,rng},islets,crowns)
  // Tie the small shoreline overhangs back into the bank. Leave the
  // undersides open at the two passages and clear of the front swim lane.
  for(const [x,,z] of islets){
    const w=1.12+rng()*.56
    rock(x-1.65,-3.58,z+2.28,w,3.98,1.26,.27)
    rock(x-1.86,-6.47,z+2.34,w+.51,2.12,1.59,.44)
    plant('lotus',x-1.6,-5.04,z+3.62,1.08)
  }
  rock(-3.45,-3.95,-7.26,1.64,4.14,1.41,.38)
  rock(5.09,-4.19,-6.51,1.53,4.31,1.62,.32)
  rock(6.51,-5.88,-5.39,1.34,2.95,1.29,.34)
  rock(-9.68,-6.73,.34,1.54,2.83,2.16,.33)
  // Feet, flies, sight and rendering use the same wood, including the
  // dip just above the pool where Octa can reach the lower fork.
  const {trails,supports}=climbingWood(wood,plant,loft)
  wood([-1.57,.91,3.3,.11],[-2.18,1.08,3.02,.068],[-2.89,1.18,3.09,.018])
  wood([4.43,2.21,3.12,.16],[4.24,2.57,2.52,.12],[3.55,3.12,1.77,.03])
  plant('lotus',-2.3,1.07,3.02,.54)
  plant('fern',4.16,2.53,2.4,.85)
  plant('vine',5.78,2.45,2.92,1.55)
  // A mossy shelf extends the crown of the boulder beneath the radio.
  rocks.push({center:new Vector3(22.4,-5.25,-1.03),radii:new Vector3(1.48,.82,1.76),moss:.87,seed:4472})
  // A broken fork of the west exit root catches the back of the tire.
  wood([-6.73,-2.52,3.98,.13],[-6.96,-3.19,4.28,.144],[-7.6,-3.69,5.17,.115],
    [-7.88,-3.81,5.29,.092],[-8.32,-3.93,5.23,.024])
  // Keep the broken screen and the lobster pot clear of tall swords.
  for(const plant of plants){
    const {x,y,z}=plant.p
    if(y< -5 && z>3.08 && (Math.abs(x+19.94)<2.08 || Math.abs(x-46.4)<2.06))plant.size=Math.min(plant.size,.73)
  }
  return {rocks,limbs,plants,trails,supports}
}
export type Habitat = ReturnType<typeof habitat>
