import { MathUtils, Quaternion, Vector3 } from 'three'
import type { Reporter, Snapshot, Visitor } from '../save.ts'
import type { CrabPaths, Leg, Station } from './crabPaths.ts'
import type { Fashion } from './fashion.ts'
import type { Chameleon } from './chameleon.ts'
import type { Sight } from './sight.ts'
import { cricketCount, cricketName, farEnd, landEdges, patches, pumpkinDoor } from './patches.ts'
import { Speech } from './speech.ts'
import { randomSource } from './habitat.ts'

type Save=NonNullable<Snapshot['garden']>
type Mode=Save['mode']
export const pumpkinOffset=new Vector3(-.6,.34,-3.56)
const up=new Vector3(0,1,0)
const flip=new Quaternion().setFromAxisAngle(up,Math.PI)
const station=({edge,t}:Station)=>({edge,t})
const start=[0,1,2,4,5,6]
const actions:Record<Mode,string>={
  home:'At the pumpkin door',cross:'Inspecting the menu',dine:'Choosing a table',
  chew:'Making a show of lunch',return:'Full of greens',prowl:'On tiptoe',stalk:'Watching the coast',
  pounce:'Waiting for silence',retreat:'Slipping home',
}
const idle=[
  ['What if it’s the pipe?','Pipes don’t have teeth.'],
  ['Six of us. Count again.','You counted your echo.'],
  ['Vlad has a cage.','And a very small key.'],
  ['A rustle by the roots.','Put that in the notes.'],
  ['Do we trust the frog?','He eats witnesses.'],
  ['That spider eats lettuce.','I saw the whole salad.'],
]

class Walker {
  readonly position=new Vector3()
  readonly facing=new Quaternion()
  readonly speech=new Speech()
  readonly paths:CrabPaths
  readonly height:number
  site:Station
  goal:Station
  route:Leg[]=[]
  stride=0
  speed=0
  tucked=0
  eating=0
  hunger=20
  meals=0
  private sign=1
  private pose=new Quaternion()
  private normal=new Vector3()
  constructor(paths:CrabPaths,at:Station,height:number){
    this.paths=paths
    this.height=height
    this.site=station(at);this.goal=station(at)
    this.place(0)
  }
  get walking(){return this.route.length>0}
  go(at:Station){
    this.goal=station(at)
    const route=this.paths.route(this.site,this.goal)
    // Both animals grip the same ledges and bark as the spies, but never dive.
    if(route.some(leg=>!landEdges.includes(leg.edge)))throw Error('Wet route to a dry perch')
    this.route=route
  }
  place(dt:number){
    this.paths.point(this.site,this.position,this.pose)
    if(this.sign<0)this.pose.multiply(flip)
    this.position.addScaledVector(this.normal.copy(up).applyQuaternion(this.pose),this.height*(1-this.tucked*.5))
    if(dt)this.facing.rotateTowards(this.pose,dt*9)
    else this.facing.copy(this.pose)
  }
  step(dt:number,speed:number,hide:boolean){
    this.speech.update(dt)
    this.eating=Math.max(0,this.eating-dt)
    this.tucked=MathUtils.damp(this.tucked,hide?1:0,5,dt)
    this.speed=MathUtils.damp(this.speed,this.walking?speed:0,11,dt)
    let remaining=dt*this.speed
    while(remaining>0 && this.walking){
      const leg=this.route[0],edge=this.paths.edges[leg.edge]
      this.sign=leg.t>leg.from?1:-1
      const travel=Math.min(remaining,Math.abs(leg.t-leg.from)*edge.length)
      leg.from+=this.sign*travel/edge.length
      this.site.edge=leg.edge
      remaining-=travel
      this.stride+=travel
      if(Math.abs(leg.t-leg.from)<1e-7){
        this.site.t=leg.t
        this.route.shift()
      }else this.site.t=leg.from
    }
    this.place(dt)
  }
  eat(amount:number){
    this.meals++
    this.hunger=Math.max(0,this.hunger-amount)
    this.eating=3.5
  }
}

