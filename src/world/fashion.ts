import { MathUtils, Quaternion, Vector3 } from 'three'
import type { Reporter, Snapshot } from '../save.ts'
import type { CrabPaths, Station } from './crabPaths.ts'
import type { Sight } from './sight.ts'
import type { Lagoon } from './shrimp.ts'
import type { AirCrew } from './dragonfly.ts'
import type { NightGarden } from './nightGarden.ts'
import type { Speech } from './speech.ts'
import type { Chameleon } from './chameleon.ts'
import { Hermit, fitTime, type Job, type Opinion } from './hermit.ts'
import { algaeCount, beaches, design, designers, exits, favourite, floor, looseLimit, looseReserve, margins, matches, snailLimit } from './fashionData.ts'
import { footing, outlet, Snail } from './tideline.ts'
import { planStash } from './shellStash.ts'
import { banks, gardens } from './gatherings.ts'

type Save=NonNullable<Snapshot['fashion']>
type Spot={site:Station,position:Vector3,facing:Quaternion}
export type Loose=Spot & {shell:number,buried?:true,meal?:{crab:Hermit,from:Vector3}}
type Patch=Spot & {regrow:number}
const up=new Vector3(0,1,0)
const spot=(paths:CrabPaths,site:Station,offset:number)=>{
  const facing=new Quaternion()
  const position=footing(paths,site,offset,new Vector3(),facing)
  return {site:{...site},position,facing}
}
const at=(edge:number,t:number)=>({edge,t})
const choose=<T>(items:readonly T[],rng:()=>number)=>items[Math.floor(rng()*items.length)]
const copy=({edge,t}:Station)=>({edge,t})

export class Fashion {
  report:Reporter=()=>{}
  readonly paths:CrabPaths
  readonly lagoon:Lagoon
  air?:AirCrew
  garden?:NightGarden
  neighbours:{position:Vector3,speech:Speech,name:string,index:number,inside:number}[]=[]
  readonly hermits:Hermit[]
  readonly snails:Snail[]
  readonly loose:Loose[]=[]
  readonly algae:Patch[]=[]
  private sight:Sight
  private gandalf:Chameleon
  private rng:()=>number
  private arrival=14
  private probe=new Vector3()
  private eye=new Vector3()
  private scan=0
  seed:number
  serial=23
  day:number
  last?:Save['last']

