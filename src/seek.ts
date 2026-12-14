import { MathUtils, PerspectiveCamera, Vector3, type Raycaster } from 'three'
import type { controls } from './controls'
import type { Octopus } from './world/octopus'
import { cameraBounds, frameCamera, homeY, type viewpoint } from './world/view.ts'
import type { Reef } from './world/reef.ts'

// Pick the panorama first. Sample the water in that exact projection so
// the search starts wide and the camera gives no clue where to look.
export function searchFrame(reef:Reef,w:number,h:number,previous?:Vector3,random=Math.random){
  const lens=new PerspectiveCamera(50,1,.35,115)
  const max=Math.min(7,cameraBounds(w/h,1,0).maxTurn)
  for(let attempt=0;attempt<6;attempt++){
    const turn=(2*random()-1)*max
    const {left,right}=cameraBounds(w/h,1,turn)
    const x=MathUtils.clamp((2*random()-1)*26,left,right)
    frameCamera(lens,w,h,x,homeY,MathUtils.degToRad(turn))
    for(let i=0;i<30;i++){
      const u=(random()-.5)*1.68,v=-.34-.43*random()
      if(Math.abs(u)*w<480 && (1+v)*h<226)continue
      const hit=reef.hide(lens.position,new Vector3(u,v,1).unproject(lens))
      if(!hit)continue
      const p=hit.point
      if(p.z< -6.4 || p.z>5.3 || p.y> -1.12 || p.y< -6.05 || (previous && previous.distanceTo(p)<2))continue
      return {...hit,camera:{mode:'habitat' as const,x,y:homeY,zoom:1,turn,tour:0}}
    }
  }
}

export function hideAndSeek(o:Octopus,ui:ReturnType<typeof controls>,view:ReturnType<typeof viewpoint>){
  const element=(id:string)=>document.getElementById(id)!
  const cloud=element('ink-cloud'),bar=element('search'),round=element('round'),timer=element('remaining')
  const canvas=document.querySelector('canvas')!
  const duration=25
  let phase:'idle'|'cover'|'search'|'result'='idle'
  let time=0,spot:Vector3
  let previous:ReturnType<typeof view.snapshot>
  const label=(text:string)=>{if(round.textContent!==text)round.textContent=text}

  element('play').onclick=()=>{
    if(ui.paused || ui.playing || o.jar || o.preview)return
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
        const p=searchFrame(o.reef,canvas.clientWidth,canvas.clientHeight,spot)
        if(!p){ui.cancelGame();return}
        spot=p.point
        o.hideAt(spot,p.cover)
        view.restore(p.camera)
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
