import type { Highlight } from './save'
import { story } from './world/events'
import { highlightFact, type Journal } from './world/journal'
import type { Chameleon } from './world/chameleon'
import type { Fashion } from './world/fashion'
import type { Derby } from './world/derby'
import { riders,pundits } from './world/derbyData'
import { designers } from './world/fashionData'
import { shrimpName } from './world/shrimp'
import { cricketName } from './world/patches'

export function eventRow(minute:number,icon:string,caption:string){
  const li=document.createElement('li'),time=document.createElement('time')
  const ns='http://www.w3.org/2000/svg',drawing=document.createElementNS(ns,'svg')
  drawing.setAttribute('viewBox','0 0 36 30')
  drawing.setAttribute('aria-hidden','true')
  const use=document.createElementNS(ns,'use')
  use.setAttribute('href','#'+icon+'-drawing')
  drawing.append(use)
  li.dataset.icon=icon
  time.textContent=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0')
  const line=document.createElement('span')
  line.textContent=caption
  li.append(time,drawing,line)
  return li
}
function entry(item:Highlight,seed:number,witness?:string){
  const [icon,line]=story(highlightFact(item,witness),seed)
  return eventRow(item[0],icon,line)
}

function duration(seconds:number){
  const n=Math.floor(seconds)
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
}

