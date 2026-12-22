import { MathUtils, PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three'
import type { controls } from '../controls'
import type { AmbientDirector } from './ambient.ts'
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
export function cameraBounds(aspect:number, zoom:number, angle:number,ambient=false) {
  // The guided tour doesn't have pointer sway. Use the extra margin to
  // bring the torn hull and pipe opening inside the picture at 1×.
  const w = (ambient?1.025:1.08)*aspect*height/(2*radius*zoom)
  const end=ambient?58:57
  function reach(deg:number) {
    const a=MathUtils.degToRad(deg), c=Math.cos(a), s=Math.sin(a)
    if (c<=w*s) return Infinity
    return (radius*w-6*(s+w*c))/(c-w*s)
  }
  let maxTurn=48
  while(maxTurn>0 && reach(maxTurn)>52)maxTurn--
  const bounded=clamp(angle,-maxTurn,maxTurn)
  // Keep the east drain in reach when following a fish into the bend.
  // Use the projected bank edge instead of reserving five units at every zoom.
  const east=MathUtils.smoothstep(zoom,1.5,4)
  return {maxTurn,left:Math.min(0,-end+Math.max(5,reach(bounded))),
    right:Math.max(0,end+.85*east-Math.max(5-4.35*east,reach(-bounded)))}
}

export type Resident='pixel'|'dahlia'|'marlowe'|'gus'|'octa'|'gandalf'|'vlad'|'carmilla'|'pumpkin'|
  {kind:'fish'|'family'|'cricket'|'shrimp'|'dragonfly'|'fly'|'hermit'|'snail',index:number}

export function viewpoint(canvas: HTMLCanvasElement, ui:ReturnType<typeof controls>,
    follow:(i:number)=>Vector3, objects:{pick:(ray:Raycaster)=>unknown,interact:(ray:Raycaster)=>boolean,
      inspect:(ray:Raycaster)=>boolean|Resident},
    splash: (p: Vector3) => void, director?:AmbientDirector) {
  const camera = new PerspectiveCamera(fov,1,.35,115)
  const pointer = new Vector2(), gaze = new Vector2()
  const focus = new Vector2(0,homeY), pan = focus.clone()
  const ray = new Raycaster()
  const fingers = new Map<number,Vector2>()
  const range = document.querySelector<HTMLInputElement>('#zoom')!
  const label = document.querySelector<HTMLOutputElement>('#level')!
  const magnifier = document.querySelector<HTMLButtonElement>('#close-up')!
  const marker = document.querySelector<SVGElement>('#follow-marker')!
  const inspection = document.querySelector<HTMLElement>('#inspection')!
  const projected = new Vector3()
  const angle = document.querySelector<HTMLInputElement>('#angle')!
  const degrees = document.querySelector<HTMLOutputElement>('#degrees')!
  let zoom=1,target=1,yaw=0,turn=0,cameraLift=0
  let drag=false, pinch=false, orbit=false, startX=0,startY=0,pressedAt=0
  let previous:Snapshot['camera']|undefined
  let freeMode:Snapshot['camera']['mode']='habitat'
  let onRight=false
  let searchView:Snapshot['camera']|undefined
  let width=1, pixelsHigh=1, revision=-1, tour=0
  function resize(w:number,h:number) {
    width=w
    pixelsHigh=h
  }

  function selectResident(who:Resident){
    if(typeof who==='string')ui.select(who)
    else{
      ui[who.kind]=who.index
      ui.select(who.kind)
    }
  }
  function followEvent(who:Resident){
    if(ui.playing || ui.placing)return
    // Remember the free camera before returning to habitat scale, even
    // when switching between several events in the same inspection.
    previous??=freeView()
    closeUp(false)
    adjust(1)
    selectResident(who)
  }

  function pick(x:number,y:number,inspect=false) {
    ray.setFromCamera(new Vector2(x/width*2-1,1-y/pixelsHigh*2),camera)
    if(ui.placing){
      if(!inspect && !ui.paused)objects.interact(ray)
      return
    }
    if(inspect){
      const who=objects.inspect(ray)
      if(who)selectResident(who===true?'gus':who)
      else ui.dismiss()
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
    const maxTurn=cameraBounds(width/pixelsHigh,target,0,ui.camera==='ambient').maxTurn
    turn=clamp(value,-maxTurn,maxTurn)
    angle.value=String(turn)
    degrees.value=Math.round(turn)+'°'
  }
  function manual(){
    if(ui.camera!=='manual')ui.select('manual')
  }
  function smallResident(){return ui.onStage || ui.camera==='fish' || ui.camera==='family' || ui.crab>=0 || ui.camera==='shrimp' || ui.camera==='dragonfly' || ui.camera==='fly' || ui.onFoot || ui.onWatch}
  function tracking(){return smallResident() || ui.camera==='pixel' || ui.camera==='gus' || ui.camera==='octa' || ui.camera==='gandalf'}
  function closeUp(on:boolean){
    if(ui.closeUp===on)return
    ui.closeUp=on
    magnifier.ariaPressed=String(on)
    magnifier.title=on?'Return to follow zoom':'Show close-up'
  }
  magnifier.onclick=()=>closeUp(!ui.closeUp)
  // The resident stays under the lens when zooming. Only a deliberate pan
  // or turn releases the camera. The magnifier has its own temporary zoom.
  function userZoom(z:number,x?:number,y?:number){
    if(tracking()){
      closeUp(false)
      adjust(z)
    }else{
      manual()
      adjust(z,x,y)
    }
  }
  const zoomBase=()=>ui.closeUp?Math.min(5,zoom):target
  angle.oninput=()=>{manual();rotate(angle.valueAsNumber)}
  range.oninput=()=>userZoom(range.valueAsNumber)
  canvas.addEventListener('wheel',event=>{
    event.preventDefault()
    if(ui.placing)return
    userZoom(zoomBase()*Math.exp(-event.deltaY*(event.deltaMode===1?.035:.001)),event.clientX,event.clientY)
  },{passive:false})
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=event=>{
    if(event.button!==0 && event.button!==2)return
    canvas.setPointerCapture(event.pointerId)
    fingers.set(event.pointerId,new Vector2(event.clientX,event.clientY))
    drag=pinch=fingers.size>1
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
    if(pinch && fingers.size!==2)return
    drag=true
    canvas.classList.add('dragging')
    if(fingers.size===2){
      const other=Array.from(fingers.values()).find(p=>p!==last)!
      const ratio=Math.hypot(other.x-x,other.y-y)/Math.max(last.distanceTo(other),1)
      userZoom(zoomBase()*ratio,(other.x+x)/2,(other.y+y)/2)
    } else if(orbit) {
      manual()
      rotate(turn-(x-last.x)*.16)
    } else {
      manual()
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
    if(!fingers.size)drag=pinch=false
    canvas.classList.remove('dragging')
  }
  canvas.onpointercancel=ev=>{
    fingers.delete(ev.pointerId)
    if(!fingers.size)drag=pinch=false
    canvas.classList.remove('dragging')
  }
  canvas.onkeydown=event=>{
    if(ui.placing)return
    if(['q','e'].includes(event.key.toLowerCase()) || event.key.startsWith('Arrow'))manual()
    if(event.key==='+' || event.key==='=')userZoom(zoomBase()+.25)
    if(event.key==='-')userZoom(zoomBase()-.25)
    if(event.key==='ArrowLeft')focus.x-=2/target
    if(event.key==='ArrowRight')focus.x+=2/target
    if(event.key==='ArrowDown')focus.y-=1/target
    if(event.key==='ArrowUp')focus.y+=1/target
    if(event.key.toLowerCase()==='q')rotate(turn-5)
    if(event.key.toLowerCase()==='e')rotate(turn+5)
    if(event.key==='Enter')pick(width*.5,pixelsHigh*.6)
  }

  function update(dt:number,octaZoom=5,openingJar=false,climberZoom=5,crabZoom=5) {
    const mode=ui.camera
    const crab=smallResident()
    const resident=tracking()
    const following=mode==='amber'||mode==='coral'||resident
    if(revision!==ui.revision){
      revision=ui.revision
      if(resident){
        previous??=freeView()
      }else{
        if(!ui.playing)previous=undefined
        closeUp(false)
        freeMode=mode==='ambient'||mode==='aquarium'||mode==='habitat'?mode:'manual'
      }
      if(mode!=='manual'){
        pointer.set(0,0)
        if(!resident)adjust(following?3.3:mode==='aquarium'?2.32:1)
        rotate(0)
        if(mode==='ambient'){tour=0;director?.reset()}
        if(!following)focus.set(0,mode==='aquarium'?-3.45:homeY)
        if(mode==='habitat' && ui.playing && searchView){
          focus.set(searchView.x,searchView.y)
          rotate(searchView.turn)
        }
      }
    }
    const closeZoom=crab?crabZoom:mode==='octa'?octaZoom:mode==='gandalf'?climberZoom:5
    const desired=ui.placing?1:ui.closeUp?closeZoom:target
    const narrow=width<=700
    let lift=0
    let subject:Vector3|undefined
    if(ui.placing){
      // Keep the waterline for context and the selected jar above the picker.
      const p=follow(3)
      focus.set(p.x,-.5-.32*Math.max(0,p.z))
      lift=1.65
    }else if(mode==='ambient'){
      if(!ui.paused)tour+=dt
      // Ease onto both banks at the current aspect ratio. Lower the lens
      // at the ends to keep the trap and cabin above the HUD at 1x.
      const reach=Math.min(32,cameraBounds(width/pixelsHigh,1,0,true).right*.84)
      const edge=MathUtils.smoothstep(Math.abs(focus.x),.4*reach,reach)
      const side=Math.sign(focus.x)
      const low=side>0?-.81:1.34
      if(!ui.paused)rotate(MathUtils.lerp(5*Math.sin(tour*.049),side*8,edge))
      const limit=cameraBounds(width/pixelsHigh,1,turn,true)
      const sweep=Math.sin(tour*.032)
      const x=clamp(1.22*sweep*(.56+.44*sweep*sweep),-1,1)*(sweep<0?-limit.left:limit.right)
      const y=MathUtils.lerp(homeY+.65*Math.cos(tour*.057),low,edge)
      const scene=director?.update(ui.paused?0:dt,focus.x,width/pixelsHigh>=1.58,limit)
      // Ease toward the action and back onto the moving tour at 1×.
      // Limit the commanded travel as well as damping the actual camera.
      if(director && dt>0){
        const dx=(scene?.x??x)-focus.x
        const waterline=scene && scene.y<-5?-.92:MathUtils.lerp(.8,Math.min(.08,low),edge)
        const dy=(scene?clamp(scene.y,scene.y<0?waterline:1.2,7):y)-focus.y
        const speed=scene?director.panSpeed(dx):2.1
        const step=ui.paused?0:Math.min(dt*1.25,dt*speed/Math.max(.01,Math.hypot(dx,dy)))
        focus.x+=dx*step
        focus.y+=dy*step
      }else if(!director)focus.set(x,y)
    }else if(following){
      // Compensate for the target's depth in the shifted perspective lens.
      const p=follow(mode==='pixel'?13:ui.onStage?12:mode==='fish'?11:mode==='family'?10:ui.onWatch?9:ui.onFoot?8:mode==='shrimp'||mode==='dragonfly'||mode==='fly'?7:crab?5+ui.crab:mode==='gandalf'?4:mode==='octa'?3:mode==='gus'?2:mode==='amber'?0:1), z=p.z/radius
      if(resident && mode!=='gandalf')lift=2.94*MathUtils.smoothstep(p.y,-4,-.35)
      // Look over the foreground sand ridge when following Octa home.
      if(mode==='octa')lift+=4.65*(1-MathUtils.smoothstep(p.y,-8.1,-5.1))
      if(mode==='shrimp'||mode==='fish')lift=.56+3*MathUtils.smoothstep(-p.y,1.2,5)
      else if(crab)lift=3.6+MathUtils.smoothstep(p.y,-3,4)*3.9
      // Look over the foreground foliage into the deeper hiding spots.
      if(mode==='octa' && openingJar){
        lift+=4.6*MathUtils.smoothstep(-p.z,-3.5,2.5)
      }
      // At habitat scale keep the natural waterline and avoid a large
      // perspective shift when the subject changes depth.
      if(!narrow)lift*=MathUtils.smoothstep(desired,1,3)
      focus.set(p.x,(p.y-z*(1.06+lift-.55*homeY))/(1-z*.45))
      if(resident){
        subject=p
        // Keep the subject above the bottom sheet, including on the sand.
        if(narrow)focus.y-=5.7*(1-z)/(1-z*.45)/desired
        else focus.x-=Math.min(4.6,342/pixelsHigh*11)/desired
      }
    }
    cameraLift=MathUtils.damp(cameraLift,lift,9,dt)
    const motion=ui.motion && !ui.paused && !following && mode!=='ambient' && !ui.playing
    zoom=MathUtils.damp(zoom,desired,crab?6:13,dt)
    const aspect=width/pixelsHigh
    const limit=cameraBounds(aspect,desired,turn,mode==='ambient')
    if(Number(angle.max)!==limit.maxTurn) {
      angle.min=String(-limit.maxTurn)
      angle.max=String(limit.maxTurn)
      rotate(turn)
    }
    yaw=MathUtils.damp(yaw,MathUtils.degToRad(turn),13,dt)
    const frame=cameraBounds(aspect,zoom,MathUtils.radToDeg(yaw),mode==='ambient')
    const maxYaw=MathUtils.degToRad(frame.maxTurn)
    yaw=clamp(yaw,-maxYaw,maxYaw)
    const bottom=!resident?-9+8/desired:narrow?-15:MathUtils.lerp(-2,crab?-14:-9,MathUtils.smoothstep(desired,1,3))
    focus.set(clamp(focus.x,limit.left,limit.right),clamp(focus.y,bottom,22-12/desired))
    const pace=drag?32:mode==='fish' && ui.closeUp?24:crab && ui.closeUp?(crabZoom<4?30:14):ui.placing?10:resident?7:following?4.5:mode==='ambient'?1.6:13
    pan.lerp(focus,1-Math.exp(-dt*pace))
    pan.x=clamp(pan.x,frame.left,frame.right)
    if(motion)gaze.lerp(pointer,1-Math.exp(-dt*3.1))
    else gaze.multiplyScalar(Math.exp(-dt*8))
    const swing=clamp(yaw+gaze.x*.025,-maxYaw,maxYaw)
    frameCamera(camera,width,pixelsHigh,pan.x,pan.y,swing,zoom,gaze.y*.18+cameraLift)
    const mark=subject && (crab || mode==='pixel' && !ui.onGlass) && zoom<3 && !ui.closeUp
    marker.toggleAttribute('hidden',!mark)
    if(subject){
      projected.copy(subject).project(camera)
      const x=(1+projected.x)*width*.5,y=(1-projected.y)*pixelsHigh*.5
      if(mark)marker.style.transform=`translate(${Math.round(x)-10}px,${Math.round(y-22-8*zoom)}px)`
      // At the west glass the camera runs out of room to pan. Move the
      // card out of the way, with a margin to avoid flipping on every step.
      const right=!narrow && x<(onRight?420:360)
      if(right!==onRight)inspection.classList.toggle('on-right',onRight=right)
    }
    return camera.projectionMatrix.elements[5]*.5
  }
  function freeView():Snapshot['camera']{
    return {mode:freeMode,x:focus.x,y:focus.y,zoom:target,turn,tour}
  }
  function snapshot():Snapshot['camera']{
    return tracking() && previous?previous:freeView()
  }
  ui.dismiss=()=>{
    if(!tracking())return
    closeUp(false)
    if(!previous){ui.select('habitat');return}
    returnTo(previous)
    previous=undefined
  }
  function returnTo(saved:Snapshot['camera']){
    ui.select(saved.mode)
    revision=ui.revision
    freeMode=saved.mode
    adjust(saved.zoom)
    rotate(saved.turn)
    tour=saved.tour
    director?.reset()
    focus.set(saved.x,saved.y)
  }
  function restore(saved:Snapshot['camera']){
    if(saved.mode==='gus')return // A legacy follow camera should never reveal a resident.
    if(ui.playing && saved.mode==='habitat')searchView=saved
    closeUp(false)
    returnTo(saved.mode==='ambient'?{...saved,zoom:1}:saved)
    zoom=target
    cameraLift=0
    yaw=MathUtils.degToRad(turn)
    gaze.set(0,0)
    pointer.set(0,0)
    update(0)
    pan.copy(focus)
    update(0)
  }
  return {camera,resize,update,snapshot,restore,followEvent}
}
