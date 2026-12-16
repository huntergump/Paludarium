import { Group, InstancedMesh, Mesh, Object3D, Vector3 } from 'three'
import type { Academy } from './academy.ts'
import { enamel, bead } from './crabModel.ts'
import { V, MeshData, sweep } from './mesh.ts'
import { classroomProps } from './schoolSalvage.ts'
import { lectern } from './schoolData.ts'
import type { Uniforms } from './space.ts'

const brass=0xdd9d43
const wire=(g:MeshData,p:Vector3[],r:number,c:number)=>sweep(g,p,p.map(()=>r),7,c,12,.15)
function spring(){
  const g=new MeshData()
  wire(g,Array.from({length:56},(_,i)=>V(.085*Math.sin(.58*i),.005*i,.085*Math.cos(.58*i))),.016,brass)
  return g.build()
}

export function schoolModel(a:Academy,u:Uniforms){
  const group=new Group(),material=enamel(u)
  classroomProps(group,u)
  const springGeometry=spring()
  const finds=Array.from({length:8},()=>{
    const obj=new Mesh(springGeometry,material)
    group.add(obj)
    return obj
  })
  const flake=new MeshData(),pivot=new Object3D()
  bead(flake,V(0,0,0),V(.108,.049,.075),0xabda54)
  bead(flake,V(-.063,.032,.01),V(.073,.032,.055),0xe9c656)
  const snacks=new InstancedMesh(flake.build(),material,24)
  snacks.name='Lunch · algae flakes'
  snacks.frustumCulled=false
  group.add(snacks)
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
    snacks.count=0
    if(a.dining && !a.school.drill?.active){
      for(const [id,point] of a.recess.snacks){
        pivot.position.copy(point)
        pivot.position.y+=.084*Math.sin(a.age*2.7+id)
        pivot.rotation.set(a.age+id,id,.45*Math.sin(a.age*3+id))
        pivot.updateMatrix()
        snacks.setMatrixAt(snacks.count++,pivot.matrix)
      }
    }
    snacks.visible=snacks.count>0
    if(snacks.visible)snacks.instanceMatrix.needsUpdate=true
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
