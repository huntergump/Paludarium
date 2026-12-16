import { Vector3 } from 'three'
import type { controls } from './controls'
import type { Academy } from './world/academy'
import { profiles } from './world/schoolData'

export function fishView(academy:Academy,ui:ReturnType<typeof controls>){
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
  ui.nextFish=(index=ui.camera==='fish'?ui.fish+1:0)=>{
    ui.fish=(index+fish.length)%fish.length
    ui.select('fish')
  }
  menu.onchange=()=>ui.nextFish(Number(menu.value))
  get('fish-prev').onclick=()=>ui.nextFish(ui.fish-1)
  get('fish-next').onclick=()=>ui.nextFish()

  function update(aspect:number){
    if(ui.camera!=='fish')return
    const f=fish[ui.fish],t=f.type
    focus.copy(f.position)
    if(name.textContent!==t.name || !bio.textContent){
      menu.value=String(t.index)
      name.textContent=t.name
      bio.textContent=t.role+'. '+t.habit
      label.textContent=t.species+' · '+t.cm+' cm'
    }
    const goal=t.index===0 && academy.flights?'Catch another dragonfly ride':profiles[ui.fish][1]
    const drill=academy.school.drill
    const text=drill?.active?(drill.returning?'All clear · Back to school':'Water is Frozen · Far-right drain'):academy.summary(ui.fish)
    if(bell.textContent!==text)bell.textContent=text
    const [mood,hunger,wins]=academy.scores[ui.fish]
    ui.readMeters(hunger,profiles[ui.fish][0],mood)
    const task=goal+' · '+wins+(wins===1?' success':' successes')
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
