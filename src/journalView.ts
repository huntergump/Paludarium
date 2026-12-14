import type { Journal } from './world/journal'
import type { Chameleon } from './world/chameleon'
import type { Fashion } from './world/fashion'
import { designers } from './world/fashionData'
import { shrimpName } from './world/shrimp'
import { cricketName } from './world/patches'

function duration(seconds:number){
  const n=Math.floor(seconds)
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
}

export function journalView(book:Journal,fashion:Fashion,gandalf:Chameleon){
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
  let past=false,next=0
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
    get('results').hidden=!data
    if(!data){
      const prior=fashion.last
      label(get('first-day'),prior?
        'Day '+prior.day+' · Shell fashion went to '+designers.filter((_,i)=>prior.winners&(1<<i)).join(' & ')+
        ' at '+prior.score+'% confidence. Full standings start today.':
        'The first results will appear here at habitat midnight.')
      return
    }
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
  today.onclick=()=>select(false)
  yesterday.onclick=()=>select(true)
  function update(){
    if(panel.hidden || performance.now()<next)return
    next=performance.now()+240
    render()
  }
  update.showToday=()=>select(false)
  if(!panel.hidden)update.showToday()
  return update
}
