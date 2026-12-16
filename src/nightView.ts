import { Vector3 } from 'three'
import type { controls } from './controls'
import { pumpkinOffset, type NightGarden } from './world/nightGarden'
import { patches, cricketName, pumpkinDoor } from './world/patches'

export function nightView(garden:NightGarden,ui:ReturnType<typeof controls>){
  const {pumpkin:p,crickets}=garden
  const focus=new Vector3()
  const door=p.paths.point(pumpkinDoor).add(pumpkinOffset)
  let home=false,revision=-1
  const get=(id:string)=>document.getElementById(id)!
  const status=get('gus-status'),name=get('resident-name'),alibi=get('alibi'),note=get('case-note')
  const next=get('next-cricket'),watch=get('watch-pumpkin')
  const label=(el:Element,t:string)=>{if(el.textContent!==t)el.textContent=t}
  function cycle(){
    const start=ui.camera==='cricket'?ui.cricket+1:0
    for(let j=0;j<crickets.length;j++){
      const c=crickets[(start+j)%crickets.length]
      if(c.alive){ui.cricket=c.index;ui.select('cricket');return}
    }
    ui.select('pumpkin')
  }
  ui.nextCricket=cycle
  next.onclick=cycle
  watch.onclick=()=>{
    if(ui.camera!=='pumpkin')ui.select('pumpkin')
    else home=!home
  }
  function update(){
    if(!ui.onWatch)return
    if(revision!==ui.revision){revision=ui.revision;home=false}
    if(ui.camera==='cricket' && !crickets[ui.cricket].alive)cycle()
    const spider=ui.camera==='pumpkin',c=crickets[ui.cricket]
    label(watch,spider?(home?'Follow Pumpkin':'View home'):'Pumpkin')
    label(next,spider?'Crickets':'Next cricket')
    const missing=garden.missing
    const count=crickets.filter(a=>a.alive).length
    if(spider){
      label(name,'Pumpkin')
      label(status,home?'West bluff · Pumpkin’s home':'Pumpkin patch tarantula · '+p.status)
      label(alibi,p.alibi===garden.day?patches[p.choice].name+' · Seen by '+p.witness:
        p.tour===garden.day?'No witness yet':'Today’s lunch awaits')
      label(note,p.sneaking?'One rule after dark. No witnesses.':
        'Home on the west bluff. '+p.hunts+(p.hunts===1?' unsolved disappearance.':' unsolved disappearances.'))
      ui.readMeters(p.hunger,'',0)
      if(home){focus.copy(door);focus.y+=.84;return 5.35}
      focus.copy(p.position)
      if(p.inside){focus.y+=.58;return 5.35}
      if(ui.closeUp && p.target>=0){
        const prey=crickets[p.target].position
        const gap=p.position.distanceTo(prey)
        focus.lerp(prey,.45)
        return Math.max(3.6,8.5/(1+gap*.44))
      }
      return p.walking?5.6:7.5
    }
    label(name,c.name)
    label(status,'Cricket · '+c.status)
    label(alibi,count+' crickets · '+(c.walking?'To ':'')+patches[c.plant].name)
    label(note,missing?'Day '+missing.day+' · '+cricketName(missing.id)+' vanished. '+(count<crickets.length?
      'Stick together until the trail goes cold.':'The case is still open.'):'The case file is empty. The rumours aren’t.')
    ui.readMeters(c.hunger,'Murder mystery alertness',c.alertness)
    focus.copy(c.position)
    if(ui.closeUp && c.chatter){
      const friend=crickets.find(b=>b!==c && b.alive && b.chatter && b.position.distanceTo(c.position)<3.7)
      if(friend){
        focus.lerp(friend.position,.5)
        return Math.min(11,13/(1+friend.position.distanceTo(c.position)))
      }
    }
    return c.walking?9:13
  }
  return {focus,update}
}
