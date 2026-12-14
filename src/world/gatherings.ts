import type { CrabPaths } from './crabPaths.ts'
import { V, MeshData, sweep } from './mesh.ts'
import { bead } from './crabModel.ts'
import { prop, metal } from './keepsakes.ts'
import type { Uniforms } from './space.ts'
import { margins } from './fashionData.ts'
import { bed } from './habitat.ts'

// Shared stops along existing paths. Soft fronds grow behind the path
// so grazers can pass through and a guest always has a place to land.
export const banks=[{edge:18,t:.86},{edge:25,t:.86}]
export const gardens=margins.map(edge=>({edge,t:.66}))
export function gatherings(paths:CrabPaths,u:Uniforms){
  const g=new MeshData()
  for(const [i,site] of [...banks,...gardens].entries()){
    const p=paths.point(site)
    const water=i>=2,side=i%2?1:-1
    const color=water?(side>0?0xec6686:0x9766fa):(side>0?0xf54323:0xff9f1b)
    for(const s of [-1,1]){
      const root=p.clone().add(V(s*(water?1.05:.69),-.08,water?-.92:-.29))
      if(water)root.y=bed(root.x,root.z)
      for(let j=0;j<9;j++){
        const a=j*2.4,h=.45+.32*Math.sin(j*23)**2
        const top=root.clone().add(V(.47*Math.sin(a),h,.33*Math.cos(a)))
        const mid=root.clone().lerp(top,.5).add(V(.11*s,0,0))
        sweep(g,[root,mid,top],[.045,.126,.002],7,j%2?0x69b130:0x247c53,metal,0)
      }
      for(let j=0;j<3;j++){
        const tip=root.clone().add(V((j-1)*.35,.92+.41*(1-j%2)+.09*s,.12*Math.cos(j)))
        sweep(g,[root,tip],[.039,.019],6,0x56872c,metal,0)
        for(let k=0;k<(water?10:7);k++){
          const a=k*2.4
          const offset=V(.128*Math.cos(a),.053*k-.13,.119*Math.sin(a))
          bead(g,tip.clone().add(offset),water?V(.068,.153,.071):V(.087,.187,.08),
            k>6?0xffcf70:color,metal,-.68*Math.cos(a))
        }
        bead(g,tip.clone().add(V(0,.23,0)),V(.097,.154,.102),0xffdf59,metal)
      }
    }
  }
  return prop(g,u,'Outer bank blooms and fan gardens')
}