  constructor(lagoon:Lagoon,gandalf:Chameleon,sight:Sight,day:number,rng=Math.random){
    this.lagoon=lagoon
    this.gandalf=gandalf
    this.sight=sight
    this.paths=lagoon.game.paths
    lagoon.octa.findShell=()=>planStash(this)
    this.day=day
    this.rng=rng
    this.seed=Math.floor(rng()*1e9)
    const paths=this.paths
    this.hermits=designers.map((_,i)=>{
      const h=new Hermit(paths,i,[at(7,.59),at(6,.6),at(8,.37),at(1,.63),at(26,.37)][i])
      h.confidence=52+rng()*22
      h.hunger=18+rng()*43
      h.shore=i===3?0:30+19*i
      h.wait=1.6+i*.72
      return h
    })
    for(let i=0;i<looseLimit;i++){
      const site=i<14?at(floor[i%5],.14+.33*Math.floor(i/5)+rng()*.1):at(beaches[(i-14)%5],.28+rng()*.48)
      this.drop(i+6,site)
    }
    for(let i=0;i<algaeCount;i++){
      // Ten patches along the old crossings, eight on each long verge.
      const site=i<10?at(floor[i%5],i<5?.24:.73):at(margins[i%2],.056+Math.floor((i-10)/2)*.126)
      this.algae.push({...spot(paths,site,.33),regrow:0})
    }
    this.snails=Array.from({length:snailLimit},()=>new Snail(paths))
    for(let i=0;i<13;i++){
      const site=i<5?at(floor[i],.15+rng()*.7):at(margins[i%2],.08+Math.floor((i-5)/2)*.23+rng()*.12)
      this.snails[i].spawn(++this.serial,site,1,20+60*rng())
    }
    this.arrive()
  }
  shell(id:number){return design(this.seed,id)}
  likes(id:number){return favourite(this.seed,this.day,id)}
  unclaimed(s:Loose){
    return !s.meal && s!==this.lagoon.octa.tidy?.item &&
      !this.hermits.some(h=>h.target===s.shell || h.wants===s.shell)
  }
  private drop(id:number,site:Station){
    // Retire old, unclaimed shells as fresh ones arrive. Keep a selection
    // in the open even after Octa has had a very busy morning.
    if(this.loose.length>=looseLimit){
      const rotateHides=this.loose.filter(s=>!s.buried).length<=looseReserve
      const spare=this.loose.filter(s=>this.unclaimed(s))
      const oldest=spare.find(s=>!!s.buried===rotateHides)??spare[0]
      this.loose.splice(this.loose.indexOf(oldest),1)
    }
    const item:Loose={...spot(this.paths,site,-.32),shell:id}
    this.loose.push(item)
    return item
  }
  private arrive(){
    const snail=this.snails.find(s=>!s.alive)
    if(snail)snail.spawn(++this.serial,outlet,0,20+this.rng()*22)
    this.arrival=13+this.rng()*11
  }
  newDay(day:number){
    if(day<=this.day)return
    const score=Math.max(...this.hermits.map(h=>h.score))
    let winners=0
    for(const h of this.hermits){
      if(h.score===score){h.wins++;winners|=1<<h.index}
      h.newDay(this.seed,day)
      if(!h.fitting){h.target=undefined;h.stop();h.job='parade'}
    }
    this.last={day:this.day,score,winners}
    this.day=day
  }
  snapshot():Save{
    return {
      day:this.day,seed:this.seed,serial:this.serial,arrival:this.arrival,last:this.last && {...this.last},
      hermits:this.hermits.map(h=>({site:copy(h.site),shell:h.shell,hunger:h.hunger,confidence:h.confidence,
        changes:h.changes,meals:h.meals,wins:h.wins,heard:h.heard.slice(),wants:h.wants})),
      snails:this.snails.filter(s=>s.alive).map(s=>({site:copy(s.site),shell:s.shell,hunger:s.hunger,meals:s.meals,entry:s.entry})),
      loose:this.loose.map(s=>({shell:s.shell,site:copy(s.site),buried:s.buried})),
      algae:this.algae.map(a=>a.regrow),
    }
  }
  restore(save:Save,day:number){
    this.day=save.day
    this.seed=save.seed
    this.serial=save.serial
    this.last=save.last && {...save.last}
    this.arrival=save.arrival
    this.loose.length=0
    for(const s of save.loose)this.drop(s.shell,s.site).buried=s.buried
    this.algae.forEach((a,i)=>a.regrow=save.algae[i])
    this.hermits.forEach((h,i)=>{
      const row=save.hermits[i]
      // Older saves included snail votes between the shrimp and fly IDs.
      const heard=row.heard.filter(id=>id<1e9 || id>=2e9)
      Object.assign(h,new Hermit(this.paths,i,row.site),row,{speech:h.speech,site:copy(row.site),heard})
      h.speech.clear()
      h.shore=30+19*i
      h.poll(this.seed,this.day)
    })
    this.snails.forEach((s,i)=>{
      const row=save.snails[i]
      if(row)s.spawn(row.shell,row.site,row.entry,row.hunger,row.meals)
      else s.shell=0
    })
    this.newDay(day)
  }

