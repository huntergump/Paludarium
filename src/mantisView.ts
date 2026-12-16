import { Vector3 } from 'three'
import type { controls } from './controls'
import type { Theatre } from './world/theatre'

export function mantisView(show:Theatre,ui:ReturnType<typeof controls>){
  const focus=new Vector3()
  const get=(id:string)=>document.getElementById(id)!
  const card=get('mantis-card'),note=get('stage-help'),hint=note.textContent
  const cue=get('stage-cue'),time=get('stage-time'),bar=time.firstElementChild as HTMLElement
  const start=get('stage-start'),other=get('stage-other'),bow=get('stage-bow')
  const label=(id:string,line:string)=>{
    const node=get(id)
    if(node.textContent!==line)node.textContent=line
  }
  const [a,b]=show.pair
  let blocked=0
  start.onclick=()=>{
    if(ui.paused || !show.start()){blocked=performance.now()+3600;return}
    blocked=0
  }
  other.onclick=()=>ui.select(ui.camera==='marlowe'?'dahlia':'marlowe')
  bow.onclick=()=>show.cue()
  get('stage-stop').onclick=()=>{
    if(show.active)show.end('interrupted')
    else show.phase='idle'
  }
  function update(){
    const playing=show.active
    cue.hidden=!playing && !show.finished
    if(!cue.hidden){
      label('stage-cue-line',show.prompt)
      time.hidden=bow.hidden=show.phase!=='watch'|| show.cued
      if(!time.hidden)bar.style.transform='scaleX('+show.progress+')'
      cue.classList.toggle('ready',show.age>=1.2)
    }
    if(!ui.onStage)return
    const leaf=ui.camera==='marlowe',actor=leaf?b:a
    focus.copy(actor.eye)
    if(playing && show.phase!=='meet'){
      focus.lerp(leaf?a.eye:b.eye,.5)
      if(ui.closeUp)focus.y+=.09
    }
    card.classList.toggle('ghost',leaf)
    label('resident-name',actor.name)
    label('gus-status',(leaf?'Ghost':'Orchid')+' mantis · '+actor.status)
    label('stage-other',leaf?'Find Dahlia':'Find Marlowe')
    label('stage-today',leaf?'Best Supporting Leaf · '+b.credited.size+' fooled today':'Dinner and a Show · '+a.credited.size+' fans today')
    label('stage-record',(leaf?'Streak '+b.run+' · Best '+b.record+' · Kind looks '+show.kindness:
      'Biggest crowd '+a.record+' · Reviews by Gus '+show.ovations)+' · Double acts today '+show.duets)
    label('stage-help',performance.now()<blocked?(ui.paused?'Resume the habitat to play.':'Wait for the race, alarm or stage fright to pass.'):
      hint+(show.plays?' Successful shows '+show.wins+' / '+show.plays+'.':''))
    start.hidden=playing
    ui.readMeters(actor.hunger,leaf?'Stage fright':'Star power',actor.meter)
    return leaf?11:9
  }
  return {update,focus}
}
