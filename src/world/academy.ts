import { Vector3, MathUtils } from 'three'
import type { Snapshot, EventFact, LogEntry } from '../save.ts'
import type { FishSchool } from './fish.ts'
import type { Fashion } from './fashion.ts'
import type { Journal } from './journal.ts'
import type { Sight } from './sight.ts'
import { classes, desk, halls, lectern, office, periodAt, periods, profiles, roster, seating, subjects, visitor } from './schoolData.ts'
import { FieldTrips } from './fieldTrips.ts'
import { randomSource } from './habitat.ts'

type Save=NonNullable<Snapshot['school']>
type Event=Extract<EventFact,['school',...unknown[]]>[2]
type Book=Pick<Journal,'log'|'history'>
const {clamp}=MathUtils
const left=Math.PI
const rooms=[0,1,2]
const gathering=[new Vector3(-1.68,-2.64,4.8),lectern(1),new Vector3(1.76,-2.84,5.18)]
const prompts=[
  ['Two bubbles. Who wins?', 'The little one!', 'The big one!'],
  ['Which seed sinks first?', 'The gold seed!', 'The green one!'],
  ['How many beads until it sinks?', 'Three!', 'Four!'],
]
const facts:Partial<Record<EventFact[0],readonly [string,string]>>={
  gusFly:['Who caught a fly?', 'Grandpa Gus!'],gandalfFly:['Which wizard ate a fly?', 'Gandalf!'],
  hat:['Who wears a secret hat?', 'Gandalf. Quietly.'],jar:['Who got that lid off?', 'Octa!'],
  stash:['Who hid those shells?', 'Octa!'],sulk:['Who vanished in the mud?', 'Gus. Again.'],
  missing:['Which case is still open?', 'The missing cricket!'],salad:['Who was seen eating greens?', 'Pumpkin!'],
  vladTag:['Who tagged Carmilla?', 'Vlad!'],carmillaTag:['Who tagged Vlad?', 'Carmilla!'],
  climb:['Who tried climbing a tree?', 'Milo!'],fall:['Who landed upside down?', 'Milo!'],
  found:['Who found a peg leg?', 'Splint!'],
  gus:['Who took the fly lead?', 'Gus!'],gandalf:['Who took the fly lead?', 'Gandalf!'],
  vlad:['Whose raid worked?', 'Vlad’s!'],carmilla:['Whose raid worked?', 'Carmilla’s!'],
  static:['Whose radio crackled?', 'Ditto’s!'],immune:['Who promised immunity?', 'Octa!'],
}
export function historyQuestion(history:readonly LogEntry[],day:number){
  for(const yesterday of [true,false]){
    for(let i=history.length-1;i>=0;i--){
      const [date,,fact]=history[i]
      if(date!==day-Number(yesterday))continue
      const q=facts[fact[0]]
      if(q)return q
    }
  }
  return ['Which came first here?', 'The rocks, before us!'] as const
}