  private graze(s:Snail,dt:number){
    if(s.entry<1){s.emerge(dt);return}
    s.hunger=Math.min(100,s.hunger+.4*dt)
    s.grazing=Math.max(0,s.grazing-dt)
    // Riff knows there is a broadcast, but not which way to run yet.
    // Wait just underwater on a root so either direction remains possible.
    if(s.warned){s.walk(dt,.34);return}
    const alarm=this.hermits.some(h=>h.position.distanceToSquared(s.position)<.57)
    s.retreat=MathUtils.damp(s.retreat,alarm?1:0,alarm?7:1.6,dt)
    s.walk(dt,(Math.abs(s.position.x)<18?.31:.235)*(1-.62*s.retreat))
    if(s.wait)return
    // Alerted grazers use the same root to get back down to the sand.
    if(exits.includes(s.site.edge) && !s.walking && s.site.t<1){
      s.go(at(s.site.edge,1))
      s.wait=12
      return
    }
    // Graze en route on long trips, then resume the original journey.
    const hungry=s.hunger>50 && !alarm
    const patch=s.walking?(hungry?this.algae.find(a=>!a.regrow && a.position.distanceToSquared(s.position)<.14):undefined):
      this.algae[s.goal]
    if(patch && !patch.regrow && s.position.distanceTo(patch.position)<.5){
      patch.regrow=34+this.rng()*40
      s.meals++
      if(s.meals===1 && Math.abs(s.position.x)>=30)this.report('graze',s.shell)
      s.hunger=Math.max(0,s.hunger-48)
      s.wait=s.grazing=5.4
      if(!s.walking)s.goal=-1
      return
    }
    if(s.walking)return
    const p=s.position
    let best=Infinity
    this.algae.forEach((a,i)=>{
      const gap=p.distanceTo(a.position)
      if(a.regrow || gap<.27)return
      // Settle on one side and prefer the quieter end. A hungry snail
      // will risk stopping nearer the pipe. Avoid occupied destinations.
      const x=a.position.x
      const side=Math.abs(p.x)<5?(s.shell%2?1:-1):Math.sign(p.x)
      if(side*x<0)return
      const danger=this.hermits.some(h=>h.position.distanceToSquared(a.position)<14)
      const claimed=this.snails.some(n=>n!==s && n.alive && (n.goal===i || n.position.distanceToSquared(a.position)<.81))
      const exposed=Math.max(0,36-Math.abs(x))*(s.hunger>74?.22:.67)
      const cost=gap*.48+exposed+(danger?16:0)+(claimed?24:0)+this.rng()*3
      if(cost<best){best=cost;s.goal=i}
    })
    if(best<Infinity)s.go(this.algae[s.goal].site)
    else s.wait=2
  }

  private sees(h:Hermit,p:Vector3,radius:number,lift=0){
    if(h.position.distanceToSquared(p)>radius*radius)return false
    this.eye.copy(up).applyQuaternion(h.facing).multiplyScalar(.31).add(h.position)
    this.probe.copy(p).y+=lift
    return !this.sight.blocked(this.eye,this.probe)
  }

  private socialise(h:Hermit){
    if(h.social || h.speech.text || h.fitting || h.eating || h.target)return
    const {octa:o,game,shrimp}=this.lagoon,gus=o.gus,g=this.gandalf
    const shell=this.shell(h.shell)
    for(const other of this.hermits){
      if(other===h || other.fitting || !this.sees(h,other.position,2.9,.26))continue
      const theirs=this.shell(other.shell)
      const coveted=h.value(theirs)>h.value(shell)
      // A fleeting glimpse across a gathering spot can start a rivalry,
      // even if the wearer is already in a conversation.
      if(coveted)h.wants=other.shell
      if(h.taunt || other.taunt || other.social || other.speech.text || other.eating)continue
      if(coveted || other.value(shell)>other.value(theirs)){
        const [critic,wearer]=coveted?[h,other]:[other,h]
        critic.strut(wearer,true)
        this.report('rivalry',critic.index,wearer.index)
      }else h.strut(other,false)
      return
    }
    const ask=(p:Vector3,who:Opinion,lift=0)=>{
      const before=h.confidence
      if(h.heard.includes(who.id) || !this.sees(h,p,2.9,lift) || !h.ask(who,this.seed,this.day,shell))return false
      if((who.kind==='gus' || who.kind==='gandalf' || who.kind==='octa') && h.confidence!==before){
        this.report('critique',h.index,who.kind,h.confidence>before)
      }
      h.partner=p
      return true
    }
    if(!gus.motion && !gus.hunting && gus.site!=='mud' && ask(gus.position,{id:1,name:'Gus',kind:'gus',speech:gus.speech}))return
    if(!o.jar && !o.preview && o.act==='explore' &&
      ask(o.position,{id:2,name:'Octa',kind:'octa',speech:o.speech}))return
    if(!g.hunting && !g.leaf && g.challenge<0 && ask(g.position,{id:3,name:'Gandalf',kind:'gandalf',speech:g.speech}))return
    for(const [i,c] of game.pair.entries()){
      if(!c.dive && !c.hiding && ask(c.position,{id:4+i,name:c.name,kind:'agent',speech:c.speech}))return
    }
    for(const s of shrimp){
      if(s.alive && !s.hidden && !s.onMission && !s.shot && !s.alert &&
        ask(s.position,{id:1000+s.seed,name:s.name,kind:'shrimp',speech:s.speech}))return
    }
    for(const r of this.neighbours)if(!r.inside && ask(r.position,{id:12+r.index,name:r.name,kind:'neighbour',speech:r.speech}))return
    if(this.garden){
      const p=this.garden.pumpkin
      if(!p.inside && !p.sneaking && ask(p.position,{id:11,name:'Pumpkin',kind:'pumpkin',speech:p.speech}))return
      for(const c of this.garden.crickets){
        if(c.alive && !c.hidden && !c.chatter && ask(c.position,{id:c.key,name:c.name,kind:'cricket',speech:c.speech}))return
      }
    }
    for(const d of this.air?.members??[]){
      if(d.alive && d.perch && ask(d.position,{id:d.key,name:d.name,kind:'agent',speech:d.speech}))return
    }
    if(h.position.y>-.4)for(const f of gus.flies.flies){
      if(f.alive && !f.carried && ask(f.position,{id:2e9+f.id,name:'Fly',kind:'fly',speech:f.speech}))return
    }
  }

