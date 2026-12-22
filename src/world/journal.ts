import { periodAt } from './schoolData.ts'
import { archiveLimit, eventLimit, highlightLimit, isMilestone, routineActions, type EventFact, type Reporter, type Highlight, type LogEntry, type Snapshot, type Visitor } from '../save.ts'
import type { Chameleon } from './chameleon.ts'
import type { Drain } from './drain.ts'
import type { Fashion } from './fashion.ts'

type Save=NonNullable<Snapshot['journal']>
export type Results=NonNullable<Save['last']>

// Flies are regenerated on load. Never give a fresh fly an identity
// still referenced by a saved escape.
export function lastFlyId(events:readonly LogEntry[]=[]){
  let id=0
  for(const [,,fact] of events)if(fact[0]==='dodge')id=Math.max(id,fact[1])
  return id
}

export function highlightFact([,kind,id]:Highlight,witness:string|Visitor=''):EventFact{
  switch(kind){
    case 'boop':return [kind,!!id]
    case 'salad':return [kind,witness]
    case 'missing':case 'deal':case 'immune':return [kind,id]
    default:return [kind]
  }
}

// In habitat minutes. Player challenges, records and quest outcomes are
// always reported, even if they happen back to back.
const spacing:Partial<Record<EventFact[0],number>>={
  prod:20,dodge:100,foiled:90,interview:210,graze:320,rivalry:180,
  dad:160,audience:360,escort:180,breakdown:320,clue:240,assist:180,
  lunch:270,part:120,climb:145,stash:155,rustle:360,critique:240,strike:300,
}

function routine(action:string):action is typeof routineActions[number]{
  return routineActions.some(k=>k===action)
}

// Keep the latest timestamp and follow target for each daily activity.
// Full facts are still available in the ungrouped view and in the save.
export function repeatCounts(entries:readonly LogEntry[]){
  const latest=new Map<string,number>()
  const counts=entries.map(()=>1)
  for(let i=entries.length-1;i>=0;i--){
    const [day,,fact]=entries[i]
    if(isMilestone(fact) || fact[0]==='recap')continue
    // Ignore running totals, but never combine distinct participants.
    let event:readonly unknown[]=fact
    switch(fact[0]){
      case 'pixel':case 'spotted':case 'foiled':case 'heckle':
        event=fact.slice(0,2)
        break
      case 'truth':
        if(fact[1]!=='crickets')event=fact.slice(0,2)
        break
      case 'mantis':
        if(fact[2]!=='cheer')event=fact.slice(0,4)
        break
    }
    const key=day+JSON.stringify(event)
    const at=latest.get(key)
    if(at===undefined)latest.set(key,i)
    else {counts[at]++;counts[i]=0}
  }
  return counts
}

