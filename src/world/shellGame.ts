import { MathUtils, Quaternion, Vector3 } from 'three'
import { CrabPaths, type Lane, type Leg, type Station } from './crabPaths.ts'
import { baseNodes, sites } from './crabSites.ts'
import type { Sight } from './sight.ts'
import { Speech, type Line } from './speech.ts'
import type { Recruit, Report, Reporter, Snapshot } from '../save.ts'

const {clamp,damp,smoothstep}=MathUtils
const plans=['High wire','Low profile','Silent running','Double bluff','Look alive','Fresh supply'] as const
const jobs={
  brief:'Planning a raid',set:'Setting a trap',guard:'Lying in wait',raid:'Raiding the rival base',
  haul:'Escaping with a shell',retreat:'Tagged · heading home',recover:'Recovering the shell',
  search:'Combing the sand',return:'Restocking the base',intercept:'Closing in',patrol:'Checking the perimeter',
  move:'Moving headquarters',scout:'Searching for the rival base',
}
type Job=keyof typeof jobs
type Save=NonNullable<Snapshot['crabs']>[number]
const lanes:Lane[]=['tree','bank','sand']
const bridge=(lane:Lane)=>lane==='tree'?4:lane==='sand'?7:1
// Seconds from delivery. Patrol positions go stale sooner than structures.
const lifetime={base:180,route:28,trap:120,recon:40,defence:55,airRecon:40,airDefence:55}
const subjects=Object.keys(lifetime) as (keyof Report)[]
const up=new Vector3(0,1,0)

export class Sergeant {
  readonly side:number
  readonly name:string
  readonly bases:readonly number[]
  base=0
  moves=0
  // Only sightings and visits change this crab's map of enemy territory.
  // A remembered site can be wrong. A set bit means a site was checked.
  known=0
  checked=0
  intel:Report={}
  intelLeft:Partial<Record<keyof Report,number>>={}
  spent?:Station
  failures=0
  failedLane?:Lane
  setbacks:NonNullable<Save['setbacks']>=[]
  watching=false
  feint:'ready'|'sent'|'bit'='ready'
  reports=0
  meals=0
  readonly position=new Vector3()
  readonly facing=new Quaternion()
  readonly speech=new Speech()
  readonly site:Station
  goal:Station
  route:Leg[]=[]
  lane:Lane='bank'
  job:Job='brief'
  plan=0
  loot:Save['loot']='none'
  shells=1
  captures=0
  tags=0
  tagger?:Recruit
  get major(){return this.side<0?'vlad' as const:'carmilla' as const}
  sprung=0
  trap?:Station
  trapKind:NonNullable<Save['trapKind']>='leaf'
  caged=0
  shock=0
  opening=0
  get detained(){return this.caged>0 || this.shock>0}
  latch(){return new Vector3(0,.61,0).applyQuaternion(this.facing).add(this.position)}
  get trapName(){return {leaf:'Snap leaf',cage:'Cage',spark:'Static shock'}[this.trapKind]}
  drop?:Station
  balance=0
  wait=0
  age=0
  distance=0
  speed=0
  cover=0
  peek=0
  signal=0
  flinch=0
  dive=0
  flight=0
  diveStart=new Vector3()
  diveEnd=new Vector3()
  pause=0
  chase=0
  lastTrap=-1
  private contact=new Quaternion()
  private normal=new Vector3()
  private paths:CrabPaths
  constructor(paths:CrabPaths,id:number){
    this.paths=paths
    this.bases=baseNodes[id]
    this.side=id?1:-1
    this.name=id?'Carmilla':'Vlad'
    this.site=paths.station(this.home)
    this.goal={...this.site}
    this.pose(0)
  }
  get home(){return this.bases[this.base]}
  get destination(){return this.bases.indexOf(this.paths.node(this.goal))}
  get moving(){return this.job==='move'}
  get lift(){
    if(!this.moving)return 0
    return this.route.length?1-smoothstep(this.wait,0,1.25):smoothstep(this.wait,0,1.25)
  }
  get planName(){
    if(this.caged)return this.underwater?'Awaiting shrimp':'Awaiting air support'
    if(this.shock)return 'Regain composure'
    if(this.moving)return 'Move HQ'
    if(this.watching)return 'Time the crossing'
    if(this.feint!=='ready' && this.approaching)return 'Draw the guard away'
    if(this.job==='scout')return 'Find their base'
    if(this.job==='guard' || this.job==='patrol' || this.job==='set')return 'Defend the base'
    if(this.job==='brief')return 'New orders'
    if(this.job==='intercept')return 'Cut them off'
    if(this.job==='recover' || this.loot==='own')return 'Salvage'
    if(this.job==='retreat')return 'Regroup'
    if(this.flanking)return 'Flank the sentry'
    return plans[this.plan]
  }
  get away(){return this.position.x*this.side<0}
  get underwater(){return this.position.y<0}
  get outbound(){return this.job==='raid' || this.job==='scout'}
  get approaching(){
    return this.outbound && !this.away && !this.dive && this.failures>=3 &&
      Math.abs(this.position.x)<17 && this.route.some(l=>l.edge===bridge(this.lane))
  }
  get atCrossing(){return this.route[0]?.edge===bridge(this.lane)}
  get hiding(){return this.pause>0 || this.job==='guard' && this.route.length===0}
  get flanking(){return this.failures>=2 && (this.job==='raid' || this.job==='scout' || this.job==='haul')}
  get sneaking(){return this.flanking && Math.abs(this.position.x)<9}
  // After four failed sorties, hug cover through the crossing, then sprint.
  // A guard already in pursuit, a trap or direct contact still counts.
  get breakout(){return this.flanking && this.failures>=4}
  get detectionScale(){return !this.sneaking?1:this.breakout?.21:.42}
  get status(){
    if(this.caged)return 'Caged · '+Math.floor(this.caged)+'s'
    if(this.shock)return 'Positively shocked'
    if(this.opening)return 'Released!'
    if(this.moving){
      if(!this.route.length)return 'Setting up camp'
      if(this.wait)return 'Packing the shells'
      return 'Moving to '+sites[this.destination]
    }
    if(this.dive)return this.underwater?'Sinking to the sand':'Overboard!'
    if(this.watching)return 'Watching the patrol'
    if(this.feint==='bit' && this.atCrossing)return 'Slipping past the guard'
    if(this.hiding)return this.peek>.65?'Scouting':'Under cover'
    if(this.job==='guard')return this.wait?'Arming the trap':'Moving to cover'
    return jobs[this.job]
  }
  get nextNode(){
    const step=this.route[0]
    return step?this.paths.node(step):this.paths.node(this.site)
  }
  get laneName(){
    if(this.dive)return 'Water'
    const node=this.paths.node(this.site)
    if(node>=0 && node<12)return node<4?'Shore':node<8?'Trees':'Seabed'
    if(node>=12)return this.underwater?'Seabed':this.position.y<2?'Shore':'Trees'
    return {root:'Roots',tree:'Trees',bank:'Shore',sand:'Seabed'}[this.paths.edges[this.site.edge].lane]
  }

