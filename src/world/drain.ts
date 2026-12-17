import { MathUtils, Quaternion, Vector3 } from 'three'
import type { EventFact, Snapshot } from '../save.ts'
import type { Fashion } from './fashion.ts'
import type { Chameleon } from './chameleon.ts'
import type { Journal } from './journal.ts'
import type { CrabPaths, Station } from './crabPaths.ts'
import { exits, ground } from './fashionData.ts'
import { Walker } from './tideline.ts'
import { cricketName, patches } from './patches.ts'
import { Speech, type Line } from './speech.ts'
import { at, box, crumbs, names, objects, parts, radio, sewer, trees, type Game } from './drainData.ts'
import { TurtleRoutes, launch, stroke, type Voyage } from './turtleRoutes.ts'
import { Broadcast } from './broadcast.ts'
import type { FishSchool } from './fish.ts'

export type Save=NonNullable<Snapshot['drain']>
type Beat=Save['crew'][number]['beat']
export type Sound='signal'|'static'|'alarm'|'tick'|'splash'
const clamp=(x:number)=>MathUtils.clamp(x,0,100)
const same=(a:Station,b:Station)=>a.edge===b.edge && Math.abs(a.t-b.t)<.001
const up=new Vector3(0,1,0)
export const nest=(i:number)=>at(sewer.edge,sewer.t-(i%2)*.044)
export const porch=(paths:CrabPaths)=>paths.point(box).add(new Vector3(-1.78,.29,-7.08))
export const arch=(paths:CrabPaths)=>paths.point(sewer).add(new Vector3(-.69,.08,.94))

