import type { PerspectiveCamera } from 'three'
import type { controls } from './controls'
import { GlassFrame, toePads } from './world/glass'
import type { Gecko } from './world/gecko'

// Leave the last four pad impressions in screen space as the tank pans.
// Reuse a single fading mark per foot, with no layout reads during a step.
function footprints(a:Gecko,glass:GlassFrame){
  const layer=document.querySelector('.shade')!
  const feet=a.grip.feet.map(pad=>{
    const mark=document.createElement('span')
    mark.className='toe-print'
    mark.style.boxShadow=toePads(pad.front,pad.side).map(t=>`${t.x}em ${-t.y}em 0`).join(',')
    layer.append(mark)
    return {pad,mark,down:false,x:0,y:0,angle:0}
  })
  return ()=>{
    const scale=glass.pixelsPerUnit,c=Math.cos(a.heading)*scale,s=Math.sin(a.heading)*scale
    for(const f of feet){
      const {pad,mark}=f
      if(!pad.lift){
        f.x=a.uv.x*glass.width+pad.x*c-pad.z*s
        f.y=a.uv.y*glass.height-pad.x*s-pad.z*c
        f.angle=pad.twist-a.heading
      }else if(f.down){
        mark.style.fontSize=scale+'px'
        mark.style.transform=`translate(${f.x}px,${f.y}px) rotate(${f.angle}rad)`
        mark.animate([{opacity:.48},{opacity:0}],800)
      }
      f.down=!pad.lift
    }
  }
}

export function geckoView(a:Gecko,camera:PerspectiveCamera,ui:ReturnType<typeof controls>){
  const glass=new GlassFrame(camera)
  const prints=footprints(a,glass)
  const panel=document.getElementById('activity-panel')!
  const status=document.getElementById('gus-status')!
  const card=document.getElementById('pixel-card')!
  const title=document.getElementById('resident-name')!
  const inspection=document.getElementById('inspection')!
  let dirty=true,opened=false
  const refresh=()=>{dirty=true}
  const observer=new ResizeObserver(refresh)
  observer.observe(panel)
  // The mobile dock shrinks while the menu fades. Pixel's opening
  // travels with the row even though the row itself stays the same size.
  observer.observe(panel.parentElement!)
  new MutationObserver(refresh).observe(inspection,{attributes:true,attributeFilter:['class','hidden']})
  // Use capture so the log, sliders, modal and canvas all shake the
  // same pane. Never consume or redirect the user's original action.
  const tap=()=>a.disturb()
  for(const event of ['pointerdown','click','wheel','keydown','contextmenu','touchstart']){
    window.addEventListener(event,tap,{capture:true,passive:true})
  }
  window.addEventListener('pointermove',e=>{
    if(e.movementX || e.movementY || e.pointerType==='touch')tap()
  },{capture:true,passive:true})
  function frame(dt:number,day:number,hour:number,width:number,height:number){
    if(glass.width!==width || glass.height!==height){glass.resize(width,height);dirty=true}
    if(opened!==(a.gap>0)){
      opened=a.gap>0
      panel.classList.toggle('ajar',opened)
      dirty=true
    }
    if(dirty){
      const box=panel.getBoundingClientRect()
      const angle=glass.log(box,getComputedStyle(panel).visibility!=='hidden',opened)
      panel.style.setProperty('--log-pin',angle>0?'left':'right')
      panel.style.setProperty('--log-angle',angle+'rad')
      dirty=false
    }
    a.update(dt,day,hour,glass)
    if(a.state==='glass' && dt)prints()
    ui.onGlass=a.stuck || a.state==='away'
    if(ui.camera!=='pixel')return
    if(title.textContent!=='Pixel')title.textContent='Pixel'
    if(status.textContent!==a.status)status.textContent=a.status
    const text=a.jumps?'Universe '+a.version+' · '+a.jumps+(a.jumps===1?' landing':' landings')+' · '+
      a.escapes+(a.escapes===1?' escape':' escapes')+(a.clues?' · Gap spotted':''):
      'Learning the glass jump · '+a.attempts+(a.attempts===1?' attempt':' attempts')
    if(card.textContent!==text)card.textContent=text
    ui.readMeters(0,'Air',a.air)
  }
  return frame
}
