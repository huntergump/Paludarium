import { eventRow } from './journalView'
import { eventLimit, type LogEntry } from './save'
import type { Drain } from './world/drain'
import { resolveSubject, story, subjectKey, subjectLabel } from './world/events'
import type { Resident } from './world/view'

export function activityLog(d:Drain,follow:(who:Resident)=>void){
  const panel=document.querySelector<HTMLElement>('#activity-panel')!
  const toggle=document.querySelector<HTMLButtonElement>('#activity-toggle')!
  const list=document.querySelector<HTMLOListElement>('#activity')!
  const filter=document.querySelector<HTMLSelectElement>('#activity-filter')!
  const count=document.querySelector<HTMLElement>('#activity-count')!
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const {book,fashion}=d
  const rows:ReturnType<typeof row>[]=[]
  const order=new Intl.Collator(undefined,{numeric:true})
  let expanded=false

  function updateChoices(){
    const options=new Map<string,string>()
    for(const {participants} of rows){
      for(const subject of participants)options.set(subjectKey(subject),subjectLabel(subject))
    }
    // Keep the selection if its last event just rolled out of the log.
    const active=filter.value
    if(active && !options.has(active))options.set(active,filter.selectedOptions[0].text)
    const sorted=Array.from(options).sort((a,b)=>order.compare(a[1],b[1]))
    if(sorted.length===filter.length-1 && sorted.every(([key],i)=>filter.options[i+1].value===key))return
    filter.replaceChildren(new Option('All creatures',''))
    sorted.forEach(([key,label],i)=>{
      const duplicate=sorted[i-1]?.[1]===label || sorted[i+1]?.[1]===label
      filter.add(new Option(duplicate?label+' #'+key.split('-')[1]:label,key))
    })
    filter.value=active
  }
  function tally(){
    const total=rows.filter(r=>!r.item.hidden).length
    count.textContent=total===1?'1 event':total+' events'
  }
  function applyFilter(){
    for(const row of rows)row.show(expanded?filter.value:'')
    if(expanded){
      tally()
      list.scrollTop=list.scrollHeight
    }
  }
  function expand(open:boolean){
    expanded=open
    toggle.setAttribute('aria-expanded',String(open))
    toggle.querySelector('span')!.textContent=open?'Collapse':'History'
    if(open)updateChoices()
    applyFilter()
  }
  filter.onchange=applyFilter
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

  function row([day,minute,fact]:LogEntry){
    const [icon,line,...participants]=story(fact,fashion.seed)
    const item=eventRow(minute,icon,line),button=document.createElement('button')
    const time=item.querySelector('time')!
    time.dataset.day='Day '+day
    button.append(...item.childNodes)
    item.append(button)
    let subject=participants[0]
    function lookup(){
      const target=resolveSubject(fashion,subject)
      const hint=target?'Follow '+target.name:'No longer in the habitat'
      if(item.title!==hint){
        item.title=hint
        button.disabled=!target
        button.setAttribute('aria-label',hint+' · '+line+' Day '+day+' · '+time.textContent)
      }
      return target
    }
    function show(key:string){
      const match=key?participants.find(s=>subjectKey(s)===key):participants[0]
      item.hidden=!match
      if(match){
        subject=match
        lookup()
      }
    }
    show(expanded?filter.value:'')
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
    return {item,participants,show}
  }

  function append(entry:LogEntry,animate=true){
    const next=row(entry)
    const motion=animate && !expanded && !reduce.matches && !document.hidden
    // Never pull the reader back to the bottom while browsing earlier events.
    const atEnd=expanded && list.scrollHeight-list.scrollTop-list.clientHeight<4
    const oldest=list.children[list.children.length-(expanded?eventLimit:3)]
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
    if(rows.length===eventLimit)rows.shift()!.item.remove()
    rows.push(next)
    list.append(next.item)
    if(expanded){updateChoices();tally()}
    if(atEnd)list.scrollTop=list.scrollHeight
    if(motion){
      const rise=next.item.offsetHeight
      for(const visible of list.querySelectorAll('li:nth-last-child(-n+3)')){
        visible.animate([{transform:'translateY('+rise+'px)'},{transform:'translateY(0)'}],
          {duration:320,easing:'cubic-bezier(.18,.7,.25,1)'})
      }
      next.item.animate([{opacity:0},{opacity:1}],{duration:290})
    }
  }

  for(const entry of book.history)append(entry,false)
  book.onEvent=append
}
