import { Vector3 } from 'three'
import type { controls } from './controls'
import type { Drain } from './world/drain'
import { leader, ranking } from './world/broadcast'
import { bios, colours, objects, titles, traits, trees, type Game } from './world/drainData'

const actions={
  idle:'Taking a breather',scout:'Scouting',climb:'Going vertical',fall:'Testing gravity',
  back:'Upside down! Tap to help',salvage:'Collecting a',repair:'Fixing the radio',static:'A breakthrough!',
  help:'On a rescue mission',chat:'Working the grapevine',food:'Hunting for crumbs',
  search:'Looking for Lefty',home:'Heading home',sleep:'Fast asleep',listen:'Answering the radio',button:'Heading for the alarm',
}
const rules={
  lava:'Get wet or reach a floating platform. Leto has to pick up Splint and get them both to a raft.',
  ice:'Fish race into the warm hole in the far-right drain. Shrimp have their own pipe. Everyone else heads for dry land.',
}
const label=(e:Element,s:string)=>{if(e.textContent!==s)e.textContent=s}
const get=(id:string)=>document.getElementById(id)!
const time=(s:number)=>Math.floor(s/60)+'m '+Math.floor(s%60)+'s'

export function drainView(d:Drain,ui:ReturnType<typeof controls>){
  const r=d.radio,focus=new Vector3()
  const station=get('station') as HTMLDialogElement,send=get('transmit') as HTMLButtonElement
  const air=get('on-air'),glow=get('air-glow'),list=get('leader-list')
  const status=get('gus-status'),today=get('crew-today'),note=get('crew-note')
  let channel:Game=r.pending??r.last?.kind??'lava',board='',until=0
  const lock=()=>ui.paused?'Resume the habitat first':ui.placing?'Finish placing the jar':
    ui.playing || d.gandalf.challenge>=0?'Finish the current game':r.busy?'Transmission in progress':''
  function scores(){
    const lava=channel==='lava',won=lava?3:5,played=lava?2:4
    const last=r.last?.kind===channel?r.last:undefined,n=r.rounds[lava?0:1]
    const key=channel+n
    if(key===board)return
    board=key
    label(get('rounds'),n+(n===1?' round':' rounds'))
    label(get('radio-recap'),last?'Last round · '+last.winners.length+' of '+last.entrants.length+' safe'+
      (lava?(last.rescued?' · Leto saved Splint!':' · Splint missed the raft'):''):'')
    label(get('snail-record'),'Snail wins · '+r.snailWins+' all time · '+r.assists+' with Riff’s help')
    const rows=ranking(r.scores,channel),best=leader(r.scores,channel)
    list.replaceChildren()
    if(!rows.length){label(list,'No rounds yet. The first crown is up for grabs.');return}
    let rank=0
    for(const [i,row] of rows.entries()){
      const [id,name]=row,item=document.createElement('div')
      if(!i || rows[i-1][won]!==row[won])rank=i+1
      const result=last?.entrants.includes(id)?last.winners.includes(id)?'Safe':'Too late':''
      for(const value of [best===id?'♛':String(rank),name,result,row[won]+' / '+row[played]]){
        const span=document.createElement('span')
        span.textContent=value;item.append(span)
      }
      item.classList.toggle('crowned',id===best)
      item.title='Wins / rounds played'
      list.append(item)
    }
  }
  function refresh(){
    const reason=lock()
    send.disabled=!!reason
    label(send,reason || 'Send warning')
    scores()
  }
  function tune(kind:Game){
    channel=kind
    for(const key of ['lava','ice'])get('tune-'+key).setAttribute('aria-pressed',String(key===kind))
    label(get('radio-rules'),rules[kind])
    refresh()
    list.scrollTop=0
  }
  function open(){
    tune(r.pending??r.last?.kind??channel)
    station.showModal()
  }
  get('radio-games').onclick=get('crew-radio').onclick=air.onclick=open
  get('tune-lava').onclick=()=>tune('lava')
  get('tune-ice').onclick=()=>tune('ice')
  get('end-station').onclick=()=>station.close()
  station.onclick=e=>{
    if(e.target!==station)return
    const rect=station.getBoundingClientRect()
    if(e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom)station.close()
  }
  send.onclick=()=>{
    if(lock() || !r.start(channel))return
    station.close()
    ui.broadcast=true
    ui.select('ambient')
  }
  ui.nextFamily=index=>{
    ui.family=index??(ui.camera==='family'?(ui.family+1)%4:0)
    ui.select('family')
  }
  get('find-splint').onclick=()=>ui.nextFamily(4)
  get('crew-next').onclick=()=>ui.nextFamily((ui.family+1)%5)
  document.querySelectorAll<HTMLButtonElement>('#family-shortcuts button').forEach((button,i)=>{
    button.style.setProperty('--shell','#'+colours[i].toString(16))
    button.onclick=()=>{station.close();ui.nextFamily(i)}
  })
  function tap(i:number){
    if(!i && d.flip('friend'))return
    d.crew[i].say(['That tree? Excellent choice.','Hold this wire.','Need a hand?','You heard it too?','Is it breakfast?'][i],true)
    d.crew[i].gesture=1
  }
  function onAir(){
    if(station.open)refresh()
    const racing=r.stage==='race'
    if(r.busy)until=d.time+6
    const kind=r.pending??r.last?.kind
    air.hidden=!kind || (!r.busy && d.time>=until)
    glow.hidden=!racing
    if(!kind || air.hidden)return
    if(air.dataset.game!==kind)air.dataset.game=glow.dataset.game=kind
    const safe=r.last?.winners.length??0
    const line=r.stage==='call'?'Krrz… Ditto is on his way':r.stage==='listen'?'Decoding the static…':
      r.stage==='button'?'Ditto is heading for the '+(kind==='ice'?'submerged':'shore')+' alarm':
      racing?r.safeCount+' of '+r.runners.length+' safe':safe+' of '+r.last?.entrants.length+' safe · '+(r.last?.rescued?'Splint rescued!':'False alarm!')
    label(get('air-title'),titles[kind])
    label(get('air-line'),ui.paused?'Habitat paused':line)
    label(get('air-clock'),racing?Math.ceil(r.left)+'s':r.pending?'···':'›')
  }
  function update(){
    onAir()
    if(ui.camera!=='family')return
    const i=ui.family,a=d.crew[i],b=a.beat,h=d.rumour
    focus.copy(a.position)
    label(get('resident-name'),a.name)
    label(get('bio'),bios[i])
    const action=i===3 && r.pending?'Warning the snails · '+r.warned:
      b==='sleep' && a.inside<1?'Settling in':(a.cruising?'Swimming · ':'')+
      actions[b]+(b==='scout'||b==='climb'?' · '+trees[d.tree]:b==='salvage'?' '+objects[d.part]:'')
    label(status,r.holding?r.pending?titles[r.pending]:'All clear':action)
    ui.readMeters(a.hunger,traits[i],a.meter)
    const records=i===0?a.total+' tree attempts':i===1?a.today+' breakthroughs today · '+a.total+' total':
      i===2?a.today+' rescues today · '+a.total+' total':i===3?h.heard.length+' listeners · Best '+h.best+' / '+time(h.longest):
      a.total+' reunions with Lefty'
    label(today,records+(i===3?' · Snail wins '+r.snailWins+' ('+r.assists+' assisted)':''))
    label(note,i===0?trees.map((name,j)=>name+' '+Math.round(d.heights[j]*10)+' cm').join(' · '):
      i===1?d.cargo?'Carrying a '+objects[d.part]:'Next experiment · '+objects[d.part]:
      i===2?d.milo.beat==='back'?'Milo needs a flip.':'On call for crabs, crickets and family.':
      i===3?h.line?'“'+h.line+'” · '+time(h.age):'Waiting for a scoop.':
      d.aware?'One leg short. Now where did he put it?':'A retired explorer at the back of the east bank.')
    return b==='sleep' || b==='fall'?4.5:7
  }
  return {focus,update,tap}
}
