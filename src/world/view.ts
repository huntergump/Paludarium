import { MathUtils, PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three'
import type { controls } from '../controls'
import type { Snapshot } from '../save.ts'

const clamp = MathUtils.clamp
const radius = 23
// Decimetres at z=0. Preserve the pool down to the gravel and open the
// upper part of the frame to the canopy, keeping the eye near the water.
const height = 26.6
export const homeY = height/2 - 9.4
const fov = MathUtils.radToDeg(2*Math.atan(height/(2*radius)))

export function frameCamera(camera:PerspectiveCamera, width:number, pixelsHigh:number,
    x=0, y=homeY, swing=0, zoom=1, lift=0) {
  const eye = 1.06 + lift + (y-homeY)*.55
  camera.position.set(x+radius*Math.sin(swing),eye,radius*Math.cos(swing))
  camera.lookAt(x,eye,0)
  camera.fov=fov
  camera.zoom=zoom
  // Off-axis perspective keeps the trunks vertical and the waterline level.
  const shift=(eye-y)*pixelsHigh*zoom/height
  camera.setViewOffset(width,pixelsHigh,0,shift,width,pixelsHigh)
  camera.updateMatrixWorld()
}

// Intersect the two outer sightlines with the near end of the rocky banks.
// Keep the vertical lens fixed. Very wide views allow less turn at 1x.
export function cameraBounds(aspect:number, zoom:number, angle:number) {
  const w = 1.08*aspect*height/(2*radius*zoom)
  function reach(deg:number) {
    const a=MathUtils.degToRad(deg), c=Math.cos(a), s=Math.sin(a)
    if (c<=w*s) return Infinity
    return Math.max(5, (radius*w-6*(s+w*c))/(c-w*s))
  }
  let maxTurn=48
  while(maxTurn>0 && reach(maxTurn)>52)maxTurn--
  const bounded=clamp(angle,-maxTurn,maxTurn)
  return {maxTurn,left:Math.min(0,-57+reach(bounded)),right:Math.max(0,57-reach(-bounded))}
}

export function viewpoint(canvas: HTMLCanvasElement, ui:ReturnType<typeof controls>,
    follow:(i:number)=>Vector3, objects:{pick:(ray:Raycaster)=>unknown,interact:(ray:Raycaster)=>boolean,
      inspect:(ray:Raycaster)=>boolean|'octa'|'gandalf'|'vlad'|'carmilla'|'pumpkin'|{kind:'cricket'|'shrimp'|'dragonfly'|'fly'|'hermit'|'snail',index:number}},
    splash: (p: Vector3) => void) {
  const camera = new PerspectiveCamera(fov,1,.35,115)
  const pointer = new Vector2(), gaze = new Vector2()
  const focus = new Vector2(0,homeY), pan = focus.clone()
  const ray = new Raycaster()
  const fingers = new Map<number,Vector2>()
  const range = document.querySelector<HTMLInputElement>('#zoom')!
  const label = document.querySelector<HTMLOutputElement>('#level')!
  const angle = document.querySelector<HTMLInputElement>('#angle')!
  const degrees = document.querySelector<HTMLOutputElement>('#degrees')!
  let zoom=1,target=1,yaw=0,turn=0,jarLift=0
  let drag=false, orbit=false, startX=0,startY=0,pressedAt=0
  let previous:Snapshot['camera']|undefined
  let searchView:Snapshot['camera']|undefined
  let width=1, pixelsHigh=1, revision=-1, tour=0
  function resize(w:number,h:number) {
    width=w
    pixelsHigh=h
  }

  function pick(x:number,y:number,inspect=false) {
    ray.setFromCamera(new Vector2(x/width*2-1,1-y/pixelsHigh*2),camera)
    if(ui.placing){
      if(!inspect && !ui.paused)objects.interact(ray)
      return
    }
    if(inspect){
      const who=objects.inspect(ray)
      if(who){
        if(!closeUp() && ui.camera!=='gus' && ui.camera!=='octa' && ui.camera!=='gandalf')previous=snapshot()
        if(typeof who==='object'){
          ui[who.kind]=who.index
          ui.select(who.kind)
        }else ui.select(who===true?'gus':who)
      }else ui.dismiss()
      return
    }
    if(ui.paused || objects.interact(ray))return
    const {origin,direction} = ray.ray
    if(direction.z>=-.02)return
    const p = ray.ray.at((4.9-origin.z)/direction.z,new Vector3())
    const water = -origin.y/direction.y
    if(water>0 && origin.z+water*direction.z<=8 && origin.z+water*direction.z>=-16) {
      ray.ray.at(water,p)
      p.y=0
    } else if(p.y>0) p.y=0
    splash(p)
  }

  function adjust(z:number,x=width*.5,y=pixelsHigh*.5) {
    const next=clamp(z,1,5)
    const delta=(1/target-1/next)*height/pixelsHigh
    focus.x+=(x-width*.5)*delta/Math.cos(yaw)
    focus.y-=(y-pixelsHigh*.5)*delta
    target=next
    range.value=String(target)
    label.value=target.toFixed(1)+'×'
  }
  function rotate(value:number) {
    const maxTurn=cameraBounds(width/pixelsHigh,target,0).maxTurn
    turn=clamp(value,-maxTurn,maxTurn)
    angle.value=String(turn)
    degrees.value=Math.round(turn)+'°'
  }
  function manual(){
    if(ui.camera!=='manual')ui.select('manual')
  }
  angle.oninput=()=>{manual();rotate(angle.valueAsNumber)}
  range.oninput=()=>{manual();adjust(range.valueAsNumber)}
  canvas.addEventListener('wheel',event=>{
    event.preventDefault()
    if(ui.placing)return
    manual()
    adjust(target*Math.exp(-event.deltaY*(event.deltaMode===1?.035:.001)),event.clientX,event.clientY)
  },{passive:false})
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=event=>{
    if(event.button!==0 && event.button!==2)return
    canvas.setPointerCapture(event.pointerId)
    fingers.set(event.pointerId,new Vector2(event.clientX,event.clientY))
    drag=fingers.size>1
    orbit=event.shiftKey || event.button===2
    pressedAt=event.timeStamp
    startX=event.clientX
    startY=event.clientY
  }
  canvas.onpointermove=event=>{
    if(ui.placing)return
    const {clientX:x,clientY:y,pointerId:id}=event
    pointer.set(x/width*2-1,1-y/pixelsHigh*2)
    const last=fingers.get(id)
    if(!last){
      ray.setFromCamera(pointer,camera)
      canvas.classList.toggle('interactive',!ui.paused && !!objects.pick(ray))
      return
    }
    if(!drag && Math.hypot(x-startX,y-startY)<4)return
    manual()
    drag=true
    canvas.classList.add('dragging')
    if(fingers.size===2){
      const other=Array.from(fingers.values()).find(p=>p!==last)!
      const ratio=Math.hypot(other.x-x,other.y-y)/Math.max(last.distanceTo(other),1)
      adjust(target*ratio,(other.x+x)/2,(other.y+y)/2)
    } else if(orbit) {
      rotate(turn-(x-last.x)*.16)
    } else {
      focus.x-=(x-last.x)*height/(pixelsHigh*zoom*Math.cos(yaw))
      focus.y+=(y-last.y)*height/(pixelsHigh*zoom)
    }
    last.set(x,y)
  }
  canvas.onpointerleave=()=>pointer.set(0,0)
  canvas.onpointerup=ev=>{
    if(fingers.has(ev.pointerId) && !drag && Math.hypot(ev.clientX-startX,ev.clientY-startY)<4){
      const inspect=ev.button===2 || (ev.pointerType==='touch' && ev.timeStamp-pressedAt>=500)
      if(inspect || !orbit)pick(ev.clientX,ev.clientY,inspect)
    }
    fingers.delete(ev.pointerId)
    canvas.classList.remove('dragging')
  }
  canvas.onpointercancel=ev=>{
    fingers.delete(ev.pointerId)
    canvas.classList.remove('dragging')
  }
  canvas.onkeydown=event=>{
    if(ui.placing)return
    if(['+','=','-','q','e'].includes(event.key.toLowerCase()) || event.key.startsWith('Arrow'))manual()
    if(event.key==='+' || event.key==='=')adjust(target+.25)
    if(event.key==='-')adjust(target-.25)
    if(event.key==='0')ui.select('habitat')
    if(event.key==='ArrowLeft')focus.x-=2/target
    if(event.key==='ArrowRight')focus.x+=2/target
    if(event.key==='ArrowDown')focus.y-=1/target
    if(event.key==='ArrowUp')focus.y+=1/target
    if(event.key.toLowerCase()==='q')rotate(turn-5)
    if(event.key.toLowerCase()==='e')rotate(turn+5)
    if(event.key==='Enter')pick(width*.5,pixelsHigh*.6)
  }

  function closeUp(){return ui.crab>=0 || ui.camera==='shrimp' || ui.camera==='dragonfly' || ui.camera==='fly' || ui.onFoot || ui.onWatch}
  function update(dt:number,octaZoom=5,openingJar=false,climberZoom=5,crabZoom=5) {
    const mode=ui.camera
    const crab=closeUp()
    const resident=crab||mode==='gus'||mode==='octa'||mode==='gandalf'
    const following=mode==='amber'||mode==='coral'||resident
    if(revision!==ui.revision){
      revision=ui.revision
      if(mode!=='manual'){
        pointer.set(0,0)
        adjust(resident?5:following?3.3:mode==='aquarium'?2.32:1)
        rotate(0)
        if(mode==='ambient')tour=0
        if(!following)focus.set(0,mode==='aquarium'?-3.45:homeY)
        if(mode==='habitat' && ui.playing && searchView){
          focus.set(searchView.x,searchView.y)
          rotate(searchView.turn)
        }
      }
    }
    if(ui.placing)octaZoom=1
    if(mode==='octa' && target!==octaZoom)adjust(octaZoom)
    if(mode==='gandalf' && target!==climberZoom)adjust(climberZoom)
    let lift=0,extra=0
    if(ui.placing){
      // Keep the waterline for context and the selected jar above the picker.
      const p=follow(3)
      focus.set(p.x,-.5-.32*Math.max(0,p.z))
      lift=1.65
    }else if(mode==='ambient'){
      if(!ui.paused)tour+=dt
      const limit=cameraBounds(width/pixelsHigh,1,0)
      const x=Math.min(35,limit.right*.88)*Math.sin(tour*.027), y=homeY+.65*Math.cos(tour*.057)
      focus.set(x,y)
      rotate(6*Math.sin(tour*.049))
    }else if(following){
      // Compensate for the target's depth in the shifted perspective lens.
      const p=follow(ui.onWatch?9:ui.onFoot?8:mode==='shrimp'||mode==='dragonfly'||mode==='fly'?7:crab?5+ui.crab:mode==='gandalf'?4:mode==='octa'?3:mode==='gus'?2:mode==='amber'?0:1), z=p.z/radius
      if(resident && mode!=='gandalf')lift=2.94*MathUtils.smoothstep(p.y,-4,-.35)
      // Look over the foreground sand ridge when following Octa home.
      if(mode==='octa')lift+=4.65*(1-MathUtils.smoothstep(p.y,-8.1,-5.1))
      if(mode==='shrimp')lift=.56+3*MathUtils.smoothstep(-p.y,1.2,5)
      else if(crab)lift=3.6+MathUtils.smoothstep(p.y,-3,4)*3.9
      // Look over the foreground foliage into the deeper hiding spots.
      if(mode==='octa' && openingJar){
        extra=4.6*MathUtils.smoothstep(-p.z,-3.5,2.5)
      }
      focus.set(p.x,(p.y-z*(1.06+lift+extra-.55*homeY))/(1-z*.45))
      if(crab){
        if(width<700)focus.y-=4.1/crabZoom
        else focus.x-=Math.min(4.6,342/pixelsHigh*11)/crabZoom
      }
    }
    jarLift=MathUtils.damp(jarLift,extra,8,dt)
    lift+=jarLift
    const motion=ui.motion && !ui.paused && !following && mode!=='ambient' && !ui.playing
    zoom=MathUtils.damp(zoom,crab?crabZoom:target,crab?6:13,dt)
    const aspect=width/pixelsHigh
    const limit=cameraBounds(aspect,target,turn)
    if(Number(angle.max)!==limit.maxTurn) {
      angle.min=String(-limit.maxTurn)
      angle.max=String(limit.maxTurn)
      rotate(turn)
    }
    yaw=MathUtils.damp(yaw,MathUtils.degToRad(turn),13,dt)
    const frame=cameraBounds(aspect,zoom,MathUtils.radToDeg(yaw))
    const maxYaw=MathUtils.degToRad(frame.maxTurn)
    yaw=clamp(yaw,-maxYaw,maxYaw)
    focus.set(clamp(focus.x,limit.left,limit.right),clamp(focus.y,crab?-14:resident?-9:-9+8/target,22-12/target))
    const pace=drag?32:crab?(crabZoom<4?30:14):ui.placing?10:resident?7:following?4.5:mode==='ambient'?1.6:13
    pan.lerp(focus,1-Math.exp(-dt*pace))
    pan.x=clamp(pan.x,frame.left,frame.right)
    if(motion)gaze.lerp(pointer,1-Math.exp(-dt*3.1))
    else gaze.multiplyScalar(Math.exp(-dt*8))
    const swing=clamp(yaw+gaze.x*.025,-maxYaw,maxYaw)
    frameCamera(camera,width,pixelsHigh,pan.x,pan.y,swing,zoom,gaze.y*.18+lift)
    return camera.projectionMatrix.elements[5]*.5
  }
  function snapshot():Snapshot['camera']{
    if(ui.camera==='pumpkin'||ui.camera==='cricket'||ui.camera==='octa'||ui.camera==='gus'||ui.camera==='gandalf'||ui.camera==='vlad'||ui.camera==='carmilla'||ui.camera==='shrimp'||ui.camera==='dragonfly'||ui.camera==='fly'||ui.camera==='hermit'||ui.camera==='snail')return previous??{mode:'habitat',x:0,y:homeY,turn:0,zoom:1,tour:0}
    const mode=ui.camera==='amber'||ui.camera==='coral'?'manual':ui.camera
    return {mode,x:focus.x,y:focus.y,zoom:target,turn,tour}
  }
  ui.dismiss=()=>{
    if(closeUp() && !previous){ui.select('habitat');return}
    if((!closeUp() && ui.camera!=='gus' && ui.camera!=='octa' && ui.camera!=='gandalf') || !previous)return
    ui.select(previous.mode)
    adjust(previous.zoom)
    rotate(previous.turn)
    tour=previous.tour
    focus.set(previous.x,previous.y)
    revision=ui.revision
    previous=undefined
  }
  function restore(saved:Snapshot['camera']){
    if(saved.mode==='gus')return // A legacy follow camera should never reveal a resident.
    if(ui.playing && saved.mode==='habitat')searchView=saved
    ui.select(saved.mode)
    revision=ui.revision
    adjust(saved.mode==='ambient'?1:saved.zoom)
    rotate(saved.turn)
    tour=saved.tour
    focus.set(saved.x,saved.y)
    zoom=target
    jarLift=0
    yaw=MathUtils.degToRad(turn)
    gaze.set(0,0)
    pointer.set(0,0)
    update(0)
    pan.copy(focus)
    update(0)
  }
  return {camera,resize,update,snapshot,restore}
}
