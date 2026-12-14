import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import { fall, lips } from './habitat.ts'

export type FlyingSource={position:Vector3, flying:boolean, wingHz:number}
const cascade=lips.map(([x,y,z])=>new Vector3(x,y,z))
cascade.push(new Vector3(fall.x,0,fall.z))

// The lens zooms at a fixed camera radius. Place the virtual listener near
// the focus plane so zooming in on one bank also changes the sound field.
export class ListenerView {
  focus=new Vector3()
  private screen=new Vector3()
  underwater=0
  submergedGain=0
  submergedPan=0
  readonly drops=cascade.map(position=>({
    position, strength:1-.52*Math.sqrt(position.y/lips[0][1]), gain:0, pan:0,
  }))
  buzz=0
  buzzPan=0
  pitch=200

  update(camera:PerspectiveCamera,flies:readonly FlyingSource[]){
    const ray=this.focus.set(0,0,0).unproject(camera).sub(camera.position)
    ray.multiplyScalar(23/Math.hypot(ray.x,ray.z)).add(camera.position)
    // The lens shifts vertically. Blend eye and focus height so inspecting
    // the falls from a low angle still sounds like an above-water view.
    this.underwater=1-MathUtils.smoothstep(.75*this.focus.y+.25*camera.position.y,-2.1,.36)
    // Sound conducted through the pool stays audible outside the lens.
    const dx=fall.x-this.focus.x
    this.submergedGain=this.underwater*(.29+.48/(1+(dx/14)**2))
    this.submergedPan=MathUtils.clamp(dx/23,-.46,.46)
    const z=camera.zoom
    // The headwaters sit well behind the camera's focus plane. Attenuate
    // from the visible ledges, including the lens shift, orbit and zoom.
    // As the view narrows, fewer drops overlap in the mix.
    for(const drop of this.drops){
      const p=this.screen.copy(drop.position).project(camera)
      const distance=Math.hypot(p.x*camera.aspect,p.y)
      drop.gain=drop.strength*(.03+(.32+.21*z)/(1+distance**2.8))
      drop.pan=MathUtils.clamp(p.x,-.92,.92)
    }
    this.buzz=0
    for(const fly of flies){
      if(!fly.flying)continue
      const p=this.screen.copy(fly.position).project(camera)
      if(p.z>1 || p.z< -1)continue
      const edge=1-MathUtils.smoothstep(Math.hypot(p.x,p.y),.28,1.18)
      const proximity=1/(1+(this.focus.distanceTo(fly.position)/4.5)**2)
      const gain=edge*proximity*(.018+.982*((z-1)/4)**1.6)*(1-this.underwater)
      if(gain<=this.buzz)continue
      this.buzz=gain
      this.buzzPan=MathUtils.clamp(p.x,-1,1)
      this.pitch=fly.wingHz
    }
  }
}
