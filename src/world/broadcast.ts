import { Vector3 } from 'three'
import type { Drain, Player, Save } from './drain.ts'
import { at, buttons, radio, speakers, type Game } from './drainData.ts'
import { Speech, type Line } from './speech.ts'
import type { Snail } from './tideline.ts'
import { beaches, exits } from './fashionData.ts'
import { Run } from './evacuation.ts'
import { refuges, type Landing } from './refuges.ts'

type Board=Save['radio']
export type Score=Board['scores'][number]
export const duration=22
// Match the permanent cast IDs. Visitors use the line for their role.
const lines:Record<Game,Line[]>={
  lava:[
    ['Hot lap, dudes!','Epic splash incoming!'],['Definitely said lava.','I checked the dial twice!'],
    ['Dad! Stay there!','I’m coming, Dad!'],['Called it. Molten moss.','You heard it here first!'],
    ['Is this my kitchen?','Who lit the stove?'],['There goes my nap.','Just cooled that rock.'],
    ['Eight hot feet!','Last one in gets poked!'],['The branch is fine.','Can leaves ride logs?'],
    ['My salad!','Nobody grill the greens!'],['Evacuate the fort!','Operation Wet Boots!'],
    ['Tactical bath!','Flank the fire!'],
  ],
  ice:[
    ['Ice surfing!','Found my half-pipe!'],['I heard three syllables!','Trust the instrument!'],
    ['Everyone accounted for?','I’ll check the shallows!'],['Did I say snow or ice?','Snails! This way!'],
    ['Where did I park?','Did I order ice?'],['I hate winter.','Wake me in spring.'],
    ['Save the jars!','Who froze my car?'], 'I shall stay here.','Cold salad?',
    ['Abandon ship!','Retreat to the high bank!'],['High ground. Now!','Shells above the ice!'],
  ],
}
const fishLines:Record<number,string>={
  0:'Is the pipe a slide?',3:'I know a shortcut!',7:'There goes my quiet spot.',
  12:'Going down!',13:'I heard it’s a spa.',14:'Last fin in!',20:'Brrring!',
  28:'I didn’t train for ice!',29:'My warm-up lap!',30:'One tiny detour.',
  24:'A field trip!',25:'Heat rises. Go right!',26:'Buddy up!',27:'Single file, please.',
}
const visitors:Partial<Record<Player['role'],Line>>={
  cricket:['Question the witnesses!','Buddy system!'],hermit:['Save the outfit!','Mind the finish!'],
  shrimp:['Remote work!','Meet at the pipe!'],dragonfly:['Landing clearance?','Diverting to log.'],
}

export function eligible(role:Player['role'],game:Game){
  if(role==='mouse')return true
  if(role==='fish'||role==='shrimp')return game==='ice'
  if(['spider','climber','cricket','mouse','dragonfly','mantis'].includes(role))return game==='lava'
  return true
}
export function ranking(rows:Score[],game:Game){
  const col=game==='lava'?2:4
  const won=game==='lava'?3:5
  return rows.filter(r=>r[col]).sort((a,b)=>b[won]-a[won] || a[1].localeCompare(b[1]))
}
export function leader(rows:Score[],game:Game){
  const col=game==='lava'?3:5
  const [a,b]=ranking(rows,game)
  return a && a[col] && a[col]!==b?.[col]?a[0]:0
}