const newRoom=()=>({elapsed:0,flags:0,question:['',''] as readonly [string,string],missing:-1,search:0,actor:-1,joker:-1})
type Match={it:number,target:number,hide:boolean,age:number,site:Vector3}
export class Academy {
  readonly school:FishSchool
  readonly seed:number
  readonly groups:number[][]
  readonly groupOf:number[]
  readonly scores:Save['scores']
  readonly trips=new FieldTrips()
  readonly rooms=rooms.map(newRoom)
  readonly sight:Pick<Sight,'blocked'>
  readonly book:Book
  readonly habitat?:Fashion
  rng:()=>number
  private seats:Vector3[]=[]
  private turn=0
  private budget=0
  readonly wait:number[]=Array(28).fill(0)
  readonly seen:number[]=Array(24).fill(0)
  private hush=0
  private sense=0
  private talk=0
  private gossip=0
  private staffTalk=0
  private meeting=0
  private conference=0
  private games:Match[]=[]
  private nextGame=0
  private last?:LogEntry
  private minute=0
  private previous=-1
  private moments=0
  private acts=0
  private alone=0
  private resume?:Save
  day=0
  period=-1
  age=0
  visitor:number|null=null
  exhibit:Save['exhibit']=null
  presented=0
  trial=0
  flights=0
  lab={active:false,elapsed:0,finish:0,winner:0,rate:[0,0]}
  constructor(school:FishSchool,book:Book,sight:Pick<Sight,'blocked'>,seed:number,save?:Save,habitat?:Fashion){
    this.school=school
    this.book=book
    this.sight=sight
    this.habitat=habitat
    this.seed=save?.seed??seed
    this.rng=randomSource(this.seed+511)
    this.groups=save?rooms.map(r=>save.roster.slice(8*r,8*r+8)):roster(seed)
    this.groupOf=school.fish.map((_,id)=>this.groups.findIndex(g=>g.includes(id)))
    this.scores=save?.scores.map(([m,h,s])=>[m,h,s])??school.fish.map(()=>[45,22+this.rng()*24,0])
    this.visitor=save?.visitor??null
    this.exhibit=save?.exhibit?[...save.exhibit]:null
    this.presented=save?.presented??0
    this.trial=save?.trial??0
    this.flights=save?.flights??0
    this.resume=save
    this.last=book.history.at(-1)
  }
  // A new habitat can open halfway through class. Place the cast before
  // the first render only. Returning residents always swim from the save.
  enrol(day:number,hour:number){
    this.bellChange(day,periodAt(hour))
    if(this.phase!=='lesson')return
    for(const [i,f] of this.fish.entries()){
      const p=i<24?this.seats[i]:i===27?office:lectern(i-24)
      f.position.copy(p)
      f.yaw=i<24?left:0
      f.pitch=0
      f.facing.setFromAxisAngle(new Vector3(0,1,0),f.yaw)
      this.school.direct(f,p,2,f.yaw)
    }
  }
  get fish(){return this.school.fish}
  get bell(){return periods[this.period<0?0:this.period]}
  get phase(){return this.bell[1]}
  get free(){return this.phase==='lunch'||this.phase==='recess'}
  room(id:number){return id>=24?id-24:(this.groupOf[id]+this.day-1+this.bell[2])%3}
  group(room:number){return this.groups[(room+12-((this.day-1)%3)-this.bell[2])%3]}
  get nextBell(){
    const at=periods[(this.period+1)%periods.length][0]
    return String(Math.floor(at)).padStart(2,'0')+':'+String(Math.round(at%1*60)).padStart(2,'0')
  }
  summary(id:number){
    const role=id<24?classes[this.groupOf[id]]:id===27?'Principal':'Faculty'
    const label=this.phase==='lesson'||this.phase==='passing'?subjects[this.room(id)]??'Office':this.bell[3]
    return role+' · '+(this.phase==='passing'?'To ':'')+label+' · Bell '+this.nextBell
  }
  snapshot():Save{
    return {seed:this.seed,day:this.day||this.resume?.day||1,period:this.period<0?this.resume?.period??periodAt(12):this.period,
      roster:this.groups.flat(),scores:this.scores.map(([m,h,s])=>[+m.toFixed(2),+h.toFixed(2),s]),
      visitor:this.visitor,exhibit:this.exhibit,presented:this.presented,trial:this.trial,flights:this.flights,
      lab:this.resume?.lab??(this.lab.active?[this.rooms[1].actor,this.lab.elapsed,this.lab.finish,
        this.lab.winner===0?0:1,this.lab.rate[0],this.lab.rate[1]]:undefined),
      lessons:this.resume?.lessons??this.rooms.map(r=>[r.elapsed,r.flags,r.joker])}
  }
  log(id:number,event:Event,other=id){this.book.log(this.minute,['school',id,event,other])}
  reward(id:number,amount=11){
    const row=this.scores[id]
    row[0]=clamp(row[0]+amount,0,100)
    if(amount>=10)row[2]++
  }
  say(id:number,line:string,delay=0,important=false){
    const f=this.fish[id]
    if(f.speech.text && !important)return
    f.speech.say(line,{duration:2.6,delay,important,tone:line.endsWith('!')?'startled':line.endsWith('...')?'quiet':'plain'})
  }
  private quip(id:number,delay=0){
    // A neutral aside never fabricates a score or a confirmed tip.
    this.say(id,profiles[id][id===1||id===8?3:this.rng()<.5?2:3],delay)
  }
  private see(a:number,b:number,range:number){
    const p=this.fish[a].position,q=this.fish[b].position
    return p.distanceToSquared(q)<range*range && !this.sight.blocked(p,q)
  }
  release(id:number){
    const f=this.fish[id]
    f.course=undefined
    f.activity=''
    this.wait[id]=0
  }
  go(id:number,to:Vector3,pace:number,face:number,activity:string){
    const f=this.fish[id]
    if(f.startled>0||f.outing)return false
    f.activity=activity
    if(f.course && f.course.goal.distanceToSquared(to)<.018)return f.course.ready
    if(this.wait[id]>0 || this.budget<=0)return false
    this.budget--
    if(!this.school.direct(f,to,pace,face)){
      this.release(id)
      this.wait[id]=.52+this.rng()
      return false
    }
    return false
  }
  private bellChange(day:number,period:number){
    const saved=this.resume
    const restore=saved?.day===day && saved.period===period
    this.resume=undefined
    const wasPassing=this.phase==='passing' && day===this.day
    this.day=day
    this.period=period
    this.age=0
    this.seats=[]
    this.games=[]
    this.nextGame=this.phase==='lunch'?8:2
    this.staffTalk=this.meeting=0
    this.lab.active=false
    this.previous=-1
    this.moments=this.acts=this.alone=0
    this.rng=randomSource(this.seed+day*149+period*73)
    this.talk=3+this.rng()*3
    if(this.exhibit && this.exhibit[0]<day)this.exhibit=null
    for(const [id,f] of this.fish.entries()){
      if(!wasPassing||periods[period][1]!=='lesson'||id===27)this.release(id)
      if(this.phase==='passing' && id<24)this.wait[id]=(id%8)*.19
      if(this.phase==='night'){f.speech.clear();this.seen[id]=0}
    }
    for(const r of rooms){
      const room=this.rooms[r]
      Object.assign(room,newRoom())
      if(restore){
        const [elapsed,flags,offender]=saved.lessons[r]
        room.elapsed=elapsed
        room.flags=flags
        room.joker=offender
      }
      room.question=historyQuestion(this.book.history,day)
      const order=seating(this.group(r),day,r)
      order.forEach((id,i)=>this.seats[id]=desk(r,i))
    }
    if(this.phase==='lesson' && restore && saved.lab){
      const [actor,elapsed,finish,winner,first,second]=saved.lab
      this.rooms[1].actor=actor
      this.lab={active:true,elapsed,finish,winner,rate:[first,second]}
    }
    if(this.phase==='lesson' && !restore)this.trial=(this.trial+1+Math.floor(this.rng()*2))%3
  }
  private teach(r:number,dt:number){
    const room=this.rooms[r],teacher=24+r,students=this.group(r)
    const missing=room.missing
    if(missing>=0){
      // The teacher physically travels to the last sighting, then both
      // return under their own power. A bell always breaks off a search.
      room.search+=dt
      if(room.search<4)this.go(missing,new Vector3(halls[r]+(r===2?-4:5),-3,6.15),1.44,0,'Slipping out')
      else{
        this.go(teacher,this.fish[missing].position.clone(),2.44,0,'Looking for Slink')
        if(this.see(teacher,missing,1.72)||room.search>13){
          if(this.see(teacher,missing,1.72)){
            this.say(teacher,'Found the eighth one!')
            this.log(teacher,'return',missing)
          }
          room.missing=-1
        }
      }
      return
    }
    const here=this.go(teacher,lectern(r),3.55,0,'Teaching '+subjects[r])
    const present=students.filter(id=>id!==this.visitor && this.fish[id].position.distanceToSquared(this.seats[id])<.66)
    if(!here||present.length<5)return
    room.elapsed=Math.min(45,room.elapsed+dt)
    const when=(at:number,flag:number)=>{
      if(room.elapsed<at || room.flags&flag)return false
      room.flags|=flag
      return true
    }
    const leads=[[3,13,19,1],[6,23,21,3],[8,16,7,9]][r]
    const pupil=leads.find(i=>present.includes(i))??present[(this.day+r)%present.length]
    if(when(1,1))this.say(teacher,['Welcome, historians!','Still your substitute.','Eight of you. I hope.'][r])
    if(when(4,2)){
      if(this.exhibit && this.exhibit[0]===this.day && r===1 && this.exhibit[1]===this.groupOf[pupil]){
        this.say(teacher,'Show me your finds!')
        const collected=present.filter(id=>this.exhibit![2]&(1<<id))
        const presenter=collected[0]??pupil
        this.say(presenter,collected.length?'A spring! It still bounces!':'Mine is a demonstration!',1.65)
        for(const id of collected){this.reward(id,18);this.presented|=1<<id}
        this.log(presenter,'exhibit',teacher)
      }else if(r===0)this.say(teacher,room.question[0])
      else if(r===1)this.say(teacher,prompts[this.trial][0])
      else this.say(teacher,'Find cover. Back on three!')
    }
    if(when(7,4)){
      if(r===0){
        this.say(pupil,room.question[1])
        this.reward(pupil);this.reward(teacher)
        this.log(pupil,'answer',teacher)
        this.say(teacher,'History in the making!',2)
      }else if(r===1){
        const lab=this.lab
        lab.rate=[.22+this.rng()*.22,.25+this.rng()*.23]
        lab.active=true;lab.elapsed=lab.finish=0
        lab.winner=this.rng()<.5?0:1
        room.actor=pupil
        this.say(pupil,prompts[this.trial][1+lab.winner])
      }else{
        room.actor=pupil
        this.quip(pupil)
      }
    }
    if(r===2 && room.actor>=0){
      const id=room.actor
      if(room.elapsed<12)this.go(id,new Vector3(47.7,-4.06,5.64),2.36,left,'Duck behind the ledge')
      else if(room.elapsed<19){
        if(this.go(id,this.seats[id],2.36,left,'Return to cover')){
          this.reward(id);this.reward(teacher);this.say(teacher,'All fins accounted for.')
          this.log(id,'drill',teacher)
          room.actor=-1
        }
      }else room.actor=-1
    }
    if(when(14,8)){
      const prank=present.find(id=>[12,20,14].includes(id) && !this.seen[id] && this.see(teacher,id,6.3))
      if(prank!==undefined){
        room.joker=prank
        this.say(prank,prank===20?'Brrring! Class dismissed!':prank===14?'Class, stand on your heads!':'Your seat is now upstairs!')
        this.say(teacher,'One warning, '+this.fish[prank].type.name+'.',1.9)
        this.reward(prank,prank===20?13:6)
        const audience=present.find(id=>id!==prank && !this.seen[id] && this.see(id,prank,3))
        if(audience!==undefined && prank===14){
          this.say(audience,'Pffft!',1.2)
          this.reward(prank)
        }
        room.flags|=16
      }else this.quip(pupil)
    }
    if(when(21,32) && room.flags&16){
      const id=room.joker
      if(id>=0 && this.visitor===null && !this.seen[id] && this.see(teacher,id,6.3) && (this.day+id+this.bell[2])%3===0){
        this.visitor=id
        this.conference=0
        this.say(id,'Encore!',0,true)
        this.say(teacher,'Office. Now.',1.35,true)
        this.log(id,'sent',teacher)
        this.reward(id,-15)
      }
    }
    if(students.includes(7) && this.bell[2]===(this.day-1)%3 && !this.seen[7] && when(16,64)){
      room.missing=7
      this.quip(7)
      this.say(teacher,'Hold on. Where’s Slink?',1.7)
      this.log(teacher,'search',7)
      this.reward(7,6)
    }
    if(r===1 && when(18,128) && !this.exhibit && this.day%3===1 && this.bell[2]===1){
      this.exhibit=[this.day+1,this.groupOf[pupil],0]
      this.presented=0
      this.say(teacher,'Tomorrow, bring a spring!',0,true)
      this.log(teacher,'assigned',pupil)
    }
    if(when(37,256))this.quip(teacher)
    if(when(26,512)){
      const helper=present.find(id=>id!==pupil && (r===1?[6,21,23]:r===2?[16,17,9]:[3,19,2]).includes(id))
      if(helper!==undefined && !this.seen[helper]){
        this.quip(helper)
        this.reward(helper)
      }
    }
  }

