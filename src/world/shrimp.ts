import { MathUtils, Vector3 } from 'three'
import { habitatDay, type Report, type Snapshot } from '../save.ts'
import { bed, randomSource, type Limb } from './habitat.ts'
import { Navigation } from './navigation.ts'
import { MudPrank } from './mudPrank.ts'
import type { Octopus } from './octopus.ts'
import type { Bullfrog } from './bullfrog.ts'
import type { Chameleon } from './chameleon.ts'
import type { Sergeant, ShellGame } from './shellGame.ts'
import { Speech, type Line } from './speech.ts'
import type { Sight } from './sight.ts'
import type { SwimSpace } from './swim.ts'
import { banks, gardens } from './gatherings.ts'

type Save=NonNullable<Snapshot['shrimp']>[number]
type Role=Save['role']
type Team=Save['team']
const {clamp,damp}=MathUtils
const orders={
  rescue:'Releasing the latch',
  enter:'Emerging from the pipe',rest:'Tucked into cover',roam:'Exploring',food:'Grazing on algae',
  flee:'Tail-flipping away',watch:'Watching the crossing',charge:'Going for the tag',
  scout:'Scouting enemy waters',deliver:'Returning with intel',meet:'Approaching a crab',
  tail:'Shadowing the rival',
  bait:'Drawing attention',decoy:'Leading the guard astray',inspect:'Investigating a decoy',
  bargain:'Making a deal with Octa',stakeout:'Waiting by the bank',
  stalk:'Sneaking up on Gus',poke:'Tickling Gus',
}
type Order=keyof typeof orders
const names=['Miso','Pip','Mabel','Finch','Bean','Pesto','Otis','Basil','Nori','Dot','Cleo','Kit',
  'Waffle','Inky','Saffron','Mochi','Bert','Olive','Poppy','Hugo','Boba','Taffy','Fig','Lulu',
  'Minnow','Biscuit','Mango','Jasper','Clove','Pickle','Rue','Maple']
export const shrimpName=(seed:number)=>names[seed%names.length]
const paints=[
  ['Cherry',0xfa4337,0xffae42],['Lagoon',0x24dbc8,0x3681ed],['Honey',0xffb620,0xf56324],
  ['Orchid',0xcd62ee,0x7237c8],['Jade',0x9adc32,0x13ab87],['Rose',0xff7195,0xe32867],
  ['Cobalt',0x4b98ff,0x3044ce],['Tangerine',0xff7942,0xd73829],
] as const
const patterns=['bands','freckles','saddle','pinstripes']
const ranks=['Recruit','Private','Sergeant','Officer']
const V=(x:number,y:number,z:number)=>new Vector3(x,y,z)
export const pipe: Limb={
  points:[V(-3.52,-8.98,2.37),V(-3.52,-7.13,2.37),V(-3.52,-6.89,2.47),V(-3.52,-6.74,2.7),V(-3.52,-6.74,3.04)],
  radii:[.26,.26,.26,.26,.31],seed:413,
}
const mouth=pipe.points.at(-1)!
const exit=mouth.clone().add(V(0,0,.62))
const schoolSize=7

// Only a new, visible approach merits a comment. Neither bystander
// interrupts a meal or changes its plans on account of the shell game.
export function sidelines(game:ShellGame,sight:Sight,gus:Bullfrog,gandalf:Chameleon){
  const listeners=[gus,gandalf]
  const lines=[['Silly games…','Not getting involved…','Take the long way round.','My lily pad is neutral.'],
    ['I’m not here…','Good luck.','Your secret’s safe.','Please forget this twig.']]
  const near=[false,false],next=[0,0],turn=[0,0]
  let time=0,scan=0
  return (dt:number)=>{
    if(!dt)return
    time+=dt
    if(time<scan)return
    scan=time+.24
    listeners.forEach((r,i)=>{
      const close=game.pair.some(c=>c.position.distanceTo(r.position)<(near[i]?3.1:2.35) &&
        !sight.blocked(c.position,r.position))
      if(!close){near[i]=false;return}
      if(near[i] || time<next[i] || r.speech.text || r.hunting ||
          (i===0?gus.site==='mud':!!gandalf.leaf))return
      r.speech.say(lines[i][turn[i]++%lines[i].length],{tone:'quiet',duration:2})
      next[i]=time+14
      near[i]=true
    })
  }
}