export class Broadcast {
  private d:Drain
  readonly landings:Landing[]
  readonly pads:Vector3[]
  readonly speakers:{position:Vector3,speech:Speech}[]
  readonly transmission=new Speech()
  readonly antenna:Vector3
  readonly alarms:{lava:Vector3,ice:Vector3}
  pending?:Game
  stage:'idle'|'call'|'listen'|'button'|'race'|'return'='idle'
  age=0
  left=0
  scores:Score[]=[]
  rounds:Board['rounds']=[0,0]
  last?:Board['last']
  runners:Run[]=[]
  private splint?:Run
  private leto?:Run
  private rescued=false
  private passenger=new Vector3()
  private lift=0
  private pendingRelease:Run[]=[]
  private random:()=>number
  private signal=0
  private after=0
  private tipped=new Set<number>()
  private checkSnails=0
  snailWins=0
  assists=0
  get warned(){return this.tipped.size}
  constructor(d:Drain){
    this.d=d;this.random=d.random
    const point=(s:typeof radio)=>d.paths.point(s)
    this.antenna=point(radio)
    this.alarms={lava:point(buttons.lava),ice:point(buttons.ice)}
    // Allow room for the rock pedestal above the sand and beside the swim lane.
    this.alarms.ice.y+=.64
    this.landings=refuges(d.paths,d.gandalf.branch.map)
    this.pads=this.landings.map(r=>r.pad)
    this.speakers=speakers.map((s,i)=>{
      const anchor=point(s)
      const position=anchor.clone()
      position.y-=[1.52,2.38,1.84][i]
      return {position,speech:new Speech()}
    })
  }
  get holding(){return this.stage==='race'||this.stage==='return'}
  get busy(){return this.stage!=='idle'}
  get focus(){
    if(this.stage==='call'||this.stage==='listen'||this.stage==='button')return this.d.ditto.position
    if(this.stage==='race')return this.leto?.player.position??this.runners.find(r=>!r.arrived)?.player.position
  }
  snapshot():Board{
    return {scores:this.scores.map(r=>[...r]),rounds:[...this.rounds],pending:this.pending,last:this.last,snailWins:this.snailWins,assists:this.assists}
  }
  restore(save:Board){
    this.scores=save.scores;this.rounds=save.rounds;this.last=save.last
    this.snailWins=save.snailWins??save.scores.reduce((n,r)=>n+(r[1].startsWith('Snail ')?r[3]+r[5]:0),0)
    this.assists=save.assists??0
    // A reload before the deadline replays the call from a safe starting
    // position. A scored round has no pending signal and cannot pay twice.
    if(save.pending)this.start(save.pending)
  }
  start(kind:Game){
    const d=this.d
    if(this.busy || d.gandalf.challenge>=0 || d.fashion.lagoon.octa.act==='hide')return false
    d.derby?.signal(kind)
    this.pending=kind;this.stage='call';this.age=0;this.signal=0
    this.tipped.clear()
    this.checkSnails=0
    this.seekSnails()
    d.report('static')
    d.ditto.move('listen',radio)
    d.ditto.say('Wait. That’s my frequency!',true)
    this.after=0
    return true
  }
  private rootFor(s:Snail){
    let cost=Infinity,goal=at(exits[0],.26)
    for(const edge of exits){
      const target=at(edge,edge>16?.18:.26)
      const route=this.d.paths.route(s.site,target,undefined,-1,true)
      if(route.some(l=>beaches.includes(l.edge)))continue
      const length=route.reduce((v,l)=>v+Math.abs(l.t-l.from)*this.d.paths.edges[l.edge].length,0)
      if(length<cost){cost=length;goal=target}
    }
    return {goal,cost}
  }
  // This search is deliberately blind to the selected channel. A warning
  // only counts once Riff really reaches a grazer in the water.
  private seekSnails(){
    const d=this.d,r=d.riff
    let best=Infinity,via:Vector3|undefined
    let end=d.water.nearest(r.site).site
    for(const s of d.fashion.snails){
      if(!s.alive || s.entry<1 || s.position.y>=0 || s.warned)continue
      const {goal,cost}=this.rootFor(s)
      const distance=s.position.distanceTo(r.position)
      const value=cost+distance*.46
      if(value>=best)continue
      const p=s.position.clone()
      p.y=Math.min(-.95,p.y+1.86)
      p.z=Math.min(7.28,p.z)
      if(d.water.nav.space.obstacle(p,.48))p.z=7.26
      if(d.water.nav.space.obstacle(p,.42))continue
      via=p;best=value
      end=d.water.docks.find(a=>a.site.edge===goal.edge)!.site
    }
    r.move('chat',end,0,via)
    r.say('Shells up! Could be either one!',true)
  }
  private warn(dt:number){
    const d=this.d,r=d.riff
    const dry=!r.swimming
    r.step(dt,r.swimming?3.22:1.58)
    if(dry && r.swimming)d.sound('splash',r.position)
    if(!r.swimming || (this.checkSnails-=dt)>0 || this.tipped.size>=3)return
    this.checkSnails=.28
    for(const s of d.fashion.snails){
      if(!s.alive || s.entry<1 || s.warned || s.position.y>=0 || s.position.distanceToSquared(r.position)>4.25**2)continue
      const {goal,cost}=this.rootFor(s)
      if(!Number.isFinite(cost))continue
      s.wait=s.grazing=s.retreat=0;s.goal=-1;s.warned=true
      s.go(goal)
      this.tipped.add(s.shell)
      r.say(['Psst! Wait by the waterline!','Snails! Both ways ready!','Stay close to shore, pals!'],true)
      d.report(this.tipped.size===1?'warning':'headStart',s.shell)
      if(this.tipped.size>=3)break
    }
    if(r.resting && this.tipped.size<3){
      this.checkSnails=1
      this.seekSnails()
    }
  }
  private safe(r:Run){
    if(r===this.splint)return this.rescued && !!this.leto?.arrived
    return r.arrived
  }
  get safeCount(){return this.runners.reduce((n,r)=>n+Number(this.safe(r)),0)}
  private alarm(){
    const d=this.d,kind=this.pending!,ice=kind==='ice'
    this.stage='race';this.age=0;this.left=duration;this.rescued=false
    d.sound('alarm',this.alarms[kind])
    d.report(ice?'ice':'lava')
    for(const s of d.fashion.snails){
      if(!s.warned)continue
      s.warned=false
      if(!ice)s.stop()
    }
    if(ice)d.school?.drill?.start(d.random)
    this.runners=d.cast(ice).filter(p=>{
      if(!eligible(p.role,kind))return false
      if(p.role==='fish' && p.id>=58 && !d.derby?.enters(p.id-58))return false
      // A snail already on the bottom shouldn't win every lava game.
      // Raft and pipe users must reach a particular refuge regardless of height.
      if(ice && p.role==='snail' && this.tipped.has((p.body as {shell:number}).shell))return true
      if(p.role==='mouse' || p.role==='shrimp' || p.id===3 && !ice)return true
      if(['frog','octopus','spy','turtle','hermit','snail'].includes(p.role))
        return ice?p.position.y<=.07:p.position.y>=-.08
      return true
    }).map(p=>new Run(d,p,ice,this.tipped))
    this.lift=0
    this.leto=this.runners.find(r=>!ice && r.player.id===3)
    this.splint=this.runners.find(r=>r.player.id===5)
    const entered=new Set(this.runners.map(r=>r.player.body))
    for(const p of d.cast(ice))if(!entered.has(p.body))p.speech?.clear()
    for(const r of this.runners){
      const p=r.player
      if(p.speech && (p.id<=11 || (p.role==='fish' && p.id>=54) || this.random()<.23)){
        const text=p.role==='mantis'?(p.id===17?'Save the petals!':'I’m firewood!'):p.role==='fish'?fishLines[p.id-30]:lines[kind][p.id-1]??visitors[p.role]
        if(!text)continue
        p.speech.say(text,{delay:this.random()*5,important:p.id<=5,duration:2.1})
      }
    }
    this.announce(ice?'ICE! Probably.':'LAVA! Apparently.')
  }
  private announce(text:string){
    this.speakers.forEach(({speech},i)=>speech.say(text,{delay:i*.35,duration:2.25,important:true,tone:'startled'}))
  }
  private finish(){
    const kind=this.pending!,col=kind==='lava'?2:4,winners:number[]=[],entrants:number[]=[]
    this.rounds[kind==='lava'?0:1]++
    this.pendingRelease=this.runners.slice()
    for(const r of this.runners){
      const {id,name,speech}=r.player
      entrants.push(id)
      let score=this.scores.find(row=>row[0]===id)
      if(!score){score=[id,name,0,0,0,0];this.scores.push(score)}
      score[col]++
      const won=this.safe(r)
      if(won){
        score[kind==='lava'?3:5]++;winners.push(id)
        if(r.player.role==='snail'){
          this.snailWins++
          const {shell}=r.player.body as Snail
          if(this.tipped.has(shell))this.assists++
          this.d.report('snailWin',shell)
        }
      }
      if(id<=5 || this.random()<.12)speech?.say(id===5?(won?'Son?':'Did I win bingo?'):
        id===2?'Curious. Nothing happened.':won?'Safe!':'That counted?',{delay:this.random()*2})
    }
    if(this.rescued && this.leto?.arrived)this.d.helped()
    if(kind==='ice')this.d.school?.drill?.release()
    this.last={kind,winners,entrants,rescued:winners.includes(5)}
    // Bound departed recruits without ever evicting a current player
    // or either game's highest score.
    if(this.scores.length>96){
      const current=new Set(this.d.cast(true).map(p=>p.id))
      const top=new Set([...ranking(this.scores,'lava').slice(0,12),...ranking(this.scores,'ice').slice(0,12)].map(r=>r[0]))
      const keep=(row:Score)=>Number(current.has(row[0]) || top.has(row[0]))
      this.scores.sort((a,b)=>keep(b)-keep(a) || b[3]+b[5]-a[3]-a[5])
      this.scores.length=96
    }
    this.pending=undefined;this.stage='return';this.age=0
    this.d.report('result',winners.length,entrants.length,this.last.rescued)
    this.announce('False alarm. Again.')
    this.after=32
  }
  private move(dt:number){
    const returning=this.stage==='return'
    if(returning){
      for(const r of this.runners)if(r.player.role!=='fish')r.player.speech?.update(dt)
      if(this.age>.94)this.pendingRelease=this.pendingRelease.filter(r=>!r.release(dt))
    }else for(const r of this.runners){
      if(r.player.role==='fish')continue
      if(r===this.splint && this.leto?.carrying)r.player.speech?.update(dt)
      else r.step(dt)
    }
    if(this.leto?.carrying){
      const {mouse,leto}=this.d
      const dismount=returning && !this.pendingRelease.includes(this.leto)
      if(!this.rescued)this.passenger.subVectors(mouse.position,leto.position)
      this.rescued=true
      this.lift=Math.max(0,Math.min(1,this.lift+dt*(dismount?-2.7:3)))
      this.passenger.multiplyScalar(Math.exp(-dt*10))
      mouse.site={...leto.site}
      mouse.position.copy(leto.position).add(this.passenger)
      mouse.position.y+=.02+.34*this.lift
      mouse.facing.rotateTowards(leto.facing,dt*8)
      mouse.speed=0
      if(dismount && !this.lift){
        this.d.afterAlarm(false)
        this.leto.carrying=false
      }
    }
    if(returning && !this.leto?.carrying && !this.pendingRelease.length && this.age>2.4){
      this.runners=[];this.splint=this.leto=undefined
      this.d.ditto.move('idle')
      this.stage='idle'
      this.d.bulletin(this.last!.kind)
    }
  }
  update(dt:number){
    if(!dt)return
    const d=this.d,t=d.ditto
    this.age+=dt
    this.transmission.update(dt)
    for(const s of this.speakers)s.speech.update(dt)
    if(this.stage==='idle'){
      if(this.after>0){
        this.after-=dt
        if(this.after>0 && Math.floor(this.after/9)!==Math.floor((this.after+dt)/9)){
          const a=d.crew[this.random()<.5?0:1]
          if(!a.speech.text)a.say(a.index?'Possibly a weather report.':'Was that the warm-up?')
        }
      }
      return
    }
    if(this.holding){
      for(const a of d.crew)a.gesture=Math.max(0,a.gesture-dt)
      this.move(dt)
      if(this.stage==='race'){
        const last=Math.ceil(this.left)
        this.left=Math.max(0,this.left-dt)
        if(this.left<=5 && Math.ceil(this.left)!==last && this.left)d.sound('tick',this.antenna)
        if(last>13 && this.left<=13 && !this.rescued)d.mouse.say('Was that the dinner bell?',true)
        if(last>6 && this.left<=6)this.announce('Six seconds!')
        if(!this.left)this.finish()
      }
      return
    }
    this.warn(dt)
    t.step(dt,t.swimming?2.55:1.01)
    if(this.stage!=='button' && (this.signal-=dt)<=0){
      this.signal=5
      d.sound('signal',this.antenna)
      this.transmission.say(this.pending==='ice'?'Krr… w–t… fr–zz…':'Bzz… fl–r… l–va?',{important:true})
    }
    if(this.stage==='call' && t.resting){
      this.stage='listen';this.age=0
      t.say('Kshh… did you say…?',true)
      d.sound('static',this.antenna)
    }else if(this.stage==='listen' && this.age>=4){
      this.stage='button';this.age=0
      t.move('button',buttons[this.pending!])
      t.say(this.pending==='ice'?['Ice! Or rice?','Freeze? Or… cheese?']:['Lava! Or llama?','Hot floor? Or encore?'],true)
    }else if(this.stage==='button' && t.resting && this.age>=14.5 && d.milo.beat!=='fall'){
      t.gesture=.9
      this.alarm()
    }
  }
}