  say(text:Line,delay=0,important=false){this.speech.say(text,{duration:1.9,tone:this.side<0?'plain':'reply',delay,important})}
  release(message:string){
    if(!this.caged)return
    this.caged=0
    this.opening=this.wait=.72
    this.say(message,0,true)
  }
  salute(){
    this.signal=1.2
    this.say(this.caged?'I have a plan.':this.side<0?'Classified.':'At ease, civilian.',0,true)
  }
  go(job:Job,goal:Station,lane?:Lane){
    if(!this.outbound || (job!=='raid' && job!=='scout'))this.feint='ready'
    this.watching=false
    this.job=job
    this.goal={...goal}
    this.lane=lane??this.paths.edges[goal.edge].lane
    this.pause=this.age=this.wait=0
    // Penalise a repeatedly intercepted approach even when we change
    // crossings. A dangerous edge is still usable if it's the only way in.
    let risk:Map<number,number>|undefined
    if(this.flanking){
      risk=new Map()
      for(const loss of this.setbacks){
        if(loss.edge===bridge(loss.lane))continue
        const weight=loss.by==='crab'?17:loss.by==='trap'?3:9
        const penalty=weight*(loss.haul===(job==='haul')?1:.55)
        risk.set(loss.edge,Math.min(38,(risk.get(loss.edge)??0)+penalty))
      }
    }
    this.route=this.paths.route(this.site,goal,lane,this.outbound?this.lastTrap:-1,false,risk)
  }
  homeward(job:Job,lane?:Lane){this.go(job,this.paths.station(this.home),lane)}
  private pose(dt:number){
    const node=this.paths.node(this.site)
    const site=node<0?this.site:this.paths.station(node)
    this.paths.point(site,this.position,this.contact)
    // Crabs sidestep. Pick the heading with the broad side of the face
    // outward on both the ascent and the descent of a root.
    if(this.normal.set(0,0,1).applyQuaternion(this.contact).z<0){
      this.contact.multiply(turn)
    }
    if(!dt)this.facing.copy(this.contact)
    else this.facing.rotateTowards(this.contact,dt*8)
    this.position.addScaledVector(this.normal.copy(up).applyQuaternion(this.contact),.106-.059*this.cover)
    this.position.z-=.045*this.cover
  }
  beginDive(node:number){
    this.diveStart.copy(this.position)
    this.diveEnd.copy(this.paths.nodes[node+4])
    // Short leg push, free fall in air, then water drag. At 98.1 dm/s²
    // the 8 dm/s upward impulse lifts the body only about 3.3 cm.
    this.flight=(8+Math.sqrt(64+196.2*this.diveStart.y))/98.1
    this.dive=.0001
    this.pause=0
    this.say(this.side<0?'Tactical exit!':'Missed me.')
  }
  private fall(dt:number,ripple:(p:Vector3,jump?:boolean)=>void){
    const old=this.dive
    this.dive+=dt
    const t=this.dive,air=this.flight
    const a=this.diveStart,b=this.diveEnd
    const u=Math.min(1,t/air)
    this.position.lerpVectors(a,b,u)
    this.position.y=a.y+8*t-49.05*t*t
    if(t>=air){
      this.position.y=-(t-air)*3.68-1.44*(1-Math.exp(-(t-air)*6))
      if(old<air)ripple(this.position.clone().setY(0),true)
      if(this.position.y<=b.y+.106){
        Object.assign(this.site,this.paths.station(this.paths.node(this.site)+4))
        this.dive=0
        this.go(this.job,this.goal,'sand')
        this.pose(dt)
      }
    }
  }

