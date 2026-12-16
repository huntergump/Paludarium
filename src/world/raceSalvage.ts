import { Matrix4, Vector3 } from 'three'
import { bed, burrow, type Limb } from './habitat.ts'
const v=(x:number,y:number,z:number)=>new Vector3(x,y,z)
export const beetleYaw=-.356
export const cabinPose=new Matrix4().makeRotationY(beetleYaw).setPosition(burrow[0],bed(...burrow)+.3,burrow[1])
export const inCabin=(x:number,y:number,z:number)=>v(x,y,z).applyMatrix4(cabinPose)
const hub=v(-8.43,-4.76,6.05)
const yaw=.78
export const tire={
  hub,radius:1.225,
  point:(x:number,y:number,z:number)=>v(x*Math.cos(yaw)+z*Math.sin(yaw),y,x*Math.sin(yaw)-z*Math.cos(yaw)).add(hub),
}

// Model and collision centerlines are shared. Leave the tire hollow.
const tau=2*Math.PI
export const tread=Array.from({length:33},(_,i)=>tire.point(
  tire.radius*Math.cos(i*tau/32),tire.radius*Math.sin(i*tau/32),0))
export const iron=(x:number,y:number,z=0)=>v(9.92+x-y*.071,-6.69+y,5.24+z+.1*x)
export const shank=[iron(0,-.36),iron(0,2.89)]
export const stock=[iron(-.77,2.35),iron(.77,2.35)]
export const flukes=[iron(-1.06,.97),iron(-.79,.56),iron(0,.25),iron(.81,.6),iron(1.08,.97)]
export const eye=Array.from({length:17},(_,i)=>iron(.236*Math.cos(i*tau/16),3.09+.236*Math.sin(i*tau/16)))
export const cup=v(6.2,-7.17,6.06)
const limb=(points:Vector3[],r:number):Limb=>({points,radii:points.map(()=>r),seed:0})
export const salvageSolids=[
  limb(tread,.284),limb(shank,.116),limb(stock,.092),limb(flukes,.157),limb(eye,.071),
  limb([cup,cup.clone().setY(cup.y+1.04)],.537),
]