// Read the same scores that decide each competition. The shell war and
// personal streaks cross midnight, so only their daily statistics reset.
export class Journal {
  private fashion:Fashion
  private gandalf:Chameleon
  private start:Save['start']
  private unseen=0
  private streak=0
  private contract?:Save['contract']
  private highlights:Highlight[]=[]
  private events:LogEntry[]=[]
  private archive:LogEntry[]=[]
  onEvent?:(entry:LogEntry)=>void
  onRevision?:(index:number,entry:LogEntry)=>void
  private changes:number[]=[]
  private tags:number[]=[]
  private sprung:number[]=[]
  private moves:number[]=[]
  private meals=0
  private flies=0
  private buried=0
  private previous={vlad:0,carmilla:0,lead:0,pokes:0,alibi:0,missing:0,hat:false,immune:false,deal:-1,jar:false}
  day:number
  last?:Results
  constructor(fashion:Fashion,gandalf:Chameleon,day:number,save?:Save){
    this.fashion=fashion
    this.gandalf=gandalf
    this.day=day
    this.start=this.captures()
    this.archive=save?.archive?.slice()??[]
    if(save && save.day===day){
      this.start=save.start
      this.last=save.last
      this.unseen=save.unseen
      this.streak=save.streak
      this.contract=save.contract
      this.highlights=save.highlights?.slice()??[]
      // Migrate only saves that predate the rolling log. Highlights may
      // overlap the saved events or already have fallen outside its window.
      if(save.events)this.events=save.events.slice()
      else for(const result of [save.last,save]){
        if(result)for(const item of result.highlights??[]){
          this.events.push([result.day,item[0],highlightFact(item,result.alibi)])
        }
      }
      fashion.lagoon.octa.buriedToday=save.buried
    }
    this.observe()
  }
  // Connect after restore so that rebuilding a scene can't replay its news.
  connect(family:Drain,clock:{readonly minutes:number}){
    const {lagoon,garden}=this.fashion
    const report:Reporter=(...fact)=>this.log(clock.minutes,fact)
    family.report=this.gandalf.report=this.fashion.report=report
    lagoon.octa.report=lagoon.octa.gus.report=lagoon.game.report=report
    if(garden)garden.report=report
  }
  private captures():Save['start']{
    const [vlad,carmilla]=this.fashion.lagoon.game.pair
    return [vlad.captures,carmilla.captures]
  }
  observe(minute?:number){
    const {octa}=this.fashion.lagoon
    this.unseen=Math.max(this.unseen,this.gandalf.unseen)
    this.streak=Math.max(this.streak,octa.streak)
    // Keep the last outcome even if the shrimp is eaten later.
    const s=octa.accomplice
    if(s?.deal && s.deal!==this.contract?.deal)this.contract={seed:s.seed,deal:s.deal}
    const current=this.contract
    if(!s && current && (current.deal.state==='active' || current.deal.state==='retreat')){
      // A rival crab can catch the recruit before the contract expires.
      current.deal={...current.deal,state:'failed',left:0}
    }
    // Compare confirmed outcomes, never intentions or dialogue. An untimed
    // observation seeds the baseline on load without replaying a highlight.
    const prev=this.previous,garden=this.fashion.garden
    const [v,c]=this.fashion.lagoon.game.pair
    const lead=Math.sign(this.gandalf.today-this.gandalf.tally)
    const alibi=garden?.pumpkin.alibi??0,missing=garden?.missing
    const immune=current?.deal.state==='immune',jar=!!octa.jar?.eaten
    if(minute!==undefined){
      const newLeader=lead!==prev.lead?lead:0
      if(newLeader)this.record(minute,newLeader>0?'gandalf':'gus')
      if(v.captures>prev.vlad)this.record(minute,'vlad')
      if(c.captures>prev.carmilla)this.record(minute,'carmilla')
      if(octa.pokes>prev.pokes)this.record(minute,'boop',Number(octa.teasing))
      if(this.gandalf.hat>=1 && !prev.hat && !this.highlights.some(h=>h[1]==='hat'))this.record(minute,'hat')
      if(jar && !prev.jar)this.record(minute,'jar')
      if(alibi===this.day && alibi!==prev.alibi)this.record(minute,'salad')
      if(missing?.day===this.day && missing.id!==prev.missing)this.record(minute,'missing',missing.id)
      if(current && current.seed!==prev.deal && current.deal.state==='active')this.record(minute,'deal',current.seed)
      if(current && immune && !prev.immune)this.record(minute,'immune',current.seed)
      // A new leader's catch is already in the highlights.
      if(octa.gus.meals>this.meals && newLeader!==-1)this.log(minute,['gusFly'])
      if(this.gandalf.meals>this.flies && newLeader!==1)this.log(minute,['gandalfFly'])
      if(octa.buriedToday>this.buried)this.log(minute,['stash'])
    }
    this.meals=octa.gus.meals
    this.flies=this.gandalf.meals
    this.buried=octa.buriedToday
    for(const h of this.fashion.hermits){
      if(minute!==undefined && h.changes>this.changes[h.index])this.log(minute,['shell',h.index,h.shell])
      this.changes[h.index]=h.changes
    }
    for(let i=0;i<2;i++){
      const {tags,sprung,moves,trapKind,tagger}=this.fashion.lagoon.game.pair[i]
      const major=i?'carmilla':'vlad'
      if(minute!==undefined){
        if(moves>this.moves[i])this.log(minute,['moveHQ',major])
        if(tags>this.tags[i]){
          if(tagger)this.log(minute,['guard',tagger,major])
          else if(sprung>this.sprung[i])this.log(minute,['trap',major,trapKind])
          else this.log(minute,[i?'carmillaTag':'vladTag'])
        }
      }
      this.tags[i]=tags;this.sprung[i]=sprung;this.moves[i]=moves
    }
    prev.vlad=v.captures;prev.carmilla=c.captures;prev.lead=lead
    prev.pokes=octa.pokes;prev.jar=jar;prev.alibi=alibi;prev.missing=missing?.id??0
    prev.hat=this.gandalf.hat>=1
    prev.deal=current?.seed??-1;prev.immune=immune
  }
  private record(minute:number,event:Highlight[1],id=0){
    if(this.highlights.length===highlightLimit)this.highlights.shift()
    const item:Highlight=[minute,event,id]
    this.highlights.push(item)
    const pumpkin=this.fashion.garden?.pumpkin
    this.log(minute,highlightFact(item,pumpkin?.visitor??pumpkin?.witness))
  }
  get history():readonly LogEntry[]{return this.events}
  get earlierHighlights():readonly LogEntry[]{return this.archive}
  private retire(entry:LogEntry){
    if(!isMilestone(entry[2]))return
    if(this.archive.length===archiveLimit){
      // Keep Pixel's first discovery and first escape across daily results.
      const oldest=this.archive.findIndex(([,,e])=>e[0]!=='pixel' ||
        (e[1]!=='glass' && !(e[1]==='escape' && e[2]===1)))
      this.archive.splice(Math.max(0,oldest),1)
    }
    this.archive.push(entry)
  }
  log(minute:number,fact:EventFact){
    if(fact[0]==='school' && routine(fact[2])){
      // Keep the first stunt of the day in its own row. Later flights,
      // lifts and routine classwork share the current bell's notes.
      const [,id,action,other]=fact
      const debut=(action==='flight'||action==='lift') &&
        !this.events.some(([d,,e])=>d===this.day && e[0]==='school' && e[1]===id && e[2]===action)
      if(!debut){
        const period=periodAt(minute/60)
        const note:[number,number,typeof action,number]=[minute,id,action,other]
        for(let i=this.events.length-1;i>=0;i--){
          const [day,at,prior]=this.events[i]
          if(day!==this.day || periodAt(at/60)!==period)break
          if(prior[0]!=='recap')continue
          if(prior[1].length>=16)break
          const revised:LogEntry=[day,at,['recap',[...prior[1],note]]]
          this.events[i]=revised
          this.onRevision?.(i,revised)
          return
        }
        fact=['recap',[note]]
      }
    }
    // Limit repeated bits of local colour. A save/reload keeps the same
    // cooldowns, without timers or another per-frame scan.
    const gap=spacing[fact[0]]
    if(gap){
      for(let i=this.events.length-1;i>=0;i--){
        const [day,at,previous]=this.events[i]
        if((this.day-day)*1440+minute-at>=gap)break
        if(previous[0]===fact[0])return
      }
    }
    const entry:LogEntry=[this.day,minute,fact]
    if(this.events.length===eventLimit)this.retire(this.events.shift()!)
    this.events.push(entry)
    this.onEvent?.(entry)
  }
  private quests(){
    const garden=this.fashion.garden,p=garden?.pumpkin,m=garden?.missing
    return {unseen:this.unseen,streak:this.streak,buried:this.fashion.lagoon.octa.buriedToday,
      ...(this.highlights.length && {highlights:this.highlights.slice()}),
      ...(p?.alibi===this.day && {alibi:p.witness}),
      ...(m?.day===this.day && {missing:m.id}),
      contract:this.contract && {seed:this.contract.seed,deal:{...this.contract.deal}}}
  }
  today():Results{
    const [v,c]=this.captures()
    return {day:this.day,gus:this.gandalf.tally,gandalf:this.gandalf.today,
      captures:[Math.max(0,v-this.start[0]),Math.max(0,c-this.start[1])],
      confidence:this.fashion.hermits.map(h=>h.score),...this.quests()}
  }
  // Called before any creature advances or resets its counters. After a
  // long absence the last result still belongs to the day actually played.
  newDay(day:number){
    if(day<=this.day)return
    this.last=this.today()
    const {gus,gandalf,confidence,captures:[vlad,carmilla]}=this.last
    if(gus || gandalf)this.log(1439,['race',gus,gandalf])
    if(vlad || carmilla)this.log(1439,['raids',vlad,carmilla])
    const top=Math.max(...confidence)
    const winners=confidence.reduce((bits,score,i)=>score===top?bits|(1<<i):bits,0)
    if(winners)this.log(1439,['runway',winners,top])
    this.day=day
    this.highlights=[]
    this.start=this.captures()
    this.unseen=this.streak=this.fashion.lagoon.octa.buriedToday=0
    this.contract=undefined
    // Existing streaks and a live bargain carry through the first tick.
    this.observe()
    this.previous.lead=0
  }
  snapshot():Save{
    return {day:this.day,start:this.start,last:this.last,events:this.events.slice(),
      ...(this.archive.length?{archive:this.archive.slice()}:{}),...this.quests()}
  }
}