  remember(report:Report){
    // A courier may still be carrying a sighting of a trap we just sprang.
    const fresh={...report}
    if(fresh.trap && this.spent?.edge===fresh.trap.edge && this.spent.t===fresh.trap.t)delete fresh.trap
    for(const key of subjects)if(fresh[key]!==undefined)this.intelLeft[key]=lifetime[key]
    if(fresh.trap)this.lastTrap=fresh.trap.edge
    Object.assign(this.intel,fresh)
  }
  private forget(dt:number){
    for(const key of subjects){
      const left=this.intelLeft[key]
      if(left===undefined)continue
      if(left>dt){this.intelLeft[key]=left-dt;continue}
      delete this.intelLeft[key]
      delete this.intel[key]
      if(key==='trap')this.lastTrap=-1
    }
  }
  step(dt:number,ripple:(p:Vector3,jump?:boolean)=>void){
    this.forget(dt)
    this.speech.update(dt)
    this.signal=Math.max(0,this.signal-dt)
    this.flinch=Math.max(0,this.flinch-dt)
    this.balance=clamp(this.balance+dt*(this.underwater?-.75:.25),-60,60)
    this.chase=Math.max(0,this.chase-dt)
    this.opening=Math.max(0,this.opening-dt)
    if(this.detained){
      this.speed=0
      if(this.caged)this.caged=Math.min(86400,this.caged+dt)
      this.shock=Math.max(0,this.shock-dt)
      return false
    }
    if(this.dive){this.fall(dt,ripple);return false}
    this.pause=Math.max(0,this.pause-dt)
    if(!this.pause)this.watching=false
    const hiding=this.hiding
    this.cover=damp(this.cover,hiding?1:this.sneaking?.38:0,10,dt)
    this.peek=damp(this.peek,hiding && Math.sin(this.age*3.45)>.04?1:0,14,dt)
    const leg=this.route[0]
    const moving=leg && !this.pause && this.wait<=0 && this.cover<.45
    const sprint=this.breakout && (this.away || this.sneaking)
    const pace=this.job==='intercept'?2.43:sprint?2.25:this.job==='retreat'?2.12:this.moving?1.33:this.loot!=='none'?1.39:1.68
    // Vlad is the quicker runner. Carmilla has the easier bank to defend.
    const speed=pace*(this.side<0?1.02:1)*(this.underwater?.95:1)*(.92+.16*Math.sin(this.age*7))
    this.speed=damp(this.speed,moving?speed:0,13,dt)
    this.age+=dt
    if(this.moving && this.route.length && this.wait>1.25 && this.wait-dt<=1.25){
      this.say(this.side<0?'Leave no forwarding address.':'Pack light. Take everything.')
    }
    this.wait=Math.max(0,this.wait-dt)
    let arrived=false
    if(moving){
      if(this.site.edge!==leg.edge){this.site.edge=leg.edge;this.site.t=leg.from}
      const e=this.paths.edges[leg.edge],gap=leg.t-this.site.t
      const step=Math.min(Math.abs(gap)*e.length,dt*speed)
      this.distance+=step
      if(step>=Math.abs(gap)*e.length){
        this.site.t=leg.t
        this.route.shift()
        arrived=true
      }else this.site.t+=Math.sign(gap)*step/e.length
    }
    const wet=this.underwater
    this.pose(dt)
    if(wet!==this.underwater)ripple(this.position)
    return arrived
  }