export class Cricket extends Walker {
  index:number
  id:number
  plant:number
  alertness=24
  returnDay=0
  wait=0
  chatter=0
  chirp=0
  nextSong=0
  hidden=true
  constructor(paths:CrabPaths,index:number,id=index+1){
    super(paths,patches[start[index]],.073)
    this.index=index;this.id=id;this.plant=start[index]
    this.nextSong=1.5+index*1.7
  }
  get name(){return cricketName(this.id)}
  get key(){return 2.4e9+this.id%1e8}
  get alive(){return !this.returnDay}
  get status(){
    if(!this.alive)return 'Missing'
    if(this.hidden)return 'Under a leaf'
    if(this.walking)return this.alertness>55?'Seeking company':'On the move'
    return this.eating?'Nibbling greens':this.chatter?'Comparing notes':this.chirp?'Chirping':'Keeping watch'
  }
  tap(){
    if(this.hidden)this.speech.say('Shhh. I’m undercover.',{important:true})
    else this.speech.say(this.alertness>55?'You saw something?':'Got a lead?',{important:true})
  }
  snapshot(){
    const {id,plant,alertness,returnDay,hunger,meals}=this
    return {id,site:station(this.site),plant,alertness,returnDay,hunger,meals}
  }
}

export class Pumpkin extends Walker {
  mode:Mode='home'
  porch=1
  time=0
  budget=0
  tour=0
  alibi=0
  night=-1
  hunts=0
  tries=0
  bluff=0
  glance=0
  choice=0
  target=-1
  witness=''
  visitor?:Visitor
  private direction=new Quaternion()
  constructor(paths:CrabPaths){
    super(paths,pumpkinDoor,.157)
    this.position.add(pumpkinOffset)
  }
  walkPorch(dt:number,pace:number,hide:boolean){
    const before=this.porch
    this.porch=MathUtils.clamp(before+(this.inside?1:-1)*dt*.51,0,1)
    this.step(dt,before || this.porch?0:pace,hide)
    this.position.addScaledVector(pumpkinOffset,this.porch)
    if(before!==this.porch){
      const distance=Math.abs(before-this.porch)*pumpkinOffset.length()
      this.speed=distance/dt
      this.stride+=distance
      const angle=Math.atan2(-pumpkinOffset.z,pumpkinOffset.x)
      this.direction.setFromAxisAngle(up,this.inside?angle:angle-Math.PI)
      this.facing.copy(this.direction)
    }
  }
  get inside(){return this.mode==='home'}
  get sneaking(){return ['prowl','stalk','pounce','retreat'].includes(this.mode)}
  get status(){return this.bluff?'Checking the produce':actions[this.mode]}
  tap(){this.speech.say(this.sneaking?['Sleepwalking.','Late salad run.','Checking the kale.']:['Strictly vegetarian.','Ask anyone. Greens.','Eight legs. One salad.'],{important:true})}
}

