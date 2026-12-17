import { riders } from './derbyData.ts'
import { fishTypes } from './fishData.ts'
import type { controls } from '../controls.ts'
import type { Fashion } from './fashion.ts'
import type { EventFact, Visitor } from '../save.ts'
import { dragonflyName } from './dragonfly.ts'
import { cricketName } from './patches.ts'
import { shrimpName } from './shrimp.ts'
import { colours, design, designers } from './fashionData.ts'
import { names, objects, trees, type Name } from './drainData.ts'
import type { Resident } from './view.ts'

const residents={pixel:'Pixel',dahlia:'Dahlia',marlowe:'Marlowe',gus:'Gus',octa:'Octa',gandalf:'Gandalf',pumpkin:'Pumpkin',vlad:'Vlad',carmilla:'Carmilla'}

// Report the actor separately from the drawing and the words. The same
// radio, for example, can feature Riff, Ditto or Leto.
export type Subject=keyof typeof residents | Name | 'crickets' |
  {fish:number} | {hermit:number} | Visitor | {snail:number} | {fly:number}

// The camera uses array slots, but history must keep following the same
// individual if a slot is later occupied by a different resident.
export function inspectedSubject(f:Fashion,ui:ReturnType<typeof controls>):Subject|undefined{
  switch(ui.camera){
    case 'pixel':return 'pixel'
    case 'dahlia':case 'marlowe':case 'gus':case 'octa':case 'gandalf':case 'pumpkin':case 'vlad':case 'carmilla':return ui.camera
    case 'fish':return {fish:ui.fish}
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
  if('fish' in subject)return 'fish-'+subject.fish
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
  if('fish' in subject)return (fishTypes[subject.fish]??riders[subject.fish-fishTypes.length]).name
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

const rival=(major:'vlad'|'carmilla')=>major==='vlad'?'carmilla':'vlad'
const ranks=['Recruit','Private','Sergeant','Officer']

// A recap occupies one slot, but every contributor keeps their own
// caption and follow target in filtered history.
export function story(fact:EventFact,seed:number,filter=''):Report{
  const [kind,id,detail,extra]=fact
  switch(kind){
    case 'pixel':{
      const lines={
        practice:'Pixel makes a run at the invisible wall. Attempt #'+detail+' ends in a splash.',
        glass:'Pixel sticks to the glass for the first time. Riff has breaking news.',
        clue:'Pixel spots a gap behind the event log. Finally, evidence!',
        miss:'The gap closes on Pixel. Time for another stakeout.',
        escape:'Pixel slips behind the event log. Escape #'+detail+'.',
        return:'A parachute opens. Pixel from universe '+detail+' drops in.',
        air:'Pixel runs out of air and floats up, out cold.',
        fall:'Pixel loses his grip on the glass. Back to the water!',
      }
      return ['pixel',lines[id],'pixel',...(['clue','miss','escape'].includes(id)?['Milo' as const,'Leto' as const]:[])]
    }
    case 'truth':{
      const lines={
        gus:'Pixel names Octa as the brains behind the shrimp pokes. Gus blames the shrimp.',
        gandalf:'Pixel breaks the news that everyone can see Gandalf. Gandalf begs to differ.',
        crickets:'Pixel names Pumpkin as the culprit. The detectives rule out vegetarians.',
        Ditto:'Pixel says the radio is broken. Ditto calls it a breakthrough.',
        Riff:'Pixel calls out Riff’s rumours. Riff wants a second source.',
        Milo:'Pixel warns Milo about Riff’s tall tales. Milo requests a taller one.',
        Leto:'Pixel tells Leto that Gandalf is a wizard. Leto blames the hat.',
        vlad:'Pixel exposes Gandalf’s wizardry. Vlad requests a signed affidavit.',
        carmilla:'Pixel warns Carmilla about Riff. She files it under hearsay.',
      }
      return ['pixel',lines[id],'pixel',id==='crickets'?{cricket:detail}:id]
    }
    case 'mantis':{
      const n=fact[4]
      const guest:Subject|undefined=extra>=3.3e9?{snail:extra-3.3e9}:extra>=2.2e9?{dragonfly:extra-2.2e9}:
        extra>=1.1e9?{shrimp:extra-1.1e9}:extra>=100?{cricket:extra-100}:extra>=12?{hermit:extra-12}:
        ([undefined,...names,'gus','octa','gandalf','pumpkin','vlad','carmilla'] as const)[extra]
      const who=guest?subjectLabel(guest).split(' · ')[0]:'A passer-by'
      const lines={
        debut:'Dahlia checks the light. '+who+' gets a front row seat.',
        catch:'Dahlia catches a fly for an audience of '+n+'.',
        encore:'Dahlia earns an encore. Another fly, another bow.',
        private:residents[id]+' catches a fly in private.',
        miss:'Dahlia calls that missed fly a rehearsal.',
        duet:who+' sees Dahlia’s catch and completely misses Marlowe.',
        clap:'Marlowe applauds. '+who+' looks back at the leaf.',
        fooled:who+' walks away convinced Marlowe is a leaf. Streak of '+n+'.',
        seen:who+' spots Marlowe.'+(n?' His run ends at '+n+'.':''),
        drop:'Marlowe drops into the leaf litter and plays dead.',
        fold:'No safe landing. Marlowe folds under the branch.',
        kind:'Gandalf looks away. Marlowe believes it worked.',
        taste:'Marlowe directs Pumpkin to a genuine salad.',
        tumble:'Milo shakes the branch. Marlowe tries to keep time.',
        clue:who+' questions a leaf. The leaf declines to comment.',
        scout:who+' reports that the perch just moved.',
        assist:'Gus catches the fly Dahlia missed. Nice assist.',
        gus:'Gus reviews Dahlia’s show. “Adequate.”',
        cheer:residents[id]+' cheers for '+riders[n]?.name+'.',
        bow:'Take a Bow! Both mantises bow in perfect time.',
        early:'Dahlia bows early. The scout catches Marlowe crossing.',
        late:'Marlowe loses his nerve waiting for the cue.',
      }
      const both=['duet','clap','bow','early','late'].includes(detail)
      return ['mantis',lines[detail],id,...(both?['dahlia' as const]:[]),...(guest?[guest]:[]),
        ...(detail==='cheer'?[{fish:fishTypes.length+n}]:[])]
    }
    case 'seahorseMeal':return ['fish',riders[id].name+' ambushes '+shrimpName(detail)+' from cover.',{fish:fishTypes.length+id},{shrimp:detail}]
    case 'heckle':return ['fish',subjectLabel(id)+' distracts Mamba. Focus drops '+detail+' '+(detail===1?'point.':'points.'),
      {fish:fishTypes.length+2},id]
    case 'derby':{
      const name=riders[id].name
      const lines={
        start:'They’re off! Pippa, Dazzle and Mamba take the first bend.',
        cancel:'Radio interruption! Race called off. Mamba keeps going.',
        solo:'Mamba finishes the course alone. No trophy, no shortcuts.',
        win:name+' takes the Driftwood Derby and the bottle-cap podium!',
        focus:'Someone finally breaks Mamba’s concentration.',
        practice:name+' practises the turn behind the roots.',
        escape:'A shrimp dodges '+name+'’s ambush.',
        steady:'Pippa gets a little help with the pre-race jitters.',
        boast:'Dazzle rehearses another victory speech.',
        calm:'Pippa counts three breaths through the tire. Steady fins.',
        fluster:'Pippa loses count at the tire. Were there two breaths or four?',
        flourish:'Dazzle turns the warm-up into a victory parade.',
        drill:'Dazzle skips the applause and practises a tight turn.',
      }
      const field=['start','cancel','win'].includes(detail)?riders.flatMap((_,i)=>i===id?[]:[{fish:fishTypes.length+i}]):[]
      return ['fish',lines[detail],{fish:fishTypes.length+id},...field]
    }
    case 'recap':{
      const entries=id.map(([,actor,action,other])=>story(['school',actor,action,other],seed))
      const people=new Map<string,Subject>()
      for(const [,,...actors] of entries)for(const actor of actors)people.set(subjectKey(actor),actor)
      if(filter){
        const personal=new Set(entries.filter(([,,...actors])=>actors.some(a=>subjectKey(a)===filter)).map(r=>r[1]))
        if(personal.size)return ['fish',[...personal].join(' '),people.get(filter)!]
      }
      if(entries.length===1)return entries[0]
      const headlines={
        answer:'answers first',trial:'runs the lab',drill:'clears the trap',replay:'takes the stage',
        labDive:'sets up Science',debate:'disagrees',tag:'makes a tag',found:'spots a hider',
        whisper:'spreads the word',flight:'sticks the landing',lift:'gives a lift',
      }
      const lines=new Map<number,string>()
      for(const [,actor,action] of id){
        lines.delete(actor)
        lines.set(actor,fishTypes[actor].name+' '+headlines[action]+'.')
      }
      const lead=entries.at(-1)![2]
      people.delete(subjectKey(lead))
      return ['fish',[...lines.values()].reverse().slice(0,3).join(' '),lead,...people.values()]
    }
    case 'classmate':{
      const name=fishTypes[id].name,pal=subjectLabel(detail)
      const story=id===0?' jumps! '+pal+' catches him for a loop above the water.':
        id===1?' gets a very unofficial fly count from Gus.':
        id===20?' tries a bullfrog impression. Gus has notes.':
        id===22?' asks Riff for a cricket alibi and gets another rumour.':
        id===11?' gives '+pal+' a verdict on today’s shell colours.':
        id===8?' takes notes on '+pal+' for a highly unofficial intelligence report.':
        ' tags '+pal+' in a very one-sided game of chase.'
      return ['fish',name+story,{fish:id},detail]
    }
    case 'school':{
      const a=fishTypes[id].name,b=fishTypes[extra].name
      if(detail==='wrongJar')return ['octa','Octa mistakes Stillwater’s office for lunch. The principal corrects her.','octa',{fish:27}]
      const lines={
        extra:a+' asks '+b+' for extra homework. Voluntarily.',
        rumour:a+' and '+b+' share an implausible theory about the principal.',
        forecast:a+' predicts the next bell. '+b+' suspects a clock.',
        survey:a+' inspects the '+(extra===24?'old plane':extra===25?'broken monitor':'lobster trap')+' during break.',
        recital:a+' puts on a show. '+b+' gets a front-row seat.',
        replay:a+' re-enacts a piece of history aboard the old plane.',
        relay:a+' hand-delivers the latest school news to '+b+'.',
        dance:a+' and '+b+' pull off a synchronised turn.',
        debate:a+' stakes a prediction against '+b+' in the lab.',
        solitude:a+' finds a hiding spot and gets a little peace at last.',
        exhibitFind:a+' uncovers a relic inside the broken computer.',
        scrimmage:a+' calls a clean tag on '+b+'.',
        labDive:a+' slips through the broken screen and sets up '+b+'’s experiment.',
        tag:a+' tags '+b+' just before the getaway.',
        found:a+' finds '+b+' in hide-and-seek.',
        search:a+' pauses class. '+b+' has slipped away again.',
        return:a+' brings '+b+' back to class. Eight fins accounted for.',
        sent:b+' sends '+a+' to Stillwater’s office.',
        repair:a+' owns up. '+b+' lifts an eyebrow and lets them go.',
        exhibit:a+' brings a find to '+b+'’s show-and-tell.',
        staff:a+' finds a bright side to '+b+'’s very long day.',
        answer:a+' beats the rest of '+b+'’s class to the answer.',
        drill:a+' completes '+b+'’s cover drill.',
        assigned:a+' sets show-and-tell for tomorrow. '+b+' already has a plan.',
        trial:a+' helps '+b+' run a Science experiment.',
        ride:a+' catches a ride on a dragonfly. Suddenly the sky is the goal.',
        flight:a+' breaks the surface and sticks the landing.',
        whisper:a+' and '+b+' compare notes on Stillwater’s exit.',
        lift:a+' starts a very short shell elevator service.',
      }
      return ['fish',lines[detail],{fish:id},...(id===extra||detail==='survey'?[]:[{fish:extra}])]
    }
    case 'prod':return ['gus','Gus takes a poke personally. So much for peace and quiet.','gus']
    case 'sulk':return ['gus','Gus retreats into the mud. Visiting hours are over.','gus']
    case 'dodge':return ['fly','Shore fly '+id+' dodges '+residents[detail]+' by a whisker.',{fly:id},detail]
    case 'race':{
      const score=id+'–'+detail
      if(id===detail)return ['fly','Gus and Gandalf tie '+score+'. Neither was keeping score.','gus','gandalf']
      return id>detail?['gus','Gus wins the fly race '+score+'. “What race?”','gus','gandalf']:
        ['gandalf','Gandalf wins the fly race '+detail+'–'+id+'. A very quiet cheer.','gandalf','gus']
    }
    case 'unseen':return ['gandalf','Gandalf sets a personal best. '+id+' seconds without being spotted.','gandalf']
    case 'leaf':return ['gandalf','Gandalf is mortified. He’ll be a leaf for a while.','gandalf']
    case 'spotted':return ['gandalf',residents[id]+' spots Gandalf after '+detail+' seconds undercover.','gandalf',id]
    case 'crossing':return ['gandalf',id?'Gandalf finishes the crossing unseen!':'Gandalf’s stealth challenge ends in a blush.','gandalf']
    case 'strike':return ['octa','Octa sends a pebble bowling across the seabed. “Strike!”','octa']
    case 'seek':return ['octa',id?'You found Octa! All eight arms surrender.':'Octa wins hide-and-seek. The rock takes a bow.','octa']
    case 'foiled':return ['octa',residents[id]+' catches Octa sneaking up.'+(detail?' Poke streak ends at '+detail+'.':''),'octa',id]
    case 'firstPoke':return ['shrimp',shrimpName(id)+' lands the first poke. Gus suspects a conspiracy.',{shrimp:id},'gus']
    case 'deadline':return ['shrimp',shrimpName(id)+' missed Octa’s deadline. Back on the menu.',{shrimp:id},'octa']
    case 'raids':{
      if(id===detail)return ['crab','Vlad and Carmilla tie at '+id+' captures each. Both claim victory.','vlad','carmilla']
      const winner=id>detail?'vlad':'carmilla'
      return ['crab',residents[winner]+' wins today’s shell raids '+Math.max(id,detail)+'–'+Math.min(id,detail)+'.',winner,rival(winner)]
    }
    case 'trap':{
      const other=rival(id),trap={leaf:'snap leaf',spark:'shock trap',cage:'cage'}[detail]
      return ['crab',residents[other]+' springs '+residents[id]+'’s '+trap+'!',other,id]
    }
    case 'moveHQ':return ['crab',residents[id]+' moves HQ. No forwarding address.',id]
    case 'hire':return ['shrimp' in id?'shrimp':'dragonfly',residents[detail]+' hires '+visitorName(id)+' for '+extra+'.',id,detail]
    case 'promotion':return ['shrimp' in id?'shrimp':'dragonfly',residents[detail]+' promotes '+visitorName(id)+' to '+ranks[extra]+'.',id,detail]
    case 'extract':return ['shrimp' in id?'shrimp':'dragonfly',visitorName(id)+' gets '+residents[detail]+' out of the cage!',id,detail]
    case 'discovery':return ['shrimp' in id?'shrimp':'dragonfly',visitorName(id)+' brings '+residents[rival(detail)]+'’s HQ location back to '+residents[detail]+'.',id,detail]
    case 'guard':return ['shrimp' in id?'shrimp':'dragonfly',visitorName(id)+' tags '+residents[rival(detail)]+' defending '+residents[detail]+'’s turf.',id,detail,rival(detail)]
    case 'decoy':return ['shrimp' in id?'shrimp':'dragonfly',visitorName(id)+' leads '+residents[rival(detail)]+'’s guard away for '+residents[detail]+'’s raid.',id,detail,rival(detail)]
    case 'loss':return [detail==='octa'?'octa':'crab',residents[detail]+' makes a meal of '+visitorName(id)+'.'+
      (extra?' '+residents[extra]+' salutes.':''),detail,id,...(extra?[extra]:[])]
    case 'runway':{
      const winners=designers.flatMap((_,i)=>id&(1<<i)?[{hermit:i}]:[])
      const labels=winners.map(subjectLabel)
      const group=labels.length===1?labels[0]:labels.slice(0,-1).join(', ')+' and '+labels.at(-1)
      const line=group+(winners.length===1?' wins':' tie for')+' best dressed at '+detail+'% confidence.'
      return ['shell',line,winners[0],...winners.slice(1)]
    }
    case 'critique':return ['shell',residents[detail]+(extra?' loves ':' has doubts about ')+designers[id]+'’s shell.'+
      (extra?' Confidence up!':' Confidence takes a hit.'),{hermit:id},detail]
    case 'rivalry':return ['shell',designers[id]+' snipes at '+designers[detail]+'’s shell. Secretly wants it.',{hermit:id},{hermit:detail}]
    case 'lunch':return ['shell',designers[id]+' makes lunch of Snail '+detail+'. One more shell on the market.',{hermit:id},{snail:detail}]
    case 'graze':return ['snail','Snail '+id+' finds a quiet algae patch at the edge.',{snail:id}]
    case 'rustle':return ['pumpkin',cricketName(id)+' hears a rustle. Pumpkin appears to be inspecting a leaf.','pumpkin',{cricket:id}]
    case 'newcomer':return ['cricket',cricketName(id)+' joins the chorus. Nobody’s explained the whispering.',{cricket:id}]
    case 'interview':{
      const name=typeof detail==='string'?detail:visitorName(detail)
      const guests=typeof detail==='string'?witness(detail):[detail]
      return ['cricket',cricketName(id)+' questions '+name+' about the disappearance.',{cricket:id},...guests]
    }
    case 'dad':return ['mouse',id+' calls Splint “Dad.” Splint starts counting turtles.',id,'Splint']
    case 'peak':return ['baby','Milo sets a new high on '+trees[id]+' at '+(detail/10)+' cm!','Milo']
    case 'breakdown':return ['radio','Ditto loses the signal. Science is cancelled.','Ditto']
    case 'diversion':return ['baby','Leto distracts '+residents[id]+' to cover Octa’s approach.','Leto','octa',id]
    case 'free':return ['baby','Leto springs '+residents[id]+' from the cage.','Leto',id]
    case 'escort':return ['baby','Leto signs on as '+residents[id]+'’s escort.','Leto',id]
    case 'assist':return ['radio','Leto lends Ditto a hand with the radio.','Leto','Ditto']
    case 'clue':return ['cricket','Leto finds a tiny footprint for the cricket detectives.','Leto','crickets']
    case 'audience':return ['baby','Riff has '+id+' listeners for “'+detail+'”','Riff']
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
    case 'ice':return ['radio','Ditto sounds the ice alarm. Fish, head for the warm drain!','Ditto']
    case 'lava':return ['radio','Ditto sounds the lava alarm. Get off the ground!','Ditto']
    case 'result':{
      const score=id+' of '+detail+' safe.'
      return extra?['radio',score+' Leto saved Splint!','Leto','Splint']:['radio',score+' False alarm again.','Ditto']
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
  }else if('fish' in subject){
    return {name:subjectLabel(subject),who:{kind:'fish',index:subject.fish}}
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
