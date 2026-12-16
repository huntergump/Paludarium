import type { Highlight } from './save'
import type { Report } from './world/events'
import type { Journal } from './world/journal'
import type { Chameleon } from './world/chameleon'
import type { Fashion } from './world/fashion'
import { designers } from './world/fashionData'
import { shrimpName } from './world/shrimp'
import { cricketName } from './world/patches'

export function story([,event,id]:Highlight,witness?:string):Report{
  switch(event){
    case 'gandalf':return ['gandalf','Gandalf took the fly lead. Quietly, he hopes.','gandalf']
    case 'gus':return ['fly','Gus pulled ahead in the race he “doesn’t care about.”','gus']
    case 'vlad':return ['crab','Vlad brought a shell home. “Textbook operation.”','vlad']
    case 'carmilla':return ['crab','Carmilla delivered a shell. “Count them again, Vlad.”','carmilla']
    case 'boop':return ['octa','Octa got a clean poke in on '+(id?'Gandalf':'Gus')+'.','octa']
    case 'hat':return ['gandalf','Gandalf put on his secret hat. You saw nothing.','gandalf']
    case 'jar':return ['octa','Octa cracked the jar and claimed her shrimp.','octa']
    case 'deal':return ['shrimp',shrimpName(id)+' struck a deal with Octa. Gus was not consulted.',{shrimp:id}]
    case 'immune':return ['shrimp',shrimpName(id)+' sent Gus into the mud. Off Octa’s menu for life!',{shrimp:id}]
    case 'salad':return ['pumpkin',(witness||'A witness')+' watched Pumpkin eat greens. For the record.','pumpkin']
    case 'missing':return ['cricket',cricketName(id)+' is missing. The crickets are comparing notes.','crickets']
  }
}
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
function entry(item:Highlight,witness?:string){
  const [icon,line]=story(item,witness)
  return eventRow(item[0],icon,line)
}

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
        list.replaceChildren(...items.map(h=>entry(h,data.alibi)))
        if(!items.length){
          const empty=document.createElement('li')
          empty.textContent=past?'No highlights recorded that day.':'All quiet so far. Check back after the first bit of mischief.'
          list.append(empty)
        }
      }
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