type Neighbour={name:string,position:Vector3,speech:Speech}
export class NightGarden {
  report:Reporter=()=>{}
  readonly pumpkin:Pumpkin
  readonly crickets:Cricket[]
  readonly plots:Vector3[]
  readonly bites=patches.map(()=>0)
  private fashion:Fashion
  private sight:Sight
  private gandalf:Chameleon
  private random:()=>number
  private serial=cricketCount
  private nextLook=0
  private rustleNight=-1
  private gossip=6
  private story=0
  private lastCall=0
  private eye=new Vector3()
  private audience:Neighbour[]=[]
  missing?:Save['missing']
  night=false
  day:number
  time=0
  constructor(fashion:Fashion,gandalf:Chameleon,sight:Sight,day:number,random=Math.random){
    this.fashion=fashion
    this.sight=sight
    this.gandalf=gandalf
    this.day=day
    this.random=random
    this.pumpkin=new Pumpkin(fashion.paths)
    this.plots=patches.map(p=>fashion.paths.point(p))
    this.crickets=start.map((_,i)=>new Cricket(fashion.paths,i))
    for(const c of this.crickets){
      c.hunger=28+random()*34
      c.wait=3+random()*9
      c.tucked=1
      c.place(0)
    }
  }
  snapshot():Save{
    const {mode,site,goal,tour,alibi,night,hunts,hunger,meals,time,budget,tries,choice,witness,target}=this.pumpkin
    return {serial:this.serial,mode,site:station(site),goal:station(goal),tour,alibi,night,hunts,hunger,meals,
      time,budget,tries,choice,witness,target,missing:this.missing && {...this.missing},
      crickets:this.crickets.map(c=>c.snapshot())}
  }
  restore(save:Save){
    const {serial,crickets,missing,site,goal,...stats}=save
    this.serial=serial;this.missing=missing && {...missing}
    const p=this.pumpkin
    Object.assign(p,stats,{site:station(site)})
    p.porch=p.inside?1:0
    p.go(goal);p.place(0)
    p.position.addScaledVector(pumpkinOffset,p.porch)
    if(p.mode==='chew')p.eating=Math.max(0,3.5-p.time)
    for(const [i,c] of this.crickets.entries()){
      const row=crickets[i]
      Object.assign(c,row,{site:station(row.site)})
      if(c.site.edge!==patches[c.plant].edge || Math.abs(c.site.t-patches[c.plant].t)>.058)c.go(this.seat(c))
      c.place(0)
    }
  }
  resume(a:Cricket|Pumpkin){
    if(a instanceof Cricket){
      a.hidden=false
      this.travel(a)
      return
    }
    a.bluff=0
    if(this.night && a.budget>0)this.hideAgain()
    else if(!this.night && a.tour===this.day && a.alibi!==this.day)this.lunch()
    else this.change('return',pumpkinDoor)
  }
  private seat(c:Cricket){
    const plot=patches[c.plant]
    const offset=(c.index-2.5)*.23/this.fashion.paths.edges[plot.edge].length
    return {edge:plot.edge,t:MathUtils.clamp(plot.t+offset,.015,.985)}
  }
  private change(mode:Mode,goal?:Station){
    const p=this.pumpkin
    p.mode=mode;p.time=0
    p.go(goal??p.site)
    if(mode!=='stalk' && mode!=='pounce')p.target=-1
  }
  // Collect candidates only on a decision tick. A witness still needs an
  // unbroken ray to the meal or to the cricket, even across the waterline.
  private neighbours(){
    const f=this.fashion,{octa:o,game,shrimp}=f.lagoon,g=this.gandalf
    const a=this.audience
    a.length=0
    if(o.gus.site!=='mud')a.push({name:'Gus',position:o.gus.position,speech:o.gus.speech})
    if(o.act!=='sleep' && o.act!=='dig' && o.act!=='hide')a.push({name:'Octa',position:o.position,speech:o.speech})
    if(!g.leaf)a.push({name:'Gandalf',position:g.position,speech:g.speech})
    for(const child of f.neighbours)if(!child.inside)a.push(child)
    for(const c of game.pair)a.push(c)
    for(const h of f.hermits)a.push(h)
    for(const s of shrimp)if(s.alive)a.push(s)
    for(const d of f.air?.members??[])if(d.alive)a.push(d)
    for(const c of this.crickets)if(c.alive && !c.hidden)a.push(c)
    return a
  }
  private visitor(who:Neighbour):Visitor|undefined{
    if(who instanceof Cricket)return {cricket:who.id}
    const shrimp=this.fashion.lagoon.shrimp.find(s=>s===who)
    if(shrimp)return {shrimp:shrimp.seed}
    const wing=this.fashion.air?.members.find(d=>d===who)
    if(wing)return {dragonfly:wing.seed}
  }
  private sees(a:Vector3,b:Vector3,range:number){
    return a.distanceToSquared(b)<range**2 && !this.sight.blocked(a,b)
  }
  private alone(c:Cricket){
    const p=this.pumpkin
    if(!c.alive || c.hidden)return false
    for(const other of this.neighbours()){
      if(other===c)continue
      if(other instanceof Cricket && other.position.distanceToSquared(c.position)<5**2)return false
      const reach=other.name==='Gandalf'?13:8
      this.eye.copy(other.position).y+=.095
      if(this.sees(this.eye,c.position,reach) || this.sees(this.eye,p.position,reach))return false
    }
    for(const fly of this.fashion.lagoon.octa.gus.flies.flies){
      if(fly.alive && !fly.carried && (this.sees(fly.position,c.position,2.4) || this.sees(fly.position,p.position,2.4)))return false
    }
    for(const s of this.fashion.snails){
      if(s.alive && (this.sees(s.position,c.position,2) || this.sees(s.position,p.position,2)))return false
    }
    return true
  }
  private lunch(){
    const p=this.pumpkin
    const quality=randomSource(this.fashion.seed+this.day*1331)
    const audience=this.neighbours()
    let best=-Infinity
    // Score greens only after reaching the far end. Prefer lush, ungrazed
    // plants with a nearby audience. A distant observer might wander off.
    for(let i=0;i<7;i++){
      const plot=this.eye.copy(this.plots[i])
      plot.y+=.19
      const score=quality()-.012*this.bites[i]+(audience.some(a=>this.sees(a.position,plot,6))?.62:0)
      if(score>best){p.choice=i;best=score}
    }
    this.change('dine',patches[p.choice])
    p.speech.say(patches[p.choice].name+'. Exquisite.')
  }

