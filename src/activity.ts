import { eventRow, story } from './journalView'
import type { HabitatClock } from './world/clock'
import type { Drain } from './world/drain'
import { colours } from './world/fashionData'

// The live feed follows local action. The journal still owns the longer
// shared history and can supply a few recent highlights on a reload.
export function activityLog(d:Drain,clock:HabitatClock){
  const list=document.querySelector<HTMLOListElement>('#activity')!
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const {book,fashion,gandalf}=d
  const {octa,game}=fashion.lagoon
  const changes=fashion.hermits.map(h=>h.changes)
  const tags=game.pair.map(c=>c.tags)
  let gus=octa.gus.meals,flies=gandalf.meals,buried=octa.buriedToday
  let lead=false

  function append(minute:number,icon:string,line:string,animate=true){
    const item=eventRow(minute,icon,line)
    const motion=animate && !reduce.matches && !document.hidden
    const oldest=list.children.length===3?list.firstElementChild as HTMLElement:null
    if(oldest){
      if(motion){
        // Let the retiring row finish fading outside the live region.
        const rect=oldest.getBoundingClientRect()
        const ghost=oldest.cloneNode(true) as HTMLElement
        ghost.className='fading-event'
        ghost.setAttribute('aria-hidden','true')
        Object.assign(ghost.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px'})
        list.after(ghost)
        const fade=ghost.animate([{opacity:.53},{transform:'translateY(-17px)',opacity:0}],{duration:230})
        fade.onfinish=()=>ghost.remove()
      }
      oldest.remove()
    }
    list.append(item)
    if(motion){
      const rise=item.offsetHeight
      for(const row of list.children){
        row.animate([{transform:'translateY('+rise+'px)'},{transform:'translateY(0)'}],
          {duration:320,easing:'cubic-bezier(.18,.7,.25,1)'})
      }
      item.animate([{opacity:0},{opacity:1}],{duration:290})
    }
  }
  const today=book.today()
  for(const item of (today.highlights??[]).slice(-3))append(item[0],...story(item,today.alibi),false)
  d.report=(icon,text)=>append(clock.minutes,icon,text)
  book.onHighlight=item=>{
    if(item[1]==='gus'||item[1]==='gandalf')lead=true
    append(item[0],...story(item,fashion.garden?.pumpkin.witness))
  }
  return ()=>{
    if(!lead && octa.gus.meals>gus)d.report('gus','Gus snaps up a fly.')
    if(!lead && gandalf.meals>flies)d.report('gandalf','Gandalf snags a fly.')
    lead=false;gus=octa.gus.meals;flies=gandalf.meals
    if(octa.buriedToday>buried)d.report('octa','Octa stashes a loose shell.')
    buried=octa.buriedToday
    for(const h of fashion.hermits){
      if(h.changes>changes[h.index]){
        changes[h.index]=h.changes
        d.report('shell',h.name+' switches to '+colours(fashion.shell(h.shell))+'.')
      }
    }
    for(let i=0;i<2;i++){
      const c=game.pair[i]
      if(c.tags>tags[i])d.report('crab',c.name+' tags '+game.pair[1-i].name+'. Back to base!')
      tags[i]=c.tags
    }
  }
}
