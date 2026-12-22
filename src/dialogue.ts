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
  viewport?:number
  fontReady?:boolean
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

export function balloonStyle(text:string,tone:Speech['tone'],speaker:string){
  if(speaker==='PA'||speaker==='Radio')return 'static'
  if(tone==='startled'||/!|\?{2}/.test(text))return 'burst'
  if(tone==='quiet'||/…$|\.{2,}$/.test(text))return 'thought'
  if(tone==='reply'||text.endsWith('?'))return 'reply'
  return 'plain'
}

// Work in CSS pixels. Only the straight middle grows with the text.
// This keeps the corners, hand-inked edges and tail clear of the lettering.
function drawPaper(bubble:HTMLElement,w:number,h:number,style:string){
  const svg=bubble.querySelector('svg')!
  const b=h-17,x=.21*w
  svg.setAttribute('viewBox','0 0 '+w+' '+h)
  const tail=`L${x+14} ${b-1} Q${x+10} ${b+9} ${x} ${h-2} Q${x+4} ${b+5} ${x+2} ${b-1}`
  let shape:string
  if(style==='burst'){
    const zig=(n:number)=>Array.from({length:n},(_,i)=>'l'+(w-38)/n+' '+(i%2?-6:6)).join(' ')
    const n=2*Math.max(2,Math.round(w/45))
    shape=`M19 2 ${zig(n)} L${w-4} 5 l-5 10 L${w-1} ${b*.55} l-8 4 L${w-4} ${b-4} l-15 -5 -3 6 ${tail} L14 ${b-3} l2 -6 -14 3 L9 ${b*.6} l-8 -5 11 -6 L6 6 l12 4Z`
  }else if(style==='static'){
    shape=`M7 4 L${w-10} 2 l7 6 -2 ${b-14} -6 5 L${x+18} ${b-2} l-10 6 7 0 -15 11 6 -8 -6 -1 6 -8 L4 ${b-3} 2 10Z`
  }else if(style==='thought'){
    const n=Math.max(3,Math.round(w/35)),dx=(w-30)/n
    const humps=(sign:number)=>`q${sign*dx/2} ${-sign*9} ${sign*dx} 0 `.repeat(n)
    shape=`M15 7 ${humps(1)} C${w} 5 ${w+2} ${b-3} ${w-15} ${b-4} ${humps(-1)} C-2 ${b} -2 6 15 7Z M${x+7} ${b+5}a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M${x} ${b+13}a2 2 0 1 0 4 0a2 2 0 1 0 -4 0`
  }else{
    const c=style==='reply'?12:21
    shape=`M${c} 5 Q${w*.5} 0 ${w-c} 3 C${w+3} 4 ${w+3} ${b-3} ${w-c} ${b-2} ${tail} L${c} ${b-3} C-2 ${b-4} -2 7 ${c} 5Z`
  }
  svg.querySelector('.paper')!.setAttribute('d',shape)
  svg.querySelector('.hatching')!.setAttribute('d',`M${w-31} ${b-6}l4-4m1 4 5-5m0 4 6-6`)
}

export function dialogue(sight:Sight){
  const layer=document.querySelector('#dialogue')!
  const template=document.querySelector<HTMLTemplateElement>('#balloon')!
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const speakers:Speaker[]=[]
  const point=new Vector3(),screen=new Vector3()
  const bounds:Bounds[]=[]
  const timer=document.querySelector<HTMLElement>('#on-air')!
  const activity=document.querySelector<HTMLElement>('#activity-panel')!
  let reserved:Bounds|undefined,feed:Bounds|undefined
  // Read the live overlays when their sizes change, not on every frame.
  const measure=()=>{
    reserved=timer.hidden?undefined:timer.getBoundingClientRect()
    feed=activity.offsetHeight?activity.getBoundingClientRect():undefined
  }
  const observer=new ResizeObserver(measure)
  observer.observe(timer)
  observer.observe(activity)
  observer.observe(activity.parentElement!)
  // An inspection at the west glass swaps the log to the other corner
  // without changing its size.
  new MutationObserver(measure).observe(document.getElementById('inspection')!,
    {attributes:true,attributeFilter:['class','hidden']})
  window.addEventListener('resize',measure)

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
    const ready=document.fonts.status==='loaded'
    if(bubble.dataset.tone!==speech.tone || bubble.textContent?.trim()!==speech.text ||
      speaker.viewport!==width || speaker.fontReady!==ready){
      const name=typeof speaker.name==='function'?speaker.name():speaker.name
      const style=balloonStyle(speech.text,speech.tone,name)
      bubble.dataset.tone=speech.tone
      bubble.dataset.style=style
      bubble.querySelector('span')!.textContent=speech.text
      bubble.setAttribute('aria-label',name+' says '+speech.text)
      bubble.hidden=false
      speaker.viewport=width
      speaker.fontReady=ready
      speaker.width=bubble.offsetWidth
      speaker.height=bubble.offsetHeight
      drawPaper(bubble,speaker.width,speaker.height,style)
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
    if(reserved && !timer.hidden)bounds.push(reserved)
    if(feed)bounds.push(feed)
    for(const speaker of speakers){
      if(draw(speaker,camera,width,height,quiet))continue
      speaker.leftward=undefined
      if(speaker.bubble && !speaker.bubble.hidden)speaker.bubble.hidden=true
    }
  }

  return {add,update}
}
