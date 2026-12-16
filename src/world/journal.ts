import { highlightLimit, type Highlight, type Snapshot } from '../save.ts'
import type { Chameleon } from './chameleon.ts'
import type { Fashion } from './fashion.ts'

type Save=NonNullable<Snapshot['journal']>
export type Results=NonNullable<Save['last']>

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
  onHighlight?:(item:Highlight)=>void
  private previous={vlad:0,carmilla:0,lead:0,pokes:0,alibi:0,missing:0,hat:false,immune:false,deal:-1,jar:false}
  day:number
  last?:Results
  constructor(fashion:Fashion,gandalf:Chameleon,day:number,save?:Save){
    this.fashion=fashion
    this.gandalf=gandalf
    this.day=day
    this.start=this.captures()
    if(save && save.day===day){
      this.start=save.start
      this.last=save.last
      this.unseen=save.unseen
      this.streak=save.streak
      this.contract=save.contract
      this.highlights=save.highlights?.slice()??[]
      fashion.lagoon.octa.buriedToday=save.buried
    }
    this.observe()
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
      if(lead && lead!==prev.lead)this.record(minute,lead>0?'gandalf':'gus')
      if(v.captures>prev.vlad)this.record(minute,'vlad')
      if(c.captures>prev.carmilla)this.record(minute,'carmilla')
      if(octa.pokes>prev.pokes)this.record(minute,'boop',Number(octa.teasing))
      if(this.gandalf.hat>=1 && !prev.hat && !this.highlights.some(h=>h[1]==='hat'))this.record(minute,'hat')
      if(jar && !prev.jar)this.record(minute,'jar')
      if(alibi===this.day && alibi!==prev.alibi)this.record(minute,'salad')
      if(missing?.day===this.day && missing.id!==prev.missing)this.record(minute,'missing',missing.id)
      if(current && current.seed!==prev.deal && current.deal.state==='active')this.record(minute,'deal',current.seed)
      if(current && immune && !prev.immune)this.record(minute,'immune',current.seed)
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
    this.onHighlight?.(item)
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
    return {day:this.day,start:this.start,last:this.last,...this.quests()}
  }
}