export class Neighbour extends Walker {
  readonly speech=new Speech()
  readonly name:string
  readonly index:number
  goal:Station
  beat:Beat='idle'
  age=0
  meter=56
  today=0
  total=0
  inside=0
  roll=0
  gesture=0
  normal=new Vector3()
  private bed:Vector3
  private water:TurtleRoutes
  private voyage?:Voyage
  paddle=0
  tucked=0
  get cruising(){return !!this.voyage?.underway}
  get walking(){return !!this.voyage || super.walking}
  private pillow=new Quaternion()
  constructor(paths:CrabPaths,i:number,place:Station,water:TurtleRoutes){
    super(paths,place,[.16,-.12,.1,-.19,0][i])
    this.water=water
    this.pillow.setFromAxisAngle(up,i===4?-.9:i%2?-1:-2.14)
    this.index=i
    this.name=names[i]
    this.goal={...place}
    this.bed=i===4?porch(paths).add(new Vector3(.09,.134,-.835)):
      arch(paths).add(new Vector3(i%2?-.54:.54,i<2?.16:.42,i<2?.57:-.12))
    this.locate(0)
  }
  count(){this.total++;this.today++}
  say(line:Line,important=false,delay=0){
    this.speech.say(line,{duration:2.25,important,delay,tone:delay?'reply':'plain'})
  }
  move(beat:Beat,goal=this.site,wait=0,via?:Vector3){
    this.beat=beat
    this.age=0
    this.wait=wait
    const here=this.cruising?this.position:undefined
    if(here && goal===this.site)goal=this.water.nearestPoint(here).site
    this.goal=at(goal.edge,goal.t)
    this.stop()
    this.voyage=undefined
    const crossing=['scout','salvage','repair','chat','help','home','listen','button'].includes(beat)
    if(this.index<4 && (here || via || crossing && Math.abs(this.paths.point(goal).x-this.position.x)>8)){
      this.voyage=this.water.cruise(this.site,goal,this.index,here,via)
    }
    if(!this.cruising)this.walkTo(this.voyage?.start??this.goal)
  }
  private walkTo(goal:Station){
    if(!same(this.site,goal))this.go(goal,ground.includes(this.site.edge) && ground.includes(goal.edge))
  }
  get resting(){return !this.walking && !this.wait}
  get swimming(){return this.position.y<-.1 && this.index!==4}
  locate(dt:number){
    this.pose(dt)
    const y=this.position.y,mouse=this.index===4
    this.normal.copy(up).applyQuaternion(this.facing)
    if(!mouse && exits.includes(this.site.edge))launch(this.site,this.position,this.time)
    else this.position.addScaledVector(this.normal,mouse?.17:.15)
    if(!mouse && !exits.includes(this.site.edge) && y<-.5){
      const ease=MathUtils.smoothstep(-y,.5,2)
      this.position.y+=ease*(.32+.1*Math.sin(this.time*2.1))
      this.position.z+=.32*ease
    }
    if(this.inside){
      this.position.lerp(this.bed,this.inside)
      this.facing.slerp(this.pillow,this.inside)
    }
  }
  step(dt:number,pace:number){
    this.speech.update(dt)
    this.gesture=Math.max(0,this.gesture-dt)
    this.roll=Math.max(0,this.roll-dt*4)
    this.age+=dt
    this.hunger=clamp(this.hunger+dt*.14)
    if(this.index<4 && this.hunger>=65 && this.beat!=='climb' && this.beat!=='fall' && this.beat!=='back'){
      this.hunger-=47
      this.gesture=1
    }
    const behind=this.beat==='sleep'?1:0
    this.tucked=MathUtils.clamp(this.tucked+dt*(behind && this.inside>.64?.96:-1.74),0,1)
    const before=this.inside
    this.inside=MathUtils.clamp(this.inside+dt*(behind?1:-1)*(this.index===4?.119:.79),0,1)
    if(this.swimming)this.paddle+=dt*(this.cruising?6.4:5.1)
    const trip=this.voyage
    if(trip?.underway){
      this.time+=dt
      const distance=stroke(this.position,this.facing,trip.course,this.paddle,Math.max(2.24,pace),dt)
      this.speed=dt?distance/dt:0
      this.stride+=distance
      if(!trip.course.length){
        this.site={...trip.end}
        this.voyage=undefined
        this.walkTo(this.goal)
      }
      return
    }
    this.walk(dt,this.inside?0:pace)
    this.locate(dt)
    if(trip && !this.inside && !this.wait && !super.walking)trip.underway=true
    if(dt && before!==this.inside){
      const distance=Math.abs(before-this.inside)*(this.index===4?8.1:1.32)
      this.stride+=distance
      this.speed=distance/dt
      if(this.index===4){
        this.pillow.setFromAxisAngle(up,behind?1.81:-1.33)
        this.facing.copy(this.pillow)
      }
    }else if(this.index===4 && this.inside===1)this.pillow.rotateTowards(this.normalTurn,dt*3)
  }
  private normalTurn=new Quaternion().setFromAxisAngle(up,-1.24)
  private restoreSwim(row:Save['crew'][number]){
    if(this.index===4 || !row.sea)return
    const position=new Vector3(...row.sea)
    const trip=this.water.cruise(this.site,this.goal,this.index,position)
    if(!trip)return
    this.stop()
    this.voyage=trip
    this.position.copy(position)
  }
  save(){
    const {site,goal,beat,wait,age,meter,hunger,today,total}=this
    const sea=this.cruising?[this.position.x,this.position.y,this.position.z] as [number,number,number]:undefined
    return {site:{...site},goal:{...goal},beat,wait,age,meter,hunger,today,total,sea,inside:this.inside}
  }
  load(row:Save['crew'][number]){
    const {beat,goal,wait,age,inside,sea,...values}=row
    Object.assign(this,values,{site:{...row.site}})
    this.move(beat,goal,wait)
    this.age=age
    this.inside=inside??(beat==='sleep'?1:0)
    this.tucked=beat==='sleep'?this.inside:0
    this.roll=beat==='back'?Math.PI:0
    this.locate(0)
    this.restoreSwim(row)
  }
}

export type Role='fish'|'turtle'|'mouse'|'frog'|'octopus'|'climber'|'spy'|'hermit'|'snail'|'shrimp'|'spider'|'cricket'|'dragonfly'|'mantis'
export type Player={id:number,name:string,role:Role,position:Vector3,speech?:Speech,site?:Station,height:number,body:object}

