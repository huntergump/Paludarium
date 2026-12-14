import { MathUtils, Vector3 } from 'three'
import { bed } from './habitat.ts'
import type { Octopus } from './octopus.ts'

export const segments=36
export const radii=Array.from({length:segments+1},(_,i)=>.122*(1-i/segments)**.81+.005)
const pad=radii.map(r=>r*1.09+.005)
const axis=new Vector3(0,1,0)
const smooth=MathUtils.smoothstep

// The end of a planted arm is fixed in world space. Alternate groups of
// suckers release, arch off the surface and set down further along the bank.
class Grip {
  readonly point=new Vector3()
  readonly previous=new Vector3()
  readonly normal=new Vector3()
  private from=new Vector3()
  private to=new Vector3()
  private side=new Vector3()
  private stride=-1
  private lift=1
  strength=0
  planted=false

  reset(){
    this.strength=0
    this.planted=false
    this.stride=-1
  }

  private find(o:Octopus,up:Vector3,forward:Vector3){
    for(const span of [1.53,1.16,.82,.58]){
      this.from.copy(o.position).addScaledVector(forward,span).addScaledVector(up,.39)
        .addScaledVector(o.velocity,.21)
      this.to.copy(this.from).addScaledVector(up,-1.64)
      const hit=o.reef.sight.contact(this.from,this.to)
      if(!hit || hit.normal.dot(up)<.18 || hit.point.distanceTo(o.position)>2.1)continue
      // A ray starting inside a neighbouring ledge can hit its back face.
      // Reject that grip and try a shorter reach on the current facet.
      hit.point.addScaledVector(hit.normal,pad[segments])
      if(o.reef.sight.field.distance(hit.point)<pad[segments]-.001 ||
        o.reef.sight.blocked(o.position,hit.point))continue
      this.previous.copy(this.point)
      this.point.copy(hit.point)
      this.normal.copy(hit.normal)
      this.lift=this.stride<0?1:0
      return true
    }
    return false
  }

  update(o:Octopus,dt:number,i:number,arm:Vector3[],up:Vector3,forward:Vector3,action:number){
    const phase=Math.floor(o.stride/5.4+(i*3%8)/8)
    const delta=this.to.subVectors(this.point,o.position)
    const far=delta.length()>2.07 || delta.dot(forward)<.38 ||
      (this.planted && o.reef.sight.blocked(o.position,this.point))
    const desired=o.grip>.25 && action<.01
    if(desired && (this.stride<0 || (this.lift===1 && (phase!==this.stride || far)))){
      if(this.find(o,up,forward))this.stride=phase
      else this.reset()
    }
    if(this.stride<0)return
    this.lift=Math.min(1,this.lift+dt*3.9)
    this.strength=MathUtils.clamp(this.strength+(desired?dt*4.6:-dt*6),0,1)
    if(!this.strength){this.reset();return}
    const weight=smooth(this.strength,0,1)*(1-smooth(action,0,.45))
    this.planted=weight===1 && this.lift===1
    const raise=.24*Math.sin(Math.PI*this.lift)
    const target=this.to.lerpVectors(this.previous,this.point,smooth(this.lift,0,1)).addScaledVector(up,raise)
    this.side.crossVectors(up,forward)
    const root=arm[0]
    for(let k=1;k<=segments;k++){
      const u=k/segments
      const curve=this.from.lerpVectors(root,target,u)
      curve.addScaledVector(this.side,.129*Math.sin(u*6.28+i*2.4)*Math.sin(Math.PI*u))
      curve.addScaledVector(up,(raise+.097)*Math.sin(Math.PI*u)-.126*Math.sin(Math.PI*u*1.48)*(1-u))
      // Lay the distal sucker rows flat against the facet as the tip lands.
      const above=this.normal.dot(curve)-this.normal.dot(this.point)
      curve.addScaledVector(this.normal,(pad[k]-pad[segments]-above)*smooth(u,.65,.9)*smooth(this.lift,.5,1))
      arm[k].lerp(curve,weight)
    }
  }
}

// Position constraints operate on the same centrelines that are skinned
// and ray-picked. The first four rings intentionally share the web.
export class ArmContacts {
  readonly grips=Array.from({length:8},()=>new Grip())
  readonly actions=new Float32Array(8)
  private lastTime=-1
  private center=new Vector3()
  private up=new Vector3()
  private radial=new Vector3()
  private delta=new Vector3()
  private mid=new Vector3()
  private last=this.grips.map(()=>radii.map(()=>new Vector3()))
  private locked=new Uint8Array(8)

