import {
  BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh, MathUtils,
  Matrix4, Mesh, Sphere, Vector3, type ShaderMaterial,
} from 'three'
import { V, MeshData } from './mesh.ts'
import { ArmContacts, radii, segments } from './armContacts.ts'
import { rimStone } from './reef.ts'
import type { Octopus } from './octopus.ts'

const sides=12, arms=8
const tau=2*Math.PI
const {sin,cos}=Math
const up=V(0,1,0)
const smooth=MathUtils.smoothstep

function suckers(){
  // A flared lip and a deep central dimple, in the local XY plane.
  const cup=new MeshData()
  for(const [r,h,color] of [[.6,-.52,0xd37f67],[1,.14,0xffce95],[.62,.29,0xffedbb],[.45,-.04,0x85374a],[0,-.11,0x512c38]]){
    for(let i=0;i<=9;i++){
      const a=i*tau/9, id=cup.point(V(r*cos(a),r*sin(a),h),color,3)
      if(i && id>=10)cup.quad(id-11,id-10,id,id-1)
    }
  }
  return cup.build()
}

export function armsModel(root:Group,material:ShaderMaterial,o:Octopus){
  const cups=new InstancedMesh(suckers(),material,arms*16*2)
  cups.instanceMatrix.setUsage(DynamicDrawUsage)
  cups.boundingSphere=new Sphere(new Vector3(),3.6)
  const g=new BufferGeometry()
  const positions=new Float32BufferAttribute(new Float32Array(arms*(segments+1)*sides*3),3).setUsage(DynamicDrawUsage)
  const normal=new Float32BufferAttribute(new Float32Array(positions.count*3),3).setUsage(DynamicDrawUsage)
  const detail:number[]=[],indices:number[]=[]
  const paths=Array.from({length:arms},()=>Array.from({length:segments+1},()=>new Vector3()))
  for(let i=0;i<arms;i++){
    for(let k=0;k<=segments;k++)for(let j=0;j<sides;j++){
      const id=detail.length/4
      detail.push(1,i,k/segments,cos(tau*j/sides))
      if(k){
        const next=id+(j===sides-1?1-sides:1)
        indices.push(id-sides,next-sides,id,next-sides,next,id)
      }
    }
  }
  g.setAttribute('position',positions)
  g.setAttribute('normal',normal)
  g.setAttribute('tint',new Float32BufferAttribute(new Float32Array(positions.count*3),3))
  g.setAttribute('detail',new Float32BufferAttribute(detail,4))
  g.setIndex(indices)
  g.boundingSphere=cups.boundingSphere.clone()
  const mesh=new Mesh(g,material)
  root.add(mesh,cups)

  const web=new MeshData()
  for(let i=0;i<arms;i++)for(let j=0;j<=4;j++){
    const id=web.point(new Vector3(),0xffffff,0)
    if(j)web.quad(id-1,id,(id+5)%40,(id+4)%40)
  }
  const membrane=web.build()
  membrane.boundingSphere=g.boundingSphere
  root.add(new Mesh(membrane,material))

  const contacts=new ArmContacts()
  const trail=new Vector3(),dir=new Vector3(),from=new Vector3(),tip=new Vector3()
  const elbow=new Vector3(),free=new Vector3()
  const axial=new Vector3(),across=new Vector3(),down=new Vector3(),point=new Vector3(),radial=new Vector3()
  const transform=new Matrix4()
  let lastTime=-1
  function update(bob:number){
    const t=o.time
    if(lastTime===t)return
    lastTime=t
    const speed=o.velocity.length()
    const land=o.grip
    const swim=smooth(speed,.07,2)*(1-land)
    const rest=o.act==='sleep'?1:o.act==='hide'?.95:o.camo*.38
    const pipe=o.reef.nav.space.outfall
    const tucked=pipe?1-smooth(o.position.distanceTo(pipe.pillow),.23,1.73):0
    trail.copy(o.velocity).applyQuaternion(o.inverseTilt).normalize().negate()
    let index=0,instance=0
    for(let i=0;i<arms;i++){
      const arm=paths[i],phase=2.41*i,angle=(i+.5)*tau/arms+o.yaw
      const x=sin(angle),z=cos(angle)
      const holding=i===0 && (o.carrying || o.holdingShell)
      const rake=(i===0 || i===7)?smooth(o.digging,0,.64)*(1-smooth(o.digging,1.95,2.87)):0
      const reach=rake || (holding?1:i===0?o.reach:0),wave=i===1?o.wave:0
      const sign=i<4?1:-1
      const handling=o.jar?.weight(i)??0
      contacts.actions[i]=Math.max(reach,wave*.98,handling)
      const length=(2.52+.21*cos(phase))*(1-.42*rest)
      const curl=4.72+1.3*sin(t*1.14+phase)
      const toss=.76*sin(phase+t*.85)
      arm[0].set(x*.158,bob-.045,z*.158)
      tip.subVectors(o.target,o.position)
      if(rake)rimStone(sign,o.rubble,tip).sub(o.position)
      tip.applyQuaternion(o.inverseTilt)
      if(holding){
        if(o.holdingShell)point.set(.32,-.21,.4)
        else point.set(.11,-.22,.22)
        tip.lerp(point.applyAxisAngle(up,o.yaw),1-o.reach)
      }
      elbow.set(Math.cos(o.yaw),0,-Math.sin(o.yaw))
      free.copy(arm[0])
      for(let k=1;k<=segments;k++){
        const u=k/segments
        // Integrate tangent angles, so a coiling tip shortens the arm's
        // reach without inflating the suckers or pulling the base loose.
        const winding=smooth(u,.57,.99)*curl*(1-.68*swim)
        const sway=sin(phase+u*7.7-t*1.62)*.45+sin(phase+t*.56)*.17
        const elevation=(-.94+1.04*smooth(u,.11,.39)+.31*sin(phase+u*7-t*1.2))*(1-land)
          +winding*(.83-.74*land)-land*(.18+.36*(1-smooth(u,0,.24)))
        const a=angle+sway+sign*winding*(.32+.67*land)+toss*u*.41
        dir.set(sin(a)*cos(elevation),sin(elevation),cos(a)*cos(elevation))
        dir.lerp(trail,swim*(.37+.4*smooth(u,0,.66)))
        // Pressure pulses leave the mantle first. The bend travels down
        // each arm with a different delay and the tips fan apart.
        if(swim){
          const pulse=swim*u*(.14*Math.sin(t*5-8*u+phase*.3)+.12)
          dir.x+=pulse*x
          dir.y+=swim*u*(.16*sin(phase)+.18*sin(5*t-8*u+phase*.21))
          dir.z+=pulse*z
        }
        if(wave){
          const bend=.5+1.74*smooth(u,.04,.56)+.54*sin(t*9-4*u)
          dir.lerp(radial.set(cos(bend),sin(bend),.24).applyAxisAngle(up,o.yaw),wave)
        }
        // Roll the tips back underneath her as she slips past the jagged rim.
        if(tucked){
          const bend=-.98+1.21*smooth(u,0,.41)+smooth(u,.36,1)*(4.4+.28*sin(t+phase))
          dir.lerp(radial.set(x*cos(bend),sin(bend),z*cos(bend)),tucked)
        }
        const p=arm[k].copy(free).addScaledVector(dir.normalize(),length*(1-.29*tucked)/segments)
        free.copy(p)
        if(reach){
          // The final ring lands on the exact world target, regardless of
          // yaw, water depth, or how far the frog's back is from the rock.
          const arc=sin(Math.PI*u)
          point.lerpVectors(arm[0],tip,u)
          const high=tip.y>.45
          point.y+=arc*(o.act==='office'?.68:high?.01:rake?.14:.44)+.11*Math.sin(u*tau)*(1-reach)
          if(holding)point.y-=arc*(1-o.reach)*.83
          point.addScaledVector(elbow,arc*sign*((high?.79:rake?.35:.42)+.16*Math.sin(t*8-u*5)*(1-reach)))
          p.lerp(point,reach)
        }
        if(handling){
          from.copy(arm[0]).applyQuaternion(o.tilt).add(o.position)
          o.jar!.pose(i,u,from,point)
          p.lerp(point.sub(o.position).applyQuaternion(o.inverseTilt),handling)
        }
      }
    }

    contacts.solve(o,paths)
    for(let i=0;i<arms;i++){
      const arm=paths[i],angle=(i+.5)*tau/arms+o.yaw
      // Parallel transport the sucker side around the bend. Keep all
      // eight tubes in one dynamic buffer and both rows in one draw.
      across.set(cos(angle),0,-sin(angle))
      const grip=contacts.grips[i]
      const inward=elbow.copy(grip.normal).applyQuaternion(o.inverseTilt).negate()
      const wrap=o.jar?.weight(i)??0
      for(let k=0;k<=segments;k++){
        const u=k/segments,p=arm[k]
        axial.subVectors(arm[Math.min(k+1,segments)],arm[Math.max(0,k-1)]).normalize()
        if(grip.strength && u>.56){
          dir.crossVectors(axial,inward)
          if(dir.lengthSq()>.04)across.lerp(dir.normalize(),grip.strength*smooth(u,.56,.87))
        }
        if(wrap && u>.48){
          inward.copy(i===0?o.jar!.lid:o.jar!.position).sub(o.position).sub(p)
          inward.y=0
          dir.crossVectors(axial,inward.normalize())
          if(dir.lengthSq()>.04)across.lerp(dir.normalize(),wrap*smooth(u,.48,.8))
        }
        across.addScaledVector(axial,-across.dot(axial)).normalize()
        down.crossVectors(across,axial).normalize()
        const r=radii[k]
        for(let j=0;j<sides;j++){
          const a=tau*j/sides
          radial.copy(down).multiplyScalar(cos(a)).addScaledVector(across,sin(a))
          point.copy(p).addScaledVector(radial,r)
          positions.setXYZ(index,point.x,point.y,point.z)
          normal.setXYZ(index++,radial.x,radial.y,radial.z)
        }
        if(k>=3 && k<=33 && k%2===1){
          for(const side of [-1,1]){
            const scale=r*.37
            radial.copy(down).addScaledVector(across,.43*side).normalize()
            point.copy(p).addScaledVector(radial,r*1.03)
            dir.crossVectors(axial,radial)
            transform.makeBasis(dir,axial,radial).scale(from.setScalar(scale)).setPosition(point)
            cups.setMatrixAt(instance++,transform)
          }
        }
      }
    }
    for(let i=0;i<arms;i++)for(let j=0;j<5;j++){
      const p=paths[i][j]
      membrane.attributes.position.setXYZ(i*5+j,p.x,p.y+.066,p.z)
    }
    membrane.attributes.position.needsUpdate=true
    membrane.computeVertexNormals()
    positions.needsUpdate=normal.needsUpdate=cups.instanceMatrix.needsUpdate=true
  }
  return {update,paths,grips:contacts.grips,radius:g.boundingSphere.radius}
}