  private experiment(dt:number){
    const lab=this.lab
    if(!lab.active)return
    if(lab.finish){
      lab.finish+=dt
      if(lab.finish>1.7)lab.active=false
      return
    }
    lab.elapsed+=dt
    // Both the visible trial and the answer use the same measured travel.
    const a=this.progress(0),b=this.progress(1)
    if(a<1 && b<1)return
    const winner=this.trial===2?(this.lab.rate[0]>.33?0:1):a>=b?0:1,id=this.rooms[1].actor
    lab.finish=dt
    if(id<0)return
    this.say(25,[['Small bubble wins!','Big bubble wins!'],['Gold hit first!','Green hit first!'],['Three beads!','Four beads!']][this.trial][winner])
    this.reward(id,winner===lab.winner?17:6)
    this.reward(25)
    if(this.group(1).includes(21) && this.fish[21].course?.ready)this.reward(21)
    this.log(id,'trial',25)
  }
  progress(i:number){
    if(this.trial===2)return this.lab.elapsed/(this.lab.rate[0]>.33?3:4)
    return this.lab.elapsed*this.lab.rate[i]
  }

  private officeHours(dt:number){
    const id=this.visitor
    if(id===null){
      const room=(this.day+this.bell[2])%3
      const rounds=this.phase==='lesson' && this.age<22
      const goal=rounds?new Vector3(halls[room]+.35,-2.43,6.4):office
      this.go(27,goal,3.64,left,rounds?'Inspection rounds':'Office hours')
      return
    }
    const head=this.go(27,office,3.45,0,'Waiting for a visitor')
    const arrived=this.go(id,visitor,3.55,left,'Sent to the office')
    if(!head || !arrived)return
    if(!this.conference)this.say(27,'Your version. Slowly.',0,true)
    if(this.conference<2.8 && this.conference+dt>=2.8){
      this.say(id,id===20?'I was the bell.':id===14?'I flipped the class.':'I moved the seat.',0,true)
    }
    this.conference+=dt
    if(this.conference>=6){
      this.say(27,'Thank you. Off you go.',0,true)
      this.log(id,'repair',27)
      this.reward(27,18);this.reward(id,8)
      this.conference=0;this.visitor=null
      this.release(id)
    }
  }
  private surveillance(dt:number){
    this.hush-=dt
    this.gossip-=dt
    for(let id=0;id<24;id++){
      if(id===this.visitor)continue
      const f=this.fish[id]
      if(this.see(id,27,4.2)){
        if(!this.seen[id]){
          f.speech.clear()
          if(this.hush<=0){
            this.hush=7
            this.say(id,'Good day, Principal.')
          }
        }
        this.seen[id]=2
      }else if(this.seen[id]>0){
        this.seen[id]=Math.max(0,this.seen[id]-dt)
        if(!this.seen[id] && this.gossip<=0){
          const friend=this.fish.findIndex((_,k)=>k<24 && id!==k && k!==this.visitor && this.see(id,k,3.8) && !this.see(k,27,4.2))
          if(friend>=0){
            this.say(id,id===13?'She knows.':'Does she ever blink?')
            this.say(friend,id===13?'Knows what?':'Only on holidays.',1.45)
            this.reward(id,8);this.reward(friend,8)
            if([id,friend].includes(13))this.reward(13,14)
            this.log(id,'whisper',friend)
            this.gossip=92
          }
        }
      }
    }
  }
  private mingle(dt:number){
    const together=rooms.map(r=>this.go(24+r,gathering[r],3.26,r===2?left:0,'Staff lunch')).every(Boolean)
    if(!together)return
    this.meeting+=dt
    const exchange=[
      [25,'Three terms as a substitute.'],[26,'I counted nine. There are eight.'],
      [24,'The rock stayed all lesson!'],[25,'My last nerve just sank.'],
      [26,'I can still hear the bell.'],[24,'And nobody ate the homework!'],
    ] as const
    if(this.staffTalk<exchange.length && this.meeting>this.staffTalk*3.1){
      const [id,line]=exchange[this.staffTalk++]
      this.say(id,line)
      if(this.staffTalk===3){
        this.reward(24);this.log(24,'staff',26)
      }
    }
  }