  snapshot():Save{
    const {site,goal,job,lane,plan,loot,shells,captures,tags,sprung,trap,drop,balance,wait,pause,lastTrap}=this
    return {site:{...site},goal,job,lane,plan,loot,shells,captures,tags,sprung,trap,drop,balance,wait,pause,lastTrap,
      trapKind:this.trapKind,caged:this.caged,shock:this.shock,
      dive:this.dive,base:this.base,known:this.known,checked:this.checked,moves:this.moves,
      intel:{...this.intel},intelLeft:{...this.intelLeft},spent:this.spent,
      failures:this.failures,failedLane:this.failedLane,setbacks:this.setbacks.slice(),reports:this.reports,meals:this.meals}
  }
  restore(save:Save){
    Object.assign(this.site,save.site)
    this.lastTrap=save.lastTrap
    this.base=save.base??0
    this.known=save.known??0
    this.checked=save.checked??0
    this.moves=save.moves??0
    this.intel={}
    this.spent=save.spent
    this.intelLeft={}
    this.remember(save.intel??{})
    if(this.lastTrap!==-1 && !this.intel.trap)this.intelLeft.trap=12
    Object.assign(this.intelLeft,save.intelLeft)
    this.failures=save.failures??0
    this.failedLane=save.failedLane
    this.setbacks=save.setbacks?.slice()??[]
    this.feint='ready'
    this.reports=save.reports??0
    this.meals=save.meals??0
    this.go(save.job,save.goal,save.lane)
    if(this.moving && this.destination<0)this.homeward('retreat')
    const {shells,captures,tags,sprung,trap,drop,loot,plan,wait,pause,balance}=save
    Object.assign(this,{shells,captures,tags,sprung,trap,drop,loot,plan,wait,pause,balance})
    this.trapKind=save.trapKind??'leaf'
    this.caged=this.job==='retreat'?save.caged??0:0
    this.shock=this.job==='retreat'?save.shock??0:0
    this.cover=this.hiding?1:0
    this.pose(0)
    const node=this.paths.node(this.site)
    if(save.dive && (node===5 || node===6)){
      this.beginDive(node)
      this.fall(save.dive,()=>{})
      this.speech.clear()
    }
  }
}

