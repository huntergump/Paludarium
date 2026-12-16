import type { controls } from '../controls.ts'
import type { Fashion } from './fashion.ts'
import type { EventFact, Visitor } from '../save.ts'
import { dragonflyName } from './dragonfly.ts'
import { cricketName } from './patches.ts'
import { shrimpName } from './shrimp.ts'
import { colours, design, designers } from './fashionData.ts'
import { names, objects, trees, type Name } from './drainData.ts'
import type { Resident } from './view.ts'

const residents={gus:'Gus',octa:'Octa',gandalf:'Gandalf',pumpkin:'Pumpkin',vlad:'Vlad',carmilla:'Carmilla'}

// Report the actor separately from the drawing and the words. The same
// radio, for example, can feature Riff, Ditto or Leto.
export type Subject=keyof typeof residents | Name | 'crickets' |
  {hermit:number} | Visitor | {snail:number} | {fly:number}

// The camera uses array slots, but history must keep following the same
// individual if a slot is later occupied by a different resident.
export function inspectedSubject(f:Fashion,ui:ReturnType<typeof controls>):Subject|undefined{
  switch(ui.camera){
    case 'gus':case 'octa':case 'gandalf':case 'pumpkin':case 'vlad':case 'carmilla':return ui.camera
    case 'family':return names[ui.family]
    case 'hermit':return {hermit:ui.hermit}
    case 'snail':return {snail:f.snails[ui.snail].shell}
    case 'cricket':return {cricket:f.garden!.crickets[ui.cricket].id}
    case 'dragonfly':return {dragonfly:f.air!.members[ui.dragonfly].seed}
    case 'shrimp':return {shrimp:f.lagoon.shrimp[ui.shrimp].seed}
    case 'fly':return {fly:f.lagoon.octa.gus.flies.flies[ui.fly].id}
  }
}

// The first participant is followed in the unfiltered feed. Other participants
// are genuine interactions, not names mentioned in rumours or dialogue.
export type Report=[icon:string,line:string,subject:Subject,...others:Subject[]]

export function subjectKey(subject:Subject){
  if(typeof subject==='string')return subject
  if('hermit' in subject)return 'hermit-'+subject.hermit
  if('fly' in subject)return 'fly-'+subject.fly
  if('cricket' in subject)return 'cricket-'+subject.cricket
  if('dragonfly' in subject)return 'dragonfly-'+subject.dragonfly
  if('shrimp' in subject)return 'shrimp-'+subject.shrimp
  return 'snail-'+subject.snail
}

function visitorName(id:Visitor){
  if('cricket' in id)return cricketName(id.cricket)
  if('dragonfly' in id)return dragonflyName(id.dragonfly)
  return shrimpName(id.shrimp)
}

export function subjectLabel(subject:Subject){
  if(typeof subject==='string'){
    if(subject==='crickets')return 'Crickets'
    return subject in residents?residents[subject as keyof typeof residents]:subject
  }
  if('hermit' in subject)return designers[subject.hermit]
  if('snail' in subject)return 'Snail '+subject.snail
  if('fly' in subject)return 'Shore fly '+subject.fly
  const species='cricket' in subject?'Cricket':'dragonfly' in subject?'Dragonfly':'Shrimp'
  return visitorName(subject)+' · '+species
}

// Old journal entries recorded the witness by name only. Don't infer the
// identity of a temporary visitor from a name that may have been reused.
function witness(name:string):Subject[]{
  for(const [key,label] of Object.entries(residents))if(label===name)return [key as keyof typeof residents]
  for(const child of names)if(child===name)return [child]
  const hermit=designers.findIndex(s=>s===name)
  return hermit<0?[]:[{hermit}]
}

