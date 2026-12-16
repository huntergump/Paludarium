import { Box3, Vector3 } from 'three'

const v=(x:number,y:number,z:number)=>new Vector3(x,y,z)
// Origin of each salvage mesh. Positive z faces the front glass.
export const cabin=v(-49.26,-3.22,3.52)
export const monitor=v(-19.94,-5.47,2.98)
export const cage=v(46.4,-5.79,1.82)
export const office=v(-24.72,-3.52,2.32)
export const hatch=office.clone().add(v(0,2.25,0))
export const jarRim=office.clone().add(v(.16,1.12,.28))
export const inspection=office.clone().add(v(1.83,1.65,-.55))
export const bunk=cabin.clone().add(v(-2.02,-.25,.86))
export const boarding=bunk.clone().add(v(0,0,2.05))
export const screen=monitor.clone().add(v(-.12,.06,.14))
export const pen=cage.clone().add(v(.24,.06,.14))
export const aisle=cabin.clone().add(v(-.86,.06,1.29))
export const approach=[aisle,screen,pen].map((p,i)=>p.clone().setZ([6.72,5.02,4.72][i]))

// Open volumes bounded by individual panels. A* and free swimming share
// the same walls so the openings work at recess and during alarms, too.
export const panels:{box:Box3,name:string,radius:number}[]=[]
function frame(p:Vector3,name:string){
  return (x:number,y:number,z:number,w:number,h:number,d:number)=>{
    panels.push({box:new Box3().setFromCenterAndSize(v(x,y,z).add(p),v(w,h,d)),name,radius:0})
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
crt(0,0,-.92,3.52,3.26,.29)
crt(0,-1.36,0,3.5,1.05,2.18)
crt(0,1.26,0,3.5,.56,2.18)
crt(1.46,0,0,.6,2.56,2.17)
crt(-1.54,0,0,.41,2.56,2.17)
const bars=frame(cage,'Cage')
bars(0,0,-1.13,3.96,3.88,.12)
for(const s of [-1,1]){
  bars(1.93*s,0,0,.14,3.9,2.43)
  bars(0,1.87*s,0,4,.2,2.43)
  bars(s*1.55,0,1.16,.84,3.9,.14)
}
for(let i=0;i<5;i++)bars(-1.25-.163*i,-.27,1.42+.4*i,.37,3.41,.67)
const glass=frame(office,'Principal’s jar')
glass(0,-1.15,0,2.18,.24,2.18)
for(let i=0;i<20;i++){
  const a=i*Math.PI/10
  glass(1.05*Math.cos(a),.06,1.05*Math.sin(a),.31,2.29,.31)
}
export const doorways=[hatch,office,bunk,boarding,screen,pen,aisle,...approach]
