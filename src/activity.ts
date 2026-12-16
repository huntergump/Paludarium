import { eventRow } from './journalView'
import { eventLimit, type LogEntry } from './save'
import type { controls } from './controls'
import type { Drain } from './world/drain'
import { inspectedSubject, resolveSubject, story, subjectKey, subjectLabel, type Subject } from './world/events'
import type { Resident } from './world/view'

export function activityLog(d:Drain,ui:ReturnType<typeof controls>,follow:(who:Resident)=>void){
  const panel=document.querySelector<HTMLElement>('#activity-panel')!
  const toggle=document.querySelector<HTMLButtonElement>('#activity-toggle')!
  const list=document.querySelector<HTMLOListElement>('#activity')!
  const filter=document.querySelector<HTMLSelectElement>('#activity-filter')!
  const count=document.querySelector<HTMLElement>('#activity-count')!
  const empty=document.querySelector<HTMLElement>('#activity-empty')!
  const shortcut=document.querySelector<HTMLButtonElement>('#resident-history')!
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const {book,fashion}=d
  const rows:ReturnType<typeof row>[]=[]
  const order=new Intl.Collator(undefined,{numeric:true})
  let expanded=false
  let fromCard=false
  const moving=new Set<Animation>()

  function updateChoices(requested?:Subject){
    const options=new Map<string,string>()
    for(const {participants} of rows){
      for(const subject of participants)options.set(subjectKey(subject),subjectLabel(subject))
    }
    // Include the inspected creature even before it has a first event.
    const active=requested?subjectKey(requested):filter.value
    if(requested)options.set(active,subjectLabel(requested))
    else if(active && !options.has(active))options.set(active,filter.selectedOptions[0].text)
    const sorted=Array.from(options).sort((a,b)=>order.compare(a[1],b[1]))
    if(sorted.length===filter.length-1 && sorted.every(([key],i)=>filter.options[i+1].value===key)){
      if(requested)filter.value=active
      return
    }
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
    if(!total)empty.textContent=filter.value?'No recent events for '+filter.selectedOptions[0].text+'.':'No events yet.'
  }
  function applyFilter(){
    for(const row of rows)row.show(expanded?filter.value:'')
    if(expanded){
      tally()
      list.scrollTop=list.scrollHeight
    }
  }
  function expand(open:boolean,subject?:Subject){
    for(const animation of moving)animation.finish()
    expanded=open
    fromCard=!!subject
    toggle.setAttribute('aria-expanded',String(open))
    toggle.querySelector('span')!.textContent=open?'Collapse':'History'
    if(open)updateChoices(subject)
    else if(!rows.some(r=>!r.item.hidden))filter.value=''
    applyFilter()
  }
  function close(){
    const source=fromCard?shortcut:toggle
    expand(false)
    if(source.offsetWidth)source.focus({preventScroll:true})
  }
  shortcut.onclick=()=>{
    const subject=inspectedSubject(fashion,ui)
    if(!subject)return
    expand(true,subject)
    filter.focus({preventScroll:true})
  }
  filter.onchange=applyFilter
  toggle.onclick=()=>expanded?close():expand(true)
  document.addEventListener('pointerdown',e=>{
    if(expanded && !panel.contains(e.target as Node) && !shortcut.contains(e.target as Node))expand(false)
  })
  panel.onkeydown=e=>{
    if(expanded && e.key==='Escape'){
      e.stopPropagation()
      close()
    }
  }

  function row([day,minute,fact]:LogEntry){
    const [icon,caption,...participants]=story(fact,fashion.seed)
    let line=caption
    const item=eventRow(minute,icon,line),button=document.createElement('button')
    const time=item.querySelector('time')!
    time.dataset.day='Day '+day
    button.append(...item.childNodes)
    item.append(button)
    const label=button.querySelector('span')!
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
        if(fact[0]==='recap'){
          const text=key?story(fact,fashion.seed,key)[1]:caption
          const note=key?fact[1].find(([,id,,other])=>key==='fish-'+id || key==='fish-'+other):undefined
          const at=note?.[0]??minute
          time.textContent=String(Math.floor(at/60)).padStart(2,'0')+':'+String(at%60).padStart(2,'0')
          if(line!==text){
            label.textContent=line=text
            item.removeAttribute('title')
          }
        }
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

  // Animate the actual row boxes so the panel, separators and neighbouring
  // lines share one motion, including when a two-line event replaces one line.
  function roll(item:HTMLElement,outgoing:boolean){
    const height=item.getBoundingClientRect().height+'px'
    const opacity=getComputedStyle(item).opacity
    if(outgoing){
      for(const animation of item.getAnimations())animation.cancel()
      item.inert=true
    }
    const animation=item.animate(outgoing?
      [{height,opacity},{height:'0px',opacity:0}]:
      [{height:'0px',opacity:0},{height}],
      {duration:720,easing:'cubic-bezier(.35,0,.2,1)'})
    moving.add(animation)
    animation.oncancel=animation.onfinish=()=>{
      moving.delete(animation)
      if(outgoing)item.inert=false
    }
  }

  function append(entry:LogEntry,animate=true){
    const next=row(entry)
    const motion=animate && !reduce.matches && !document.hidden
    // Never pull the reader back to the bottom while browsing earlier events.
    const atEnd=expanded && list.scrollHeight-list.scrollTop-list.clientHeight<4
    const oldest=rows.at(expanded?-eventLimit:-3)?.item
    if(oldest?.contains(document.activeElement))toggle.focus({preventScroll:true})
    if(oldest && motion && !expanded && panel.offsetHeight)roll(oldest,true)
    if(rows.length===eventLimit)rows.shift()!.item.remove()
    rows.push(next)
    list.append(next.item)
    if(expanded){updateChoices();tally()}
    if(atEnd)list.scrollTop=list.scrollHeight
    if(!motion || next.item.hidden || !panel.offsetHeight)return
    if(expanded){
      if(atEnd)next.item.animate([{opacity:0},{}],{duration:480,easing:'ease-out'})
    }else if(rows.length===1){
      panel.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],
        {duration:520,easing:'ease-out'})
    }else roll(next.item,false)
  }

  for(const entry of book.history)append(entry,false)
  book.onEvent=append
  book.onRevision=(index,entry)=>{
    // Refresh an existing class recap without pushing a new line or
    // pulling a reader out of their current creature's history.
    const old=rows[index].item,focused=old.contains(document.activeElement)
    const next=row(entry)
    rows[index]=next
    old.replaceWith(next.item)
    if(expanded){updateChoices();tally()}
    if(focused)next.item.querySelector('button')!.focus({preventScroll:true})
  }
}