  private demonstrate(){
    const p=this.pumpkin
    const witness=this.neighbours().find(a=>this.sees(a.position,p.position,6.2))
    if(!witness){
      // The rustling leaves draw an unassigned dragonfly over to watch.
      if(p.time>4)this.fashion.air?.invite(p.position)
      if(p.time>24)this.lunch()
      return
    }
    p.eat(48)
    p.alibi=this.day
    p.witness=witness.name
    // Capture the identity now, before this visitor's slot can be reused.
    p.visitor=this.visitor(witness)
    this.bites[p.choice]=66
    this.change('chew')
    p.speech.say(['Only greens. Always.','See? A vegetarian.','Salad. As usual.'][this.day%3],{important:true,duration:2.35})
    if(!witness.speech.text)witness.speech.say(witness.name==='Gus'?'Very convincing.':witness.name==='Gandalf'?'I saw no one.':'Another salad?',{delay:1.12,tone:'reply',important:true})
  }
  private back(){
    const p=this.pumpkin
    if(p.mode==='retreat' || p.mode==='return')return
    this.change(p.sneaking?'retreat':'return',pumpkinDoor)
  }
  private hideAgain(){
    const p=this.pumpkin
    if(p.tries>=3 || !p.budget){this.back();return}
    const i=Math.floor(this.random()*10)
    this.change('prowl',patches[i])
  }
  private take(c:Cricket){
    const p=this.pumpkin
    this.missing={day:this.day,id:c.id,plant:c.plant}
    c.returnDay=this.day+2
    c.chirp=0;c.speech.clear()
    for(const other of this.crickets){
      if(!other.alive)continue
      other.alertness=91+9*this.random()
      other.wait=Math.min(other.wait,1)
    }
    p.hunts++
    p.eat(72)
    p.eating=0
    this.story=0
    this.gossip=1.4
    this.back()
    p.speech.say(['Must have been the wind.','Quiet night.','That leaf was crunchy.'],{tone:'quiet',important:true,delay:.45})
  }
  private pretend(c:Cricket){
    const p=this.pumpkin
    if(p.bluff || !c.alive || c.hidden)return
    this.report('rustle',c.id)
    this.rustleNight=p.night
    p.speed=0
    p.bluff=2.8
    p.speech.say(['Just checking the produce…','Looks a little wilted.','Nice leaf. Very leafy.'][(this.day+p.tries)%3],
      {important:true,duration:2.2})
    c.alertness=Math.min(100,c.alertness+9)
    c.wait=Math.min(c.wait,3)
    if(!c.speech.text)c.speech.say(['Did that leaf move?','That fern has feet.','You heard that, right?'],{delay:1.18,tone:'reply'})
    this.gossip=Math.min(5,this.gossip)
  }
  private hunt(){
    const p=this.pumpkin
    if(p.mode==='prowl'){
      const candidate=this.crickets.find(c=>c.alive && !c.hidden && !c.walking &&
        this.sees(p.position,c.position,5.8) && this.alone(c))
      if(candidate){
        p.tries++
        p.target=candidate.index
        this.change('stalk',candidate.site)
      }else if(!p.walking && p.time>3){
        // Even on a busy night, a guarded patch can foil the first approach.
        const watched=this.rustleNight!==p.night && this.crickets.find(c=>c.alive && !c.hidden &&
          this.sees(p.position,c.position,3.8) && !this.alone(c))
        if(watched)this.pretend(watched)
        this.hideAgain()
      }
      return
    }
    const c=this.crickets[p.target]
    const witnessed=c && !this.alone(c)
    if(!c || c.walking || witnessed || this.sight.blocked(p.position,c.position)){
      if(witnessed)this.pretend(c)
      this.hideAgain()
      return
    }
    const gap=p.position.distanceTo(c.position)
    if(p.mode==='stalk' && gap<.37)this.change('pounce')
    // No delayed hit. Recheck cover and actual proximity on the last tick.
    if(p.mode==='pounce' && p.time>=1.1){
      if(gap<.39)this.take(c)
      else this.hideAgain()
    }
  }
  private spider(dt:number,hour:number){
    const p=this.pumpkin
    // Midnight does not split an outing. An absence spanning daylight does.
    const nightId=hour<4.5?this.day-1:this.day
    p.time+=dt
    p.glance=Math.max(0,p.glance-dt)
    p.hunger=Math.min(100,p.hunger+dt*.073)
    const hunting=p.sneaking && p.mode!=='retreat'
    if(hunting){
      p.budget=Math.max(0,p.budget-dt)
      if(!this.night || p.night!==nightId || !p.budget)this.back()
    }else if(this.night && !p.inside && !p.sneaking && p.mode!=='chew')this.back()
    const pace=p.mode==='stalk'?1.09:p.mode==='prowl'?1.32:p.mode==='retreat'?2.36:2.03
    p.bluff=this.night?Math.max(0,p.bluff-dt):0
    const wait=p.bluff>0 || p.mode==='retreat' && p.time<1.3
    p.walkPorch(dt,wait?0:pace*(.94+.15*Math.sin(this.time*7)),p.sneaking)
    if(p.inside){
      if(this.night && p.night<nightId && p.time>2){
        p.night=nightId
        p.tries=0
        p.budget=125+this.random()*34
        this.change('prowl',patches[Math.floor(this.random()*5)])
      }else if(hour>=7 && hour<16 && p.tour<this.day && p.alibi<this.day && p.time>=4){
        p.tour=this.day
        p.witness=''
        this.change('cross',farEnd)
        p.speech.say(['Off to the market.','Where’s the freshest leaf?','Lunch needs an audience.'],{important:true})
      }
    }else if(p.mode==='cross' && !p.walking)this.lunch()
    else if(p.mode==='chew' && p.time>5)this.back()
    else if((p.mode==='return' || p.mode==='retreat') && !p.walking)this.change('home')
    this.nextLook-=dt
    if(this.nextLook>0 || p.bluff)return
    this.nextLook=p.mode==='pounce'?.06:.28
    if(p.mode==='dine' && !p.walking)this.demonstrate()
    if(p.mode==='prowl' || p.mode==='stalk' || p.mode==='pounce')this.hunt()
  }