const turn=new Quaternion().setFromAxisAngle(up,Math.PI)
export class ShellGame {
  report:Reporter=()=>{}
  airGuard?:(team:number)=>Vector3|undefined
  waterGuard?:(team:number)=>Vector3|undefined
  readonly pair:[Sergeant,Sergeant]
  readonly paths:CrabPaths
  private random:()=>number
  private sight:Sight
  private ripple:(p:Vector3,jump?:boolean)=>void
  private point=new Vector3()
  private eye=new Vector3()
  private scan=0
  constructor(paths:CrabPaths,sight:Sight,ripple:(p:Vector3,jump?:boolean)=>void,random=Math.random){
    this.paths=paths
    this.sight=sight
    this.random=random
    this.ripple=ripple
    this.pair=[new Sergeant(paths,0),new Sergeant(paths,1)]
    for(const c of this.pair)c.wait=1.7+random()*4.3
  }
  snapshot():NonNullable<Snapshot['crabs']>{return [this.pair[0].snapshot(),this.pair[1].snapshot()]}
  restore(save:NonNullable<Snapshot['crabs']>){
    this.pair.forEach((c,i)=>c.restore(save[i]))
  }
  private draw(c:Sergeant):Lane{
    // A dry spell makes the next expedition a chance to re-wet gills.
    const r=this.random()
    return c.balance>16?'sand':r<(c.balance<0?0:.14)?'sand':r<.57?'tree':'bank'
  }
  // The same territorial rules and shell recovery apply to a sentry's tag.
  defend(team:number,air=false,tagger?:Recruit){
    const owner=this.pair[team],rival=this.pair[1-team]
    if(owner.caged || !rival.away || rival.underwater===air || rival.dive || rival.job==='retreat')return false
    this.tag(owner,rival,false,tagger)
    return true
  }
  sendScout(c:Sergeant){
    c.feint='sent'
    c.signal=1.15
    c.say(c.side<0?['Give them a show.','Decoy. On my mark.']:['Make it convincing.','Send them sightseeing.'])
  }
  drawGuard(c:Sergeant,scout:Recruit){
    c.feint='bit'
    this.report('decoy',scout,c.major)
    c.say(c.side<0?['Heh. Took the bait.','A masterstroke. Mine.','Steady. Now move.']:
      ['Right on cue.','Do enjoy the detour.','No applause. Yet.'],.5)
  }
  brief(team:number,intel:Report,scout?:Recruit){
    const c=this.pair[team],foe=this.pair[1-team]
    const previous=c.known,avoid=c.lastTrap
    c.remember(intel)
    c.reports++
    if(intel.base!==undefined){
      if(scout && intel.base!==previous && intel.base===foe.base)this.report('discovery',scout,c.major)
      c.known=intel.base
      c.checked=0
    }
    // Only re-plan an outbound raid. Never interrupt an escape, delivery or dive.
    if(previous===c.known && (avoid===c.lastTrap || c.lastTrap!==bridge(c.lane)))return
    if(!c.dive && !(foe.caged && foe.drop) && (c.job==='scout' || c.job==='raid') && c.known>=0){
      const lane=bridge(c.lane)===c.lastTrap?c.lane==='bank'?'tree':'bank':c.lane
      c.go('raid',this.paths.station(foe.bases[c.known]),lane)
    }
  }
  private relocate(c:Sergeant){
    // A captured shell buys a single move. Keep the first move close
    // enough to see the new tactic early in a fresh habitat.
    // Budget for the longer submerged return trips before choosing the hollow.
    const options=c.bases.map((_,slot)=>slot).filter(slot=>
      slot!==c.base && (slot!==2 || c.balance>=10) && (c.moves>0 || slot<4))
    const next=options[Math.floor(this.random()*options.length)]
    c.go('move',this.paths.station(c.bases[next]))
    c.wait=3.25
  }
  private scout(c:Sergeant,foe:Sergeant,lane?:Lane){
    // Search nearby unchecked sites first, sometimes taking a longer bet.
    // The actual location isn't consulted when picking a destination.
    if(c.checked===(1<<sites.length)-1)c.checked=0
    let best=Infinity,target=0
    for(const [i,node] of foe.bases.entries()){
      if(c.checked & (1<<i))continue
      const score=c.position.distanceTo(this.paths.nodes[node])+this.random()*15
      if(score<best){best=score;target=node}
    }
    c.go('scout',this.paths.station(target),lane)
  }
  private observe(c:Sergeant,foe:Sergeant){
    if(c.dive || (c.hiding && c.peek<.5))return
    const packed=foe.moving
    if(packed?(c.known<0 || foe.lift<.2):c.known===foe.base)return
    if(packed)this.point.copy(foe.position).addScaledVector(up,.31)
    else this.paths.dock(foe.home,this.point).addScaledVector(up,.28)
    this.eye.copy(c.position).addScaledVector(up,.1)
    if(this.eye.distanceToSquared(this.point)>81 || this.sight.blocked(this.eye,this.point))return
    // A loaded basket gives away the departure but not the destination.
    // Nothing about an unseen move invalidates the old report.
    c.known=packed?-1:foe.base
    c.checked=0
    if(c.job!=='scout' && c.job!=='raid')return
    if(packed){
      this.scout(c,foe)
      c.say(c.side<0?'She’s moving!':'Follow that basket.')
    }else{
      c.go('raid',this.paths.station(foe.bases[c.known]),c.lane)
      c.wait=.57
      c.say(c.side<0?'Target acquired.':'Found you, Major.')
    }
  }
  private flank(c:Sergeant,preferred:Lane,haul=false){
    // Repeated tags justify a detour. Work from the last report, without
    // consulting a live enemy position. Keep a dry crab's route to water.
    const choices=lanes.filter(l=>bridge(l)!==c.lastTrap && (l!=='sand' || c.balance>(c.failures>=4?-6:6)))
    if(c.balance>20 && choices.includes('sand'))return 'sand'
    const sentry=c.intel.airDefence
    const cost=(lane:Lane)=>{
      const guarded=lane==='sand'?!!c.intel.defence:
        sentry && (sentry[1]>4?'tree':'bank')===lane
      let risk=0
      for(const [i,loss] of c.setbacks.entries()){
        const weight=(1-i*.12)*(loss.haul===haul?1:.55)
        if(loss.lane===lane)risk+=weight*(loss.edge===bridge(lane)?5:2)
        if(typeof loss.by==='object' && ('shrimp' in loss.by)===(lane==='sand'))risk+=weight
      }
      return risk+(guarded?3:0)+(lane===preferred?0:1)+(lane===c.failedLane?4:0)
    }
    return choices.sort((a,b)=>cost(a)-cost(b))[0]??preferred
  }
  private raid(c:Sergeant,foe:Sergeant){
    if(c.drop){c.go('recover',c.drop);return}
    // A patrol can lose its prize to a second, already armed trap.
    // With its owner locked up, that dropped shell is still in play.
    if(foe.caged && foe.drop){
      c.go('raid',foe.drop)
      return
    }
    if(!c.shells && foe.loot!=='stolen'){
      c.plan=5
      c.go('search',this.paths.station(c.bases[0]+8))
      c.say(c.side<0?'Requisition time.':'Procure. Improvise.')
      return
    }
    if(!foe.shells || foe.drop){
      c.go('patrol',this.paths.station(c.side>0?2:1))
      c.wait=1
      return
    }
    let lane=this.draw(c)
    // A reported sentry is a reason to take the bank over the channel.
    if(lane==='sand' && c.intel.defence!==undefined && c.balance<20)lane='bank'
    if(bridge(lane)===c.lastTrap)lane=lane==='tree'?'bank':'tree'
    // When behind, scout an exposed entrance instead of repeating
    // a failed crossing. A concealed or distant trap stays unknown.
    if(foe.trap && c.captures<foe.captures && bridge(lane)===foe.trap.edge){
      const tip=this.paths.point(foe.trap,this.point)
      tip.y+=.12
      if(tip.distanceTo(c.position)<12 && !this.sight.blocked(c.position,tip)){
        c.remember({trap:{...foe.trap}})
        lane=lane==='bank'?'tree':'bank'
      }
    }
    if(c.failures>=2){
      lane=this.flank(c,lane)
      c.say(c.failures>=4?'Low and fast.':c.side<0?'Plan C. Quietly.':'New route. Same objective.')
    }
    c.plan=this.random()<.28?3:lanes.indexOf(lane)
    if(c.known<0){
      this.scout(c,foe,lane)
      c.say(c.side<0?'Sweep the sector.':'Eyes open.')
      return
    }
    c.go('raid',this.paths.station(foe.bases[c.known]),lane)
    if(!c.speech.text){
      const lines=c.side<0?['They never look up.','Silent. Deadly. Tiny.','Gills, don’t fail me.','Plan B. Or was it C?']
        :['Take the high ground.','No loose ends.','Below his pay grade.','Let him guess.']
      c.say(lines[c.plan])
    }
  }
  private orders(c:Sergeant,foe:Sergeant){
    if(c.drop || foe.caged || (!c.shells && foe.loot!=='stolen')){this.raid(c,foe);return}
    if(!c.trap || this.random()<.18){
      const edge=bridge(c.intel.route && c.intel.route!=='root'?c.intel.route:this.draw(c))
      const t=.1+.17*this.random()
      c.plan=4
      c.go('set',{edge,t:c.side>0?1-t:t})
      c.say(c.side<0?'Beauty trap…':'Pure genius.')
      return
    }
    this.raid(c,foe)
  }

