import { Group, Mesh, Vector3, type Raycaster, type ShaderMaterial } from 'three'
import { bed, bounds } from './habitat.ts'
import type { Sight } from './sight.ts'
import { boulder } from './terrain.ts'
import { MeshData, V } from './mesh.ts'
import type { SwimSpace } from './swim.ts'
import type { Snapshot } from '../save.ts'

const shapes=[
  [-1.46,-3.57,.39,0xffc66b], [.82,-4.6,.35,0x64ffe3], [1.19,.24,.39,0xff9363],
  [-14,7,.33,0x83b0bd], [30,5.8,.35,0xefab72], [38,4.8,.3,0xb5d9ad],
]

// A resident can push the same stone as the pointer. Keep rolling stones
// within the gravel clearance already reserved by SwimSpace.
export function pebbles(space:SwimSpace,sight:Sight,material:ShaderMaterial){
  const group=new Group()
  const stones=shapes.map(([x,z,r,color],id)=>{
    const data=new MeshData()
    boulder(data,{center:new Vector3(),radii:V(r,r*.78,r*.88),moss:0,seed:1831+id},color)
    const mesh=new Mesh(data.build(),material)
    mesh.position.set(x,bed(x,z)+r*.53,z)
    mesh.name='Loose pebble '+id
    mesh.userData.id=id
    group.add(mesh)
    return {mesh,r,velocity:new Vector3()}
  })
  const axis=new Vector3()
  const next=new Vector3()
  const clearance={free:(_p:Vector3,_radius:number)=>true}
  function allowed(id:number,p:Vector3,positions?:Vector3[]){
    const r=stones[id].r
    return p.x>bounds.left+r && p.x<bounds.right-r && p.z>bounds.back+r && p.z<bounds.front-r &&
      clearance.free(p,r) && !space.solid(p,r) &&
      stones.every(({mesh,r:other},j)=>id===j || p.distanceTo(positions?.[j]??mesh.position)>r+other)
  }
  function snapshot():Snapshot['stones']{
    return stones.map(({mesh:{position:p,quaternion:q}})=>[p.x,p.z,q.x,q.y,q.z,q.w])
  }
  function restore(saved:Snapshot['stones']){
    if(saved.length!==stones.length)return false
    const positions=saved.map(([x,z],i)=>V(x,bed(x,z)+stones[i].r*.53,z))
    if(!positions.every((p,i)=>allowed(i,p,positions)))return false
    stones.forEach(({mesh,velocity},i)=>{
      mesh.position.copy(positions[i])
      mesh.quaternion.fromArray(saved[i],2).normalize()
      velocity.setScalar(0)
    })
    return true
  }
  function push(id:number,direction:Vector3,power=3.8){
    const stone=stones[id]
    if(!stone || !Number.isFinite(direction.x+direction.z+power))return false
    const v=stone.velocity
    v.set(direction.x,0,direction.z).normalize()
    if(!v.lengthSq())return false
    for(let i=0;i<4;i++){
      next.copy(stone.mesh.position).addScaledVector(v,.12)
      if(allowed(id,next)){
        v.multiplyScalar(Math.min(5,Math.max(0,power)))
        return true
      }
      v.set(-v.z,0,v.x)
    }
    v.setScalar(0)
    return false
  }
  function pick(ray:Raycaster){
    const hit=ray.intersectObjects(group.children,false)[0]
    if(hit && !sight.blocked(ray.ray.origin,hit.point))return hit
  }
  function interact(ray:Raycaster){
    const hit=pick(ray)
    if(!hit)return false
    const id=hit.object.userData.id
    const force=hit.object.position.clone().sub(hit.point)
    // Roll across the sand even when the click lands squarely on top.
    force.x+=force.x<0?-.28:.28
    force.z*=.58
    return push(id,force)
  }
  function update(dt:number){
    if(!dt)return
    stones.forEach(({mesh,r,velocity:v},id)=>{
      if(!v.lengthSq())return
      const decay=Math.exp(-3.25*dt)
      next.copy(mesh.position).addScaledVector(v,(1-decay)/3.25)
      next.y=bed(next.x,next.z)+r*.53
      if(!allowed(id,next)){v.setScalar(0);return}
      mesh.rotateOnWorldAxis(axis.set(v.z,0,-v.x).normalize(),next.distanceTo(mesh.position)/r)
      mesh.position.copy(next)
      v.multiplyScalar(decay)
      if(v.length()<.035)v.setScalar(0)
    })
  }
  return {group,stones,push,pick,interact,update,snapshot,restore,clearance}
}
