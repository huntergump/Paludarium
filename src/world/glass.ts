import { MathUtils, Vector2, Vector3, type PerspectiveCamera } from 'three'

export const paneDepth=4

// Normalized top-left coordinates keep the animal attached to the same
// pane during pans and zooms. The ray uses the camera's off-axis shift.
export class GlassFrame {
  readonly camera:PerspectiveCamera
  width=1
  height=1
  readonly seam=new Vector2()
  visible=false
  private logLeft=0
  private logRight=0
  private logTop=0
  private ray=new Vector3()
  private point=new Vector3()
  constructor(camera:PerspectiveCamera){this.camera=camera}
  get aspect(){return this.width/this.height}
  get span(){return Math.min(.22*this.width,MathUtils.clamp(.165*this.height,86,174))}
  get pixelsPerUnit(){return this.span/1.16}
  resize(width:number,height:number){this.width=width;this.height=height}
  log(box:DOMRect,shown:boolean,open:boolean){
    this.visible=shown && box.height>0
    // Pivot on the outside lower corner. Limit the drop to the clear
    // space below the log and the swing to the space beside it.
    const left=box.left+box.right<this.width-1
    const below=this.height-box.top-box.height
    const beside=left?this.width-box.right:box.left
    const turn=Math.max(0,Math.min(.075,(below-4)/Math.max(1,box.width),(beside-4)/Math.max(1,box.height)))
    // Halfway between the fixed top and the tilted edge, 70% from the pin.
    const gap=.7*box.width*Math.tan(turn)-box.height*(1/Math.cos(turn)-1)
    this.seam.set((box.left+box.width*(left?.7:.3))/this.width,clampY((box.top+(open?gap/2:0))/this.height))
    this.logLeft=(box.left-this.span*.36)/this.width
    this.logRight=(box.right+this.span*.36)/this.width
    this.logTop=clampY((box.top-this.span*.5)/this.height)
    return left?turn:-turn
  }
  // Closed log corners are solid. Reach the upper corner first if the
  // straight walk to the next waypoint would pass behind the panel.
  skirtLog(p:Vector2,q:Vector2){
    if(!this.visible || this.logTop===0)return
    if(q.x>this.logLeft && q.x<this.logRight)q.y=Math.min(q.y,this.logTop)
    if(p.y<=this.logTop && q.y<=this.logTop)return
    const corner=p.x<=this.logLeft || q.x<=this.logLeft?this.logLeft:this.logRight
    if((p.x-corner)*(q.x-corner)>=0)return
    const t=(corner-p.x)/(q.x-p.x)
    if(p.y+t*(q.y-p.y)>this.logTop)q.set(corner,this.logTop)
  }
  project(p:Vector3,out:Vector2){
    const v=this.point.copy(p).project(this.camera)
    out.set((v.x+1)/2,(1-v.y)/2)
    return v.z<1 && v.z> -1 && Math.abs(v.x)<.95 && Math.abs(v.y)<.96
  }
  distance(p:Vector2,q:Vector2){
    return Math.hypot((p.x-q.x)*this.width,(p.y-q.y)*this.height)
  }
  // Extend peripheral vision beyond 16:10. Walking still uses pixel distance.
  seesSeam(p:Vector2){
    return Math.hypot((p.x-this.seam.x)*Math.min(this.aspect,1.6),p.y-this.seam.y)<.53
  }
  private direction(p:Vector2){
    const c=this.camera,e=c.projectionMatrix.elements
    return this.ray.set((p.x*2-1+e[8])/e[0],(1-2*p.y+e[9])/e[5],-1).applyQuaternion(c.quaternion)
  }
  // Actual front edge of the rendered surface is z=8. Test the glass
  // against that waterline even when the eye itself is underwater.
  front(p:Vector2,out:Vector3,z=8){
    const r=this.direction(p),eye=this.camera.position
    return out.copy(eye).addScaledVector(r,(eye.z-z)/Math.max(.04,-r.z))
  }
  pose(p:Vector2,out:Vector3){
    out.copy(this.camera.position).addScaledVector(this.direction(p),paneDepth)
    return this.pixelsPerUnit*paneDepth*2/(this.height*this.camera.projectionMatrix.elements[5])
  }
}

function clampY(y:number){return MathUtils.clamp(y,.04,.98)}

// Shared by the toe mesh and the tiny prints left in the condensation.
export function toePads(front:number,side:number){
  return [-2,-1,0,1,2].map(i=>{
    const a=i*.54+front*.29
    return new Vector2(Math.sin(a)*.085,side*Math.cos(a)*.092)
  })
}

// Wrist coordinates in Pixel's belly plane (+X forward, +Z to his side).
// The supporting diagonal undoes the body's translation and pivot. Only
// the free pair reaches forward, peels away from the pane and replants.
export class GlassWalk {
  readonly feet=[1,-1].flatMap(front=>[1,-1].map(side=>({
    front,side,x:front*.161,z:side*.209,twist:0,lift:0,
  })))
  private phase=0
  private pair=1
  reset(){
    this.phase=0
    for(const f of this.feet){
      f.x=f.front*.161;f.z=f.side*.209
      f.twist=f.lift=0
    }
  }
  advance(distance:number,turn:number){
    // Split at changes of support, even on a slow frame during an escape.
    let travel=distance/.15+Math.abs(turn)/.4
    const cycle=travel
    if(!cycle)return 0
    const lead=distance>0?.075:0
    const yaw=Math.sign(turn)*.1,cos=Math.cos(yaw),sin=Math.sin(yaw)
    while(travel>1e-8){
      const part=Math.min(travel,1-this.phase)
      const dx=distance*part/travel,angle=turn*part/travel
      const c=Math.cos(angle),s=Math.sin(angle)
      const next=this.phase+part>=1-1e-8?1:this.phase+part
      // A short overlap lets all four hands grip between steps.
      const reach=1-MathUtils.smoothstep(1-next,0,.8)/MathUtils.smoothstep(1-this.phase,0,.8)
      for(const f of this.feet){
        const x=f.x,z=f.z
        f.x=x*c+z*s-dx
        f.z=z*c-x*s
        f.twist+=angle
        if(f.front*f.side===this.pair){
          f.x=MathUtils.lerp(f.x,f.front*.161*cos-f.side*.209*sin+lead,reach)
          f.z=MathUtils.lerp(f.z,f.side*.209*cos+f.front*.161*sin,reach)
          f.twist=MathUtils.lerp(f.twist,-yaw,reach)
          f.lift=next===1?0:Math.sin(Math.PI*Math.max(0,next-.2)/.8)
        }
      }
      this.phase=next
      if(next>=1){this.phase=0;this.pair*=-1}
      travel-=part;distance-=dx;turn-=angle
    }
    return cycle*Math.PI
  }
  settle(dt:number){
    for(const f of this.feet)f.lift=Math.max(0,f.lift-dt*9)
  }
}