  private arrive(c:Sergeant,foe:Sergeant){
    switch(c.job){
      case 'brief':this.orders(c,foe);break
      case 'move':
        c.base=c.destination
        c.moves++
        c.say(c.side<0?['Home. Classified home.','Even the map’s on leave.']:['Try the old address.','Forward my victories.'])
        c.homeward('brief')
        c.wait=2.4
        break
      case 'set':{
        // Relocation replaces the previous trap atomically.
        c.trap={...c.site}
        const draw=this.random()
        // Only one live cage in a match. The other side can still
        // field a snap leaf or spark while the rescue is in progress.
        c.trapKind=draw<.38?'leaf':draw<.71 && !foe.caged && !(foe.trap && foe.trapKind==='cage')?'cage':'spark'
        const row=Math.floor(c.site.edge/3)
        c.go('guard',this.paths.station(4*row+(c.side>0?2:1)))
        c.wait=1.15
        c.signal=1.1
        c.say(c.trapKind==='cage'?['Room for one.','Deluxe accommodation.']:c.trapKind==='spark'?['A shocking idea.','Wired for success.']:
          c.side<0?['Your move, Major.','Beauty of a trap.']:['After you, Vlad.','Do mind the leaf.'])
        break
      }
      case 'guard':
      case 'patrol':
        this.raid(c,foe)
        break
      case 'scout':
      case 'raid':{
        if(foe.caged && foe.drop && c.site.edge===foe.drop.edge && Math.abs(c.site.t-foe.drop.t)<.001){
          foe.drop=undefined
          c.loot='stolen'
          c.homeward('haul')
          c.say('Back on the books.')
          break
        }
        const node=this.paths.node(c.site)
        if(foe.moving || node!==foe.home){
          const missed=foe.bases.indexOf(node)
          if(missed>=0)c.checked|=1<<missed
          c.known=-1
          this.scout(c,foe)
          c.wait=.95
          c.say(c.side<0?'Intel was… vintage.':'Empty. How quaint.')
          break
        }
        c.known=foe.base
        c.checked=0
        if(foe.shells && !foe.drop){
          foe.shells--
          c.loot='stolen'
          c.say(c.side<0?'Borrowing this.':'Mine now.')
          const lane=c.balance< -5 && c.lane==='sand'?'bank':c.plan===3?this.draw(c):c.lane
          c.homeward('haul',c.failures>=2?this.flank(c,lane,true):lane)
          c.wait=.67
        }else{
          c.homeward('retreat')
          c.say('Empty?!')
        }
        break
      }
      case 'recover':
        if(c.drop){c.loot='own';c.drop=undefined;c.say('Evidence secured.')}
        c.homeward('return')
        c.wait=.4
        break
      case 'search':
        if(!c.shells && !c.drop && foe.loot!=='stolen'){
          c.loot='new'
          c.say(c.side<0?'Regulation issue.':'Good as new.')
        }
        c.homeward('return')
        c.wait=1.2
        break
      case 'haul':
      case 'return':
      case 'retreat':
        if(c.loot!=='none'){
          const won=c.loot==='stolen'
          if(won){
            c.captures++
            c.failures=0
            c.failedLane=undefined
            c.setbacks=[]
            c.say(c.side<0?'Another for Vlad.':'Read it and weep.',0,true)
            foe.release('One shell. Expensed.')
          }else c.say('Base secure.')
          c.shells++
          c.loot='none'
          if(won && !c.drop && (c.moves===0 || this.random()<.72)){
            this.relocate(c)
            break
          }
        }
        c.go('brief',this.paths.station(c.home))
        c.wait=2+this.random()*4
        break
      case 'intercept':
        if(foe.away && foe.job!=='retreat' && c.age<4)this.pursue(c,foe)
        else this.orders(c,foe)
    }
  }
  private pursue(c:Sergeant,foe:Sergeant){
    c.go('intercept',foe.site)
    c.chase=.34
  }
  private tag(defender:Sergeant,raider:Sergeant,trapped:boolean,tagger?:Recruit){
    defender.tags++
    defender.tagger=tagger
    raider.failures++
    raider.failedLane=raider.lane
    raider.setbacks.unshift({edge:raider.site.edge,lane:raider.lane,
      by:trapped?'trap':tagger??'crab',haul:raider.loot==='stolen'})
    raider.setbacks.length=Math.min(6,raider.setbacks.length)
    if(trapped){
      raider.spent=defender.trap
      delete raider.intel.trap
      // Drop the marker immediately, but briefly remember the bad crossing.
      raider.intelLeft.trap=12
      defender.trap=undefined
      defender.sprung++
      raider.lastTrap=raider.site.edge
    }
    if(raider.loot==='stolen'){
      defender.drop={...raider.site}
      raider.loot='none'
    }
    raider.homeward('retreat')
    raider.wait=.7
    raider.flinch=.7
    if(trapped && defender.trapKind==='cage')raider.caged=.001
    if(trapped && defender.trapKind==='spark')raider.shock=1.6
    defender.signal=.67
    raider.say(raider.caged?['Extraction. Now.','Send the cavalry.']:raider.shock?['BZZZT!','My medals!']:trapped?['I saw that.','Planned detour.']:['A technicality.','Under protest!'],.42,trapped)
    defender.say(trapped?['Works every time.','Excellent field test.']:defender.side<0?['Dismissed.','Back to basic training.']:['Back in line!','Better luck next raid.'])
    if(defender.loot==='none' && defender.job!=='retreat' && !defender.dive && !defender.moving){
      if(defender.drop)defender.go('recover',defender.drop)
      else if(raider.caged)this.raid(defender,raider)
      else if(defender.job==='intercept')defender.homeward('retreat')
    }
  }

