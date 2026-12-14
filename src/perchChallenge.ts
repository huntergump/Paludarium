import { MathUtils, Vector3, type Camera } from 'three'
import type { controls } from './controls'
import { perches, type Foothold } from './world/land'
import type { Chameleon } from './world/chameleon'

function duration(t:number){
  return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
}

export function perchChallenge(c:Chameleon,ui:ReturnType<typeof controls>){
  const get=(id:string)=>document.getElementById(id)!
  const button=(id:string)=>get(id) as HTMLButtonElement
  const label=(el:Element,s:string)=>{if(el.textContent!==s)el.textContent=s}
  const status=get('gus-status'),now=get('unseen-time'),best=get('unseen-best')
  const scores=get('fly-race').querySelectorAll('td')
  const prev=button('route-prev'),next=button('route-next'),play=button('sneak'),stop=button('stop-sneak')
  const goal=get('sneak-goal'),record=get('sneak-score'),flag=get('perch-flag')
  const focus=new Vector3(),target=new Vector3(),screen=new Vector3()
  let selected=1
  const map=c.branch.map,chart=document.querySelector<SVGSVGElement>('#climb-map')!
  const xy=(v:Vector3)=>[130+v.x*2.21,49-v.y*2.34]
  const dots=perches.map(p=>xy(map.point(p,target)))
  const order=perches.map((_,i)=>i).sort((a,b)=>dots[a][0]-dots[b][0])
  for(const limb of map.limbs.values()){
    const line=document.createElementNS(chart.namespaceURI,'polyline'),points=[]
    for(let at=0;at<limb.length+.25;at+=.25){
      limb.frame(at,target)
      points.push(xy(target).join(','))
    }
    line.setAttribute('points',points.join(' '))
    get('climb-branches').append(line)
  }
  for(const [x,y] of dots){
    const dot=document.createElementNS(chart.namespaceURI,'circle')
    dot.setAttribute('cx',String(x))
    dot.setAttribute('cy',String(y))
    dot.setAttribute('r','1.95')
    get('climb-stops').append(dot)
  }
  const here=get('climb-location'),there=get('climb-target'),route=get('climb-route')
  let origin:Foothold|undefined,destination=-1
  function drawRoute(index:number){
    const {trail,at,limits}=c.branch
    if(destination===index && origin?.trail===trail && Math.abs(origin.at-at)<.35)return
    origin={trail,at}
    destination=index
    const trip=map.plan(origin,perches[index],limits)
    const points=[xy(map.point(origin,target)).join(',')]
    for(const leg of trip?.legs??[]){
      const steps=Math.ceil(Math.abs(leg.to-leg.from)/.4)
      for(let i=1;i<=steps;i++){
        map.limbs.get(leg.trail)!.frame(MathUtils.lerp(leg.from,leg.to,i/steps),target)
        points.push(xy(target).join(','))
      }
    }
    route.setAttribute('points',points.join(' '))
  }
  chart.onclick=event=>{
    if(c.challenge>=0)return
    const loc=new DOMPoint(event.clientX,event.clientY).matrixTransform(chart.getScreenCTM()!.inverse())
    let best=12
    dots.forEach(([x,y],i)=>{
      const d=Math.hypot(loc.x-x,loc.y-y)
      if(d<best && !c.nearby(perches[i])){best=d;selected=i}
    })
  }

  function cycle(step:number){
    do selected=order[(order.indexOf(selected)+step+order.length)%order.length]
    while(c.nearby(perches[selected]))
  }
  prev.onclick=()=>cycle(-1)
  next.onclick=()=>cycle(1)
  play.onclick=()=>{
    if(ui.paused)return
    if(c.challenge>=0)c.tap()
    else c.start(selected)
  }
  stop.onclick=()=>c.cancel()

  // A long trip may span several screens. Follow the next stretch of
  // real wood, converging on the destination as it comes into view.
  function frame(w:number,h:number){
    if(ui.camera!=='gandalf')return 5
    focus.copy(c.position)
    const narrow=w<680
    let zoom=narrow?3.35:5
    if(c.visitor){
      focus.copy(c.visitor.focus)
      zoom=c.visitor.inspectionZoom(w/h)
    }else if(c.challenge>=0){
      c.branch.ahead(narrow?3.8:6.5,target)
      focus.lerp(target,.5)
      zoom=MathUtils.clamp(Math.min(21*(w-(narrow?0:325))/h/(Math.abs(target.x-c.position.x)+4),
        20/(Math.abs(target.y-c.position.y)+3.6)),1,zoom)
    }
    if(narrow)focus.y-=4.2/zoom
    else if(c.challenge>=0 || w<1120)focus.x-=315/h*11.3/zoom
    return zoom
  }
  function update(camera:Camera,w:number,h:number){
    const active=c.challenge>=0,watch=ui.camera==='gandalf'
    if(flag.hidden!==(!active || !watch))flag.hidden=!active || !watch
    if(!watch){
      if(active)c.cancel()
      return
    }
    ui.readMeters(c.hunger.value,'Embarrassment',c.embarrassment)
    label(status,c.leaf?c.status:'Chameleon · '+c.status)
    label(now,duration(c.unseen))
    label(best,duration(c.best))
    const values=[c.today,c.record,c.wins,c.tally,c.gusRecord,c.gusWins]
    scores.forEach((cell,i)=>label(cell,String(values[i])))
    if(!active && c.nearby(perches[selected]))cycle(1)
    drawRoute(active?c.challenge:selected)
    const [x,y]=xy(map.point(c.branch,target))
    here.setAttribute('transform','translate('+x+' '+y+')')
    there.setAttribute('transform','translate('+dots[active?c.challenge:selected].join(' ')+')')
    chart.classList.toggle('travelling',active)
    if(prev.hidden!==active){
      prev.hidden=next.hidden=active
      stop.hidden=!active
    }
    const busy=ui.paused || !!c.leaf || c.hunting || c.beingTeased
    if(play.disabled!==busy)play.disabled=busy
    label(record,c.clears+' of '+c.attempts+' won')
    label(goal,active?(c.alert?'Eyes on you!':'Coast clear'):'Reach a perch unseen')
    goal.classList.toggle('warning',active && c.alert)
    label(play,ui.paused?'Resume to play':c.beingTeased?'Octa nearby…':active?(c.frozen?'Keep going':'Freeze'):
      c.leaf?'Laying low…':c.hunting?'Hunting…':'Sneak to '+perches[selected].name)
    if(active){
      map.point(perches[c.challenge],target)
      screen.copy(target)
      screen.y+=.95
      screen.project(camera)
      const far=c.branch.remaining>(w<680?3.8:6.5)
      flag.classList.toggle('distant',far)
      label(flag,perches[c.challenge].name+(far?' · '+(c.branch.remaining/10).toFixed(1)+' m':''))
      flag.style.left=far?'50%':MathUtils.clamp((screen.x+1)*w/2,55,w-55)+'px'
      flag.style.top=far?'':MathUtils.clamp((1-screen.y)*h/2,56,h-80)+'px'
    }
  }
  return {frame,focus,update}
}
