import { eventRow, story } from './journalView'
import type { HabitatClock } from './world/clock'
import type { Drain } from './world/drain'
import { resolveSubject, type Report } from './world/events'
import { colours } from './world/fashionData'
import type { Resident } from './world/view'

// Keep a bounded local history. Only the journal highlights travel with a save.
const limit=100
export function activityLog(d:Drain,clock:HabitatClock,follow:(who:Resident)=>void){
  const panel=document.querySelector<HTMLElement>('#activity-panel')!
  const toggle=document.querySelector<HTMLButtonElement>('#activity-toggle')!
  const list=document.querySelector<HTMLOListElement>('#activity')!
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const {book,fashion,gandalf}=d
  const {octa,game}=fashion.lagoon
  const changes=fashion.hermits.map(h=>h.changes)
  const tags=game.pair.map(c=>c.tags)
  let gus=octa.gus.meals,flies=gandalf.meals,buried=octa.buriedToday
  let lead=false,expanded=false

  function expand(open:boolean){
    expanded=open
    toggle.setAttribute('aria-expanded',String(open))
    toggle.querySelector('span')!.textContent=open?'Collapse':'History'
    if(open)list.scrollTop=list.scrollHeight
  }
  toggle.onclick=()=>expand(!expanded)
  document.addEventListener('pointerdown',e=>{
    if(expanded && !panel.contains(e.target as Node))expand(false)
  })
  panel.onkeydown=e=>{
    if(expanded && e.key==='Escape'){
      e.stopPropagation()
      expand(false)
      toggle.focus()
    }
  }

  function row(day:number,minute:number,[icon,line,subject]:Report){
    const item=eventRow(minute,icon,line),button=document.createElement('button')
    const time=item.querySelector('time')!
    time.dataset.day='Day '+day
    button.append(...item.childNodes)
    item.append(button)
    function lookup(){
      const target=resolveSubject(fashion,subject)
      const hint=target?'Follow '+target.name:'No longer in the habitat'
      item.title=hint
      button.disabled=!target
      button.setAttribute('aria-label',hint+' · '+line+' Day '+day+' · '+time.textContent)
      return target
    }
    lookup()
    item.onpointerenter=lookup
    button.onfocus=lookup
    button.onclick=e=>{
      const target=lookup()
      if(!target)return
      if(expanded)expand(false)
      follow(target.who)
      if(e.detail===0)document.getElementById('dismiss')!.focus({preventScroll:true})
      else button.blur()
    }
    return item
  }

  function append(day:number,minute:number,report:Report,animate=true){
    const item=row(day,minute,report)
    const motion=animate && !expanded && !reduce.matches && !document.hidden
    // Never pull the reader back to the bottom while browsing earlier events.
    const atEnd=expanded && list.scrollHeight-list.scrollTop-list.clientHeight<4
    const oldest=list.children[list.children.length-(expanded?limit:3)]
    if(oldest?.contains(document.activeElement))toggle.focus({preventScroll:true})
    if(oldest && motion){
      const rect=oldest.getBoundingClientRect()
      const ghost=oldest.cloneNode(true) as HTMLElement
      ghost.className='fading-event'
      ghost.inert=true
      Object.assign(ghost.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px'})
      panel.after(ghost)
      const fade=ghost.animate([{opacity:.53},{transform:'translateY(-17px)',opacity:0}],{duration:230})
      fade.onfinish=()=>ghost.remove()
    }
    if(list.childElementCount===limit)list.firstElementChild!.remove()
    list.append(item)
    if(atEnd)list.scrollTop=list.scrollHeight
    if(motion){
      const rise=item.offsetHeight
      for(const visible of list.querySelectorAll('li:nth-last-child(-n+3)')){
        visible.animate([{transform:'translateY('+rise+'px)'},{transform:'translateY(0)'}],
          {duration:320,easing:'cubic-bezier(.18,.7,.25,1)'})
      }
      item.animate([{opacity:0},{opacity:1}],{duration:290})
    }
  }

  for(const day of [book.last,book.today()]){
    if(day)for(const item of day.highlights??[])append(day.day,item[0],story(item,day.alibi),false)
  }
  d.report=(...report)=>append(clock.day,clock.minutes,report)
  book.onHighlight=item=>{
    if(item[1]==='gus'||item[1]==='gandalf')lead=true
    append(clock.day,item[0],story(item,fashion.garden?.pumpkin.witness))
  }
  return ()=>{
    if(!lead && octa.gus.meals>gus)d.report('gus','Gus snaps up a fly.','gus')
    if(!lead && gandalf.meals>flies)d.report('gandalf','Gandalf snags a fly.','gandalf')
    lead=false;gus=octa.gus.meals;flies=gandalf.meals
    if(octa.buriedToday>buried)d.report('octa','Octa stashes a loose shell.','octa')
    buried=octa.buriedToday
    for(const h of fashion.hermits){
      if(h.changes>changes[h.index]){
        changes[h.index]=h.changes
        d.report('shell',h.name+' switches to '+colours(fashion.shell(h.shell))+'.',{hermit:h.index})
      }
    }
    for(let i=0;i<2;i++){
      const c=game.pair[i]
      if(c.tags>tags[i])d.report('crab',c.name+' tags '+game.pair[1-i].name+'. Back to base!',i?'carmilla':'vlad')
      tags[i]=c.tags
    }
  }
}
