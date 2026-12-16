import { SphereGeometry, Vector3 } from 'three'
import { bead } from './crabModel.ts'
import { MeshData, V } from './mesh.ts'
import { line, metal, paint, prop } from './keepsakes.ts'
import { beetleYaw } from './raceSalvage.ts'
import { den } from './reef.ts'
import type { Uniforms } from './space.ts'

const {sin,cos,PI}=Math
const sun=0xffac21,cream=0xffeac0,chrome=0xbcd4d8,ink=0x151324,glass=0x20435a,rust=0x793821
const sphere=new SphereGeometry(1,26,16)

// The missing passenger door and the torn-open ragtop give Octa a
// real way in. All measurements are relative to her sleeping position.
export function beetle(u:Uniforms){
  const g=new MeshData()
  function oval(p:Vector3,size:Vector3,color:number,roll=0,kind=metal,yaw=0){
    const start=g.xyz.length
    bead(g,p,size,color,kind,roll,sphere)
    if(!yaw)return
    for(let i=start;i<g.xyz.length;i+=3){
      const a=g.xyz[i]-p.x,b=g.xyz[i+2]-p.z
      g.xyz[i]=p.x+a*cos(yaw)+b*sin(yaw)
      g.xyz[i+2]=p.z+b*cos(yaw)-a*sin(yaw)
    }
  }
  function panel(rings:number[][],color:number,kind=paint){
    for(const [i,[x,y,z,h,w]] of rings.entries()){
      for(let j=0;j<=24;j++){
        const a=j*PI/12
        const k=g.point(V(x,y+h*cos(a),z+w*sin(a)),color,kind)
        if(i && j)g.quad(k-26,k-25,k,k-1)
      }
    }
  }
  // Both doors have rusted away. Keep the original running boards.
  oval(V(0,-.14,0),V(1.57,.105,.662),ink)
  panel([[.48,.31,0,.35,.615],[.74,.29,0,.356,.655],[1.04,.255,0,.31,.63],
    [1.37,.21,0,.23,.49],[1.55,.11,0,.16,.38],[1.62,.084,0,.07,.04]],sun)
  panel([[-1.57,.12,0,.13,.24],[-1.46,.21,0,.24,.49],[-1.16,.272,0,.344,.615],
    [-.83,.31,0,.376,.625],[-.47,.307,0,.36,.61]],sun)
  // The curved back and windscreen. Two narrow pillars frame an open roof.
  for(const s of [-1,1]){
    const front=s>0
    const x=front?.705:-.887
    const tilt=front?-1.217:1.032
    oval(V(x,1.165,0),V(front?.795:.914,.107,.589),cream,tilt,paint)
    oval(V(x+.057*s,1.182,0),V(front?.69:.82,.095,.51),glass,tilt)
    line(g,[V(x+.025*s,1.52,.27),V(x+.093*s,1.33,.27),V(x+.046*s,1.386,.16),V(x+.192*s,1.013,.32)],.009,chrome)
    const z=s*.508
    // The old sunroof bows are bent up. A sleeper fits below the opening.
    line(g,[V(-1.34,.444,z),V(-1.18,.87,z),V(-.86,1.46,z),V(-.586,1.81,z),
      V(-.421,1.967,z),V(-.235,2.067,z),V(.015,2.091,z),V(.23,2.052,z),
      V(.417,1.957,z),V(.576,1.72,z),V(.76,1.1,z),V(.875,.578,z)],.061,cream,paint)
    line(g,[V(-.53,.019,z),V(-.603,.578,z),V(-.599,1.026,z)],.043,rust)
    line(g,[V(-.52,-.011,z),V(.548,-.011,z),V(.532,.611,z),V(.456,1.02,z)],.029,cream)
    oval(V(-.027,-.024,s*.639),V(.74,.047,.104),ink)
    line(g,[V(-.71,.013,s*.709),V(.63,.013,s*.709)],.015,chrome)
    for(const end of [-1,1]){
      const wheelX=end*1.02
      // Bulging mudguards and deeply set whitewall tyres.
      oval(V(wheelX,.29,s*.524),V(.57,.31,.278),sun,-end*.12,paint)
      const y=.116+(s>0 && end>0?-.038:0)
      for(const [off,r,depth,c] of [[.652,.339,.149,ink],[.771,.253,.045,cream],
        [.791,.213,.042,rust],[.821,.146,.039,chrome],[.857,.07,.014,ink]]){
        oval(V(wheelX,y,off*s),V(r,r,depth),c)
      }
    }
    for(const [x,w,h,c] of [[1.457,.054,.151,ink],[1.49,.063,.131,chrome],[1.523,.052,.107,0xffee9e]]){
      oval(V(x,.367,.558*s),V(w,h,h),c,-.31,metal,-.21*s)
    }
    oval(V(-1.483,.342,s*.538),V(.06,.115,.089),0xc02612,.32)
    oval(V(1.071,.592,s*.528),V(.095,.045,.046),0xff7210,-.2)
    line(g,[V(s*1.46,.09,-.718),V(s*1.635,.093,-.536),V(s*1.706,.107,.02),
      V(s*1.65,.105,.571),V(s*1.43,.09,.697)],.048,chrome)
    for(const d of [-1,1])oval(V(1.682,.137,.328*d),V(.049,.112,.032),chrome)
  }
  line(g,[V(.705,.664,0),V(1.054,.57,0),V(1.37,.453,0),V(1.579,.272,0)],.018,cream)
  for(let j=0;j<6;j++)line(g,[V(-1.327+j*.05,.492+j*.019,.32),V(-1.315+j*.05,.499+j*.019,.02)],.018,ink)
  // A few stubborn colonies on the roof seam and rear fender.
  for(let i=0;i<24;i++){
    const p=i<13?V(-.73+.383*sin(i*8),.608+.061*sin(i*5),.421+.16*cos(i*4)):
      V(-.68+.026*(i-13),1.69+.033*(i-13),.46+.06*sin(i*3))
    oval(p,V(.096,.044,.079),[0x52722c,0xa4b632,0x7d9326][i%3])
  }
  // Widen the door opening without stretching the wheels and bumpers.
  for(let i=0;i<g.xyz.length;i+=3){
    const x=g.xyz[i]
    g.xyz[i]+=Math.max(-.39,Math.min(.39,x*.94))
  }
  const home=prop(g,u,'Octa’s battered Beetle')
  home.position.copy(den)
  home.rotation.y=beetleYaw
  return home
}
