import type { PerspectiveCamera } from 'three'
import type { controls } from './controls'
import { GlassFrame } from './world/glass'
import type { Gecko } from './world/gecko'

export function geckoView(a:Gecko,camera:PerspectiveCamera,ui:ReturnType<typeof controls>){
  const glass=new GlassFrame(camera)
  const panel=document.getElementById('activity-panel')!
  const status=document.getElementById('gus-status')!
  const card=document.getElementById('pixel-card')!
  const title=document.getElementById('resident-name')!
  const inspection=document.getElementById('inspection')!
  let dirty=true,opened=false
  const refresh=()=>{dirty=true}
  new ResizeObserver(refresh).observe(panel)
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