  private send(h:Hermit,job:Job,site:Station,id?:number){
    h.job=job
    h.target=id
    h.go(site)
  }

  private choose(h:Hermit){
    const shell=this.shell(h.shell),score=h.value(shell)
    const behind=h.lead>=0 && !matches(shell,h.lead)
    const urgency=(100-h.confidence)/100+(behind ? .4 : 0)
    const range=4.6+7*urgency
    let best=0,choice:Loose|Snail|undefined
    const consider=(item:Loose|Snail)=>{
      if(this.hermits.some(a=>a!==h && a.target===item.shell))return
      const snail=item instanceof Snail
      const wanted=item.shell===h.wants
      const hungry=snail && h.hunger>=63
      const candidate=this.shell(item.shell)
      const gain=h.value(candidate)-score
      const personal=matches(candidate,this.likes(h.key)) && !matches(shell,this.likes(h.key))
      const doubt=gain===0 && (personal && h.confidence<52 || h.confidence<35)
      if(!wanted && !hungry && gain<=0 && !doubt)return
      if(!this.sees(h,item.position,hungry?12:range,.18))return
      const value=(wanted?14:0)+(hungry?5:0)+Math.max(0,gain)*3+(personal || doubt?2:0)-.18*h.position.distanceTo(item.position)
      if(value>best){best=value;choice=item}
    }
    for(const item of this.loose){
      if(item.meal || this.lagoon.octa.tidy?.item===item)continue
      // A hermit has to walk right over a buried shell to discover it.
      if(item.buried && h.position.distanceToSquared(item.position)>.72**2)continue
      consider(item)
    }
    for(const snail of this.snails)if(snail.alive && snail.entry===1)consider(snail)
    if(!h.taunt && best<4 && h.hunger<70){
      const rival=this.hermits.find(r=>r!==h && !r.taunt && h.value(this.shell(r.shell))>score &&
        this.sees(h,r.position,range,.27))
      if(rival){
        h.wants=rival.shell
        if(h.position.distanceTo(rival.position)<1.2){h.wait=1.6;return}
        this.send(h,'rival',rival.site)
        return
      }
    }
    if(choice){
      const item:Loose|Snail=choice
      this.send(h,item instanceof Snail?'dine':'change',item.site,item.shell)
      return
    }
    if(h.walking)return
    if(h.bank || h.hunger>71 && !h.sand){
      const near=floor.slice().sort((a,b)=>Math.abs(this.paths.point(at(a,.5)).x-h.position.x)-
        Math.abs(this.paths.point(at(b,.5)).x-h.position.x))
      this.send(h,'parade',at(near[0],.15+.7*this.rng()))
      h.shore=82+this.rng()*92
    }else if(!h.shore && h.hunger<71){
      const near=beaches.slice().sort((a,b)=>Math.abs(this.paths.point(at(a,.5)).x-h.position.x)-
        Math.abs(this.paths.point(at(b,.5)).x-h.position.x))
      // When nobody has offered a tip, show off on a bank at the
      // base of the climbing routes, where more neighbours pass by.
      const side=h.position.x<0?0:1
      const meeting=banks[side]
      const bank=h.heard.length?near[0]:near.find(i=>i<=2)!
      const t=this.rng()
      this.send(h,'parade',near[0]===meeting.edge && (h.heard.length || t<.54)?
        at(meeting.edge,meeting.t+.096*(t-.5)):at(bank,.14+.72*t))
      h.shore=75
    }else{
      // Check different stretches of sand, never the hidden inventory.
      const side=h.position.x<0?0:1
      const edge=this.rng()<.36?margins[side]:choose(floor,this.rng)
      const t=this.rng()
      const garden=gardens.find(s=>s.edge===edge)
      this.send(h,urgency>.42?'search':'parade',at(edge,garden && t<.42?garden.t+.22*(t-.21):.08+t*.84))
    }
  }