export function journalView(book:Journal,fashion:Fashion,gandalf:Chameleon,derby:Derby){
  const get=(id:string)=>document.getElementById(id)!
  const panel=get('journal'),today=get('today'),yesterday=get('yesterday')
  const label=(el:Element,text:string)=>{if(el.textContent!==text)el.textContent=text}
  const rows=designers.map(()=>{
    const li=document.createElement('li')
    const name=document.createElement('span'),bar=document.createElement('span'),score=document.createElement('b')
    li.append(name,bar,score)
    get('confidence').appendChild(li)
    return {li,name,bar,score}
  })
  for(const _ of pundits){
    const li=document.createElement('li')
    li.append(document.createElement('span'),document.createElement('span'),document.createElement('b'))
    get('derby-picks').append(li)
  }
  const scores=get('scores'),stories=get('stories'),list=get('highlights')
  let past=false,next=0,reading=false,lastEvent:Highlight|undefined,shownDay=0
  function duel(id:string,score:string,a:string,b:string,x:number,y:number){
    label(get(id),x===y?(past?'Draw':'Tied'):(x>y?a:b)+(past?' won':' leads'))
    label(get(score),x+'  –  '+y)
  }
  function render(){
    const last=book.last?.day??fashion.last?.day
    label(today,'Today · Day '+book.day)
    label(yesterday,last===book.day-1?'Yesterday':last?'Day '+last:'Previous day')
    const data=past?book.last:book.today()
    get('first-day').hidden=!!data
    get('results').hidden=!data || reading
    list.hidden=!data || !reading
    if(!data){
      const prior=fashion.last
      label(get('first-day'),prior?
        'Day '+prior.day+' · Shell fashion went to '+designers.filter((_,i)=>prior.winners&(1<<i)).join(' & ')+
        ' at '+prior.score+'% confidence. Full standings start today.':
        'The first results will appear here at habitat midnight.')
      return
    }
    if(reading){
      const items=data.highlights??[]
      if(data.day!==shownDay || lastEvent!==items.at(-1)){
        shownDay=data.day
        lastEvent=items.at(-1)
        list.replaceChildren(...items.map(h=>entry(h,fashion.seed,data.alibi)))
        if(!items.length){
          const empty=document.createElement('li')
          empty.textContent=past?'No highlights recorded that day.':'All quiet so far. Check back after the first bit of mischief.'
          list.append(empty)
        }
      }
      return
    }
    const stage=derby.family.theatre,prior=stage?.previous
    const show=past?(prior?.day===data.day?prior:undefined):stage && {
      public:stage.orchid.credited.size,fooled:stage.ghost.credited.size,duets:stage.duets}
    label(get('mantis-audience'),show?String(show.public):'—')
    label(get('mantis-leaves'),show?String(show.fooled):'—')
    label(get('mantis-duets'),show?String(show.duets):'—')
    const record=past?derby.previous:derby
    const order=record?.day===data.day?record.order:[]
    const title=past?(record?.day!==data.day?'No result':derby.previous?.cancelled?'Cancelled':riders[order[0]].name+' won'):
      derby.abandoned?'Cancelled':derby.live?'Racing now':order.length===3?riders[order[0]].name+' won':derby.stage==='missed'?'No result':'Starts 18:30'
    label(get('derby-result'),title)
    get('derby-board').querySelectorAll('b').forEach((el,i)=>{
      const r=derby.racers[i],place=order.indexOf(i)
      label(el,(place<0?'':(place+1)+['st','nd','rd'][place]+' · ')+r.wins+(r.wins===1?' win':' wins'))
    })
    label(get('derby-record'),derby.starts+' official · '+derby.cancelled+' cancelled')
    get('derby-picks').querySelectorAll('li').forEach((el,i)=>{
      label(el.children[0],pundits[i])
      label(el.children[1],past?'':riders[derby.picks[i]].name)
      label(el.children[2],derby.correct[i]+' / '+derby.starts)
    })
    duel('race-lead','race-score','Gandalf','Gus',data.gandalf,data.gus)
    duel('raid-lead','capture-score','Vlad','Carmilla',...data.captures)
    const ranked=designers.map((name,i)=>({name,value:data.confidence[i]})).sort((a,b)=>b.value-a.value)
    const top=ranked[0],tie=top.value===ranked[1].value
    label(get('fashion-lead'),tie?(past?'Shared win':'Tied'):top.name+(past?' won':' leads'))
    ranked.forEach(({name,value},i)=>{
      const row=rows[i]
      label(row.name,name)
      label(row.score,value+'%')
      row.li.classList.toggle('first',value===top.value)
      row.bar.style.setProperty('--score',value+'%')
    })
    const octa=fashion.lagoon.octa
    label(get('unseen-result'),(past?'':duration(gandalf.unseen)+' · ')+'Best '+duration(data.unseen))
    label(get('poke-result'),(past?'':octa.streak+' · ')+'Best '+data.streak)
    label(get('stash-result'),String(data.buried))
    label(get('alibi-result'),data.alibi?'Seen by '+data.alibi:past?'Unconfirmed':'Awaiting witness')
    label(get('mystery-result'),data.missing?cricketName(data.missing)+' missing':'No new cases')
    const contract=data.contract,d=contract?.deal
    label(get('contract-name'),contract?shrimpName(contract.seed)+' · Octa’s deal':'Octa’s deal')
    const progress=!d?(past?'No deal':'No active deal'):d.state==='immune'?'Immunity earned':
      d.state==='failed'?'Deal lost':d.state==='retreat'?'Gus is diving':past?'In progress':duration(Math.ceil(d.left))+' left'
    label(get('contract-result'),progress)
    const note=get('contract-note')
    note.hidden=!d
    if(d)label(note,'Send Gus into the mud for immunity · '+d.pokes+(d.pokes===1?' poke':' pokes'))
  }
  function select(previous:boolean){
    past=previous
    today.setAttribute('aria-pressed',String(!past))
    yesterday.setAttribute('aria-pressed',String(past))
    render()
  }
  function section(highlights:boolean){
    reading=highlights
    scores.setAttribute('aria-pressed',String(!reading))
    stories.setAttribute('aria-pressed',String(reading))
    panel.scrollTop=0
    render()
  }
  scores.onclick=()=>section(false)
  stories.onclick=()=>section(true)
  today.onclick=()=>select(false)
  yesterday.onclick=()=>select(true)
  function update(){
    if(panel.hidden || performance.now()<next)return
    next=performance.now()+240
    render()
  }
  update.showToday=()=>{select(false);if(reading)section(false)}
  if(!panel.hidden)update.showToday()
  return update
}
