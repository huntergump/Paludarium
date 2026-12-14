import type { Snapshot } from '../save.ts'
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
      fashion.lagoon.octa.buriedToday=save.buried
    }
    this.observe()
  }
  private captures():Save['start']{
    const [vlad,carmilla]=this.fashion.lagoon.game.pair
    return [vlad.captures,carmilla.captures]
  }
  observe(){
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
  }
  private quests(){
    const garden=this.fashion.garden,p=garden?.pumpkin,m=garden?.missing
    return {unseen:this.unseen,streak:this.streak,buried:this.fashion.lagoon.octa.buriedToday,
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
    this.start=this.captures()
    this.unseen=this.streak=this.fashion.lagoon.octa.buriedToday=0
    this.contract=undefined
    // Existing streaks and a live bargain carry through the first tick.
    this.observe()
  }
  snapshot():Save{
    return {day:this.day,start:this.start,last:this.last,...this.quests()}
  }
}
