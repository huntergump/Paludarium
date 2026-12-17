import { Vector3 } from 'three'
import type { controls } from './controls'
import type { Report } from './save'
import { sites } from './world/crabSites'
import type { AirCrew } from './world/dragonfly'
import type { Fly } from './world/flies'
import type { Lagoon, Shrimp } from './world/shrimp'

export function shrimpView(lagoon:Lagoon,flies:Fly[],ui:ReturnType<typeof controls>,air:AirCrew){
  const {shrimp,game,octa}=lagoon
  const focus=new Vector3()
  const get=(id:string)=>document.querySelector<HTMLElement>('#'+id)!
  const button=(id:string)=>document.querySelector<HTMLButtonElement>('#'+id)!
  const name=get('resident-name'),status=get('gus-status'),bio=get('bio')
  const role=get('post'),task=get('assignment'),badge=get('shrimp-icon')
  const grades=get('promotions'),boss=button('commander'),next=button('next-shrimp')
  const report=get('field-report')
  const deal=get('deal'),title=get('deal-title'),timer=get('deal-clock'),note=get('deal-note')
  const temper=get('deal-meter'),watch=button('watch-deal')
  const seats=[button('recon'),button('defence'),button('air-recon'),button('air-defence')]
  const memberAt=(i:number)=>(i<2?lagoon:air).crew(ui.crab,i%2?'defence':'recon')
  const label=(el:Element,text:string)=>{if(el.textContent!==text)el.textContent=text}
  const area=(x:number)=>Math.abs(x)<4?'centre':(Math.abs(x)>24?'far ':'')+(x<0?'west':'east')
  function notes(intel:Report){
    const list=[]
    if(intel.base!==undefined)list.push('HQ at '+sites[intel.base])
    if(intel.route)list.push('via '+{bank:'shore',sand:'seabed',tree:'trees',root:'roots'}[intel.route])
    if(intel.trap)list.push(['shore','tree','seabed'][Math.floor(intel.trap.edge/3)]+' trap')
    if(intel.recon)list.push('scout '+area(intel.recon[0]))
    if(intel.defence)list.push('guard '+area(intel.defence[0]))
    if(intel.airRecon)list.push('air scout '+area(intel.airRecon[0]))
    if(intel.airDefence)list.push('air guard '+area(intel.airDefence[0]))
    return list.join(' · ')
  }
  function follow(index:number,kind:'shrimp'|'dragonfly'='shrimp'){
    ui[kind]=index
    ui.select(kind)
  }
  function remaining(s:Shrimp){
    const seconds=Math.ceil(s.deal!.left)
    return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
  }
  function terms(s:Shrimp){
    const d=s.deal
    deal.hidden=!d
    if(!d)return
    if(deal.dataset.state!==d.state)deal.dataset.state=d.state
    const pokes=d.pokes+(d.pokes===1?' poke':' pokes')
    temper.hidden=!s.onMission
    if(s.onMission){
      label(title,'Octa’s deal')
      label(timer,d.state==='retreat'?'Diving…':remaining(s)+' left')
      label(note,pokes+' · '+(d.state==='retreat'?'Gus is heading for the mud.':'Send Gus into the mud to earn lifetime immunity from Octa.'))
      ui.readTemper(octa.gus.crankiness)
    }else if(d.state==='immune'){
      label(title,'Immune for life')
      label(timer,pokes)
      label(note,'Octa keeps her promise. Watch out for the crabs, though.')
    }else{
      label(title,'Deal expired')
      label(timer,s.team<0?pokes:'Fear '+Math.round(s.fear)+'%')
      label(note,'No second chances. Octa’s next catch will be a meal.')
    }
  }
  const cycle=()=>{
    const offset=ui.camera==='shrimp'?ui.shrimp+1:octa.accomplice?.index??0
    for(let i=0;i<shrimp.length;i++){
      const index=(offset+i)%shrimp.length
      if(shrimp[index].alive){follow(index);return}
    }
    if(ui.camera==='shrimp')ui.dismiss()
  }
  const cycleWing=()=>{
    const start=ui.camera==='dragonfly'?ui.dragonfly+1:0
    for(let i=0;i<air.members.length;i++){
      const d=air.members[(start+i)%air.members.length]
      if(d.alive){follow(d.index,'dragonfly');return}
    }
    if(ui.camera==='dragonfly')ui.dismiss()
  }
  ui.nextShrimp=cycle
  ui.nextDragonfly=cycleWing
  next.onclick=()=>ui.camera==='dragonfly'?cycleWing():cycle()
  watch.onclick=()=>{if(octa.accomplice)follow(octa.accomplice.index)}
  boss.onclick=()=>{
    const s=ui.camera==='dragonfly'?air.members[ui.dragonfly]:shrimp[ui.shrimp]
    if('pilot' in s && s.pilot)ui.nextFish(0)
    else ui.select(s.team===0?'vlad':'carmilla')
  }
  seats.forEach((seat,i)=>seat.onclick=()=>{
    const member=memberAt(i)
    if(member)follow(member.index,i<2?'shrimp':'dragonfly')
  })
  function update(aspect:number){
    if(ui.camera==='octa'){
      const s=octa.accomplice
      watch.hidden=!s
      if(s)label(watch,'Watch '+s.name+' · '+(s.deal?.state==='retreat'?'Last poke!':remaining(s)+' left'))
    }
    if(ui.crab!==-1){
      const c=game.pair[ui.crab]
      seats.forEach((seat,i)=>{
        const member=memberAt(i)
        label(seat,(i<2?'Reef ':'Air ')+(i%2?'guard':'recon')+' · '+(member?.name??'Open'))
        seat.disabled=!member
      })
      label(report,c.reports?'Report '+c.reports+' · '+notes(c.intel):'Waiting for a field report')
    }
    if(ui.camera==='fly'){
      const f=flies[ui.fly]
      if(!f?.alive || f.carried){ui.dismiss();return}
      label(name,'Shore fly')
      label(status,f.flying?'In flight':'Resting')
      focus.copy(f.position)
      return 12
    }
    if(ui.camera!=='shrimp' && ui.camera!=='dragonfly')return
    const wing=ui.camera==='dragonfly'
    if(wing && !air.members[ui.dragonfly].alive)cycleWing()
    if(!wing && !shrimp[ui.shrimp].alive)cycle()
    const s=wing?air.members[ui.dragonfly]:shrimp[ui.shrimp]
    if(!s.alive)return
    const wild=s.team===-1,c=game.pair[Number(s.team)]
    label(name,s.name)
    label(status,('colour' in s?s.colour[0]:s.design)+' · '+s.status)
    const color='#'+('colour' in s?s.colour[1]:s.paint[1]).toString(16).padStart(6,'0')
    const icon=wing?get('dragonfly-icon'):badge
    if(icon.style.getPropertyValue('--paint')!==color)icon.style.setProperty('--paint',color)
    ui.readMeters(s.hunger,wild?'Fear':'Loyalty',wild?s.fear:s.loyalty)
    const pilot='pilot' in s && s.pilot
    label(role.children[0],pilot?'Skiff’s best friend':wild?'Independent':c.name+' · '+(s.role==='recon'?'Recon':'Defence'))
    label(role.children[1],pilot?'Pilot':wild?(wing?'Wild dragonfly':'Wild shrimp'):s.rank)
    grades.hidden=wild
    boss.hidden=wild && !pilot
    if(pilot)label(boss,'Follow Skiff')
    if(!wild){
      label(boss,'Follow '+c.name)
      for(let i=0;i<3;i++)grades.children[i].classList.toggle('earned',i<s.level)
    }
    const count=(wing?air.members:shrimp).filter(a=>a.alive).length
    const rank=s.level<3?' · Next rank at '+[1,3,6][s.level]:' · Top rank'
    next.disabled=count===1
    focus.copy(s.position)
    if('colour' in s){
      deal.hidden=true
      label(next,'Next dragonfly')
      label(bio,pilot?'Keeps a seat for Skiff all day. Has no idea what a school bell means. Turns down every job the crabs offer.':
        wild?'A patient fly hunter. Watches from a perch, picks a moment and makes one precise pass. Open to offers.':
        s.role==='recon'?'A sharp-eyed scout for '+c.name+'. Maps the rival’s movements from above. Briefs in person.':
        'A lookout for '+c.name+'. Tags trespassers in a single swoop. Also handles cage extractions.')
      label(task,wild?'Flies caught · '+s.meals+'   /   '+count+' dragonflies':
        Object.keys(s.intel).length?'Field notes · '+notes(s.intel):s.tasks+' tasks · '+s.rescues+' rescues'+rank)
      if(ui.closeUp && s.order==='rescue' && c && s.position.distanceTo(c.position)<3){
        focus.lerp(c.position,.55)
        return 6
      }
      return s.velocity.length()>.6?8:12
    }
    label(next,'Next shrimp')
    label(bio,wild?'A cautious algae grazer. Hunger lures this shrimp out of hiding, and a passing crab might offer a job.':
      s.role==='recon'?'A curious scout for '+c.name+'. Carries sightings home and always has a kind word for the other office.':
      'A loyal guard for '+c.name+'. Darts in to tag intruders, then swaps compliments with their crew.')
    terms(s)
    label(task,wild?'Algae meals · '+s.meals+'   /   '+count+' shrimp in the lagoon':
      s.carrying?'Field notes · '+notes(s.intel):s.tasks+' assignments completed'+rank)
    if(!ui.closeUp)return 1
    if(s.order==='bargain'){
      focus.lerp(octa.position,.44)
      return Math.min(4.5,7*aspect)
    }
    if(s.deal?.state==='retreat'){
      focus.copy(octa.gus.position)
      return 4
    }
    if(s.order==='stalk' || s.jab){
      const distance=s.position.distanceTo(octa.gus.position)
      if(distance<4){
        focus.lerp(octa.gus.position,Math.min(.45,(4-distance)*.22))
        return Math.min(6,10*aspect)
      }
    }
    if(s.greeting && s.colleague?.greeting){
      const other=s.colleague.position
      focus.lerp(other,.5)
      return Math.min(11,16/(1+s.position.distanceTo(other)))
    }
    return s.shot || s.flip?9:s.velocity.length()>.6?12:15
  }
  return {focus,update}
}