export function story(fact:EventFact,seed:number):Report{
  const [kind,id,detail,rescued]=fact
  switch(kind){
    case 'gandalf':return ['gandalf','Gandalf took the fly lead. Quietly, he hopes.','gandalf']
    case 'gus':return ['fly','Gus pulled ahead in the race he “doesn’t care about.”','gus']
    case 'vlad':return ['crab','Vlad brought a shell home. “Textbook operation.”','vlad']
    case 'carmilla':return ['crab','Carmilla delivered a shell. “Count them again, Vlad.”','carmilla']
    case 'boop':return ['octa','Octa got a clean poke in on '+(id?'Gandalf':'Gus')+'.','octa',id?'gandalf':'gus']
    case 'hat':return ['gandalf','Gandalf put on his secret hat. You saw nothing.','gandalf']
    case 'jar':return ['octa','Octa cracked the jar and claimed her shrimp.','octa']
    case 'deal':return ['shrimp',shrimpName(id)+' struck a deal with Octa. Gus was not consulted.',{shrimp:id},'octa']
    case 'immune':return ['shrimp',shrimpName(id)+' sent Gus into the mud. Off Octa’s menu for life!',{shrimp:id},'gus','octa']
    case 'salad':{
      const name=typeof id==='string'?id:visitorName(id)
      const guests=typeof id==='string'?witness(id):[id]
      return ['pumpkin',(name||'A witness')+' watched Pumpkin eat greens. For the record.','pumpkin',...guests]
    }
    case 'missing':return ['cricket',cricketName(id)+' is missing. The crickets are comparing notes.','crickets',{cricket:id}]
    case 'gusFly':return ['gus','Gus snaps up a fly.','gus']
    case 'gandalfFly':return ['gandalf','Gandalf snags a fly.','gandalf']
    case 'stash':return ['octa','Octa stashes a loose shell.','octa']
    case 'shell':return ['shell',designers[id]+' switches to '+colours(design(seed,detail))+'.',{hermit:id}]
    case 'vladTag':return ['crab','Vlad tags Carmilla. Back to base!','vlad','carmilla']
    case 'carmillaTag':return ['crab','Carmilla tags Vlad. Back to base!','carmilla','vlad']
    case 'search':return ['mouse','Splint sets out to find Lefty.','Splint']
    case 'crumbs':return ['mouse','Splint leaves the carton in search of crumbs.','Splint']
    case 'found':return ['mouse','Splint finds his peg leg.','Splint']
    case 'lost':return ['mouse','Splint leaves Lefty behind with the crumbs.','Splint']
    case 'flip':return ['baby','Leto flips Milo upright.','Leto','Milo']
    case 'help':return ['baby','Milo gets a helping hand.','Milo']
    case 'splash':return ['baby','Milo splashes down from '+trees[id]+'.','Milo']
    case 'fall':return ['baby','Milo lands upside down at '+trees[id]+'.','Milo']
    case 'climb':return ['baby','Milo starts climbing at '+trees[id]+'.','Milo']
    case 'signal':return ['radio','Ditto coaxes a signal out of the radio.','Ditto']
    case 'part':return ['baby','Ditto finds a '+objects[id]+' for the radio.','Ditto']
    case 'rumour':return ['baby','Riff’s rumour · “'+id+'”','Riff']
    case 'static':return ['radio','Static on Ditto’s radio. Riff heads for the snails.','Riff','Ditto']
    case 'warning':return ['snail','Riff warns Snail '+id+' about the static.',{snail:id},'Riff']
    case 'headStart':return ['snail','Snail '+id+' gets a head start from Riff.',{snail:id},'Riff']
    case 'snailWin':return ['snail','Snail '+id+' beats the buzzer!',{snail:id}]
    case 'ice':return ['radio','Ditto sounds the ice alarm. Make for shore!','Ditto']
    case 'lava':return ['radio','Ditto sounds the lava alarm. Get off the ground!','Ditto']
    case 'result':{
      const score=id+' of '+detail+' safe.'
      return rescued?['radio',score+' Leto saved Splint!','Leto','Splint']:['radio',score+' False alarm again.','Ditto']
    }
  }
}

export function resolveSubject(f:Fashion,subject:Subject):{name:string,who:Resident}|undefined{
  if(subject==='crickets'){
    // Follow a detective without giving away who made the victim disappear.
    const c=f.garden?.crickets.find(c=>c.alive)
    if(c)return {name:c.name,who:{kind:'cricket',index:c.index}}
  }else if(typeof subject==='string'){
    if(subject in residents){
      const who=subject as keyof typeof residents
      return {name:residents[who],who}
    }
    return {name:subject,who:{kind:'family',index:names.indexOf(subject as Name)}}
  }else if('hermit' in subject){
    const h=f.hermits[subject.hermit]
    return {name:h.name,who:{kind:'hermit',index:h.index}}
  }else if('fly' in subject){
    const index=f.lagoon.octa.gus.flies.flies.findIndex(fly=>fly.alive && !fly.carried && fly.id===subject.fly)
    if(index>=0)return {name:subjectLabel(subject),who:{kind:'fly',index}}
  }else if('cricket' in subject){
    const c=f.garden?.crickets.find(c=>c.alive && c.id===subject.cricket)
    if(c)return {name:c.name,who:{kind:'cricket',index:c.index}}
  }else if('dragonfly' in subject){
    const d=f.air?.members.find(d=>d.alive && d.seed===subject.dragonfly)
    if(d)return {name:d.name,who:{kind:'dragonfly',index:d.index}}
  }else if('shrimp' in subject){
    // Recruits and snails reuse slots. Resolve the individual at click time.
    const s=f.lagoon.shrimp.find(s=>s.alive && s.seed===subject.shrimp)
    if(s)return {name:s.name,who:{kind:'shrimp',index:s.index}}
  }else{
    const index=f.snails.findIndex(s=>s.alive && s.shell===subject.snail)
    if(index>=0)return {name:'Snail '+subject.snail,who:{kind:'snail',index}}
  }
}