  private match(){
    const busy=(i:number)=>i===this.visitor || !!this.seen[i] || [0,7,12].includes(i) || (i===10 && !!this.habitat) ||
      this.games.some(g=>g.it===i||g.target===i)
    const pairs=this.fish.slice(0,24).map((_,i)=>i).filter(i=>!busy(i))
    if(pairs.length<2)return
    const it=pairs[Math.floor(this.rng()*pairs.length)]
    const target=pairs.filter(i=>this.groupOf[i]!==this.groupOf[it])
      .sort((a,b)=>this.fish[a].position.distanceToSquared(this.fish[it].position)-
        this.fish[b].position.distanceToSquared(this.fish[it].position))[0]
    if(target===undefined)return
    const p=this.fish[target].position
    const hide=target===9||this.rng()<.48
    let site=p.clone()
    // Cross-class games drift between the islands, not always to the centre.
    for(let i=0;i<14;i++){
      const x=clamp(p.x+(this.rng()-.5)*19,-51,51)
      const q=new Vector3(x,-1.58-this.rng()*3.6,1.3+this.rng()*5.2)
      if(this.school.water.obstacle(q,.64))continue
      site=q
      if(!hide||this.school.water.solid(q,1.7))break
    }
    this.games.push({it,target,site,hide,age:0})
    this.say(target,hide?'Count to five!':'Catch me!')
  }
  private play(dt:number){
    this.nextGame-=dt
    if(this.nextGame<=0 && this.games.length<3 && this.acts<5){
      this.acts++
      this.match()
      this.nextGame=4.5+this.rng()*3
    }
    for(let i=this.games.length-1;i>=0;i--){
      const game=this.games[i],{it,target,site,hide}=game
      game.age+=dt
      const stopped=!!this.seen[it]||!!this.seen[target]
      const found=game.age>(hide?5:1.75) && this.see(it,target,hide?2:1)
      if(found || game.age>23 || stopped){
        if(found && !stopped){
          this.say(it,hide?'Found you!':'Tag!',0,true)
          this.quip(target,1.6)
          this.reward(it,14);this.reward(target,target===17?14:7)
          if(!hide && ![it,target].includes(16) && this.see(16,target,4.3)){
            this.say(16,'Clean tag. Play on.',1.3)
            this.reward(16)
          }
          if(this.age-this.previous>10){
            this.log(it,hide?'found':'tag',target)
            this.previous=this.age
          }
        }else if(!stopped)this.reward(target,12)
        this.games.splice(i,1)
        this.release(it);this.release(target)
        continue
      }
      this.go(target,site,2.18,left,hide?'Hiding':'Playing tag')
      if(game.age>(hide?5:1.75) && this.wait[it]<=0){
        this.go(it,this.fish[target].position,3.44,0,hide?'Seeking':'It!')
        this.wait[it]=.61
      }
    }
  }
  private collect(){
    if(!this.exhibit || this.exhibit[0]!==this.day+1)return
    const group=this.groups[this.exhibit[1]]
    for(const [index,id] of group.entries()){
      if((this.free && [0,10,12].includes(id)) || id===this.visitor || this.exhibit[2]&(1<<id) || this.games.some(g=>g.it===id || g.target===id))continue
      const goal=this.pickup(index)
      if(this.go(id,goal,3.22,left,'Looking for a spring')){
        this.exhibit[2]|=1<<id
        this.reward(id)
        if(!index)this.say(id,'It still goes boing!')
        this.release(id)
      }
    }
  }
  pickup(index:number){
    return new Vector3(halls[index%3]+(index%4-1.5)*1.21,-3.7-.29*(index%3),5.91)
  }
  hasSpring(id:number){
    return !!(this.exhibit && (this.exhibit[2]&(1<<id)) &&
      (this.exhibit[0]===this.day+1?this.phase==='home':
        this.room(id)===1 && (this.phase==='passing' || this.phase==='lesson' && this.rooms[1].elapsed<8)))
  }
  private observe(){
    const last=this.book.history.at(-1)
    if(!last || last===this.last)return
    this.last=last
    const kind=last[2][0]
    const id=kind==='gus'||kind==='gandalf'||kind==='gusFly'||kind==='gandalfFly'?1:
      kind==='missing'||kind==='salad'||kind==='interview'?22:
      kind==='vlad'||kind==='carmilla'||kind==='moveHQ'||kind==='trap'?8:-1
    if(id<0||this.seen[id]||this.fish[id].sleep>.4)return
    this.reward(id,14)
    this.say(id,id===1?(kind==='gus'?'Gus leads! Quietly!':kind==='gandalf'?'Gandalf leads!':'Add one fly!'):
      id===8?(kind==='trap'?'Trap confirmed.':'Update the shell map.'):kind==='salad'?'A salad proves lunch.':'Another clue!')
  }
  // Reward a specific sighting or action at most once per break. Checking
  // these at the perception cadence avoids a raycast per swimmer per frame.
  private hobbies(dt:number){
    if(!this.free)return
    const nearby=(i:number,otherClass=false)=>this.fish.findIndex((_,j)=>
      i!==j && j<24 && !this.seen[j] && (!otherClass||this.groupOf[i]!==this.groupOf[j]) && this.see(i,j,2.65))
    this.alone=nearby(7)<0?this.alone+dt:0
    const moment=(id:number,ready:()=>boolean,line?:string)=>{
      if(this.moments&(1<<id) || this.seen[id] || this.visitor===id || !ready())return
      this.moments|=1<<id
      this.reward(id,13)
      if(line && this.talk>3.7 && !this.fish.some(f=>f.speech.visible && f.position.distanceToSquared(this.fish[id].position)<20)){
        this.say(id,line)
      }
    }
    moment(2,()=>nearby(2,true)>=0,'Post for the far arch!')
    moment(4,()=>nearby(4)>=0 && Math.abs(this.fish[4].roll)>.18)
    moment(5,()=>this.fish[5].status.startsWith('Matching') && Math.abs(this.fish[5].turn)>.14)
    moment(7,()=>this.alone>=10)
    moment(11,()=>this.fish[11].spread>.78 && nearby(11)>=0,'This is my colour.')
    moment(17,()=>nearby(17,true)>=0)
    moment(18,()=>this.fish[18].rest>.36 && nearby(18)>=0,'My good side is both sides.')
    moment(19,()=>this.fish[19].reversing)
    moment(13,()=>this.gossip>89 && nearby(13)>=0)
    if(this.habitat?.garden?.missing)moment(22,()=>this.age>3,'One empty seat...')
  }
  private neighbours(){
    this.talk=6+this.rng()*6
    const pairs=this.fish.slice(0,24).map((_,i)=>i).filter(id=>!this.seen[id] && id!==this.visitor)
    const id=pairs[Math.floor(this.rng()*pairs.length)]
    if(id===undefined)return
    const other=pairs.find(k=>k!==id && this.see(id,k,3.4))
    if(other===undefined)return
    this.quip(id)
    this.reward(id,5)
    if(this.groupOf[id]!==this.groupOf[other]){
      this.reward(other,6)
      this.quip(other,1.6)
    }
  }
  update(dt:number,day:number,hour:number){
    // The alarm can span a bell. Resolve the current class from the clock
    // once everyone is back outside, without replaying missed lessons.
    if(this.school.drill?.active){
      for(const f of this.fish)f.speech.update(dt)
      this.school.update(dt,false)
      return
    }
    const period=periodAt(hour)
    if(day!==this.day||period!==this.period)this.bellChange(day,period)
    if(dt<=0)return
    this.budget=2
    this.minute=Math.floor(hour*60)
    this.age+=dt
    const night=this.phase==='night',lesson=this.phase==='lesson'
    for(const [id,f] of this.fish.entries()){
      f.speech.update(dt)
      this.wait[id]-=dt
      const s=this.scores[id]
      s[0]=clamp(s[0]-dt*(night?.008:.062),0,100)
      s[1]=clamp(s[1]+dt*(this.phase==='lunch' && this.age<11?-6:night?.035:.11),0,100)
    }
    if(!night){
      this.officeHours(dt)
      this.sense+=dt
      if(this.sense>.29){
        this.surveillance(this.sense)
        this.hobbies(this.sense)
        this.observe()
        this.sense=0
      }
      if(lesson || this.phase==='passing'){
        for(const r of rooms){
          if(lesson)this.teach(r,dt)
          else this.go(24+r,lectern(r),3.66,0,'Preparing '+subjects[r])
        }
        this.experiment(dt)
        // Stagger path requests, with a rotating start so one blocked
        // route never keeps the other two classes waiting.
        for(let offset=0;offset<24;offset++){
          const id=(this.turn+offset)%24,r=this.room(id),room=this.rooms[r]
          if(id===this.visitor||id===room.missing||(r===2 && id===room.actor))continue
          const f=this.fish[id],goal=this.seats[id]
          const seated=this.go(id,goal,3.46+.12*(id%3),left,'Heading to '+subjects[r])
          if(seated)f.activity=this.seen[id]?'Best behaviour':lesson?subjects[r]+' · '+classes[this.groupOf[id]]:'Early for '+subjects[r]
        }
        this.turn=(this.turn+1)%24
      }
      if(this.phase==='lunch')this.mingle(dt)
      if(this.free)this.play(dt)
      if(this.phase==='home'||this.period===8)this.collect()
      if(!lesson && (this.talk-=dt)<=0)this.neighbours()
    }
    this.trips.update(this,dt)
    this.school.update(dt,night,hour)
  }
}