  private separate(paths:Vector3[][]){
    const d=this.delta
    let residual=0
    for(let i=0;i<paths.length;i++){
      const a=paths[i]
      for(let j=i;j<paths.length;j++){
        const b=paths[j]
        for(let k=5;k<=segments;k++){
          const p=a[k]
          for(let l=i===j?k+6:5;l<=segments;l++){
            const q=b[l]
            const r=Math.max(.074,pad[k]+pad[l]+.005)
            if(Math.abs(p.x-q.x)>=r || Math.abs(p.y-q.y)>=r || Math.abs(p.z-q.z)>=r)continue
            const sq=d.subVectors(p,q).lengthSq()
            if(sq>=r*r)continue
            const first=k===segments && this.locked[i],second=l===segments && this.locked[j]
            const distance=Math.sqrt(Math.max(sq,1e-12))
            residual=Math.max(residual,r-distance)
            if(sq<1e-12)d.set(1e-6,0,0)
            d.multiplyScalar((r/distance-1)*(first||second?1:.51))
            if(!first)p.add(d)
            if(!second)q.sub(d)
          }
        }
      }
    }
    return residual
  }

  solve(o:Octopus,paths:Vector3[][]){
    const dt=o.time-this.lastTime
    const reset=this.lastTime<0 || dt>.25 || this.center.distanceTo(o.position)>.65
    this.center.copy(o.position)
    this.lastTime=o.time
    this.up.copy(axis).applyQuaternion(o.tilt)
    const field=o.reef.sight.field
    const floor=o.position.y< -3.7
    for(let i=0;i<paths.length;i++){
      const arm=paths[i],grip=this.grips[i],action=this.actions[i]
      if(reset)grip.reset()
      const angle=(i+.5)*Math.PI/4+o.yaw
      this.radial.set(Math.sin(angle),0,Math.cos(angle)).applyQuaternion(o.tilt)
      for(const p of arm)p.applyQuaternion(o.tilt).add(o.position)
      grip.update(o,dt,i,arm,this.up,this.radial,action)
      this.locked[i]=Number(grip.planted || action>=.999)
      // Retain part of the last solution to stop neighbouring arms from
      // swapping sides as their free swimming poses cross.
      for(let k=1;k<=segments;k++){
        const p=arm[k]
        if(k===segments && this.locked[i])continue
        if(!reset)p.lerp(this.last[i][k],Math.exp(-dt*(action?43:26))*smooth(k,1,7))
        const v=this.delta.subVectors(p,arm[k-1])
        if(v.lengthSq()>.0144)p.copy(arm[k-1]).addScaledVector(v.normalize(),.12)
        field.project(p,pad[k])
      }
    }

    let residual=0
    for(let pass=0;pass<5;pass++){
      residual=this.separate(paths)
      for(let i=0;i<paths.length;i++){
        const arm=paths[i]
        for(let k=segments;k>=1;k--){
          const fixed=k===segments && this.locked[i]
          const p=arm[k],prev=arm[k-1]
          if(k<segments && pass<4)p.lerp(this.mid.lerpVectors(prev,arm[k+1],.5),.21)
          const delta=this.delta.subVectors(p,prev)
          const length=delta.length()
          if(length>.084){
            delta.multiplyScalar(1-.084/length)
            if(k>1)prev.addScaledVector(delta,fixed?1:.5)
            if(!fixed)p.addScaledVector(delta,k>1?-.5:-1)
          }
          if(fixed)continue
          if(floor)p.y=Math.max(p.y,bed(p.x,p.z)+pad[k])
          o.jar?.exclude(p,pad[k],i)
          field.project(p,pad[k])
        }
      }
    }
    // At a narrow seam two adjacent rings can resolve against opposite
    // sides. Trace back from the thicker, already safe ring in that case.
    let adjusted=false
    for(let i=0;i<paths.length;i++)for(let k=1;k<=segments;k++){
      if(k===segments && this.locked[i])continue
      const p=paths[i][k],prev=paths[i][k-1]
      const gap=p.distanceToSquared(prev)
      if(gap>.011){
        adjusted=true
        p.lerp(prev,1-.093/Math.sqrt(gap))
      }
      for(let tries=0;tries<3;tries++){
        const r=pad[k]
        const d=field.distance(p,.22,this.delta)
        if(d>=r-.001)break
        adjusted=true
        p.addScaledVector(this.delta,r-d)
        if(tries===2 || p.distanceToSquared(prev)>.0144)p.lerp(prev,.6)
      }
    }
    for(let i=0;i<3 && (adjusted || residual>.012);i++){
      adjusted=false
      residual=this.separate(paths)
      for(let i=0;i<paths.length;i++)for(let k=5;k<=segments;k++){
        if(k!==segments || !this.locked[i])field.project(paths[i][k],pad[k])
      }
    }
    for(let i=0;i<paths.length;i++)for(let k=0;k<=segments;k++){
      const p=paths[i][k]
      if(o.jar && (k<segments || !this.locked[i]))o.jar.exclude(p,pad[k],i)
      this.last[i][k].copy(p)
      p.sub(o.position).applyQuaternion(o.inverseTilt)
    }
  }
}
