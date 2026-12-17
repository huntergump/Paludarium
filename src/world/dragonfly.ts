import { Vector3 } from 'three'
import type { Report, Snapshot } from '../save.ts'
import { Speech, type Line } from './speech.ts'
import { banks } from './gatherings.ts'
import type { ShellGame, Sergeant } from './shellGame.ts'
import type { Sight } from './sight.ts'
import type { FlyPopulation } from './flies.ts'

type Row=NonNullable<Snapshot['dragonflies']>[number]
type Team=0|1
const names=['Ledger','Quill','Vesper','Echo','Sterling','Delta','Vector','Flint','Piper','Scout','Atlas','Indigo','Merit','Vale','Wren','Dash']
export const dragonflyName=(seed:number)=>names[seed%names.length]
const colours=[['Malachite',0x38d892],['Cobalt',0x479cff],['Saffron',0xffb122],['Carmine',0xff4936],
  ['Azure',0x56e2fa],['Iris',0xad87ff],['Rose',0xff68ae]] as const
const orders={patrol:'On patrol',watch:'On overwatch',meet:'Interviewing',scout:'Surveying the far bank',
  lookout:'Looking for Skiff',boarding:'Ready to catch Skiff',
  report:'Delivering field notes',swoop:'Making a tag',rescue:'On extraction duty',hunt:'Tracking a fly',evade:'Breaking contact',
  bait:'Drawing attention',decoy:'Leading the guard astray',inspect:'Investigating a decoy'}
const V=(x:number,y:number,z:number)=>new Vector3(x,y,z)
// The pair know this stretch of clear water, even out of sight of each other.
export const skiffPool={x:-5,z:6.15}
const sweepOffsets=[-4,0,4,-1]
const above=(p:Vector3,y:number)=>p.clone().setY(p.y+y)
const ranks=['Recruit','Private','Sergeant','Officer']
const briefs=['Filed. Eyes up.','Sightings logged.','Brief delivered.','No loose ends.']
const greetings=[
  ['Clean approach.','Likewise. Back to work.'],
  ['Excellent timing.','Down to the second.'],
  ['Sharp eyes, colleague.','Good perch. Great view.'],
  ['You saw nothing.','Off the record.'],
  ['Clean sweep.','Billable hours.'],
  ['Same airspace tomorrow?','Already booked.'],
]

export class Dragonfly {
  index:number
  alive=false
  pilot=false
  passenger=false
  watchingPlay=false
  watchingSubject?:Vector3
  seed=0
  team:Row['team']=-1
  role:Row['role']='wild'
  tasks=0
  rescues=0
  meals=0
  hunger=27
  fear=30
  loyalty=0
  intel:Report={}
  position=new Vector3()
  velocity=new Vector3()
  speech=new Speech()
  path:Vector3[]=[]
  order:keyof typeof orders='patrol'
  feintLeft=0
  time=0
  wait=0
  check=0
  cool=0
  patrol=0
  target=-1
  perch=false
  constructor(index:number){this.index=index}
  get name(){return dragonflyName(this.seed)}
  get colour(){return colours[Math.floor(this.seed/names.length)%colours.length]}
  get key(){return 8.5e8+this.seed%1e8}
  get level(){return this.tasks>=6?3:this.tasks>=3?2:this.tasks?1:0}
  get rank(){return ranks[this.level]}
  get status(){
    if(this.passenger)return 'Flying with Skiff'
    if(this.order==='lookout' && !this.path.length)return 'Waiting for Skiff to jump'
    return this.perch?'Holding position':orders[this.order]
  }
  get available(){return this.alive && this.team<0 && !this.pilot && !this.passenger && !this.watchingPlay}
  get risk(){return this.team<0?1-this.fear/100:.39+.004*this.loyalty+.065*this.level}
  get vision(){return 6.2+this.level*1.25}
  say(text:Line,important=false,delay=0){this.speech.say(text,{duration:1.8,important,delay,tone:'reply'})}
  snapshot():Row{
    const {seed,team,role,tasks,meals,rescues,hunger,fear,loyalty,position:p}=this
    return {seed,team,role,tasks,meals,rescues,hunger,fear,loyalty,cool:this.cool,spot:[p.x,p.y,p.z],intel:{...this.intel},
      ...(this.pilot?{pilot:true as const}:{})}
  }
}

