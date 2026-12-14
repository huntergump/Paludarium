import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import type { Sight } from './world/sight.ts'
import type { Speech } from './world/speech.ts'

type Bounds={left:number,top:number,right:number,bottom:number}
type Speaker={
  name:string|(()=>string)
  speech:Speech
  inspected?:()=>boolean
  anchor:(out:Vector3)=>Vector3
  bubble?:HTMLElement
  leftward?:boolean
  width:number
  height:number
}

const smooth=MathUtils.smoothstep

// Offset the lettering from the speaker, keeping the tip of the tail on
// their projected position. Give an earlier speaker priority in tight spaces.
export function placeBalloon(x:number,y:number,w:number,h:number,width:number,
    preferLeft:boolean,others:Bounds[]){
  for(const leftward of [preferLeft,!preferLeft]){
    const left=x-(leftward?.79:.21)*w
    const right=left+w,top=y-h
    if(top<4 || left<4 || right>width-4)continue
    if(others.some(b=>left<b.right+3 && b.left<right+3 && top<b.bottom && b.top<y))continue
    return {left,top,right,bottom:y,leftward}
  }
}

export function dialogue(sight:Sight){
  const layer=document.querySelector('#dialogue')!
  const template=document.querySelector<HTMLTemplateElement>('#balloon')!
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const speakers:Speaker[]=[]
  const point=new Vector3(),screen=new Vector3()
  const bounds:Bounds[]=[]

  function add(name:Speaker['name'],speech:Speech,anchor:Speaker['anchor'],inspected?:()=>boolean){
    speakers.push({name,speech,anchor,inspected,width:0,height:0})
  }

  function draw(speaker:Speaker,camera:PerspectiveCamera,width:number,height:number,quiet:boolean){
    const {speech}=speaker
    if(!speech.show(quiet,camera.zoom))return false
    speaker.anchor(point)
    screen.copy(point).project(camera)
    if(Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))>1)return false
    if(!speaker.inspected?.() && sight.blocked(camera.position,point))return false

    if(!speaker.bubble){
      speaker.bubble=template.content.firstElementChild!.cloneNode(true) as HTMLElement
      layer.append(speaker.bubble)
    }
    const bubble=speaker.bubble
    if(bubble.dataset.tone!==speech.tone || bubble.textContent?.trim()!==speech.text){
      bubble.dataset.tone=speech.tone
      bubble.querySelector('span')!.textContent=speech.text
      bubble.setAttribute('aria-label',(typeof speaker.name==='function'?speaker.name():speaker.name)+' says '+speech.text)
      bubble.hidden=false
      speaker.width=bubble.offsetWidth
      speaker.height=bubble.offsetHeight
    }

    const x=(screen.x+1)*width*.5
    const lift=reduced.matches?0:5*speech.age/speech.duration
    const y=(1-screen.y)*height*.5-5-lift
    const scale=Math.min(1.22,.73+.1*(camera.zoom-1))
    // Stay on the chosen side after the other speaker fades out.
    const preferLeft=speaker.leftward??(speech.tone==='reply')
    const placement=placeBalloon(x,y,speaker.width*scale,speaker.height*scale,width,preferLeft,bounds)
    if(!placement)return false
    bounds.push(placement)
    const {left,top,leftward}=placement
    const enter=smooth(speech.age,0,.16)
    const fade=smooth(speech.duration-speech.age,0,.32)
    const pop=reduced.matches?1:.8+.2*enter+.055*Math.sin(enter*Math.PI)
    bubble.hidden=false
    bubble.style.opacity=String(enter*fade)
    bubble.style.transform=`translate(${x+(left-x)*pop}px,${y+(top-y)*pop}px) scale(${scale*pop})`
    if(speaker.leftward!==leftward){
      speaker.leftward=leftward
      bubble.querySelector('svg')!.style.transform=leftward?'scaleX(-1)':''
    }
    return true
  }

  function update(camera:PerspectiveCamera,width:number,height:number,quiet=false){
    bounds.length=0
    for(const speaker of speakers){
      if(draw(speaker,camera,width,height,quiet))continue
      speaker.leftward=undefined
      if(speaker.bubble && !speaker.bubble.hidden)speaker.bubble.hidden=true
    }
  }

  return {add,update}
}