export class Shrimp {
  readonly position=new Vector3()
  readonly velocity=new Vector3()
  readonly speech=new Speech()
  readonly index:number
  seed=0
  team:Team=-1
  role:Role='wild'
  order:Order='rest'
  feintLeft=0
  alive=false
  hunger=0
  fear=0
  loyalty=0
  meals=0
  tasks=0
  intel:Report={}
  returning=false
  path:Vector3[]=[]
  wait=0
  age=0
  think=0
  patrol=0
  cool=0
  alert=0
  nibble=0
  greeting=0
  colleague?:Shrimp
  flip=0
  hiding=0
  food=-1
  shot=0
  retired=0
  deal:Save['deal']=undefined
  jab=0
  target=new Vector3()
  origin=new Vector3()
  constructor(index:number){this.index=index}
  get name(){return shrimpName(this.seed)}
  get paint(){return paints[Math.floor(this.seed/names.length)%paints.length]}
  get pattern(){return patterns[Math.floor(this.seed/(names.length*paints.length))%patterns.length]}
  get design(){return this.paint[0]+' '+this.pattern}
  get level(){return this.tasks>=6?3:this.tasks>=3?2:this.tasks>=1?1:0}
  get rank(){return this.role==='wild'?'Independent':ranks[this.level]}
  get vision(){return 4.3+.66*this.level}
  get speed(){return (this.team<0?1.22:2.08)+.21*this.level}
  get status(){
    if(this.deal?.state==='retreat')return 'Watching Gus dive'
    if(this.order==='rest' && this.onMission)return 'Lying low'
    return this.greeting?'Algae break':orders[this.order]
  }
  get onMission(){return this.deal?.state==='active' || this.deal?.state==='retreat'}
  get safeFromOcta(){return this.onMission || this.deal?.state==='immune'}
  acceptDeal(){
    this.deal={state:'active',left:habitatDay,pokes:0,rest:0}
    this.order='bargain'
    this.path=[]
    this.velocity.setScalar(0)
    this.wait=3.1
    this.alert=this.flip=this.nibble=this.greeting=this.hiding=0
    this.say('Off the menu?',1.12,true)
  }
  get hidden(){return this.hiding>.68}
  get risk(){return this.team<0 || this.deal?.state==='failed'?1-this.fear/100:.36+.005*this.loyalty+.045*this.level}
  get carrying(){return Object.keys(this.intel).length>0}
  say(line:Line,delay=0,important=false){this.speech.say(line,{delay,tone:'reply',duration:1.85,important})}
  snapshot():Save{
    const {seed,role,team,fear,hunger,loyalty,meals,tasks,returning}=this
    const p=this.shot || this.jab?this.origin:this.order==='enter'?exit:this.position
    return {seed,spot:[p.x,p.y,p.z],team,role,fear,hunger,loyalty,meals,tasks,returning,intel:{...this.intel},
      deal:this.deal && {...this.deal}}
  }
}