  private travel(c:Cricket){
    const company=this.crickets.filter(a=>a!==c && a.alive)
    const social=this.random()<.45+.0054*c.alertness
    if(social && company.length){
      const sorted=company.sort((a,b)=>a.position.distanceToSquared(c.position)-b.position.distanceToSquared(c.position))
      const friend=sorted[this.random()<.7?0:Math.floor(this.random()*sorted.length)]
      c.plant=friend.plant
    }else{
      const limit=this.random()<.21?patches.length:7
      c.plant=Math.floor(this.random()*limit)
    }
    c.go(this.seat(c))
    c.wait=10+this.random()*18
  }
  private grazer(c:Cricket,dt:number){
    if(!c.alive){
      if(this.day<c.returnDay)return
      while(this.crickets.some(a=>a.name===cricketName(this.serial+1)))this.serial++
      const newcomer=new Cricket(this.fashion.paths,c.index,++this.serial)
      Object.assign(c,newcomer,{speech:c.speech})
      c.alertness=17
      c.wait=6
      this.report('newcomer',c.id)
      c.speech.say(['Why is everyone whispering?','Is the choir always this small?','Where do I sign in?'],{important:true})
    }
    c.hunger=Math.min(100,c.hunger+dt*(this.night?.44:.097))
    c.alertness=Math.max(8,c.alertness-dt*.056)
    c.chatter=Math.max(0,c.chatter-dt)
    c.chirp=Math.max(0,c.chirp-dt)
    c.step(dt,(this.night?1.18:2.2)+.26*Math.sin(11*this.time+c.index),c.hidden)
    if(!this.night){
      c.chirp=0
      if(!c.walking)c.hidden=true
      return
    }
    c.hidden=false
    if(c.walking)return
    c.wait-=dt
    c.nextSong-=dt
    if(c.chatter || c.eating)return
    if(c.hunger>52){
      c.eat(41)
      this.bites[c.plant]=31
      c.wait=Math.max(c.wait,4)
    }else if(c.wait<=0)this.travel(c)
    else if(c.nextSong<=0 && this.lastCall<=0){
      c.chirp=.48
      c.nextSong=6+this.random()*11
      this.lastCall=1.1+this.random()*1.75
    }
  }

