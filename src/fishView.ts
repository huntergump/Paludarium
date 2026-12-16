import { Vector3 } from 'three'
import type { controls } from './controls'
import type { FishSchool } from './world/fish'

export function fishView(school:FishSchool,ui:ReturnType<typeof controls>){
  const focus=new Vector3()
  const fish=school.fish
  const get=(id:string)=>document.getElementById(id)!
  const menu=get('fish-select') as HTMLSelectElement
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
    if(status.textContent!==f.status)status.textContent=f.status
    return Math.min(24,5/t.length)*Math.min(1,aspect*1.45)
  }
  return {focus,update}
}
