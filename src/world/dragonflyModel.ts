import { DoubleSide, Group, MathUtils, Mesh, MeshBasicMaterial, SphereGeometry, type Frustum } from 'three'
import type { AirCrew } from './dragonfly.ts'
import { MeshData, sweep, V } from './mesh.ts'
import { bead, enamel } from './crabModel.ts'
import { line } from './keepsakes.ts'
import { inView, ResidentRig, type Uniforms } from './space.ts'

const ink=0x122038,cream=0xfce094
const {sin,cos,PI}=Math
const shape=new SphereGeometry(1,12,8)
function thorax(color:number,bands:number){
  const g=new MeshData()
  bead(g,V(.02,0,0),V(.091,.061,.052),ink)
  bead(g,V(.022,.016,0),V(.078,.055,.054),color)
  bead(g,V(.127,.013,0),V(.063,.049,.064),ink)
  for(const s of [-1,1]){
    bead(g,V(.137,.033,.039*s),V(.048,.052,.039),color,13)
    bead(g,V(.154,.042,.065*s),V(.027,.03,.015),ink)
    bead(g,V(.17,.055,.074*s),V(.009,.009,.008),0xffffff,14)
    for(let j=0;j<3;j++){
      const x=.063-.053*j
      line(g,[V(x,-.023,s*.021),V(x+.039,-.039,s*.071),V(x-.013,-.091,s*.079),V(x+.013,-.093,s*.083)],.005,ink)
      line(g,[V(x,.034,s*.045),V(x-.023,-.006,s*.05)],.005,cream)
    }
  }
  for(let i=0;i<9;i++){
    const a=-.044-i*.045,r=.023-.001*i
    const p=V(a,.009+i*.004,0)
    sweep(g,[p,V(a-.036,p.y+.003,0),V(a-.046,p.y+.004,0)],[r,r,r*.93],10,i%bands===0?cream:color,15,0)
    bead(g,p,V(.009,r*1.06,r*1.06),ink,15,0,shape)
  }
  bead(g,V(-.45,.045,0),V(.019,.018,.017),ink)
  return g.build()
}
function foil(back:boolean){
  const sheet=new MeshData(),veins=new MeshData()
  const point=(v:number,side:number)=>{
    const width=(back?.063:.047)*Math.sin(PI*v)**.52
    return V((back?-.236:.111)*v+side*width,.024*sin(v*PI),v*(back?.386:.452))
  }
  for(const s of [-1,1]){
    const path=Array.from({length:17},(_,i)=>point(i/16,s))
    line(veins,path,.0029,ink)
    line(veins,[point(.71,s),point(.85,s)],.0064,0x48301d)
  }
  for(let j=0;j<=16;j++){
    const v=j/16,k=sheet.point(point(v,1),cream,15)
    sheet.point(point(v,-1),cream,15)
    if(j)sheet.quad(k-2,k-1,k+1,k)
    if(j%2 && j<15)line(veins,[point(v,-1),point(v+.047,.51),point(v+.095,1)],.0011,0x42777b)
  }
  line(veins,[point(0,0),point(.44,.35),point(.96,0)],.0025,0x407884)
  return {sheet:sheet.build(),veins:veins.build()}
}

export function dragonflyModels(air:AirCrew,uniforms:Uniforms){
  const group=new Group(),material=enamel(uniforms)
  const membrane=new MeshBasicMaterial({color:0xabeef2,transparent:true,opacity:.36,side:DoubleSide,depthWrite:false,forceSinglePass:true})
  const foils=[foil(false),foil(true)]
  const animate=air.members.map(d=>{
    const rig=new ResidentRig()
    group.add(rig)
    let body:Mesh|undefined,seed=-1,heading=0,last=0
    const wings=[1,-1].flatMap(side=>foils.map(({sheet,veins},i)=>{
      const wing=new Group()
      wing.position.set(i?-.017:.061,.045,0)
      wing.scale.z=side
      wing.add(new Mesh(sheet,membrane),new Mesh(veins,material))
      rig.add(wing)
      return {side,wing,i}
    }))
    return (lens?:Frustum)=>{
      rig.visible=d.alive && inView(lens,d.position,1)
      if(!rig.visible)return
      if(seed!==d.seed){
        seed=d.seed
        last=0
        if(body){rig.remove(body);body.geometry.dispose()}
        body=new Mesh(thorax(d.colour[1],2+seed%4),material)
        rig.name=d.name
        rig.add(body)
      }
      const t=d.time,v=d.velocity,speed=v.length()
      const searching=d.order==='lookout' && !d.path.length
      const dt=Math.max(0,t-last)
      last=t
      if(d.watchingSubject)heading=Math.atan2(d.position.z-d.watchingSubject.z,d.watchingSubject.x-d.position.x)
      else if(Math.hypot(v.x,v.z)>.01)heading=Math.atan2(-v.z,v.x)
      const yaw=rig.rotation.y,gap=heading-yaw
      rig.rotation.order='YXZ'
      const scan=searching?.56*sin(t*2.1):0
      rig.rotation.y=yaw+Math.atan2(sin(gap+scan),cos(gap+scan))*(1-Math.exp(-17*dt))
      rig.rotation.z=searching?-.38+.12*cos(t*4.2):d.perch?.04:.32*Math.tanh(v.y)-.06*speed
      rig.rotation.x=d.perch?0:.35*sin(gap)
      rig.position.copy(d.position)
      if(!d.perch)rig.position.y+=.039*sin(t*9)
      for(const {side,wing,i} of wings){
        wing.rotation.x=-side*(d.perch?.16+.06*cos(t*2+i):.23+.66*sin(t*111+i*1.61))
        wing.rotation.y=-side*(d.perch?.26:MathUtils.clamp(speed*.026,0,.23))
      }
    }
  })
  return {group,update(lens?:Frustum){for(const f of animate)f(lens)}}
}