  private fit(h:Hermit,item:Loose){
    // Back out, try the opening, then exchange ownership in one step.
    // A save during the animation still has both original shells.
    const old=h.shell
    h.shell=item.shell
    item.shell=old
    item.buried=undefined
    h.fitting=0
    h.changes++
    if(h.wants && h.value(this.shell(h.wants))<=h.value(this.shell(h.shell)))h.wants=undefined
    h.adjust(12+Math.max(0,h.value(this.shell(h.shell))-h.value(this.shell(old)))*8)
    h.speech.say(['Made for me.','Impeccable cut.','Oh, I win.','A classic.','Simply divine.'][h.index],{important:true})
    h.flourish=h.wait=2.6
    h.job='show'
    h.target=undefined
  }
  private seek(h:Hermit,dt:number){
    const item=this.loose.find(s=>s.shell===h.target)
    const snail=this.snails.find(s=>s.alive && s.shell===h.target)
    if(snail?.lifted)return
    const target=item??snail
    if(!target){h.target=undefined;h.stop();return}
    if(h.fitting && item){
      h.fitting+=dt
      if(h.fitting>=fitTime)this.fit(h,item)
      return
    }
    if(h.walking)return
    if(h.position.distanceTo(target.position)>.49){
      this.send(h,h.job,target.site,target.shell)
      return
    }
    if(snail){
      const shell=this.shell(snail.shell),wearing=this.shell(h.shell)
      const take=h.value(shell)>h.value(wearing) || h.wants===shell.id ||
        (h.value(shell)===h.value(wearing) && matches(shell,this.likes(h.key)))
      const dish=this.drop(snail.shell,snail.site)
      dish.meal={crab:h,from:snail.position.clone()}
      // A fitting gets its own entry when the shell actually changes hands.
      if(!take)this.report('lunch',h.index,snail.shell)
      snail.shell=0
      h.hunger=Math.max(0,h.hunger-59)
      h.meals++
      h.wait=h.eating=1.85
      h.speech.say(take?['Dinner AND a look!','A tasting and a fitting!']:['Lunch first.','Wrong colour. Good lunch.'])
      if(take)this.send(h,'change',snail.site,shell.id)
      else {h.target=undefined;h.job='parade'}
    }else{
      h.fitting=.001
      h.speech.say(item?.buried?['Buried treasure!','Vintage! Under sand!']:['My size?','Let’s see the lining.','Room for a claw?'])
    }
  }
  update(dt:number,day:number){
    this.newDay(day)
    if(!dt)return
    this.arrival-=dt
    if(this.arrival<=0)this.arrive()
    for(const p of this.algae)p.regrow=Math.max(0,p.regrow-dt)
    for(const s of this.loose)if(s.meal && !s.meal.crab.eating)s.meal=undefined
    for(const s of this.snails)if(s.alive&&!s.lifted)this.graze(s,dt)
    this.scan-=dt
    for(const h of this.hermits){
      if(h.lifted)continue
      const moving=h.walking
      h.tick(dt,this.shell(h.shell))
      if(h.target){
        if(!h.eating)this.seek(h,dt)
        continue
      }
      if(this.scan<=0)this.socialise(h)
      if(h.wait)continue
      if(moving && !h.walking){h.wait=h.bank?8+this.rng()*14:1+this.rng()*5;continue}
      h.think-=dt
      if(h.think>0 && h.walking)continue
      h.think=.36+h.confidence*.013
      this.choose(h)
    }
    if(this.scan<=0)this.scan=.48
  }
}
