import { Vector3 } from 'three'
import type { controls } from './controls'
import type { Academy } from './world/academy'
import type { Derby } from './world/derby'
import { riders } from './world/derbyData'
import { profiles } from './world/schoolData'

export function fishView(academy:Academy,ui:ReturnType<typeof controls>,derby:Derby){
  const focus=new Vector3()
  const fish=academy.fish
  const get=(id:string)=>document.getElementById(id)!
  const menu=get('fish-select') as HTMLSelectElement
  const note=get('fish-goal'),bell=get('fish-bell')
  const name=get('resident-name'),status=get('gus-status'),bio=get('bio'),label=get('fish-label')
  for(const adult of [false,true]){
    const group=document.createElement('optgroup')
    group.label=adult?'Staff':'Students'
    for(const {type:t} of fish)if(t.adult===adult){
      group.append(new Option(t.name,String(t.index)))
    }
    menu.append(group)
  }
  const racing=document.createElement('optgroup')
  racing.label='Seahorses · Driftwood Derby'
  for(const r of derby.racers)racing.append(new Option(r.name,String(fish.length+r.id)))
  menu.append(racing)
  const count=fish.length+derby.racers.length
  const live=get('derby-live')
  const board=get('derby-board')
  const flag=get('derby-flag')
  const rows=derby.racers.map(r=>{
    const line=document.createElement('button')
    const pip=document.createElement('i'),title=document.createElement('span'),wins=document.createElement('b')
    title.textContent=r.name
    line.append(pip,title,wins)
    line.title='Follow '+r.name
    line.onclick=()=>{
      if(!get('journal').hidden)get('close-journal').click()
      ui.nextFish(fish.length+r.id)
    }
    board.append(line)
    const dot=document.createElement('i')
    dot.title=r.name
    live.append(dot)
    return dot
  })
  live.onclick=()=>ui.nextFish(fish.length+(derby.stage==='solo'?2:derby.stage==='podium'?derby.order[0]:derby.leader.id))
  let last=0
  function raceStatus(){
    const now=performance.now()
    if(now-last<100)return
    last=now
    live.hidden=!derby.live && derby.stage!=='solo' && derby.stage!=='podium'
    if(live.hidden)return
    flag.textContent=derby.stage==='podium'?riders[derby.order[0]].name+' wins!':
      derby.stage==='solo'?'Mamba · Solo lap':'Derby · '+derby.leader.name+' leads'
    for(const [i,r] of derby.racers.entries()){
      rows[i].hidden=derby.stage==='podium'||(derby.stage==='solo'&&i!==2)
      rows[i].style.left=(6+88*r.progress)+'%'
    }
  }
  ui.nextFish=(index=ui.camera==='fish'?ui.fish+1:0)=>{
    ui.fish=(index+count)%count
    ui.select('fish')
  }
  menu.onchange=()=>ui.nextFish(Number(menu.value))
  get('fish-prev').onclick=()=>ui.nextFish(ui.fish-1)
  get('fish-next').onclick=()=>ui.nextFish()
  const followPilot=get('follow-pilot')
  followPilot.onclick=()=>{
    const pilot=academy.habitat?.air?.pilot
    if(!pilot)return
    ui.dragonfly=pilot.index
    ui.select('dragonfly')
  }

  function update(aspect:number){
    raceStatus()
    if(ui.camera!=='fish')return
    const pilot=ui.fish===0?academy.habitat?.air?.pilot:undefined
    followPilot.hidden=!pilot
    if(pilot && followPilot.textContent!=='Follow '+pilot.name)followPilot.textContent='Follow '+pilot.name
    const r=derby.racers[ui.fish-fish.length]
    if(r){
      const t=riders[r.id]
      focus.copy(r.position)
      if(name.textContent!==t.name || !bio.textContent){
        menu.value=String(ui.fish)
        name.textContent=t.name
        label.textContent=t.look
        bio.textContent=t.bio
      }
      const line=derby.stage==='training'?'Driftwood Derby · 18:30':derby.live?'Driftwood Derby · '+derby.leader.name+' leads':
        derby.abandoned?'Race cancelled · No points':derby.stage==='missed'?'No race recorded':'Driftwood Derby · '+riders[derby.order[0]].name+' won'
      if(bell.textContent!==line)bell.textContent=line
      const task=r.wins+(r.wins===1?' win · ':' wins · ')+(r.best?'Best '+r.best.toFixed(1)+' s · ':'')+r.meals+' shrimp caught'
      const record=task+(r.shortBest?' · Original course '+r.shortBest.toFixed(1)+' s':'')
      if(note.textContent!==record)note.textContent=record
      if(status.textContent!==r.status)status.textContent=r.status
      ui.readMeters(r.hunger,t.meter,r.meter)
      return 5.45*Math.min(1,aspect*1.45)
    }
    const f=fish[ui.fish],t=f.type
    focus.copy(f.position)
    if(name.textContent!==t.name || !bio.textContent){
      menu.value=String(t.index)
      name.textContent=t.name
      bio.textContent=t.role+'. '+t.habit
      label.textContent=t.species+' · '+t.cm+' cm'
    }
    const goal=pilot?'Meet '+pilot.name+' at the surface':profiles[ui.fish][1]
    const drill=academy.school.drill
    const text=drill?.active?(drill.returning?'All clear · Back to school':'Water is Frozen · Far-right drain'):academy.summary(ui.fish)
    if(bell.textContent!==text)bell.textContent=text
    const [mood,hunger,wins]=academy.scores[ui.fish]
    ui.readMeters(hunger,profiles[ui.fish][0],mood)
    const task=goal+' · '+(t.index===0?academy.flights+(academy.flights===1?' flight':' flights'):wins+(wins===1?' success':' successes'))
    if(note.textContent!==task)note.textContent=task
    if(status.textContent!==f.status)status.textContent=f.status
    if(ui.closeUp && academy.phase==='lesson' && t.adult && t.index<27 && f.course?.ready){
      // Include the class beyond the teacher's nose, clear of the card.
      focus.x+=aspect<1?2:2.31
      const cabin=t.index===24
      focus.y-=cabin?.22:1.58
      return Math.min(cabin?3.56:2.5,aspect*2.13)
    }
    return Math.min(24,5/t.length)*Math.min(1,aspect*1.45)
  }
  return {focus,update}
}