  private whispers(){
    const a=this.neighbours(),m=this.missing
    const open=this.crickets.filter(c=>c.alive && !c.walking && !c.hidden && !c.speech.text && !c.eating)
    if(!open.length)return
    const first=open[Math.floor(this.random()*open.length)]
    const second=open.find(c=>c!==first && this.sees(first.position,c.position,3.7))
    const source=a.find(r=>!(r instanceof Cricket) && !r.speech.text && this.sees(first.position,r.position,3.1))
    const name=m?cricketName(m.id):''
    const fresh=m && this.day<=m.day+2
    if(source && (!second || this.random()<.36)){
      if(fresh)this.report('interview',first.id,this.visitor(source)??source.name)
      first.speech.say(fresh?['Seen '+name+'?',name+' ring a bell?','When did you last see '+name+'?']:
        ['Any leads?','Hear anything last night?','Any unusual rustling?'],{duration:2})
      const reply=source.name===this.pumpkin.witness?'I saw Pumpkin eat greens.':
        source.name==='Gus'?'I heard nothing.':source.name==='Gandalf'?'I wasn’t here.':
        source.name==='Octa'?'Check under the car.':source.name==='Vlad' || source.name==='Carmilla'?'Classified.':'Try the next branch.'
      source.speech.say(reply,{delay:1,tone:'reply'})
    }else if(second){
      const lines=fresh?[
        [name+' is missing!','Stay together.'],
        ['Last seen near '+patches[m.plant].name.toLowerCase()+'.','Look for crumbs.'],
        ['What about Pumpkin?',this.pumpkin.witness?'A known vegetarian!':'She only eats greens.'],
        ['Who took '+name+'?','The frog has no alibi.'],
        ['Check the bite marks.','Those are ours.'],
        ['Count the voices again.','Still one short.'],
        ['The moss knows.','The moss won’t talk.'],
        ['One less voice tonight.','I miss '+name+'.'],
      ]:idle
      const [line,reply]=lines[this.story++%lines.length]
      first.speech.say(line,{duration:2.18,important:!!fresh && this.story===1})
      second.speech.say(reply,{delay:1.05,tone:'reply',duration:2})
      second.wait=second.chatter=3.3
    }else return
    first.chatter=first.wait=3.3
    this.gossip=10+this.random()*11
  }

  update(dt:number,day:number,hour:number){
    if(!dt)return
    this.day=day
    this.night=hour>=19.5 || hour<4.5
    this.time+=dt
    this.lastCall-=dt
    for(let i=0;i<this.bites.length;i++)this.bites[i]=Math.max(0,this.bites[i]-dt)
    for(const c of this.crickets)this.grazer(c,dt)
    this.spider(dt,hour)
    if(this.night){
      this.gossip-=dt
      if(this.gossip<=0){this.gossip=1.5;this.whispers()}
    }
  }
}