export class AirCrew {
  readonly members=Array.from({length:7},(_,i)=>new Dragonfly(i))
  night=false
  private sweep=0
  get pilot(){return this.members.find(d=>d.alive && d.pilot)}
  private game:ShellGame
  private sight:Sight
  private food:FlyPopulation
  private random:()=>number
  private arrival=10
  private chat=10
  private exchange=0
  constructor(game:ShellGame,sight:Sight,food:FlyPopulation,random=Math.random){
    this.game=game;this.sight=sight;this.food=food;this.random=random
    game.airGuard=team=>{
      const d=this.crew(team,'defence')
      return d && !d.cool && (d.perch || d.order==='swoop' || d.order==='inspect')?d.position:undefined
    }
    for(let i=0;i<3;i++)this.spawn(this.members[i],i<2?V(i?14:-14,2.8,5.85):V(28,3,7))
    this.reservePilot()
  }
  // Bind the friendship to the individual, never to an array slot. Older
  // saves can arrive with all surviving dragonflies already employed.
  private reservePilot(){
    if(this.pilot)return
    const friend=this.members.filter(d=>d.available).at(-1)
    if(friend)friend.pilot=true
  }
  crew(team:number,role:Row['role']){return this.members.find(s=>s.alive && s.team===team && s.role===role)}
  private guest?:Dragonfly
  invite(plant:Vector3){
    if(this.guest?.alive && this.guest.team<0 && this.guest.path.length)return
    const visitors=this.members.filter(d=>d.available && d.order==='patrol')
      .sort((a,b)=>a.position.distanceToSquared(plant)-b.position.distanceToSquared(plant))
    this.guest=visitors.find(d=>this.go(d,'patrol',above(plant,1.3)))
  }
  snapshot(){return this.members.filter(s=>s.alive).map(s=>s.snapshot())}
  restore(rows:Row[]){
    for(const [index,d] of this.members.entries()){
      const row=rows[index],speech=d.speech
      Object.assign(d,new Dragonfly(index),{speech})
      speech.clear()
      if(!row)continue
      const {spot,...data}=row
      Object.assign(d,data,{alive:true,intel:{...row.intel}})
      d.position.set(...spot)
    }
    this.reservePilot()
  }
  private spawn(d:Dragonfly,p:Vector3){
    const speech=d.speech
    Object.assign(d,new Dragonfly(d.index),{speech,alive:true})
    speech.clear()
    d.seed=Math.floor(this.random()*8e8)
    while(this.members.some(a=>a!==d && a.alive && a.name===d.name))d.seed++
    d.position.copy(p)
    d.fear=20+this.random()*40
    d.hunger=15+this.random()*26
  }
  private visible(s:Dragonfly,p:Vector3,r:number){
    return s.position.distanceToSquared(p)<r*r && !this.sight.blocked(s.position,p)
  }
  // Try a direct flight, then a detour in the clear air in front of
  // the branches. No straight-line tags or rescues through cover.
  go(d:Dragonfly,order:Dragonfly['order'],to:Vector3){
    if(to.y<.09 || to.y>22 || Math.abs(to.x)>58 || to.z>9)return false
    const goal=d.path.at(-1)
    if(d.order===order && goal && goal.distanceTo(to)<.18)return true
    const p=d.position,blocked=(a:Vector3,b:Vector3)=>this.sight.blocked(a,b)
    let route=[to]
    if(blocked(p,to)){
      const a=V(p.x,Math.max(1.3,p.y),8.4),b=V(to.x,Math.max(1.3,to.y),8.4)
      if(blocked(p,a) || blocked(a,b) || blocked(b,to))return false
      route=[a,b,to]
    }
    d.path=route;d.order=order;d.perch=false;d.wait=0
    return true
  }
  private hire(d:Dragonfly,team:Team){
    if(!d.available)return
    const role=!this.crew(team,'recon')?'recon':!this.crew(team,'defence')?'defence':undefined
    if(!role)return
    d.team=team;d.role=role;d.loyalty=14
    d.wait=1.2;d.path=[];d.order='patrol'
    this.game.report('hire',{dragonfly:d.seed},this.game.pair[team].major,role)
    this.game.pair[team].say(d.name+', you’re hired.',0,true)
    d.say(role==='recon'?'Scope confirmed.':'Perimeter covered.',true,.72)
  }
  private award(d:Dragonfly,c:Sergeant,job:'rescue'|'report'|'swoop'){
    const before=d.level
    d.tasks++
    if(job==='rescue'){
      d.rescues++
      this.game.report('extract',{dragonfly:d.seed},c.major)
    }
    if(d.level>before)this.game.report('promotion',{dragonfly:d.seed},c.major,d.level)
    d.loyalty=Math.min(100,d.loyalty+11)
    c.signal=1.2
    const milestone=d.level>before || job!=='report'
    if(milestone || d.tasks%3===0){
      c.say(d.level>before?d.rank+' '+d.name+'.':job==='rescue'?'First-rate extraction.':'Textbook work.',0,milestone)
      const line:Line=job==='swoop'?['One pass. Done.','On time. On target.','Airspace clear.']:
        job==='report'?briefs[(d.index+d.tasks)%briefs.length]:['Case closed.','Package released.','No loose ends.']
      d.say(line,milestone,.74)
    }
    // A precise pass takes time to set up again. Leave a gap for a counter-raid.
    d.cool=job==='swoop'?58+this.random()*26:7
    d.wait=1.9;d.path=[];d.order='patrol';d.patrol=0
  }
  private rescue(d:Dragonfly){
    for(const team of [0,1] as const){
      const c=this.game.pair[team]
      if(!c.caged || c.underwater || (d.team!==team && d.team!==-1))continue
      const lead=this.crew(team,'defence')??this.crew(team,'recon')
      if(lead && lead!==d && c.caged<10)continue
      if(d.team<0 && (lead || c.caged<2.5))continue
      const latch=c.latch()
      if(this.visible(d,latch,.26)){
        if(d.team<0)this.hire(d,team)
        if(d.team!==team)continue
        if(c.caged<2.8){
          if(!d.speech.text)d.say('Hold still, Major.')
          return true
        }
        c.release('Back in business.')
        this.award(d,c,'rescue')
        const up=above(d.position,1.24)
        if(!this.sight.blocked(d.position,up))d.path=[up]
        return true
      }
      if(this.go(d,'rescue',above(latch,.091)))return true
    }
    if(d.order==='rescue'){d.order='patrol';d.path=[]}
    return false
  }
  private scout(d:Dragonfly,owner:Sergeant,rival:Sergeant){
    for(const other of this.members){
      if(!other.alive || other.team!==1-d.team)continue
      const key=other.role==='recon'?'airRecon':'airDefence'
      if(!d.intel[key] && this.visible(d,other.position,d.vision*(other.perch?.63:1))){
        d.intel[key]=[other.position.x,other.position.y]
      }
    }
    const eye=above(rival.position,.14)
    if(!rival.underwater && !rival.hiding && this.visible(d,eye,d.vision))d.intel.route=rival.lane
    const base=above(this.game.paths.nodes[rival.home],.32)
    if(!rival.moving && base.y>0 && this.visible(d,base,d.vision))d.intel.base=rival.base
    if(rival.trap){
      const tip=above(this.game.paths.point(rival.trap),.082)
      if(tip.y>0 && this.visible(d,tip,d.vision))d.intel.trap={...rival.trap}
    }
    if(d.order==='report' || Object.keys(d.intel).length && d.patrol>11){
      if(!owner.underwater && this.visible(d,owner.position,2.7)){
        this.game.brief(d.team,d.intel,{dragonfly:d.seed})
        this.award(d,owner,'report')
        d.intel={}
      }else this.go(d,'report',above(owner.position,Math.max(1,1.1-owner.position.y)))
      return
    }
    if(!d.path.length){
      const node=rival.bases[[0,1,3,4][Math.floor(this.random()*4)]]
      const p=above(this.game.paths.nodes[node],1.15)
      this.go(d,'scout',p)
    }
  }
  private watch(d:Dragonfly,c:Sergeant,foe:Sergeant){
    const tip=above(foe.position,.126)
    if(!c.caged && !d.cool && (d.perch || d.order==='swoop') &&
       foe.away && !foe.dive && !foe.underwater && !foe.hiding &&
       foe.job!=='retreat' && this.visible(d,tip,d.vision*(.58+.23*d.risk)*(d.order==='swoop'?1:foe.detectionScale))){
      if(d.order==='swoop' && this.visible(d,tip,.27)){
        if(this.game.defend(d.team,true,{dragonfly:d.seed}))this.award(d,c,'swoop')
      }else this.go(d,'swoop',tip)
      return
    }
    if(d.order==='swoop'){d.order='watch';d.path=[];d.cool=6}
    if(d.path.length || d.wait)return
    const t=c.side<0?.18:.82
    const site={edge:this.random()<.55?4:1,t}
    this.go(d,'watch',above(this.game.paths.point(site),.093))
  }
  private divert(d:Dragonfly,c:Sergeant){
    if(d.role!=='recon' || d.hunger>76 || !c.approaching || c.lane==='sand')return false
    const guard=this.crew(1-d.team,'defence')
    if(!guard || guard.cool || guard.passenger || guard.watchingPlay ||
      guard.order==='swoop' || guard.order==='rescue' || guard.order==='hunt')return false
    // Signal between the branches and the bank, then break to the OTHER
    // height. No response unless the sentry sees the scout in the open.
    const x=-c.side
    if(c.feint==='ready' && Math.abs(d.position.x)<29 && this.go(d,'bait',V(x*1.7,3.9,4.4))){
      this.game.sendScout(c)
      d.feintLeft=10
    }
    if(c.feint!=='sent' || d.order!=='bait' || !d.feintLeft)return false
    if(Math.abs(d.position.x)>5 || !this.visible(guard,d.position,guard.vision))return true
    const away=V(x*7.8,c.lane==='tree'?1.4:9.8,6.5)
    if(this.go(d,'decoy',away) && this.go(guard,'inspect',away.clone().add(V(0,.45,0)))){
      d.feintLeft=guard.feintLeft=5
      d.say(['False alarm. Billable.','Eyes on me. Move.','A textbook diversion.'],true)
      guard.say(['Checking a lead.','Contact. Investigating.','I have visual.'],false,.6)
      this.game.drawGuard(c,{dragonfly:d.seed})
    }
    return true
  }
  private decide(d:Dragonfly){
    if(d.order==='boarding')return
    if(!d.pilot && this.rescue(d))return
    if(d.wait && !(d.perch && d.role==='defence'))return
    const p=d.position
    if(d.team===-1 && !d.pilot){
      for(const c of this.game.pair){
        if(c.underwater || c.dive || c.detained || !this.visible(d,c.position,2.2))continue
        if(!this.crew(c.side<0?0:1,'defence'))continue
        d.fear=Math.min(100,d.fear+18)
        if(this.go(d,'evade',above(p,2.8)))return
      }
    }else if(d.team!==-1){
      const foe=this.game.pair[1-d.team]
      if(!foe.underwater && !foe.dive && !foe.detained && d.order!=='swoop' && this.visible(d,foe.position,.44)){
        if(this.random()>.42+.12*d.level){
          this.game.report('loss',{dragonfly:d.seed},foe.major,this.game.pair[d.team].major)
          d.alive=false
          foe.meals++
          foe.say('Grounded.',0,true)
          this.game.pair[d.team].say(d.name+'… solid operator.',.46,true)
          d.speech.clear()
          return
        }
        d.fear=85
        if(this.go(d,'evade',above(p,2.8)))return
      }
    }
    if(d.team!==-1){
      if(d.feintLeft && d.order==='decoy')return
      if(d.feintLeft && d.order==='inspect'){
        const foe=this.game.pair[1-d.team]
        if(!foe.away || foe.underwater || foe.dive || !this.visible(d,foe.position,1.6))return
        this.go(d,'swoop',above(foe.position,.126))
        return
      }
      if(this.divert(d,this.game.pair[d.team]))return
      if(d.order==='bait'||d.order==='decoy'||d.order==='inspect'){
        d.path=[];d.order='patrol'
      }
    }
    if(d.order==='hunt'){
      const fly=this.food.flies.find(f=>f.alive && f.id===d.target && !f.carried)
      if(fly && this.visible(d,fly.position,.39) && this.food.consume(fly.id,p,.39)){
        d.meals++;d.hunger=Math.max(0,d.hunger-60)
        d.wait=1.14;d.order='patrol';d.path=[]
        return
      }
      if(fly && this.visible(d,fly.position,3.5) && this.go(d,'hunt',fly.position.clone()))return
      d.order='patrol';d.path=[]
    }
    if(d.hunger>66 && d.order!=='report' && d.order!=='swoop'){
      const f=this.food.nearest(p,d.vision)
      if(f && !f.carried && this.food.flies.filter(f=>f.alive).length>8 && this.go(d,'hunt',f.position.clone())){
        d.target=f.id;return
      }
    }
    if(d.team!==-1){
      const c=this.game.pair[d.team],foe=this.game.pair[1-d.team]
      if(d.role==='recon')this.scout(d,c,foe)
      else this.watch(d,c,foe)
      return
    }
    if(d.pilot && !this.night){
      // The pilot knows their stretch of water, but has no idea when
      // school lets out. Hover low, check for ripples, then try again.
      if(d.order==='lookout' && d.path.length)return
      if(d.patrol>48 && !d.speech.text){
        d.say(['Skiff? That you?', 'Just a bubble.', 'Any minute now…', 'Saved you the front seat.'])
        d.patrol=0
      }
      const x=skiffPool.x+sweepOffsets[this.sweep++%sweepOffsets.length]
      if(!this.go(d,'lookout',V(x,1.1+this.random()*.64,skiffPool.z-.25+this.random()*.64)))d.wait=1
      return
    }
    if(d.available)for(const team of [0,1] as const){
      const c=this.game.pair[team]
      if(c.dive || c.underwater || c.moving || this.crew(team,'recon') && this.crew(team,'defence'))continue
      if(this.visible(d,c.position,1.84)){this.hire(d,team);return}
      if(this.visible(d,c.position,4+6*d.risk) && this.go(d,'meet',above(c.position,.78)))return
    }
    if(d.path.length)return
    const side=this.random()<.21?(p.x<0?1:0):(p.x<0?0:1)
    const spot=this.random()<.51?banks[side]:{edge:[0,1,2,3,4,5,18,25,21,28][Math.floor(this.random()*10)],t:.12+.76*this.random()}
    if(!this.go(d,'patrol',above(this.game.paths.point(spot),.094)))d.wait=1.1
  }
  fly(d:Dragonfly,dt:number){
    const to=d.path[0]
    if(!to){d.velocity.multiplyScalar(Math.exp(-dt*10));return}
    const speed=(d.order==='swoop' || d.order==='hunt'?7.6:3.85)+d.level*.58
    const dist=to.distanceTo(d.position)
    d.velocity.subVectors(to,d.position).normalize().multiplyScalar(speed)
    if(dist>dt*speed)d.position.addScaledVector(d.velocity,dt)
    else{
      d.position.copy(to);d.path.shift()
      if(!d.path.length && d.order==='lookout')d.wait=4+this.random()*4
      if(!d.path.length && ['patrol','watch','scout'].includes(d.order)){
        d.perch=d.order!=='scout'
        d.wait=d.order==='watch'?3+this.random()*4:1.6+4*this.random()
      }
    }
  }
  update(dt:number){
    if(!dt)return
    this.arrival-=dt;this.chat-=dt
    for(const d of this.members){
      if(!d.alive)continue
      d.time+=dt;d.patrol+=dt;d.speech.update(dt)
      if(d.passenger)continue
      if(d.watchingPlay){this.fly(d,dt);continue}
      d.hunger=Math.min(100,d.hunger+dt*.25)
      d.loyalty=Math.min(100,d.loyalty+(d.team<0?0:dt*.09))
      d.fear=Math.max(0,d.fear-dt*.23)
      d.wait=Math.max(0,d.wait-dt);d.cool=Math.max(0,d.cool-dt)
      d.feintLeft=Math.max(0,d.feintLeft-dt)
      d.check-=dt
      if(d.check<=0){
        d.check=d.order==='swoop' || d.order==='hunt'?.057:.22+this.random()*.12
        this.decide(d)
      }
      this.fly(d,dt)
    }
    if(this.arrival<=0 && this.members.filter(d=>d.alive && d.team<0).length<3){
      const slot=this.members.find(d=>!d.alive)
      if(slot){
        this.spawn(slot,V(this.random()<.5?-32:32,5,7.5))
        this.reservePilot()
      }
      this.arrival=8+this.random()*8
    }
    if(this.chat<=0){
      const a=this.members.find(s=>s.alive && s.team===0 && s.perch && !s.speech.text)
      const b=a && this.members.find(s=>s.alive && s.team===1 && !s.speech.text && this.visible(a,s.position,3))
      if(a && b){
        const [hello,reply]=greetings[this.exchange++%greetings.length]
        a.say(hello)
        b.say(reply,false,.9)
        this.chat=34
      }else this.chat=.65
    }
  }
}
