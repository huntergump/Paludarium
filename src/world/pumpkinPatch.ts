import { Group, Mesh, Vector3 } from 'three'
import { bead } from './crabModel.ts'
import { line, prop, thread, keepsake, rind } from './keepsakes.ts'
import { pumpkinOffset } from './nightGarden.ts'
import { timber } from './terrain.ts'
import { painted } from './ink.ts'
import { MeshData, sweep, V } from './mesh.ts'
import { pumpkinDoor } from './patches.ts'
import type { NightGarden } from './nightGarden.ts'
import type { Uniforms } from './space.ts'

const {sin,cos,PI}=Math
function leaf(g:MeshData,at:Vector3,tip:Vector3,width:number,green:number){
  const span=tip.clone().sub(at)
  const side=V(-span.y,span.x,.06*span.z).normalize()
  const spine:Vector3[]=[]
  for(let i=0;i<=12;i++){
    const f=i/12
    const centre=at.clone().lerp(tip,f)
    centre.z+=.31*width*sin(PI*f)
    spine.push(centre)
    const w=width*sin(PI*f)**.82*(i%2?1:.84)
    for(let j=-1;j<=1;j++){
      const p=centre.clone().addScaledVector(side,w*j)
      p.z-=Math.abs(j)*width*.26*sin(PI*f)
      const k=g.point(p,green,thread,0,0,0,j===-1?.65:j===1?.9:1.27)
      if(i && j>-1)g.quad(k-4,k-3,k,k-1)
    }
  }
  line(g,spine,width*.033,0xd4e258,thread)
}

function gourd(){
  const g=new MeshData()
  // Revolve around the open doorway, then flute the rind about the
  // vertical stem. The first ring turns inward into a hollow entrance.
  const lip:Vector3[]=[]
  for(let i=0;i<=56;i++){
    const v=i/56
    for(let j=0;j<=112;j++){
      const a=2*PI*j/112
      const radius=.51+.053*cos(2*a)-.1*Math.max(0,-sin(a))
      const t=radius+(PI-radius)*v
      const x=cos(a)*sin(t),y=sin(a)*sin(t),z=cos(t)
      const Y=.848*y-.53*z,Z=.848*z+.53*y
      const u=Math.atan2(x,Z),bulge=(.5+.5*cos(10*u+.28*Y))**.44
      const r=(1.05+.165*bulge+.04*sin(3*u))*(1+.15*Y*Y)
      const p=V(x*r*1.12,.87+Y*(1-.15*Math.abs(Y)**6),Z*r-1.12)
      const tone=bulge<.28?0x8b2f11:bulge<.59?0xd8480b:bulge>.95?0xff9721:0xf8750d
      p.x+=.12*Y-.042*sin(3*u)
      p.y+=.04*cos(7*u)-.095*x
      const k=g.point(p,tone,rind,0,0,0,.91+.2*Y+.1*sin(u*33+Y*2))
      if(i && j)g.quad(k-114,k-113,k,k-1)
      if(!i)lip.push(p)
    }
  }
  for(const [i,p] of lip.entries()){
    const inner=V(p.x*.85,.42+(p.y-.42)*.82,p.z-.15)
    const k=g.point(p,0xffb33c,thread)
    g.point(inner,0xffdd77,thread)
    g.point(V(inner.x,.42+(p.y-.42)*.8,-.88),0x481623,thread)
    if(i){g.quad(k-3,k-2,k+1,k);g.quad(k-2,k-1,k+2,k+1)}
  }
  line(g,lip,.018,0x953910)
  bead(g,V(0,.44,-.88),V(.77,.65,.23),0x261129,thread)
  // Cork stem, spiral tendril and an overhanging vine.
  const stem=[V(0,1.63,-1.12),V(0,1.85,-1.11),V(-.12,2.11,-1.09),V(-.31,2.22,-.99),V(-.35,2.28,-.97)]
  sweep(g,stem,[.29,.165,.142,.124,.124],12,0x69511c,thread,0)
  for(let i=0;i<6;i++){
    const a=i*PI/3
    line(g,stem.map((p,j)=>p.clone().add(V(cos(a)*(j?.121:.27),.015,sin(a)*(j?.121:.27)))),.024,i%2?0x966532:0xb3a338,thread)
  }
  const coil=[V(-.06,1.82,-.97),V(.34,2.12,-1)]
  for(let i=0;i<=48;i++){
    const a=i*.24,r=.36-i*.006
    coil.push(V(.66-r*cos(a+.83),2.04+r*sin(a+.83),-.99+.007*i))
  }
  line(g,coil,.021,0x99bd38,thread)
  for(const s of [-1,1]){
    for(let j=0;j<4;j++)leaf(g,V(.02*s,1.8,-1.04),V(s*(.4+.24*j),1.24+.1*j,-.16-.155*j),.21,j%2?0x519327:0x3c731a)
    for(let j=0;j<5;j++)leaf(g,V(.54*s,0,-.35),V(s*(1.12+.2*j),.31+.43*sin(j),-.17-.15*j),.27,j%2?0x418526:0x649f1b)
    const vine=[V(.74*s,.05,-.36),V(1.09*s,-.09,-.05),V(1.06*s,-.46,0),V(.93*s,-.84,.12)]
    line(g,vine,.028,0x547323,thread)
    for(let j=1;j<4;j++)leaf(g,vine[j],vine[j].clone().add(V(s*(j%2?.27:-.24),-.34,.09)),.115,0x7bbe23)
  }
  // A bed of curled leaves between the forks.
  for(let i=0;i<11;i++){
    const t=i/10
    leaf(g,V(0,-.12,-1),V((t-.5)*2.8,.08+.04*sin(i),.22-.79*Math.abs(t-.5)),.26,i%2?0x6b8424:0x417231)
  }
  return g
}

