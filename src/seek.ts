import { MathUtils, PerspectiveCamera, Vector3, type Raycaster } from 'three'
import type { controls } from './controls'
import type { Octopus } from './world/octopus'
import { frameCamera, type viewpoint } from './world/view'

export function hideAndSeek(o:Octopus,ui:ReturnType<typeof controls>,view:ReturnType<typeof viewpoint>){
  const element=(id:string)=>document.getElementById(id)!
  const cloud=element('ink-cloud'),bar=element('search'),round=element('round'),timer=element('remaining')
  const canvas=document.querySelector('canvas')!
  const duration=25
  let phase:'idle'|'cover'|'search'|'result'='idle'
  let time=0,spot:Vector3
  let previous:ReturnType<typeof view.snapshot>
  const label=(text:string)=>{if(round.textContent!==text)round.textContent=text}

  function hidingSpot(){
    const lens=new PerspectiveCamera(50,1,.35,115)
    frameCamera(lens,canvas.clientWidth,canvas.clientHeight,0,-3.45,0,2.32)
    for(let i=0;i<75;i++){
      const x=(Math.random()-.5)*1.58,y=(Math.random()-.5)*1.14
      const ray=new Vector3(x,y,1).unproject(lens)
      const p=o.reef.hide(lens.position,ray)
      if(!p)continue
      const {point}=p
      if(point.z> -6.4 && point.z<5.3 && point.y< -1.12 && point.y> -6.05 && (!spot || spot.distanceTo(point)>1.4))return p
    }
    return null
  }

  element('play').onclick=()=>{
    if(ui.paused || ui.playing)return
    previous=view.snapshot()
    ui.playing=true
    phase='cover'
    cloud.hidden=bar.hidden=false
    cloud.style.opacity='0'
    label('No peeking…')
    timer.textContent=''
    canvas.focus()
    time=0
  }

  function close(){
    ui.playing=false
    phase='idle'
    bar.hidden=cloud.hidden=true
  }
  element('cancel').onclick=ui.cancelGame=()=>{
    if(phase==='result'){close();return}
    if(!ui.playing)return
    o.reveal(null)
    close()
    view.restore(previous)
  }

  function finish(found:boolean){
    o.reveal(found)
    phase='result'
    time=0
    label(found?'You found Octa!':'Octa wins!')
    timer.textContent='You '+(o.games-o.wins)+' · Octa '+o.wins
    ui.playing=false
    ui.select('octa')
  }

  function tryFind(ray:Raycaster,hit:boolean){
    if(phase!=='search')return
    // Allow a small finger-sized margin around the mantle at low zoom.
    const radius=Math.max(.54,14*26.6/(canvas.clientHeight*view.camera.zoom))
    if(hit || (ray.ray.distanceToPoint(o.position)<radius && !o.reef.sight.blocked(ray.ray.origin,o.position)))finish(true)
  }

  function update(dt:number){
    if(phase==='idle')return
    if(phase==='result'){
      time+=dt
      if(time>=2.6)close()
      return
    }
    if(ui.paused){label('Paused · Space to resume');return}
    time+=dt
    if(phase==='cover'){
      label('No peeking…')
      cloud.style.opacity=String(MathUtils.smoothstep(time,0,.38)*(1-MathUtils.smoothstep(time,1.75,2.24)))
      if(time>=.4 && o.act!=='hide'){
        const p=hidingSpot()
        if(!p){ui.cancelGame();return}
        spot=p.point
        o.hideAt(spot,p.cover)
        view.restore({mode:'aquarium',x:0,y:-3.45,zoom:2.32,turn:0,tour:0})
      }
      if(time<2.24)return
      cloud.hidden=true
      phase='search'
      time=0
    }
    label('Find and tap Octa')
    const text=Math.ceil(Math.max(0,duration-time))+'s'
    if(timer.textContent!==text)timer.textContent=text
    if(time>=duration)finish(false)
  }
  return {update,tryFind,snapshot:()=>ui.playing?previous:view.snapshot()}
}