type Algae={base:Vector3,position:Vector3,regrow:number}
export class Lagoon {
  readonly shrimp=Array.from({length:schoolSize},(_,i)=>new Shrimp(i))
  readonly algae:Algae[]=[]
  readonly game:ShellGame
  readonly octa:Octopus
  private sight:Sight
  readonly nav:Navigation
  private prank:MudPrank
  private random:()=>number
  private shelters:Vector3[]=[]
  private arrival=0
  private chat=0
  private scan=0
  private lastLoss=[-100,-100]
  time=0
  constructor(space:SwimSpace,sight:Sight,game:ShellGame,octa:Octopus,random=Math.random){
    this.nav=new Navigation(space,.11,[])
    this.game=game
    game.waterGuard=team=>{
      const s=this.crew(team,'defence')
      return s && !s.onMission && !s.alert && !s.cool && !s.hidden?s.position:undefined
    }
    this.sight=sight
    this.octa=octa
    this.prank=new MudPrank(octa,this.nav,sight,random)
    this.random=random
    // Survey the edges of real rock and root volumes. Prefer pockets that
    // break sightlines, keeping a full body length clear of the substrate.
    const rng=randomSource(436)
    for(let i=0;i<1450;i++){
      const p=V(rng()*104-52,-.64-rng()*6.5,rng()*6+1.48)
      if(!space.obstacle(p,.19) && space.solid(p,.62))this.shelters.push(p)
    }
    for(let i=0;i<22;i++){
      const base=this.water(V((i-10.5)*2.9,-1.03-rng()*5.8,3.15+rng()*3.8))
      if(base)this.algae.push({base,position:base.clone(),regrow:0})
    }
    for(const site of [...banks,...gardens]){
      const p=game.paths.point(site)
      p.y=p.y<0?p.y+1.33:-.93
      const base=this.water(p)
      if(base)this.algae.push({base,position:base.clone(),regrow:0})
    }
    for(const [i,x] of [-6.3,6.15,0].entries()){
      const s=this.shrimp[i]
      this.spawn(s)
      if(i<2){
        s.position.copy(this.water(V(x,-2.3,5.4))??exit)
        s.order='roam'
        s.wait=2+i*1.4
      }
    }
  }
  crew(team:number,role:Role){return this.shrimp.find(s=>s.alive && s.team===team && s.role===role)}
  get wild(){return this.shrimp.filter(s=>s.alive && s.team===-1).length}
  snapshot(){return this.shrimp.filter(s=>s.alive).map(s=>s.snapshot())}
  restore(rows:Save[],savedInMud=false){
    this.octa.accomplice=undefined
    for(const s of this.shrimp)s.alive=false
    for(const [i,row] of rows.entries()){
      const s=this.shrimp[i],{spot,intel,deal,...state}=row
      Object.assign(s,new Shrimp(i),state,{speech:s.speech})
      s.intel={...intel}
      s.deal=deal && {...deal}
      // A saved frog in flight is stored at the destination. He may
      // already have woken up by the time the habitat is reopened.
      if(s.onMission)this.octa.accomplice=s
      s.position.set(...spot)
      if(this.nav.space.obstacle(s.position,.11))s.position.copy(exit)
      s.alive=true
      s.order='roam'
      s.path=[]
      s.wait=s.shot=s.retired=0
      s.think=i*.05
      s.speech.clear()
      if(s.deal?.state==='retreat' && savedInMud)this.prank.settle(s,true)
    }
    this.arrival=5
  }
  private spawn(s:Shrimp){
    const seed=Math.floor(this.random()*8e8)
    // Reuse the slot and its balloon, never the previous occupant's identity.
    const other=this.shrimp.map(a=>a.name)
    const fresh=new Shrimp(s.index)
    fresh.seed=seed
    while(other.includes(fresh.name))fresh.seed++
    s.speech.clear()
    Object.assign(s,fresh,{speech:s.speech})
    s.alive=true
    s.position.copy(mouth)
    s.order='enter'
    s.fear=12+this.random()*41
    s.hunger=14+this.random()*32
  }
  private water(p:Vector3){
    const v=new Vector3()
    for(const dz of [0,.66,-.66,1.3,-1.3,2.4,4.5,6.2]){
      for(const dx of [0,-.77,.77,-1.65,1.65]){
        const z=clamp(p.z+dz,-9,7.74),x=p.x+dx
        v.set(x,clamp(p.y,bed(x,z)+1.07,-.52),z)
        if(!this.nav.space.obstacle(v,.18))return v
      }
    }
  }
  private go(s:Shrimp,order:Order,p:Vector3,wait=0){
    const path=this.nav.plan(s.position,p)
    if(!path)return false
    s.order=order
    s.path=path.slice(1)
    s.wait=wait
    return true
  }
  private pocket(s:Shrimp,threat?:Vector3){
    const p=s.position
    const options=this.shelters.filter(v=>v.distanceToSquared(p)<120 && (!threat ||
      v.distanceTo(threat)>p.distanceTo(threat)+1.2))
      .map(v=>({v,d:p.distanceTo(v)+this.random()*3})).sort((a,b)=>a.d-b.d).slice(0,7)
    if(threat){
      const hidden=options.find(({v})=>this.sight.blocked(threat,v))
      if(hidden)options.unshift(hidden)
    }
    for(const {v} of options){
      if(!this.go(s,threat?'flee':'rest',v,1.2+(1-s.risk)*7+this.random()*2))continue
      return true
    }
    return false
  }
  private flee(s:Shrimp,from:Vector3){
    s.greeting=0
    s.fear=Math.min(100,s.fear+17)
    s.alert=1.6
    s.flip=.54
    const away=s.position.clone().sub(from).normalize()
    for(const scale of [2.6,1.6,.8]){
      const p=s.position.clone().addScaledVector(away,scale)
      p.y=clamp(p.y,bed(p.x,p.z)+1.09,-.55)
      if(this.nav.space.clear(s.position,p,.11) && this.go(s,'flee',p,.32))return
    }
    this.pocket(s,from)
  }
  private hire(s:Shrimp,team:0|1){
    if(s.team!==-1)return
    const role=!this.crew(team,'recon')?'recon':!this.crew(team,'defence')?'defence':null
    if(!role)return
    s.team=team
    s.role=role
    s.loyalty=12
    s.order='roam'
    s.path=[]
    s.wait=1.7
    s.patrol=0
    const c=this.game.pair[team]
    c.signal=1.2
    this.game.report('hire',{shrimp:s.seed},c.major,role)
    c.say(s.name+', '+(role==='recon'?'find their HQ.':'hold the line.'))
    s.say(role==='recon'?'Do I get a desk?':'Is this overtime?',.76)
  }
  private award(s:Shrimp,rescue=false){
    const c=this.game.pair[Number(s.team)],old=s.level
    s.tasks++
    s.loyalty=Math.min(100,s.loyalty+9)
    c.signal=1.1
    if(rescue)this.game.report('extract',{shrimp:s.seed},c.major)
    if(old!==s.level)this.game.report('promotion',{shrimp:s.seed},c.major,s.level)
    c.say(old!==s.level?'Promoted. '+s.rank+' '+s.name+'!':rescue?'Good save, '+s.name+'.':s.role==='recon'?
      'Fine report, '+s.name+'.':'Perfect tag, '+s.name+'.',0,rescue || old!==s.level)
    s.say(rescue?'Overtime approved?':old!==s.level?['Algae on me!','Corner reef at last!','Updating my nameplate.']:
      s.role==='recon'?['Filed under shells.','See attached kelp.','Copied the whole reef.']:['Off reef duty.','Perimeter swept.'],.78)
  }
  // Resolve a close suction strike here so the normal vacancies, squad
  // reactions and escape behaviour stay consistent with other predators.
  ambush(s:Shrimp,from:Vector3,caught:boolean,rider:number){
    if(!s.alive || s.shot || s.onMission || s===this.octa.accomplice || s.hidden || s.alert>0 || s.order==='enter')return false
    if(!caught){this.flee(s,from);return false}
    this.eaten(s,undefined,rider)
    return true
  }
  private eaten(s:Shrimp,enemy?:Sergeant,rider?:number){
    if(!s.alive)return
    if(this.octa.accomplice===s)this.octa.accomplice=undefined
    const owner=s.team===-1?null:this.game.pair[s.team].major
    if(rider!==undefined)this.game.report('seahorseMeal',rider,s.seed)
    else this.game.report('loss',{shrimp:s.seed},enemy?.major??'octa',owner)
    s.alive=false
    s.greeting=0
    s.retired=enemy || rider!==undefined?0:.5
    s.speech.clear()
    if(enemy){
      enemy.meals++
      enemy.signal=.72
      enemy.say('Lunch intercepted.')
    }
    if(s.team>=0){
      const c=this.game.pair[Number(s.team)]
      c.say(s.name+'… a fine '+(s.role==='recon'?'scout.':'guard.'))
      this.lastLoss[s.team]=this.time
    }
    this.arrival=6+this.random()*8
  }
  private visible(a:Vector3,b:Vector3,range:number){
    return a.distanceToSquared(b)<range*range && !this.sight.blocked(a,b)
  }
  private gather(s:Shrimp,foe:Sergeant){
    const intel=s.intel,p=s.position
    if(intel.base===undefined && !foe.moving){
      const h=this.game.paths.dock(foe.home,new Vector3())
      h.y+=.31
      if(this.visible(p,h,8.6+s.level*1.35))intel.base=foe.base
    }
    if(!intel.route && this.visible(p,foe.position,foe.underwater?1.2:s.vision+3)){
      const lane=this.game.paths.edges[foe.site.edge].lane
      intel.route=lane==='root'?foe.lane:lane
    }
    if(!intel.trap && foe.trap){
      const tip=this.game.paths.point(foe.trap)
      tip.y+=.12
      if(this.visible(p,tip,s.vision+2))intel.trap={...foe.trap}
    }
    for(const other of this.shrimp){
      if(!other.alive || other.team!==1-s.team || other.role==='wild' ||
          intel[other.role]!==undefined)continue
      if(this.visible(p,other.position,s.vision*(other.hidden?.46:1)))
        intel[other.role]=[other.position.x,other.position.y]
    }
  }
  private scout(s:Shrimp,c:Sergeant,foe:Sergeant){
    if(!s.returning)this.gather(s,foe)
    if(s.carrying && (s.intel.base!==undefined || s.patrol>12+14*s.risk ||
        (s.patrol>5+6*s.risk && Object.keys(s.intel).length>1)))s.returning=true
    if(s.returning){
      if(this.visible(s.position,c.position,3.65) && !c.dive && !c.moving){
        this.game.brief(s.team,s.intel,{shrimp:s.seed})
        this.award(s)
        s.intel={}
        s.returning=false
        s.patrol=0
        s.wait=2
        s.path=[]
        s.order='rest'
        return
      }
      if(!s.path.length || s.path.at(-1)!.distanceTo(c.position)>4.2 && !s.cool){
        // Surface beneath a climbing commander and wait for a real rendezvous.
        const goal=this.water(c.position)
        if(goal && this.go(s,'deliver',goal))s.cool=1.35
      }
      return
    }
    if(s.path.length)return
    // Search likely sites from below. Only delivered observations can
    // change a commander's orders. The real base is never a routing input.
    const sites=foe.bases
    const node=sites[Math.floor(this.random()*sites.length)]
    const p=this.game.paths.nodes[node].clone()
    if(s.patrol<4 && this.random()<.52)p.set(foe.side*6,-4.9,5.2)
    else if(s.patrol<4 && c.known>=0 && this.random()<.48)p.copy(this.game.paths.nodes[sites[c.known]])
    p.y=p.y<0?p.y+1.47:-.66
    const goal=this.water(p)
    if(goal)this.go(s,'scout',goal,1)
  }
  // Navigation keeps a margin above the gravel. A short, visible swoop
  // lets a scout check a submerged crab's route or a guard make contact.
  private swoop(s:Shrimp,foe:Sergeant){
    s.origin.copy(s.position)
    s.target.copy(foe.position)
    if(s.role==='recon')s.target.lerp(s.origin,.12)
    s.shot=.001
    s.order=s.role==='recon'?'tail':'charge'
    s.path=[]
  }
  private tagRun(s:Shrimp,foe:Sergeant,dt:number){
    s.shot+=dt
    const t=Math.min(1,s.shot/.34)
    s.position.lerpVectors(s.origin,s.target,Math.sin(t*Math.PI))
    if(t>=.5 && s.order==='tail'){
      s.order='scout'
      if(this.visible(s.position,foe.position,.97)){
        if(foe.underwater && !foe.dive && foe.job!=='retreat' && s.position.distanceTo(foe.position)<.65 &&
            this.random()<.4-.075*s.level)this.eaten(s,foe)
        else this.gather(s,foe)
      }
    }else if(t>=.5 && s.order==='charge'){
      s.order='watch'
      if(foe.position.distanceTo(s.position)<.49 && !this.sight.blocked(foe.position,s.position)){
        if(this.random()<.26-.14*s.risk-.025*s.level)this.eaten(s,foe)
        else if(this.game.defend(s.team,false,{shrimp:s.seed}))this.award(s)
      }
    }
    if(t===1){s.shot=0;s.cool=1.8;s.flip=.25}
  }
  private shadow(s:Shrimp,foe:Sergeant){
    if(s.role!=='recon' || s.alert || s.cool || s.returning || s.intel.route ||
        (s.order!=='scout' && s.order!=='tail'))return false
    if(s.order!=='tail' && this.random()>.16+.62*s.risk)return false
    if(s.position.distanceTo(foe.position)<1.68){
      this.swoop(s,foe)
      return true
    }
    const goal=this.water(foe.position)
    return !!goal && this.go(s,'tail',goal)
  }
  private defence(s:Shrimp,c:Sergeant,foe:Sergeant){
    const p=s.position,d=p.distanceTo(foe.position)
    if(foe.away && foe.underwater && !foe.dive && foe.job!=='retreat' &&
        this.visible(p,foe.position,foe.sneaking?Math.max(1.68,6*foe.detectionScale):s.vision+1.65)){
      if(d<1.68){
        this.swoop(s,foe)
        return
      }
      const target=this.water(foe.position)
      if(target)this.go(s,'watch',target)
      return
    }
    if(s.path.length)return
    const crossing=this.game.paths.edges[7].sample(c.side<0?.31:.69,new Vector3())
    crossing.y+=1.2
    const goal=this.water(this.random()<.22?this.game.paths.nodes[c.side<0?9:10]:crossing)
    if(goal)this.go(s,'watch',goal,1.8+this.random()*3)
  }
  private graze(s:Shrimp){
    const items=this.algae.map((a,id)=>({a,id,d:s.position.distanceTo(a.position)}))
      .filter(({a})=>!a.regrow).sort((a,b)=>a.d-b.d)
    for(const {a,id} of items.slice(0,4)){
      if(!this.go(s,'food',a.position))continue
      s.food=id
      return true
    }
    return false
  }
  private rescue(s:Shrimp){
    if(s.onMission || s.alert || s.shot)return false
    for(const team of [0,1] as const){
      const c=this.game.pair[team]
      if(!c.caged || !c.underwater || s.team>=0 && s.team!==team)continue
      if(s.team===-1 && (c.caged<5 || this.shrimp.some(r=>r.alive && r.team===team && !r.onMission)))continue
      const latch=c.latch()
      if(s.position.distanceTo(latch)<.55 && !this.sight.blocked(s.position,latch)){
        if(c.caged<1)return true
        if(s.team===-1)this.hire(s,team)
        if(s.team!==team)return false
        c.release('Free at last!')
        this.award(s,true)
        s.order='roam';s.wait=1.25;s.path=[]
        return true
      }
      if(s.order==='rescue' && s.path.length)return true
      const point=this.water(latch)
      if(point && this.go(s,'rescue',point)){s.greeting=0;return true}
    }
    if(s.order==='rescue'){s.order='roam';s.path=[]}
    return false
  }
  private divert(s:Shrimp,c:Sergeant){
    if(s.role!=='recon' || s.hunger>80 || !c.approaching || c.lane!=='sand')return false
    const guard=this.crew(1-s.team,'defence')
    if(!guard || guard.onMission || guard.shot || guard.alert || guard.cool || guard.order==='rescue')return false
    // A conspicuous excursion above the sand pulls attention up towards
    // the roots. Both participants must have a navigable path.
    const x=-c.side
    if(c.feint==='ready' && Math.abs(s.position.x)<21){
      const start=this.water(V(x*1.8,-6.3,6.3))
      if(start && this.go(s,'bait',start)){
        s.feintLeft=11
        this.game.sendScout(c)
      }
    }
    if(c.feint!=='sent' || s.order!=='bait' || !s.feintLeft)return false
    if(Math.abs(s.position.x)>5 || !this.visible(guard.position,s.position,guard.vision))return true
    const away=this.water(V(x*6.8,-1.3,7)),follow=this.water(V(x*6.2,-1.8,7))
    if(away && follow && this.go(s,'decoy',away) && this.go(guard,'inspect',follow)){
      s.feintLeft=guard.feintLeft=6
      s.greeting=guard.greeting=0
      s.say(['Urgent kelp meeting!','Free algae upstairs!','Reef audit. This way!'])
      guard.say(['Was I copied?','On my way.','There goes lunch.'],.7)
      this.game.drawGuard(c,{shrimp:s.seed})
    }
    return true
  }
  private decide(s:Shrimp){
    const p=s.position,{octa:o,game}=this
    const nervous=s.deal?.state==='failed'
    if(!s.safeFromOcta && s.alert<=0 && o.act!=='hide' && o.act!=='sleep' && o.act!=='dig' &&
        this.visible(p,o.position,s.vision*(nervous?1.24:1)*(1-o.camo*.62))) {
      if(!s.hidden && s.nibble<.8 && this.random()<.83+.035*s.level-.24*o.camo){
        this.flee(s,o.position);return
      }
      if(s.hidden && s.hunger<85){s.wait=.9;return}
    }
    if(this.rescue(s))return
    if(s.team!==-1){
      const foe=game.pair[1-s.team]
      const threat=foe.underwater && !foe.dive && foe.job!=='retreat'
      // Still intercept a crab that passes within tag range.
      if(s.order==='inspect' && s.feintLeft && !s.onMission && (!threat || p.distanceTo(foe.position)>1.68))return
      // A scout watching the crossing can miss a claw coming up behind
      // it. Experienced scouts check their rear more often on patrol.
      const behind=(foe.position.x-p.x)*s.velocity.x+(foe.position.z-p.z)*s.velocity.z<0
      const surprise=s.role==='recon' && (foe.hiding || behind && !s.alert)
      const notice=surprise?.78+.24*s.level:s.vision
      if(threat && this.visible(p,foe.position,notice)){
        if(p.distanceTo(foe.position)<.65 && !s.hidden){
          if(this.random()<.67-.11*s.level){this.eaten(s,foe);return}
          this.flee(s,foe.position)
          return
        }
        if(!s.onMission && this.shadow(s,foe))return
        if(s.alert<=0 && (s.onMission || s.role==='recon' || s.cool || !foe.away || this.random()>.78+.21*s.risk)){
          this.flee(s,foe.position)
          return
        }
        if(!s.onMission && s.role==='defence' && foe.away && !s.alert){
          s.greeting=0
          this.defence(s,game.pair[s.team],foe)
          return
        }
      }
    }
    if(s.alert>0 || s.greeting || s.wait>0 && !s.path.length)return
    if(s.order==='food'){
      const a=this.algae[s.food]
      if(!a.regrow && p.distanceTo(a.position)<.39){
        a.regrow=19+this.random()*21
        s.hunger=Math.max(0,s.hunger-55)
        s.meals++
        s.nibble=1.45
        s.wait=1.45
        s.path=[]
        return
      }
      if(!a.regrow && s.path.length)return
      s.order='roam'
    }
    if(s.onMission){
      if(s.hunger>=76 && this.graze(s))return
      if(s.deal!.rest>0){
        if(!s.path.length && s.order!=='rest')this.pocket(s)
        return
      }
      this.prank.approach(s)
      return
    }
    if(s.team===-1){
      for(const team of [0,1] as const){
        const c=game.pair[team]
        if(c.dive || c.moving || this.time-this.lastLoss[team]<6 ||
          this.crew(team,'defence') && this.crew(team,'recon'))continue
        if(this.visible(p,c.position,2.22)){this.hire(s,team);return}
        if(c.position.y<1.35 && this.visible(p,c.position,7.4*s.risk+1.6)){
          const target=this.water(c.position)
          if(target && this.go(s,'meet',target))return
        }
      }
    }
    if(s.hunger>=(s.team<0?41+.29*s.fear:59+s.loyalty*.23) && this.graze(s))return
    if(s.team!==-1){
      const c=game.pair[s.team],foe=game.pair[1-s.team]
      if(s.order==='decoy' && s.feintLeft)return
      if(this.divert(s,c))return
      if(s.order==='decoy'||s.order==='inspect'||s.order==='bait'){
        s.order='roam';s.path=[]
      }
      if(s.role==='recon')this.scout(s,c,foe)
      else this.defence(s,c,foe)
      return
    }
    if(s.path.length)return
    if(s.order!=='rest' && (s.order==='flee' || this.random()<.88-.43*s.risk) && this.pocket(s))return
    const side=this.random()<.5?-1:1
    // Independent shrimp fan out toward the quieter banks. Scouts
    // and guards still follow their own orders around the crossing.
    const x=this.random()<.4?side*(5+this.random()*10):
      (Math.sign(p.x)||side)*(16+this.random()*30)
    const goal=this.water(V(x,-.8-this.random()*5,3.2+this.random()*4))
    if(goal)this.go(s,'roam',goal,1.3+this.random()*3)
  }
  private swim(s:Shrimp,dt:number){
    s.speech.update(dt)
    s.age+=dt
    s.hunger=Math.min(100,s.hunger+dt*.68)
    if(s.deal?.state==='failed')s.fear=Math.max(85,s.fear-dt*.12)
    else if(s.team<0)s.fear=Math.max(0,s.fear-dt*(s.hidden?1.7:.23))
    if(s.team>=0){
      s.loyalty=Math.min(100,s.loyalty+dt*.125)
      s.patrol+=dt
    }
    s.nibble=Math.max(0,s.nibble-dt)
    s.greeting=Math.max(0,s.greeting-dt)
    if(!s.colleague?.alive)s.greeting=0
    s.cool=Math.max(0,s.cool-dt)
    s.feintLeft=Math.max(0,s.feintLeft-dt)
    s.alert=Math.max(0,s.alert-dt)
    s.flip=Math.max(0,s.flip-dt)
    if((s.onMission || s.jab) && this.prank.update(s,dt))return
    if(s.order==='enter'){
      s.position.lerpVectors(mouth,exit,Math.min(1,s.age/1.45))
      if(s.age>=1.45)s.order='roam'
      return
    }
    if(s.shot){this.tagRun(s,this.game.pair[1-s.team],dt);return}
    if(!s.path.length)s.wait=Math.max(0,s.wait-dt)
    const resting=s.wait>0 || (s.onMission && s.deal!.rest>0)
    const cover=!s.path.length && resting && (s.order==='rest' || s.order==='watch' || s.order==='flee')
    s.hiding=damp(s.hiding,cover?1:0,6+s.level*2,dt)
    s.think-=dt
    if(s.think<=0){
      s.think=.17+this.random()*.08
      this.decide(s)
      if(!s.alive || s.shot)return
    }
    this.followPath(s,dt)
  }
  followPath(s:Shrimp,dt:number){
    if(s.greeting || !s.path.length){s.velocity.multiplyScalar(Math.exp(-dt*9));return}
    const target=s.path[0],d=s.position.distanceTo(target)
    const rate=s.flip?6.45:s.order==='flee'?3.24:s.order==='watch'?s.speed*1.27:s.speed
    const step=Math.min(d,dt*rate*(.94+.14*Math.sin(s.age*7)))
    s.velocity.subVectors(target,s.position).normalize().multiplyScalar(rate)
    if(step===d){s.position.copy(target);s.path.shift()}
    else s.position.addScaledVector(s.velocity,step/rate)
  }
  private encounters(){
    const o=this.octa
    if(o.wantsShrimp){
      const prey=this.shrimp.filter(s=>o.canCatch(s) &&
        (!s.hidden || s.position.distanceTo(o.position)<1.24-.18*s.level))
        .sort((a,b)=>a.position.distanceToSquared(o.position)-b.position.distanceToSquared(o.position))
      for(const s of prey)if(o.huntShrimp(s,()=>this.eaten(s)))break
    }
    if(this.chat>0)return
    for(const a of this.shrimp){
      if(!a.alive || a.team!==0 || a.speech.text || a.alert || a.shot || a.onMission)continue
      const b=this.shrimp.find(b=>b.alive && b.team===1 && !b.speech.text && !b.alert && !b.shot && !b.onMission &&
        this.visible(a.position,b.position,2.65))
      if(!b)continue
      const line=[
        ['Great reef report.','Loved your kelp charts.'],
        ['Big pitch at the pipe?','Just a quick debrief.'],
        ['Tide tables look great.','All in the current draft.'],
        ['Taking a bubble break?','Right after low tide.'],
        ['Sharp fins today.','Big meeting at the pipe.'],
        ['Congrats on the promotion!','Thanks! Algae later?'],
        ['Nice tail flip in there.','You saved my shell.'],
        ['Algae break?','Meet you by the bubbles.'],
        ['Good shift on the sand?','All quiet on the clam front.'],
        ['Slick work on patrol.','You get the best hiding spots.'],
        ['Your scout notes sing.','I owe you a round of algae.'],
      ]
      const [hello,reply]=line[Math.floor(this.random()*line.length)]
      a.colleague=b
      b.colleague=a
      a.greeting=b.greeting=2.85
      a.say(hello);b.say(reply,1.08)
      this.chat=18+this.random()*18
      return
    }
  }
  update(dt:number){
    if(dt<=0)return
    this.time+=dt
    this.chat-=dt
    this.scan-=dt
    this.arrival-=dt
    for(const [i,a] of this.algae.entries()){
      a.regrow=Math.max(0,a.regrow-dt)
      a.position.copy(a.base)
      a.position.y+=Math.sin(this.time*.64+i)*.061
      a.position.x+=Math.cos(this.time*.44+i)*.042
    }
    for(const s of this.shrimp){
      if(s.alive)this.swim(s,dt)
      else if(s.retired>0){
        s.retired=Math.max(0,s.retired-dt)
        s.position.lerp(this.octa.position,1-Math.exp(-dt*6))
      }
    }
    if(this.scan<=0){
      this.scan=.16
      this.encounters()
      if(this.arrival<=0 && this.wild<3){
        const vacancy=this.shrimp.find(s=>!s.alive && !s.retired)
        if(vacancy){this.spawn(vacancy);this.arrival=5+this.random()*6}
      }
    }
  }
}
