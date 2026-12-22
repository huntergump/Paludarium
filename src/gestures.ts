type Point = {x:number,y:number}
type HabitatInput = {
  tap:(x:number,y:number)=>void
  selection:(x:number,y:number,padding:number)=>()=>void
  hover:(x:number,y:number)=>void
  pan:(x:number,y:number,pinch:boolean)=>void
  turn:(dx:number)=>void
  zoom:(ratio:number,x?:number,y?:number)=>void
}

// A touch starts as a possible tap, hold or pan. Once one gesture wins,
// releasing a finger (including the last finger of a pinch) can't poke anyone.
export function habitatGestures(canvas:HTMLCanvasElement,input:HabitatInput) {
  const ring=document.querySelector<HTMLElement>('#hold-ring')!
  const points=new Map<number,Point>()
  let x0=0,y0=0,start=0,slop=4
  let secondary=false,orbit=false,drag=false,multi=false,held=false
  let select:(()=>void)|undefined
  let timer:ReturnType<typeof setTimeout>|undefined
  let released:PointerEvent|undefined
  const holdMs=500
  function cancelHold(){
    clearTimeout(timer)
    ring.hidden=true
  }
  function hold(){
    cancelHold()
    held=true
    select?.()
  }
  function release(e:PointerEvent){
    if(!points.delete(e.pointerId))return
    cancelHold()
    if(secondary || drag || e.pointerType==='touch')released=e
    if(!points.size){
      drag=multi=held=false
      select=undefined
      canvas.classList.remove('dragging')
    }
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0 && e.button!==2)return
    canvas.setPointerCapture(e.pointerId)
    released=undefined
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(points.size>1){
      cancelHold()
      multi=drag=true
      return
    }
    const touch=e.pointerType==='touch'
    slop=touch?10:4
    secondary=e.button===2 || (!touch && e.ctrlKey)
    orbit=secondary || e.shiftKey
    start=e.timeStamp
    x0=e.clientX
    y0=e.clientY
    // Save the resident at contact. Small fish can cross several body
    // lengths while a finger is waiting for a long press.
    if(touch || secondary)select=input.selection(x0,y0,touch?19:6)
    if(touch){
      ring.style.transform=`translate(${x0-29}px,${y0-29}px)`
      ring.hidden=false
      timer=setTimeout(hold,holdMs)
    }
  }
  canvas.onpointermove=e=>{
    const {clientX:x,clientY:y}=e
    const last=points.get(e.pointerId)
    if(!last){
      if(!points.size && e.pointerType!=='touch')input.hover(x,y)
      return
    }
    if(held || (!drag && Math.hypot(x-x0,y-y0)<slop))return
    if(multi && points.size!==2)return
    cancelHold()
    drag=true
    canvas.classList.add('dragging')
    const dx=x-last.x,dy=y-last.y
    if(multi){
      const other=Array.from(points.values()).find(p=>p!==last)!
      const distance=(a:number,b:number)=>Math.max(12,Math.hypot(other.x-a,other.y-b))
      input.zoom(distance(x,y)/distance(last.x,last.y),(other.x+last.x)/2,(other.y+last.y)/2)
      input.pan(dx/2,dy/2,true)
    }else if(orbit)input.turn(dx)
    else input.pan(dx,dy,false)
    last.x=x
    last.y=y
  }
  canvas.onpointerup=e=>{
    if(points.has(e.pointerId) && !drag && !held && Math.hypot(e.clientX-x0,e.clientY-y0)<slop){
      if(secondary || (e.pointerType==='touch' && e.timeStamp-start>=holdMs))hold()
      else if(!orbit)input.tap(e.clientX,e.clientY)
    }
    release(e)
  }
  canvas.onpointercancel=release
  canvas.onlostpointercapture=release
  canvas.oncontextmenu=e=>{
    e.preventDefault()
    // Browsers may send a secondary click before or after pointerup, or
    // just a contextmenu event for a trackpad two-finger click.
    if(points.size){
      if(!select && !drag){
        secondary=orbit=true
        select=input.selection(x0,y0,6)
      }
    }else{
      // A delayed menu after turning can refer to either end of the drag.
      if(released && e.timeStamp-released.timeStamp<650 &&
          (Math.hypot(e.clientX-x0,e.clientY-y0)<=slop ||
           Math.hypot(e.clientX-released.clientX,e.clientY-released.clientY)<=slop))return
      input.selection(e.clientX,e.clientY,6)()
    }
  }

  // Safari trackpads report cumulative scale. Phones already have a
  // pair of captured pointers, so don't apply the same pinch twice.
  let scale=0
  canvas.addEventListener('gesturestart',e=>{
    e.preventDefault()
    scale=points.size?0:1
  },{passive:false})
  canvas.addEventListener('gesturechange',e=>{
    e.preventDefault()
    const g=e as MouseEvent & {scale:number}
    if(scale && !points.size && g.scale>0 && Number.isFinite(g.scale)){
      input.zoom(g.scale/scale,g.clientX,g.clientY)
      scale=g.scale
    }
  },{passive:false})
  canvas.addEventListener('gestureend',e=>{e.preventDefault();scale=0},{passive:false})
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    if(scale || points.size || !e.deltaY)return
    // Chromium and Firefox send trackpad pinch distances as Ctrl+wheel.
    const gain=e.ctrlKey?.01:e.deltaMode===1?.035:e.deltaMode===2?.35:.001
    input.zoom(Math.exp(-e.deltaY*gain),e.clientX,e.clientY)
  },{passive:false})
  return {get dragging(){return drag}}
}
