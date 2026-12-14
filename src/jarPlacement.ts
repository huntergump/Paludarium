import { Vector3, type PerspectiveCamera, type Ray } from 'three'
import type { controls } from './controls'
import { coves, pickSand } from './world/jarHunt.ts'
import type { Octopus } from './world/octopus.ts'

export function jarPlacement(o:Octopus,ui:ReturnType<typeof controls>,camera:PerspectiveCamera,canvas:HTMLCanvasElement){
  const get=(id:string)=>document.getElementById(id)!
  const panel=get('jar-setup'),hint=get('jar-hint'),place=get('jar-place'),pointer=get('jar-pointer')
  const confirm=get('jar-hide') as HTMLButtonElement
  const tell=get('jar-tell') as HTMLInputElement
  const point=new Vector3()
  const prompt='Tap the sand to move the jar'
  let index=-1,retryUntil=0

  function show(i:number){
    const {x,z,name}=coves[i]
    if(!o.previewJar(x,z))return false
    index=i
    place.textContent=name
    retryUntil=0
    return true
  }
  function next(step:number){
    if(ui.paused)return
    for(let j=1;j<=coves.length;j++){
      if(show((index+j*step+coves.length)%coves.length))break
    }
  }
  function retry(){
    retryUntil=performance.now()+2100
  }
  function fit(x:number,z:number){
    if(o.previewJar(x,z))return true
    // A tap by a rock may leave the glass clear but block the lid swing.
    // Try nearby sand within roughly one jar width before rejecting it.
    for(const radius of [.32,.65,.98]){
      for(let j=0;j<12;j++){
        const angle=j*Math.PI/6
        if(o.previewJar(x+radius*Math.sin(angle),z+radius*Math.cos(angle)))return true
      }
    }
    return false
  }
  function move(ray:Ray){
    const p=pickSand(ray,o.reef)
    if(!p || !fit(p.x,p.z)){retry();return}
    const closest=coves.reduce((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)<Math.hypot(b.x-p.x,b.z-p.z)?a:b)
    index=coves.indexOf(closest)
    place.textContent=closest.name
    retryUntil=0
  }
  function close(){
    panel.hidden=true
    o.preview=undefined
    canvas.focus()
  }
  function hide(){
    if(ui.paused || !ui.placing)return
    if(!o.hideJar(tell.checked)){retry();return}
    close()
  }
  ui.placeJar=()=>{
    if(ui.playing || ui.paused || ui.placing || o.jar || o.carrying)return false
    if(o.secret)return o.tellOcta()
    // Start a short swim away. Browsing left and right follows the layout
    // of the pool, skipping pockets blocked by loose stones or residents.
    const choices=coves.map((c,i)=>({i,d:Math.hypot(c.x-o.position.x,c.z-o.position.z)}))
    choices.sort((a,b)=>Math.abs(a.d-12)-Math.abs(b.d-12))
    if(!choices.some(({i})=>i!==index && show(i)) && !(index>=0 && show(index)))return false
    panel.hidden=false
    update()
    return true
  }
  ui.cancelJar=close
  get('jar-cancel').onclick=close
  get('jar-prev').onclick=()=>next(-1)
  get('jar-next').onclick=()=>next(1)
  confirm.onclick=hide
  tell.onchange=()=>{
    get('jar-note').textContent=tell.checked?'She’ll start searching':'She’ll notice it nearby'
  }
  panel.addEventListener('keydown',keys)
  canvas.addEventListener('keydown',keys)
  function keys(e:KeyboardEvent){
    if(!ui.placing || e.altKey || e.ctrlKey || e.metaKey)return
    if(e.key==='ArrowLeft' || e.key==='ArrowRight'){
      e.preventDefault()
      next(e.key==='ArrowLeft'?-1:1)
    }else if(e.key==='Enter' && e.target===canvas && !e.repeat){
      e.preventDefault()
      hide()
    }
  }
  function update(){
    const error=performance.now()<retryUntil
    const text=ui.paused?'Paused · Space to resume':error?'Too tight. Try more open sand.':prompt
    if(hint.textContent!==text)hint.textContent=text
    if(confirm.disabled!==ui.paused)confirm.disabled=ui.paused
    point.copy(o.preview!.lid).project(camera)
    const x=(point.x+1)*canvas.clientWidth*.5,y=(1-point.y)*canvas.clientHeight*.5
    pointer.style.transform='translate('+Math.round(x-17)+'px,'+Math.round(y-48)+'px)'
  }
  return {update,move}
}
