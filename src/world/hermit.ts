import { MathUtils, type Vector3 } from 'three'
import type { CrabPaths, Station } from './crabPaths.ts'
import { designers, favourite, matches, palette, type Shell } from './fashionData.ts'
import { Walker } from './tideline.ts'
import { Speech } from './speech.ts'

const boasts=['Mine’s a one-off.','Tailored, naturally.','Try to keep up.','Vintage, darling.','Yes, it’s couture.']
const digs=['Still wearing that?','Last tide’s cut.','How very… yesterday.','They’re bringing that back?','I saw three just like it.']
const replies=['I wore it first.','I set the trend.','You wish.','It’s iconic.','A future classic.']
const intros=['Notice the detail?','How’s the fit?','Be honest.','Catch the light?','A little dramatic?']
export type Opinion={id:number,name:string,kind:'gus'|'octa'|'gandalf'|'agent'|'shrimp'|'fly'|'pumpkin'|'cricket'|'neighbour'|'critic',speech?:Speech}
export type Job='parade'|'search'|'rival'|'dine'|'change'|'show'
export const fitTime=2.8

export class Hermit extends Walker {
  readonly index:number
  readonly name:string
  readonly speech=new Speech()
  readonly votes=palette.map(()=>0)
  heard:number[]=[]
  confidence=0
  wins=0
  changes=0
  shell:number
  job:Job='parade'
  wants?:number
  target?:number
  fitting=0
  eating=0
  flourish=0
  social=0
  taunt=0
  think=0
  shore=0
  last=''
  partner?:Vector3
  constructor(paths:CrabPaths,index:number,site:Station){
    super(paths,site,-.04)
    this.index=index
    this.name=designers[index]
    this.shell=index+1
  }
  get key(){return 6+this.index}
  get score(){return this.confidence===100?100:Math.min(99,Math.round(this.confidence))}
  get status(){
    if(this.fitting)return 'Trying on a shell'
    if(this.eating)return 'Dining on snail'
    if(this.flourish)return 'Showing off'
    if(this.job==='rival')return 'Eyeing a rival’s shell'
    if(this.job==='dine')return 'Tracking a snail'
    if(this.job==='change')return 'Found a better fit'
    if(this.job==='search')return 'Shell shopping'
    return this.bank?'On the promenade':this.sand?'Working the room':'Climbing the roots'
  }
  get lead(){
    const high=Math.max(...this.votes)
    return high && this.votes.filter(v=>v===high).length===1?this.votes.indexOf(high):-1
  }
  poll(seed:number,day:number){
    this.votes.fill(0)
    for(const key of this.heard)this.votes[favourite(seed,day,key)]++
  }
  newDay(seed:number,day:number){
    this.heard=[]
    this.wants=undefined
    this.last=''
    this.confidence=MathUtils.lerp(this.confidence,60,.56)
    this.poll(seed,day)
  }
  value(shell:Shell){
    return this.votes[shell.main]+(shell.main===shell.accent?0:this.votes[shell.accent])
  }
  adjust(amount:number){this.confidence=MathUtils.clamp(this.confidence+amount,0,100)}
  // An opinion is evidence only when voiced. Silent critics reveal nothing.
  ask(who:Opinion,seed:number,day:number,shell:Shell){
    if(this.heard.includes(who.id) || who.speech?.text)return false
    const hue=favourite(seed,day,who.id),yes=matches(shell,hue),c=palette[hue][0]
    const line={
      gus:yes?'':'Needs more '+c.toLowerCase()+'.',
      gandalf:yes?'Lovely '+c.toLowerCase()+'…':'',
      octa:yes?c+'! Can I borrow it?':'I’d go '+c.toLowerCase()+'.',
      agent:yes?c+' approved.':'Regulation '+c.toLowerCase()+' only.',
      shrimp:yes?'Love that '+c.toLowerCase()+'!':'Reef HQ likes '+c.toLowerCase()+'.',
      fly:yes?'Bzz… '+c.toLowerCase()+'!':'',
      pumpkin:yes?'Fresh '+c.toLowerCase()+'. Delightful.':'',
      cricket:yes?'Love the '+c.toLowerCase()+'. Any leads?':'',
      critic:yes?c+'! Front cover.':c+' would sell the look.',
      neighbour:yes?['Rad '+c.toLowerCase()+'!','Excellent wavelength.','Suits you!','That’s the new black.','Did I own that?'][who.id-12]:'',
    }[who.kind]
    if(!line)return false
    this.heard.push(who.id)
    if(this.heard.length>48)this.heard.shift()
    this.poll(seed,day)
    const behind=this.lead>=0 && !matches(shell,this.lead)
    this.adjust(yes?13:behind?-14:-6)
    this.last=who.name+' · '+line
    this.speech.say([intros[this.index],'Too much shimmer?','Your verdict?'],{duration:1.55})
    who.speech?.say(line,{tone:'reply',delay:.72,duration:2,important:who.kind==='critic'})
    this.social=8
    this.wait=Math.max(this.wait,2.55)
    this.flourish=yes?2:0
    this.think=0
    return true
  }
  // Rivals never give a sincere review or disclose a favourite.
  strut(other:Hermit,covet:boolean){
    this.partner=other.position
    other.partner=this.position
    const line=this.speech.choose(covet?[digs[this.index],'Bold choice. Very brave.','May I suggest a change?']:
      [boasts[this.index],'Custom spiral.','No autographs today.'])
    if(covet){
      this.wants=other.shell
      other.adjust(-17)
      other.think=0
      other.last=this.name+' · '+line
      this.last='Hoping '+other.name+' changes shells'
    }
    this.speech.say(line,{duration:2})
    other.speech.say([replies[other.index],'You keep staring.','Already sold out.'],{delay:.85,tone:'reply',duration:1.9})
    this.flourish=other.flourish=2.5
    this.wait=Math.max(this.wait,2.75)
    other.wait=Math.max(other.wait,2.75)
    this.social=other.social=7
    this.taunt=other.taunt=22
  }
  tick(dt:number,shell:Shell){
    this.speech.update(dt)
    this.social=Math.max(0,this.social-dt)
    if(this.social<4.5)this.partner=undefined
    this.taunt=Math.max(0,this.taunt-dt)
    this.flourish=Math.max(0,this.flourish-dt)
    this.eating=Math.max(0,this.eating-dt)
    this.shore=Math.max(0,this.shore-dt)
    this.hunger=Math.min(100,this.hunger+dt*.27)
    if(this.heard.length){
      const reach=this.value(shell)/this.heard.length
      const behind=this.lead>=0 && !matches(shell,this.lead)
      const belief=38+59*reach+(behind?-19:9)
      this.confidence=MathUtils.clamp(MathUtils.damp(this.confidence,belief,.012,dt),0,100)
    }
    const urgency=(1-this.confidence/100)*.44+(this.target ? .22 : 0)
    this.walk(dt,this.fitting || this.eating?0:(.62+urgency)*(this.sand || this.bank?1:.77))
  }
}