  private encounter(d:Sergeant,r:Sergeant,scan:boolean){
    if(!r.away || r.job==='retreat' || r.dive)return
    if(d.trap && d.trap.edge===r.site.edge &&
        this.paths.point(d.trap,this.point).distanceTo(r.position)<.33){
      this.tag(d,r,true)
      return
    }
    if(d.away || d.dive || d.job==='retreat')return
    const gap=r.position.distanceTo(d.position)
    if(gap<.52 && !this.sight.blocked(d.position,r.position)){
      this.tag(d,r,false)
      return
    }
    if(!scan || gap>4.35 || d.loot!=='none' || d.chase || r.hiding || d.drop || d.moving)return
    if(this.sight.blocked(d.position,r.position))return
    if(d.job==='intercept' || this.random()<(d.hiding?.78:.12)){
      if(d.job!=='intercept')d.say(d.hiding?'Surprise.':'Halt!')
      this.pursue(d,r)
    }
  }
  // Peek out from the last junction on our bank. A live patrol has to be
  // visible from cover. Leave on a clear sighting or when patience runs out.
  private patrolled(c:Sergeant,foe:Sergeant){
    const crossing=c.route[0]
    if(!crossing || !c.atCrossing)return false
    const gate=this.paths.edges[crossing.edge].sample(.5,this.point)
    this.eye.copy(c.position).addScaledVector(up,.13)
    const visible=(p:Vector3)=>p.distanceToSquared(gate)<42 &&
      this.eye.distanceToSquared(p)<144 && !this.sight.blocked(this.eye,p)
    if(!foe.detained && !foe.dive && !foe.hiding && foe.job!=='retreat' && visible(foe.position))return true
    const team=c.side<0?1:0
    const guard=c.lane==='sand'?this.waterGuard?.(team):this.airGuard?.(team)
    return !!guard && visible(guard)
  }
  private clearToGo(c:Sergeant,foe:Sergeant){
    if(!c.watching || this.patrolled(c,foe))return
    c.watching=false
    c.pause=0
    if(!c.speech.text)c.say(c.side<0?'Now.':'Coast clear.')
  }
  private fork(c:Sergeant,foe:Sergeant){
    const node=this.paths.node(c.site)
    if(node<0)return
    if(!c.route.length){
      if(c.moving)c.wait=1.25
      if(c.job==='guard' || c.job==='patrol')c.wait=2+this.random()*4
      return
    }
    if(c.job!=='raid' && c.job!=='haul' && c.job!=='scout')return
    if(c.outbound && !c.away && c.flanking && this.patrolled(c,foe)){
      c.watching=true
      c.pause=c.feint==='sent'?5.5:3.6
      if(!c.speech.text)c.say(c.side<0?'Wait for it…':'Watch the patrol.')
      return
    }
    const danger=c.away && !foe.away && c.position.distanceTo(foe.position)<6
    if((node===5 || node===6) && c.away && (danger || c.plan===3 && this.random()<.32)){
      c.beginDive(node)
      return
    }
    // After repeated losses a runner who found an opening keeps moving.
    if(!c.flanking && node<12 && (node%4===1 || node%4===2)){
      if(danger || this.random()<(c.away?.42:.24)){
        c.pause=1.6+this.random()*2.7
        if(!c.speech.text)c.say(c.side<0?'Just moss.':'Nobody here.')
      }
    }
  }

  update(dt:number){
    // Advance both before resolving either arrival. At normal frame rates
    // even a head-on sprint cannot tunnel through a tag or a trap.
    while(dt>0){
      const step=Math.min(dt,.05)
      dt-=step
      const [a,b]=this.pair
      const first=a.step(step,this.ripple),second=b.step(step,this.ripple)
      this.scan-=step
      const check=this.scan<=0
      if(check){
        this.scan=.21
        this.observe(a,b)
        this.observe(b,a)
        this.clearToGo(a,b)
        this.clearToGo(b,a)
      }
      this.encounter(a,b,check)
      this.encounter(b,a,check)
      if(first && !a.dive)this.fork(a,b)
      if(second && !b.dive)this.fork(b,a)
      if(!a.detained && !a.dive && !a.route.length && !a.wait && !a.pause)this.arrive(a,b)
      if(!b.detained && !b.dive && !b.route.length && !b.wait && !b.pause)this.arrive(b,a)
    }
  }
}
