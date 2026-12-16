import { Group, Mesh, Vector3 } from 'three'
import type { Academy } from './academy.ts'
import { enamel, bead } from './crabModel.ts'
import { V, MeshData, sweep } from './mesh.ts'
import { lectern, office } from './schoolData.ts'
import type { Uniforms } from './space.ts'
import { bed } from './habitat.ts'

const brass=0xdd9d43,patina=0x408780,shadow=0x362b26,ivory=0xffebad,iron=0x637b85
const wire=(g:MeshData,p:Vector3[],r:number,c:number)=>sweep(g,p,p.map(()=>r),7,c,12,.15)
function loop(g:MeshData,p:Vector3,r:number,width:number,c:number){
  wire(g,Array.from({length:25},(_,i)=>V(p.x+r*Math.cos(i*Math.PI/12),p.y+r*Math.sin(i*Math.PI/12),p.z)),width,c)
}
function spring(){
  const g=new MeshData()
  wire(g,Array.from({length:56},(_,i)=>V(.085*Math.sin(.58*i),.005*i,.085*Math.cos(.58*i))),.016,brass)
  return g.build()
}

// Salvaged objects tied to stalks on the back side of each teaching lane.
function marker(room:number){
  const g=new MeshData()
  const p=(room===3?office:lectern(room)).clone()
  p.x-=.71;p.y-=.85;p.z-=.48
  const down=bed(p.x,p.z)-p.y-.2
  sweep(g,[V(-.1,down,-.6),V(.13,down*.6,-.46),V(-.09,-1.1,-.22),V(0,0,0)],
    [.12,.09,.052,.03],7,0x5e7440,12,.4)
  for(const side of [-1,1]){
    const root=V(0,down*.63,-.4)
    sweep(g,[root,V(side*.2,down*.53,-.35),V(side*.4,down*.32,-.39)],[.02,.108,.008],6,0x70a038,12,.2)
  }
  if(room===0){
    for(const [r,c,z] of [[.39,shadow,-.03],[.355,brass,0],[.327,ivory,.02]]){
      wire(g,[V(-r,-.28,z),V(r,-.28,z),V(r,.28,z),V(-r,.28,z),V(-r,-.28,z)],.039,c)
    }
    bead(g,V(0,0,0),V(.333,.266,.031),0x7b5e40)
    for(const s of [-1,1]){
      bead(g,V(.108*s,.066,.029),V(.097,.097,.043),ivory)
      bead(g,V(.108*s,.066,.067),V(.046,.046,.024),shadow)
    }
    bead(g,V(0,-.063,.05),V(.26,.11,.03),0xc59859)
    wire(g,[V(-.16,-.09,.088),V(0,-.057,.088),V(.16,-.09,.088)],.014,shadow)
  }else if(room===1){
    wire(g,[V(-.23,-.51,-.08),V(0,0,0),V(.15,.27,0)],.064,iron)
    for(let i=0;i<4;i++)wire(g,[V(-.14+i*.03,-.31+i*.063,.05),V(-.07+i*.03,-.33+i*.063,.05)],.013,ivory)
    bead(g,V(.18,.33,.01),V(.205,.283,.088),0xcda977,-.41)
    bead(g,V(.18,.33,.056),V(.168,.241,.073),0x4e6973,-.41)
  }else if(room===2){
    wire(g,[V(-.03,.17,-.05),V(.077,.49,0),V(.18,.41,0),V(.04,.12,0)],.031,0xd05d35)
    bead(g,V(0,0,0),V(.248,.236,.124),brass)
    loop(g,V(0,0,.108),.153,.021,shadow)
    wire(g,[V(.09,.11,0),V(.31,.11,0),V(.51,.115,0)],.102,brass)
    wire(g,[V(.265,.135,0),V(.338,.135,0)],.094,shadow)
  }else{
    loop(g,V(-.19,.23,0),.23,.061,brass)
    wire(g,[V(-.025,.07,0),V(.52,-.46,0)],.067,brass)
    for(const k of [.23,.4])wire(g,[V(k,.048-k,0),V(k+.14,.19-k,0)],.048,brass)
  }
  for(let i=0;i<3;i++)loop(g,V(0,-.2-i*.05,0),.086,.017,i===0?patina:shadow)
  return {p,geometry:g.build()}
}

export function schoolModel(a:Academy,u:Uniforms){
  const group=new Group(),material=enamel(u)
  for(let i=0;i<4;i++){
    const m=marker(i),obj=new Mesh(m.geometry,material)
    obj.position.copy(m.p)
    group.add(obj)
  }
  const springGeometry=spring()
  const finds=Array.from({length:8},()=>{
    const obj=new Mesh(springGeometry,material)
    group.add(obj)
    return obj
  })
  const lab=lectern(1)
  function prop(color:number,x:number,y:number,z:number){
    const g=new MeshData()
    bead(g,V(0,0,0),V(x,y,z),color)
    const obj=new Mesh(g.build(),material)
    group.add(obj)
    return obj
  }
  const bubbles=[prop(0xaaf1ff,.082,.082,.082),prop(0x8cdefb,.145,.145,.145)]
  const seeds=[prop(brass,.089,.112,.082),prop(0xbee04a,.086,.114,.08)]
  const leaf=prop(0x78b93c,.42,.066,.21)
  const beads=Array.from({length:4},()=>prop(0xffb857,.069,.069,.069))
  const mouth=new Vector3()
  function update(){
    for(const [i,obj] of finds.entries()){
      obj.visible=false
      if(a.school.drill?.active || !a.exhibit)continue
      const id=a.groups[a.exhibit[1]][i]
      if(a.hasSpring(id)){
        const f=a.fish[id]
        obj.visible=true
        mouth.set(.49*f.type.length,-.185,0).applyQuaternion(f.facing)
        obj.position.copy(f.position).add(mouth)
        obj.rotation.z=.27*Math.sin(f.time*3)
      }else if((a.phase==='home'||a.period===8) && a.exhibit[0]===a.day+1 && !(a.exhibit[2]&(1<<id))){
        obj.visible=true
        obj.position.copy(a.pickup(i))
        obj.position.y-=.34
      }
    }
    const live=a.lab.active && !a.school.drill?.active
    for(let i=0;i<2;i++){
      const progress=Math.min(1,a.progress(i))
      bubbles[i].visible=live && a.trial===0
      seeds[i].visible=live && a.trial===1
      bubbles[i].position.set(lab.x+.43+.36*i,-3.6+2.42*progress,4.4)
      seeds[i].position.set(lab.x+.43+.36*i,-1.24-2.4*progress,4.4)
    }
    leaf.visible=live && a.trial===2
    leaf.position.set(lab.x+.41,-2.2-.34*a.progress(0)-(a.lab.finish?.61:0),4.7)
    for(const [i,obj] of beads.entries()){
      obj.visible=leaf.visible && a.lab.elapsed>=1+i
      obj.position.copy(leaf.position)
      obj.position.y+=.1
      obj.position.x+=i*.14-.21
    }
  }
  update()
  return {group,update}
}
