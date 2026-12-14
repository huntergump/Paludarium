import { MathUtils, Vector3, type Camera } from 'three'
import type { controls } from './controls'
import { perches } from './world/bough'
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

  function cycle(step:number){
    do selected=(selected+step+perches.length)%perches.length
    while(Math.abs(c.distance-perches[selected].at)<1.8)
  }
  prev.onclick=()=>cycle(-1)
  next.onclick=()=>cycle(1)
  play.onclick=()=>{
    if(ui.paused)return
    if(c.challenge>=0)c.tap()
    else c.start(selected)
  }
  stop.onclick=()=>c.cancel()

  // Keep the destination and the animal visible together, leaving room for the scorecard.
  function frame(w:number,h:number){
    if(ui.camera!=='gandalf')return 5
    focus.copy(c.position)
    const narrow=w<680
    let zoom=narrow?3.35:5
    if(c.visitor){
      focus.copy(c.visitor.focus)
      zoom=c.visitor.inspectionZoom(w/h)
    }else if(c.challenge>=0){
      c.branch.frame(perches[c.challenge].at,target)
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
    if(!active && Math.abs(c.distance-perches[selected].at)<1.8)cycle(1)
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
      c.branch.frame(perches[c.challenge].at,target)
      screen.copy(target)
      screen.y+=.95
      screen.project(camera)
      label(flag,perches[c.challenge].name)
      flag.style.left=(screen.x+1)*w/2+'px'
      flag.style.top=(1-screen.y)*h/2+'px'
    }
  }
  return {frame,focus,update}
}
