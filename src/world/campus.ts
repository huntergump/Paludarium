import { Box3, Euler, Matrix4, Vector3 } from 'three'

const v=(x:number,y:number,z:number)=>new Vector3(x,y,z)
// Origin of each salvage mesh. Positive z faces the front glass.
export const cabin=v(-49.26,-3.22,3.1)
// The torn side faces the incoming westward camera. The mesh, desks,
// entrances and collision panels all share this pose.
export const attitude=new Euler(-.105,.2,0,'YXZ')
const wreck=new Matrix4().makeRotationFromEuler(attitude).setPosition(cabin)
const inverse=wreck.clone().invert()
export const onBoard=(x:number,y:number,z:number)=>v(x,y,z).applyMatrix4(wreck)
export const monitor=v(-19.94,-4.76,2.2)
export const computerYaw=-.36
const desk=new Matrix4().makeRotationY(computerYaw).setPosition(monitor)
const intoDesk=desk.clone().invert()
export const trap=v(46.4,-6.14,1.82)
export const office=v(22.38,-3.86,-.42)
export const jarScale=.96
export const hatch=office.clone().add(v(0,1.23,0))
export const jarRim=office.clone().add(v(.04,.57,.04))
export const inspection=office.clone().add(v(-1.36,1.37,.91))
export const bunk=onBoard(-2.02,-.25,.86)
export const boarding=onBoard(-2.02,-.25,2.9)
export const screen=v(0,.04,.14).applyMatrix4(desk)
export const pen=trap.clone().add(v(.04,.11,.14))
export const aisle=onBoard(-.86,.06,1.29)
export const approach=[aisle,screen,pen].map((p,i)=>p.clone().setZ([6.72,5.02,4.72][i]))

// Open volumes bounded by individual panels. A* and free swimming share
// the same walls so the openings work at recess and during alarms, too.
export type Panel={box:Box3,name:string,radius:number,local?:{box:Box3,inverse:Matrix4}}
export const panels:Panel[]=[]
function frame(p:Vector3,name:string){
  return (x:number,y:number,z:number,w:number,h:number,d:number)=>{
    const box=new Box3().setFromCenterAndSize(v(x,y,z),v(w,h,d))
    if(p===cabin)panels.push({box:box.clone().applyMatrix4(wreck),local:{box,inverse},name,radius:0})
    else if(p===monitor)panels.push({box:box.clone().applyMatrix4(desk),local:{box,inverse:intoDesk},name,radius:0})
    else panels.push({box:box.translate(p),name,radius:0})
  }
}
const hull=frame(cabin,'Fuselage')
hull(-5.96,0,0,6.1,4.28,4.3)
hull(4.54,0,0,2.92,4.26,4.27)
hull(0,0,-1.73,6.26,4,.95)
for(const s of [-1,1]){
  hull(0,s*1.82,0,6.3,.66,3.54)
  hull(0,s*1.47,1.76,6.3,.28,.39)
}
const crt=frame(monitor,'Computer')
crt(0,0,-1.15,2.96,2.36,.36)
crt(0,-1.2,0,3.52,.72,2.44)
crt(0,1.18,0,3.52,.46,2.44)
for(const s of [-1,1])crt(s*1.48,0,0,.56,2.46,2.44)
crt(0,-1.77,0,2.16,.46,1.51)
crt(0,-2.46,0,3.69,.86,2.9)
// The keyboard slopes off a mossy stone. Render and test it in the
// same local frame so the raised back can't block the nearby jar cove.
export const keyboard=new Matrix4().makeRotationFromEuler(new Euler(.64,-.09,0,'YXZ')).setPosition(0,-2.684,2.39)
const keys=new Box3().setFromCenterAndSize(v(0,.051,0),v(3.41,.44,1.28))
const keyPose=desk.clone().multiply(keyboard)
panels.push({box:keys.clone().applyMatrix4(keyPose),local:{box:keys,inverse:keyPose.clone().invert()},name:'Computer',radius:0})
const pot=frame(trap,'Lobster trap')
pot(0,0,-1.16,4.43,3.22,.13)
pot(0,-1.52,0,4.46,.29,2.51)
pot(0,1.41,0,4.46,.34,1.69)
for(const s of [-1,1]){
  pot(2.15*s,0,0,.16,3.1,2.55)
  pot(s*1.63,0,1.1,1.13,3.07,.39)
  pot(0,s*1.13,1.08,2.26,.44,.42)
}
const glass=frame(office,'Principal’s jar')
glass(0,-.53,0,1,.11,1)
for(let i=0;i<16;i++){
  const a=i*Math.PI/8
  glass(.505*Math.cos(a),.01,.505*Math.sin(a),.135,1.06,.135)
}
export const doorways=[hatch,office,bunk,boarding,screen,pen,aisle,...approach]