// Stable identities travel with recruits and replacement crickets. A new
// arrival never inherits a departed resident's place on the podium.
export class Drain {
  readonly crew:Neighbour[]
  readonly paths:CrabPaths
  readonly fashion:Fashion
  readonly gandalf:Chameleon
  readonly book:Journal
  school?:FishSchool
  theatre?:import('./theatre.ts').Theatre
  private raceFacing=new Quaternion()
  derby?:import('./derby.ts').Derby
  readonly radio:Broadcast
  readonly water:TurtleRoutes
  readonly random:()=>number
  sound:(cue:Sound,p:Vector3)=>void=()=>{}
  report:(...fact:EventFact)=>void=()=>{}
  onLetoFlip?:()=>void
  time=0
  day:number
  night=-1
  peg?:Station
  aware=false
  recovered=false
  heights=[0,0,0,0]
  tree=3
  private previousHeight=0
  part=2
  attempts=0
  cargo=false
  errand=-1
  rumour:Save['rumour']={line:'',age:0,quiet:0,heard:[],best:0,longest:0,serial:0}
  private chatter=3
  private dad=0
  private caseId=0
  private score=0
  private plunge=new Vector3()
  private landing=new Vector3()
  private wet=false
  private helpScan=0
  constructor(f:Fashion,g:Chameleon,book:Journal,day:number,random=Math.random){
    this.fashion=f;this.gandalf=g;this.paths=f.paths;this.book=book
    this.day=day;this.random=random
    this.water=new TurtleRoutes(f.paths,f.lagoon.nav.space)
    this.crew=[at(25,.08),at(25,.47),at(25,.81),at(2,.3),box].map((site,i)=>new Neighbour(f.paths,i,site,this.water))
    this.mouse.move('sleep')
    this.mouse.inside=1
    this.mouse.locate(0)
    f.neighbours=this.crew
    this.radio=new Broadcast(this)
    this.caseId=f.garden?.missing?.id??0
    this.score=this.deliveries
  }
  get milo(){return this.crew[0]}
  get ditto(){return this.crew[1]}
  get leto(){return this.crew[2]}
  get riff(){return this.crew[3]}
  get mouse(){return this.crew[4]}
  get deliveries(){const [a,b]=this.fashion.lagoon.game.pair;return a.captures+b.captures}
  cast(includeFish=false):Player[]{
    const f=this.fashion,o=f.lagoon.octa,n=f.garden!
    const list:Player[]=[]
    function add(body:{position:Vector3,speech?:Speech,site?:Station|string},role:Role,id:number,name:string,height:number){
      list.push({body,position:body.position,speech:body.speech,site:typeof body.site==='object'?body.site:undefined,role,id,name,height})
    }
    this.crew.forEach((r,i)=>add(r,i<4?'turtle':'mouse',i+1,r.name,.4))
    add(o.gus,'frog',6,'Gus',.57)
    add(o,'octopus',7,'Octa',1.05)
    add(this.gandalf,'climber',8,'Gandalf',.6)
    add(n.pumpkin,'spider',9,'Pumpkin',.3)
    for(const a of this.theatre?.pair??[])add(a,'mantis',17+a.id,a.name,.47)
    f.lagoon.game.pair.forEach((c,i)=>add(c,'spy',10+i,c.name,.32))
    f.hermits.forEach((h,i)=>add(h,'hermit',12+i,h.name,.5))
    for(const c of n.crickets)if(c.alive)add(c,'cricket',100+c.id,c.name,.18)
    for(const s of f.lagoon.shrimp)if(s.alive)add(s,'shrimp',1.1e9+s.seed,s.name,.16)
    for(const d of f.air?.members??[])if(d.alive)add(d,'dragonfly',2.2e9+d.seed,d.name,.15)
    for(const s of f.snails)if(s.alive)add(s,'snail',3.3e9+s.shell,'Snail '+s.shell,.42)
    if(includeFish && this.school?.drill){
      for(const horse of this.derby?.racers??[])add(horse,'fish',58+horse.id,horse.name,.67)
      for(const fish of this.school.fish)add(fish,'fish',30+fish.type.index,fish.type.name,fish.radius+.08)
    }
    return list
  }
  snapshot():Save{
    const {day,night,peg,aware,tree,part,attempts,cargo,errand,rumour}=this
    return {day,night,peg,aware,tree,part,attempts,cargo,errand,recovered:this.recovered,heights:[...this.heights],crew:this.crew.map(r=>r.save()),
      rumour:{...rumour,heard:[...rumour.heard]},radio:this.radio.snapshot()}
  }
  restore(s:Save){
    const {crew,radio:air,...state}=s
    Object.assign(this,state)
    crew.forEach((r,i)=>this.crew[i].load(r))
    if(this.milo.beat==='fall')this.beginFall()
    this.previousHeight=this.heights[this.tree]
    this.radio.restore(air)
  }
  private pick(n:number){return Math.floor(this.random()*n)}
  afterAlarm(searching:boolean){
    if(searching && this.peg)this.mouse.move('search',this.peg)
    else this.mouse.move('home',box)
  }
  private splint(dt:number,dark:boolean,hour:number){
    const m=this.mouse,night=hour<4.5?this.day-1:this.day
    m.step(dt,(this.peg?.52:.83)*(.82+.28*Math.sin(m.time*6)))
    m.meter=this.aware?clamp(22+9*Math.cos(m.time*.38)):92
    if(m.beat==='sleep'){
      if(dark && this.night<night){
        this.night=night;this.recovered=false
        this.report(this.peg?'search':'crumbs')
        m.say(this.peg?'Port, starboard… port?':'Breakfast. Or was it supper?')
        m.move(this.peg?'search':'food',crumbs[this.pick(crumbs.length)],2)
      }
      return
    }
    if(m.beat==='home' && m.resting){
      m.move('sleep')
      if(this.peg){this.aware=true;m.say('Hang on. I came with four.',true,2.5)}
      else m.say('All four accounted for.',false,2)
      return
    }
    if(!dark && m.beat!=='home'){m.move('home',box);return}
    if(!m.resting)return
    if(m.beat==='search'){
      if(this.peg && !same(m.site,this.peg)){
        m.say(['I know I left it somewhere.','Where be me port paw?','Follow the three footprints…'])
        m.move('search',this.peg,5)
      }else{
        this.peg=undefined;this.aware=false;this.recovered=true;m.count()
        this.report('found')
        m.say(['There you arrr, Lefty!','All legs on deck!','Ye’ve been ashore long enough.'],true)
        m.move('food',crumbs[this.pick(crumbs.length)],4)
      }
    }else if(m.beat==='food'){
      m.hunger=5;m.gesture=2
      m.say(['One for the road…','Aye, buried breakfast!','A crumb for the crew.'])
      if(!this.recovered){
        this.peg={...m.site}
        this.report('lost')
      }
      m.move('home',box,3)
    }
  }
  private beginFall(){
    const m=this.milo
    this.plunge.copy(m.position)
    this.wet=this.random()<.53
    const stop=this.wet?at(13+this.tree,.39):this.paths.station(this.tree)
    this.paths.point(stop,this.landing)
    if(this.wet)launch(stop,this.landing)
    else this.landing.y+=.16
    m.move('fall')
    m.goal=stop
  }
  flip(by:string){
    if(this.milo.beat!=='back')return false
    this.milo.move('idle',this.milo.site,3)
    this.report(by==='Leto'?'flip':'help')
    if(by==='Leto')this.onLetoFlip?.()
    this.milo.say('Saved the shell, '+by+'!',true)
    return true
  }
  private surf(dt:number){
    const m=this.milo
    if(m.beat==='fall'){
      m.speech.update(dt)
      m.age+=dt
      const t=Math.min(1,m.age/(.44+.14*Math.sqrt(Math.abs(this.plunge.y-this.landing.y))))
      m.position.lerpVectors(this.plunge,this.landing,t*t)
      m.position.z+=Math.sin(Math.PI*t)*.54
      m.roll=t*Math.PI*(this.wet?2:1)
      if(t===1){
        m.site={...m.goal};m.meter=100;m.count()
        this.report(this.wet?'splash':'fall',this.tree)
        if(this.wet){
          this.sound('splash',m.position)
          m.roll=0;m.move('idle',this.paths.station(this.tree))
          m.say(['Sick dismount!','Nailed the wet bit!','Surf’s up, dudes!'],true)
        }else{m.move('back');m.say(['Little help, dudes?','Uh… sky’s upside down.','Anybody good at flips?'],true)}
      }
      return
    }
    if(m.beat==='back'){
      m.speech.update(dt);m.age+=dt
      if(m.age%14<dt)m.say(['I meant to do that. Flip me?','Dudes? Still here.','Could use a little spin.'])
      return
    }
    m.step(dt,m.swimming?2.45:m.beat==='climb'?.54:.91)
    if(m.beat==='climb'){
      const height=Math.max(0,m.position.y-this.paths.nodes[this.tree].y-.15)
      this.heights[this.tree]=Math.max(this.heights[this.tree],Math.round(height*100)/100)
      if(m.resting){
        const best=this.heights[this.tree]
        if(best>this.previousHeight)this.report('peak',this.tree,Math.round(best*100))
        m.say(['Whoa—','Wait, the bark—','Totally under contr—'],true)
        this.beginFall()
      }
      return
    }
    m.meter=clamp(m.meter-dt*.99)
    if(m.beat==='scout' && m.age%13<dt)m.say(['Visualise the summit…','Totally grippy bark.','Gravity’s on my side.'][this.pick(3)])
    if(!m.resting)return
    if(m.beat==='scout'){
      m.move('climb',at(9+this.tree,.34+.64*this.random()))
      this.previousHeight=this.heights[this.tree]
      this.report('climb',this.tree)
      m.say(['Going vertical!','Peak shell incoming!','Watch the footwork, dude.'],true)
    }else{
      this.tree=(this.tree+1+this.pick(3))%4
      m.move('scout',this.paths.station(this.tree),12+this.random()*13)
      m.say(trees[this.tree]+'. That’s the one.')
    }
  }
  private engineer(dt:number){
    const d=this.ditto
    d.step(dt,d.swimming?2.55:1.04)
    if(!d.resting)return
    if(d.beat==='static'){
      this.report('breakdown')
      d.meter=4;d.say(['Science is over.','I resign from electricity.','The wire betrayed me.'],true)
      d.move('idle',d.site,7)
    }else if(d.beat==='repair'){
      this.cargo=false
      d.gesture=2.4
      this.part=(this.part+1+this.pick(parts.length-1))%parts.length
      if(++this.attempts>=3 || this.random()<.37){
        this.attempts=0
        this.report('signal')
        d.meter=100;d.count();d.say(['A SIGNAL! I knew it!','IT LIVES! Take notes!','Genius! Pure genius!'],true)
        this.sound('static',d.position)
        d.move('static',d.site,3)
      }else{
        d.meter=10;d.say(['Wrong polarity. Again.','I blame the washer.','Well, that disproves everything.'])
        d.move('idle',d.site,5)
      }
    }else if(d.beat==='salvage' || this.cargo){
      if(!this.cargo){
        this.report('part',this.part)
        d.say('A '+objects[this.part]+'! We’re saved!')
      }
      this.cargo=true;d.meter=97;d.move('repair',radio,2)
    }else{
      d.move('salvage',parts[this.part])
    }
  }
  helped(){
    this.leto.count()
    this.leto.meter=100
    this.leto.say(['I’ve got you!','Right here, pal!','Nobody gets left behind.'],true)
    this.leto.gesture=1.4
  }
  private hero(dt:number){
    const l=this.leto,m=this.milo,game=this.fashion.lagoon.game
    l.meter=clamp(l.meter-dt*1.24)
    l.step(dt,(l.swimming?2.55:1.09)*(l.meter<35?1.27:1))
    if(m.beat==='back'){
      if(this.errand!==0 || !l.walking && l.position.distanceTo(m.position)>1){this.errand=0;l.move('help',m.site)}
      if(l.position.distanceTo(m.position)<1 && this.flip('Leto')){
        this.helped();l.move('idle',l.site,4);this.errand=-1
      }
      return
    }
    if(this.errand===0){this.errand=-1;l.move('idle')}
    const o=this.fashion.lagoon.octa
    if(o.act==='stalk' && l.meter<60){
      const mark=o.teasing?this.gandalf:o.gus
      if(l.position.distanceToSquared(mark.position)<25 && o.position.distanceToSquared(mark.position)<36 &&
        !o.reef.sight.blocked(l.position,mark.position) && o.coverFromLeto()){
        this.helped()
        this.report('diversion',o.teasing?'gandalf':'gus')
        l.say(['Look! Over here!','Is that a fly?','Quick! Look at me!'],true)
        mark.speech.say(o.teasing?'Where?':'What now?',{delay:.72,tone:'reply'})
        this.errand=-1;l.move('idle',l.site,3)
        return
      }
    }
    if(l.beat==='help' && this.errand>=1){
      const i=this.errand-1,c=game.pair[i]
      if(c && l.position.distanceTo(c.position)<1.6){
        this.report(c.caged?'free':'escort',c.major)
        if(c.caged)c.release('I owe you, kid.')
        else{c.wait=0;c.say('Escort accepted.')}
        this.helped()
      }else if(i===2 && l.resting && this.cargo){
        this.ditto.wait=0;this.attempts=2
        this.report('assist')
        this.ditto.say(['An assistant!','Steady… hold that wire!']);this.helped()
      }else if(i===3 && l.resting){
        const n=this.fashion.garden!
        for(const a of n.crickets)if(a.alive)a.alertness=clamp(a.alertness+7)
        this.report('clue')
        l.say(['Found a tiny footprint!','Tiny tracks! Over here!'])
        this.helped()
      }else if(!l.resting)return
      this.errand=-1;l.move('idle',l.site,l.meter<40?1:7);return
    }
    if((this.helpScan-=dt)>0)return
    this.helpScan=l.meter<40?1:4
    const cage=game.pair.findIndex(c=>!!c.caged)
    if(cage>=0){this.errand=cage+1;l.move('help',game.pair[cage].site);return}
    if(!l.resting && l.meter>30)return
    if(this.cargo && !this.radio.busy){this.errand=3;l.move('help',radio);return}
    const missing=this.fashion.garden?.missing
    if(missing && missing.day>=this.day-1 && this.random()<.38){
      this.errand=4;l.move('help',patches[missing.plant]);return
    }
    const i=this.pick(2)
    this.errand=i+1;l.move('help',game.pair[i].site)
    l.say(l.meter<35?'Please need something!':'Anyone need a hand?')
  }
  pixelNews(topic:'glass'|'gone'|'return'){this.news(topic)}
  private news(topic?:Game|'case'|'shell'|'leaf'|'glass'|'gone'|'return'){
    const r=this.rumour,f=this.fashion,o=f.lagoon.octa,missing=f.garden?.missing
    const c=f.lagoon.game.pair[0].captures>f.lagoon.game.pair[1].captures?'Vlad':'Carmilla'
    const stories=[
      'Gus likes being poked. '+o.pokes+' field tests!',
      'Gandalf’s hat is full of flies.',
      'The waterfall runs backwards at night.',
      c+' keeps a spare HQ under the car.',
      'Milo’s climbed '+Math.round(Math.max(...this.heights)*10)+' cm. Next stop, the ceiling.',
      'Ditto heard tomorrow on the radio.',
      'The pipe goes to a much bigger pond.',
      'Last night the moss moved three inches.',
      'Splint buried treasure in the cereal.',
      'Gus has a backup tongue.',
      'Gus practises smiling after midnight.',
      'There’s a spare moon in the drain.',
      'Octa’s buried '+o.buriedToday+' shells. Building a hotel?',
      'Yesterday’s '+(this.book.last?.gus??0)+' flies were stunt doubles.',
    ]
    const last=this.radio.last
    const late=last?last.entrants.length-last.winners.length:0
    let line=topic==='glass'?'Pixel just stuck to the sky! I counted all twenty toes.':
      topic==='gone'?'Pixel’s gone. What if he was right about the wall?':
      topic==='return'?'That’s not our Pixel. Our Pixel never packed a parachute.':
      topic==='leaf'?'A leaf just gave a statement. The trees can talk!':
      topic==='case' && missing?cricketName(missing.id)+' vanished. Check Gandalf’s hat!':
      topic==='shell'?c+' is smuggling shells by submarine.':
      topic==='ice'?(late?'The ice missed '+late+' of us. Invisible ice!':'The ice melted before we could see it.'):
      topic==='lava'?(last?.rescued?'Dad surfed the lava on Leto’s back!':'The lava was just hot soup.'):
      stories[(r.serial*3+this.day)%stories.length]
    if(line===r.line)line=stories.find(t=>t!==line)!
    r.line=line;r.serial++;r.heard=[];r.quiet=r.age=0
    this.riff.meter=24
    this.report('rumour',line)
    this.riff.say(line)
  }
  bulletin(kind:Game){this.news(kind)}
  private gossip(dt:number,dark:boolean){
    const f=this.fashion,r=this.rumour,a=this.riff,m=this.mouse
    const id=f.garden?.missing?.id??0
    if(this.caseId!==id){this.caseId=id;this.news('case')}
    else if(this.theatre?.interview && r.age>25 && !dark){this.theatre.interview=false;this.news('leaf')}
    else if(this.score!==this.deliveries && r.age>35)this.news('shell')
    this.score=this.deliveries
    if(r.line){r.age+=dt;r.quiet+=dt}
    if((this.chatter-=dt)>0)return
    this.chatter=2.8+this.random()*2.4
    const sight=f.lagoon.octa.reef.sight
    if(m.beat!=='sleep' && this.time>this.dad){
      const child=this.crew.slice(0,4).find(t=>t.position.distanceTo(m.position)<5 && !sight.blocked(t.position,m.position))
      if(child){
        this.dad=this.time+29
        const name=names[child.index]
        if(name!=='Splint')this.report('dad',name)
        child.say(['Dad???','Father???','Dad! You okay?','Papa?!'][child.index],true)
        m.say(['Did I lay eggs?','Which one am I?','I thought I had three…','Do I owe ye allowance?','Where’s your mother’s tail?'][this.pick(5)],true,1.1)
        return
      }
    }
    if(dark || this.radio.pending)return
    if(!r.line || r.heard.length>=64 || r.quiet>24 || a.meter<5){this.news();return}
    const cast=this.cast().filter(p=>p.speech && p.id!==4 && p.role!=='cricket' && p.role!=='mouse' && p.role!=='mantis')
    for(const sender of [a,...cast.filter(p=>r.heard.includes(p.id))]){
      if(sender.speech?.text)continue
      const target=cast.find(p=>!r.heard.includes(p.id) && !p.speech!.text &&
        p.position.distanceTo(sender.position)<4.8 && !sight.blocked(p.position,sender.position))
      if(!target)continue
      sender.speech!.say(sender===a?r.line:'Psst… '+r.line,{duration:2.9})
      target.speech!.say(['Seriously?','Who told you?','I heard that too.','Off the record.'][this.pick(4)],{tone:'reply',delay:1.4})
      r.heard.push(target.id)
      if(r.heard.length===8)this.report('audience',r.heard.length,r.line)
      r.quiet=0;r.best=Math.max(r.best,r.heard.length)
      a.meter=clamp(a.meter+23);a.count()
      break
    }
    if(r.heard.length)r.longest=Math.max(r.longest,r.age-r.quiet)
  }
  update(dt:number,day:number,hour:number){
    if(!dt)return
    this.time+=dt
    if(day!==this.day){
      this.day=day
      for(const t of this.crew)t.today=0
    }
    this.radio.update(dt)
    if(this.radio.holding)return
    const dark=hour<4.5 || hour>=19.5
    this.splint(dt,dark,hour)
    const watch=this.derby?.live && !this.radio.busy && this.milo.beat!=='back'?this.derby.leader.position:undefined
    for(const [i,t] of this.crew.entries()){
      if(i===4 || ((i===1 || i===3) && this.radio.pending))continue
      if(i===0 && (t.beat==='fall'||t.beat==='back')){this.surf(dt);continue}
      if(i===2 && this.milo.beat==='back'){this.hero(dt);continue}
      if(watch && !t.inside && (t.swimming || t.normal.y>.8)){
        t.speech.update(dt)
        t.gesture=Math.max(0,t.gesture-dt)
        t.speed=0
        this.raceFacing.setFromAxisAngle(up,Math.atan2(watch.x-t.position.x,watch.z-t.position.z))
        t.facing.rotateTowards(this.raceFacing,dt*2)
        continue
      }
      if(dark){
        if(t.beat!=='home' && t.beat!=='sleep')t.move('home',nest(i))
        t.step(dt,t.swimming?2.6:1.22)
        if(t.resting && t.beat==='home')t.move('sleep')
        if(t.beat==='sleep')t.hunger=clamp(t.hunger-dt*.36)
        continue
      }
      if(t.beat==='home'||t.beat==='sleep')t.move('idle')
      if(i===0)this.surf(dt)
      if(i===1)this.engineer(dt)
      if(i===2)this.hero(dt)
      if(i===3){
        t.step(dt,t.swimming?2.42:1)
        t.meter=clamp(t.meter-dt*1.7)
        if(t.resting)t.move('chat',[...crumbs,at(0,.6),at(16,.48),at(27,.54)][this.pick(8)],3)
      }
    }
    if(!watch)this.gossip(dt,dark)
  }
}