export function pumpkinPatch(n:NightGarden,u:Uniforms){
  const group=new Group()
  const pumpkin=prop(gourd(),u,'Pumpkin’s hideaway')
  const base=n.pumpkin.paths.point(pumpkinDoor)
  pumpkin.position.copy(base).add(pumpkinOffset)
  pumpkin.position.z+=.32
  pumpkin.position.y-=.138
  pumpkin.rotation.z=-.085
  group.add(pumpkin)
  const branch=new MeshData()
  const points=[base.clone().add(V(0,-.24,0)),base.clone().add(V(-.18,-.17,-1.3)),
    pumpkin.position.clone().add(V(0,-.24,.21)),pumpkin.position.clone().add(V(-.19,-.27,-1.86))]
  timber(branch,{points,radii:[.26,.22,.31,.44],seed:128})
  for(const side of [-1,1]){
    const prongs=[points[2],V(.87*side,-.18,-.37).add(pumpkin.position),
      V(1.15*side,-.15,-.86).add(pumpkin.position),V(1.39*side,.25,-1.46).add(pumpkin.position)]
    timber(branch,{points:prongs,radii:[.26,.24,.19,.08],seed:523+side})
  }
  group.add(new Mesh(branch.build(),painted(u)))
  const material=keepsake(u)
  const plots=n.plots.map((p,i)=>{
    const g=new MeshData()
    for(let j=0;j<11;j++){
      const f=j/10
      leaf(g,V(0,0,-.07),V((f-.5)*1.08,.15+.22*sin(f*PI)+.09*cos(13*j),-.07-.17*sin(j*3)),.12,j%3===0?0x9bca2d:0x45933b)
    }
    const color=[0xffab15,0xe4f992,0xfcffff,0xa287ff,0x9dfff5,0xff6695,0xff6724][i%7]
    for(const s of [-1,1]){
      const top=V(.37*s,.39+.08*s,-.04)
      line(g,[V(0,0,-.08),top],.01,0x63952e,thread)
      for(let j=0;j<5;j++){
        const a=2*PI*j/5
        bead(g,top.clone().add(V(.046*cos(a),.046*sin(a),0)),V(.047,.027,.024),color,thread,a)
      }
      bead(g,top.clone().add(V(0,0,.03)),V(.028,.028,.02),0xffc735,thread)
    }
    const m=new Mesh(g.build(),material)
    m.position.copy(p)
    m.position.z-=.16
    group.add(m)
    return m
  })
  return {group,update(){
    for(const [i,m] of plots.entries()){
      const bite=n.bites[i]
      m.scale.y=1-.34*Math.min(1,bite/20)
      m.rotation.z=bite>62 || (bite>28 && bite<=31)?.13*sin(bite*13):0
    }
  }}
}
