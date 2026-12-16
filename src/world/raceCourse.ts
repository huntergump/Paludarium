import { CatmullRomCurve3, Vector3 } from 'three'
import { inCabin, tire } from './raceSalvage.ts'

const v=(x:number,y:number,z:number)=>new Vector3(x,y,z)
// Separate the three lines vertically in open water. In the narrow
// passages they turn side by side, passing between the same uprights.
export const lanes=[-1,0,1].map(j=>{
  const open=(x:number,y:number,z:number)=>v(x,y+1.02*j,z+.19*j)
  const deep=(x:number,y:number,z:number)=>v(x,y-j,z-.19*j)
  const low=(x:number,y:number,z:number)=>v(x+.42*j,y,z)
  const bridge=(z:number,y:number)=>low(-7.1,y,z)
  const wheel=(along:number)=>tire.point(.43*j,along*.41,along)
  const cab=(z:number,y=1.34)=>inCabin(.42*j,y,z)
  const fork=(x:number,y:number,z:number)=>v(x+j*.37,y+j*.7,z+j*.22)
  const curve=new CatmullRomCurve3([
    // Stagger the start to compensate for the radii of the return turns.
    open([-13.92,-13.95,-12.396][j+1],-3.4,6.92),wheel(-1.3),wheel(0),wheel(1.2),
    bridge(3.32,-5.1),bridge(1.85,-5.1),bridge(.5,-5.51),
    bridge(-1.22,-6.03),bridge(-2.54,-6.06),
    v(-5.67,-6.05,-3.29+j*.42),v(-3.95,-5.92,-3.28+j*.42),
    deep(-2.91,-4.24,-2.8),deep(-1.5,-3.47,-4.71),deep(.25,-3.29,-4.98),
    deep(1.6,-3.84,-3.62),low(.72,-5.62,-1.73),
    cab(-2.1,1.65),cab(-1.18),cab(0),cab(1.25),cab(2.3,1.83),
    open(-3.4,-4.35,5.46),open(-2.35,-3.14,6.67),open(-.28,-2.59,6.3),
    open(1.6,-3.1,5.82),open(4.1,-3.61,4.3),
    fork(5,-4.8,1.5),fork(5.1,-4.69,-1.1),
    open(3.7,-3.1,-2.35),open(1.45,-3.36,-2.61),open(.2,-4.05,-1.45),v(.02,-3.72+j*.42,-.21),
    open(.25,-2.82,1.28),open(-.38,-3.64,3.84),
    open(.36,-4.43,5.56),open(4.4,-2.2,6.45),
    open(7.3,-3.7,6.75),open(10,-4,6.55),open(11.45,-3.4,5),open(9,-2.55,4.1),
    open(8.4,-2.45,5.2),open(10.4,-3,6.5),open(13.7,-4.4,6.5),
  ])
  curve.arcLengthDivisions=1600
  return curve
})

// Keep form independent of meter and preserve the motion of the tiny fins.
// The review harness replays this same speed law with the same draw.
export function racePace(id:number,meter:number,draw:number){
  const edge=id===0?(90-meter)*.0006:id===1?(75-meter)*.0007:(meter-55)*.0014
  return 1.11+draw*.19+edge
}
export function stroke(id:number,t:number){
  return 1+.09*Math.sin(t*.76+2*id)+.035*Math.sin(t*4+id)
}
export const ceremonySeconds=6.8
