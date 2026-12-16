import { Vector3 } from 'three'
import type { controls } from './controls'
import type { Fashion } from './world/fashion'
import { colours, designers, palette, patterns } from './world/fashionData'

const bios=[
  'A collector of compliments. Bijou lets the neighbours pick a palette, then claims it was her idea.',
  'A stickler for fit. Dapper takes criticism to heart and always has a cutting reply ready.',
  'A shameless trend chaser. Moxie will talk down a rival’s look just to get first dibs.',
  'A vintage enthusiast. Velvet calls every discarded shell a comeback waiting to happen.',
  'A born showman. Basilio would rather change twice before lunch than admit a look fell flat.',
]
const paint=(i:number)=>'#'+palette[i][1].toString(16).padStart(6,'0')
export function fashionView(f:Fashion,ui:ReturnType<typeof controls>){
  const get=(id:string)=>document.querySelector<HTMLElement>('#'+id)!
  const label=(el:Element,text:string)=>{if(el.textContent!==text)el.textContent=text}
  const name=get('resident-name'),status=get('gus-status'),bio=get('bio')
  const fav=get('favourite'),icon=get('shell-icon'),look=get('outfit')
  const tally=get('swatches'),review=get('review'),crown=get('crown'),trend=get('trend')
  const poll=get('poll'),grazing=get('grazing'),next=get('next-walker'),toggle=get('switch-kind')
  const focus=new Vector3(),subject=new Vector3()
  const dots=palette.map(([name],i)=>{
    const dot=document.createElement('span')
    dot.style.setProperty('--swatch',paint(i))
    dot.title=name
    tally.appendChild(dot)
    return dot
  })
  const count=()=>f.snails.filter(s=>s.alive).length
  ui.nextWalker=kind=>{
    const group=kind==='hermit'?f.hermits:f.snails
    const offset=ui.camera===kind?ui[kind]+1:0
    for(let i=0;i<group.length;i++){
      const index=(offset+i)%group.length
      if(group[index].shell){ui[kind]=index;ui.select(kind);return}
    }
    if(ui.onFoot)ui.dismiss()
  }
  next.onclick=()=>ui.nextWalker(ui.camera==='hermit'?'hermit':'snail')
  toggle.onclick=()=>ui.nextWalker(ui.camera==='hermit'?'snail':'hermit')
  function update(aspect:number){
    const kind=ui.camera
    if(kind==='snail' && !f.snails[ui.snail].alive){
      ui.nextWalker('snail')
      if(!ui.onFoot)return
    }
    const id=kind==='hermit'?f.hermits[ui.hermit].key:
      kind==='family'?12+ui.family:kind==='pumpkin'?11:kind==='cricket'?f.garden!.crickets[ui.cricket].key:
      kind==='dragonfly'?f.air!.members[ui.dragonfly].key:
      kind==='shrimp'?1000+f.lagoon.shrimp[ui.shrimp].seed:kind==='fly'?2e9+f.lagoon.octa.gus.flies.flies[ui.fly].id:
      kind==='gus'?1:kind==='octa'?2:kind==='gandalf'?3:ui.crab>=0?4+ui.crab:0
    if(!id && kind!=='snail')return
    if(fav.hidden!==!id)fav.hidden=!id
    const hue=id?f.likes(id):undefined
    if(hue!==undefined && fav.dataset.hue!==String(hue)){
      fav.dataset.hue=String(hue)
      fav.style.setProperty('--swatch',paint(hue))
      label(fav.children[1],palette[hue][0])
    }
    if(!ui.onFoot)return
    const hermit=kind==='hermit',h=f.hermits[ui.hermit],s=f.snails[ui.snail],animal=hermit?h:s
    const shell=f.shell(animal.shell)
    label(name,hermit?h.name:'Lagoon snail')
    label(status,(hermit?'Hermit crab · ':'')+animal.status)
    if(look.dataset.id!==String(shell.id)){
      look.dataset.id=String(shell.id)
      look.style.setProperty('--main',paint(shell.main))
      look.style.setProperty('--accent',paint(shell.accent))
      icon.style.color=paint(shell.main)
      label(look.children[1],colours(shell)+' '+patterns[shell.pattern])
    }
    label(look.children[2],hermit?h.changes+(h.changes===1?' change':' changes'):s.meals+(s.meals===1?' meal':' meals'))
    poll.hidden=!hermit
    grazing.hidden=hermit
    if(hermit){
      label(bio,bios[h.index])
      ui.readMeters(h.hunger,'Confidence',h.confidence)
      label(trend,!h.heard.length?'No tips yet':h.lead<0?'No consensus':palette[h.lead][0]+' leads')
      dots.forEach((el,i)=>{
        label(el,String(h.votes[i]))
        el.classList.toggle('leader',h.lead===i)
      })
      label(review,h.last || (h.heard.length?h.heard.length+' opinions today':'Listening for fashion tips…'))
      const last=f.last
      const result=last?'Day '+last.day+' · '+designers.filter((_,i)=>last.winners&(1<<i)).join(' & ')+' '+last.score+'%':
        'Day '+f.day+' · Judged at midnight'
      label(crown.children[1],result)
      label(crown.children[2],h.wins+(h.wins===1?' win':' wins'))
    }else{
      ui.readMeters(s.hunger,'',0)
      label(grazing,count()+' snails · '+f.algae.filter(a=>!a.regrow).length+' algae patches ready')
    }
    label(toggle,hermit?'Snails':'Hermits')
    label(next,hermit?'Next hermit':'Next snail')
    toggle.toggleAttribute('disabled',hermit && !count())
    focus.copy(animal.position)
    focus.y+=hermit?.22:.16
    subject.copy(focus)
    if(ui.closeUp && hermit && h.partner && !h.fitting){
      const gap=h.position.distanceTo(h.partner)
      if(gap<3.6){
        focus.lerp(h.partner,Math.min(.44,Math.max(0,3.6-gap)))
        return Math.min(9,16/(1+gap),aspect*17/(1+gap))
      }
    }
    return Math.min(hermit?13:16,aspect*22)
  }
  return {update,focus,subject}
}
