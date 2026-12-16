import { MathUtils, Quaternion, Vector3 } from 'three'
import { boarding, bunk, inspection, jarRim } from './campus.ts'
import type { Reporter, Snapshot } from '../save.ts'
import type { Bullfrog } from './bullfrog.ts'
import type { Chameleon } from './chameleon.ts'
import type { Shrimp } from './shrimp.ts'
import { bed, fall } from './habitat.ts'
import { Hunger } from './hunger.ts'
import type { pebbles } from './pebbles.ts'
import { den, doorstep, facing, nursery, type Mussels, type Reef, type Step, type Trip } from './reef.ts'
import { Speech, type Line } from './speech.ts'
import { frogScale } from './shore.ts'
import { FoodJar } from './foodJar.ts'
import { clearOfJar, JarHunt, planJar, type JarSite } from './jarHunt.ts'
import type { ShellTrip } from './shellStash.ts'

type Save=NonNullable<Snapshot['octa']>
type Stones=ReturnType<typeof pebbles>
type Act='office'|'explore'|'stalk'|'poke'|'snack'|'bat'|'shore'|'home'|'dig'|'sleep'|'retreat'|'ditch'|'hide'|'jar'|'shrimp'|'collect'|'stash'
const smooth=MathUtils.smoothstep
const up=new Vector3(0,1,0)
const names:Record<Act,string>={
  explore:'Exploring',stalk:'Sneaking up on Gus',poke:'Lining up a poke',snack:'Hunting mussels',
  bat:'Pebble bowling',shore:'Exploring the shore',home:'Heading to the Beetle',sleep:'Asleep in the Beetle',
  retreat:'Slipping away',ditch:'Hiding the evidence',hide:'Playing hide & seek',
  dig:'Clearing the footwell',
  office:'Investigating a suspiciously familiar jar',jar:'Opening a jar',
  shrimp:'Reaching for a shrimp',
  collect:'Collecting a shell',stash:'Hiding a shell',
}

export const colors={
  Curious:0xff7950, Gleeful:0xff5377, Mischievous:0xba72ff, Hungry:0xe69f34,
  Sleepy:0xffed37, Sheepish:0x56cabc, Bored:0x7199d5,
}

// An uninterrupted glance beats a moving disguise. A blink, an intervening
// rock or getting behind Gus breaks his line of sight.
export function noticed(gus:Bullfrog,p:Vector3,reef:Reef){
  if(gus.blink>.46 || gus.eyes>.5 || gus.site==='mud')return false
  const forward=facing(gus.yaw+gus.turn)
  const eye=gus.position.clone().addScaledVector(forward,.19*frogScale)
  eye.y+=.36*frogScale
  const delta=p.clone().sub(eye)
  if(delta.length()>4.3 || delta.dot(forward)<.18*delta.length())return false
  return !reef.sight.blocked(eye,p)
}

export class Octopus {
  raceTarget?:Vector3
  report:Reporter=()=>{}
  readonly position=nursery.clone()
  readonly velocity=new Vector3()
  readonly hunger=new Hunger(465,34)
  readonly speech=new Speech()
  readonly target=new Vector3()
  readonly reef:Reef
  readonly gus:Bullfrog
  private stones:Stones
  private random:()=>number
  private ripple:(p:Vector3)=>void
  private path:Vector3[]=[]
  private walk:Step[]=[]
  private back:Step[]=[]
  private support=new Vector3()
  readonly tilt=new Quaternion()
  readonly inverseTilt=new Quaternion()
  grip=0
  private age=0
  private wait=8
  private suspicion=0
  private waveUntil=0
  private nextPrank=15
  private nextShore=60
  private nextLookout=8
  private nextPatrol=38
  private westward=true
  private nextBat=34
  private nextTidy=8
  findShell?:()=>ShellTrip|undefined
  tidy?:ShellTrip
  private gleeful=0
  private getaway=0
  private cleared=-Infinity
  private embarrassed=0
  private previous=new Vector3()
  private bed?:Mussels
  private stone=0
  private touched=false
  private distraction=0
  coverFromLeto(){
    if(this.act!=='stalk' || this.time<this.distraction+12)return false
    this.distraction=this.time+2.5
    this.suspicion=0
    return true
  }
  private nextBlink=4
  private returnNode=nursery.clone()
  act:Act='explore'
  time=0
  yaw=0
  fun=54
  meals=0
  streak=0
  best=0
  pokes=0
  spotted=0
  wins=0
  games=0
  throws=0
  buriedToday=0
  blink=0
  camo=0
  cover:'wood'|'moss'|'slate'='slate'
  reach=0
  wave=0
  stride=0
  carrying=false
  readonly discarded:Vector3[]=[]
  preview?:FoodJar
  jar?:FoodJar
  private hidden?:{jar:FoodJar,site:JarSite,age:number}
  get secret(){return !!this.hidden}
  get vessel(){return this.hidden?.jar??this.jar}
  private hunt?:JarHunt
  private prank?:Chameleon
  private nextShrimp=0
  private prey?:Shrimp
  accomplice?:Shrimp
  private seize?:()=>void
  private preySeed=0
  get teasing(){return !!this.prank}
  private beak=new Vector3()
  private cameraPoint=new Vector3()

  constructor(reef:Reef,gus:Bullfrog,stones:Stones,ripple:(p:Vector3)=>void,random=Math.random){
    this.reef=reef
    this.gus=gus
    this.stones=stones
    // Leave the confirmed patch usable even if a pebble rolls past later.
    stones.clearance.free=(p,r)=>!this.vessel || clearOfJar(p,r,this.vessel.base)
    this.ripple=ripple
    this.random=random
  }
  private get lodging(){
    if(this.back.at(-1)?.point===boarding)return {entrance:boarding,pillow:bunk}
    return this.pipeBed
  }
  private get pipeBed(){
    const pipe=this.reef.nav.space.outfall
    return pipe && this.back.at(-1)?.point===pipe.entrance?pipe:undefined
  }
  get status(){
    if(this.lodging?.entrance===boarding)return this.act==='sleep'?'Asleep in the wreck':'Boarding the old plane'
    if(this.pipeBed && this.act==='home')return 'Heading to the warm drain'
    if(this.pipeBed && this.act==='sleep')return 'Napping in the warm pipe'
    if(this.act==='shrimp' && this.accomplice?.order==='bargain')return 'Making a deal'
    return this.jar?.status??(this.prank?'Sneaking up on Gandalf':names[this.act])
  }
  get focus(){
    const jar=this.jar
    if(this.preview)return this.preview.focus
    if(this.tidy)return this.cameraPoint.lerpVectors(this.position,this.target,.34*this.reach)
    if(this.prank)return this.cameraPoint.lerpVectors(this.position,this.prank.position,.55)
    if(!jar?.found)return this.position
    return this.cameraPoint.lerpVectors(this.position,jar.focus,smooth(jar.opacity,0,1))
  }
  inspectionZoom(aspect:number){
    if(!this.prank)return this.jar?.zoom(aspect)??5
    const gap=this.position.distanceTo(this.prank.position)
    return MathUtils.clamp(20*Math.min(1,aspect)/(3.45+gap),1,3.58)
  }
  get digging(){return this.act==='dig'?this.age:0}
  get holdingShell(){return !!this.tidy && this.touched && !this.tidy.item.buried}
  get burying(){return this.act==='stash'?smooth(this.age,1.02,1.89):0}
  get sweeping(){return this.act==='stash'?smooth(this.age,.92,1.51)*(1-smooth(this.age,1.66,2.76)):0}
  get rubble(){return this.act==='dig'?smooth(this.age,.7,1.92):1-smooth(this.time-this.cleared,0,38)}
  get mood():keyof typeof colors{
    if(this.act==='sleep' || this.act==='dig')return 'Sleepy'
    if(this.jar && !this.jar.eaten)return this.jar.time>2.4?'Mischievous':'Curious'
    if(this.time<this.embarrassed)return 'Sheepish'
    if(this.wave || this.time<this.gleeful)return 'Gleeful'
    if(this.act==='stalk'||this.act==='poke'||this.act==='hide'||this.tidy||this.accomplice?.order==='bargain')return 'Mischievous'
    if(this.hunger.value>55)return 'Hungry'
    if(this.fun<26)return 'Bored'
    return 'Curious'
  }

  snapshot():Save{
    const jar=this.vessel
    const exit=this.jar?this.walk:this.back
    const end=this.walk.at(-1)?.point
    const p=this.act==='hide'?this.returnNode:exit.at(-1)?.point??
      (end && (end===boarding||end===this.reef.nav.space.outfall?.entrance)?end:this.position)
    return {spot:[p.x,p.y,p.z],hunger:this.hunger.value,fun:this.fun,meals:this.meals,
      streak:this.streak,best:this.best,pokes:this.pokes,spotted:this.spotted,games:this.games,wins:this.wins,
      cooldown:Math.max(0,this.nextPrank-this.time),
      ...(jar && !jar.eaten && {jar:{x:jar.base.x,z:jar.base.z,age:Math.min(5,this.hidden?.age??0),told:!!this.jar}}),
      beds:this.reef.beds.map(b=>Math.ceil(b.regrow))}
  }

  restore(save:Save,elapsed:number){
    const {hunger,fun,meals,streak,best,pokes,spotted,wins,games}=save
    this.hunger.resume(hunger,elapsed)
    Object.assign(this,{meals,streak,best,pokes,spotted,games,wins})
    this.fun=Math.max(0,fun-Math.min(180,elapsed)*.21)
    this.nextPrank=Math.max(8,save.cooldown-elapsed)
    this.reef.beds.forEach((b,i)=>b.regrow=Math.max(0,(save.beds[i]??0)-elapsed))
    const p=new Vector3(...save.spot)
    if(this.reef.nav.plan(p,doorstep))this.position.copy(p)
    else if(den.distanceTo(p)<.1)this.position.copy(doorstep)
    const jar=save.jar
    if(!jar)return
    // She may have been bracing the glass at save time. In that case
    // restart from open water rather than placing a jar inside her.
    const start=this.position.clone()
    if(!this.previewJar(jar.x,jar.z)){
      this.position.copy(doorstep)
      if(!this.previewJar(jar.x,jar.z)){
        this.position.copy(start)
        return
      }
    }
    if(!this.hideJar(jar.told))this.preview=undefined
    if(this.hidden)this.hidden.age=jar.age
  }

  private enjoy(amount:number){
    this.fun=Math.min(100,this.fun+amount)
    this.gleeful=this.time+4
  }
  private quip(line:Line,delay=0,important=false){
    this.speech.say(line,{tone:'reply',delay,duration:1.7,important})
  }
  waveBack(){
    if(this.jar || this.preview || this.act==='hide' || this.act==='shrimp' || this.waveUntil>this.time)return
    this.waveUntil=this.time+2.1
    this.enjoy(7)
    this.quip(this.random()<.5?'High eight!':'Tag!',0,true)
  }

  hideAt(p:Vector3,cover:Octopus['cover']){
    if(this.vessel || this.preview)return
    this.tidy=undefined
    this.prey=this.seize=undefined
    this.prank=undefined
    this.returnNode.copy(this.back.at(-1)?.point??this.position)
    this.position.copy(p)
    this.velocity.setScalar(0)
    this.back=[]
    this.walk=[]
    this.path=[]
    this.act='hide'
    this.speech.clear()
    this.carrying=false
    this.reach=this.wave=this.waveUntil=0
    this.yaw=0
    this.grip=0
    this.tilt.identity()
    this.inverseTilt.identity()
    this.camo=1
    this.cover=cover
    this.age=0
  }

  private get jarExit(){
    // Finish descending a bank or emerging from the den before swimming.
    return this.path.length?[]:this.back.length?this.back:this.walk
  }

  private jarSite(x:number,z:number){
    if(this.vessel || this.act==='hide' || this.carrying)return
    const from=this.jarExit.at(-1)?.point??this.position
    return planJar(this.reef,from,this.stones,this.gus.position,x,z)
  }

  previewJar(x:number,z:number){
    const site=this.jarSite(x,z)
    if(!site)return false
    this.preview=new FoodJar(site.base,line=>this.quip(line,0,true),this.ripple)
    return true
  }

  hideJar(tell=true){
    if(!this.preview)return false
    const {x,z}=this.preview.base
    // Recheck moving residents and loose stones at confirmation.
    const site=this.jarSite(x,z)
    if(!site)return false
    this.hidden={jar:this.preview,site,age:0}
    this.reef.nav.obstacle=site.avoid
    this.preview=undefined
    if(tell)this.tellOcta()
    return true
  }

  tellOcta(){
    if(!this.hidden || this.carrying)return false
    const {jar,site}=this.hidden
    const exit=this.jarExit
    this.jar=jar
    this.hidden=undefined
    this.reef.nav.obstacle=undefined
    this.hunt=new JarHunt(this.reef,site,this.random)
    this.waveUntil=this.wave=0
    this.quip('Shrimp?',.25)
    this.go('jar',[])
    this.walk=exit.slice()
    return true
  }

  // A silent placement leaves her activity, destination and eyes alone.
  // Only nearby shrimp scent in open water attracts her attention. She
  // must still turn and actually see the lid before she can open it.
  private passJar(dt:number){
    const hidden=this.hidden!
    const {jar,site}=hidden
    hidden.age+=dt
    const range=Math.min(5.6,hidden.age*1.2)
    if(this.carrying || this.holdingShell || this.act==='sleep' || this.act==='dig' || this.walk.length ||
        this.position.distanceTo(site.lid)>range || this.reef.sight.blocked(this.position,site.lid)){
      jar.update(dt,false,this.position)
      return
    }
    this.tellOcta()
  }

  private lookForJar(dt:number){
    const hunt=this.hunt!
    const route=hunt.update(dt,this.position,this.yaw,!!this.path.length)
    if(route)this.path=route
    if(hunt.found){
      this.jar!.spot()
      this.hunt=undefined
      this.quip(['Found it!','Aha! Now the lid…','My compliments to the chef.'],0,true)
    }else if(hunt.looking && !this.speech.text)this.quip('Hmm...')
  }

  private puzzle(dt:number){
    const jar=this.jar!
    const eaten=jar.eaten
    this.beak.set(0,-.125,.187).applyAxisAngle(up,this.yaw).add(this.position)
    jar.update(dt,!this.walk.length && !this.path.length,this.beak)
    if(!eaten && jar.eaten){
      this.hunger.feed(46)
      this.meals++
      this.enjoy(28)
    }
    if(jar.done){
      this.jar=undefined
      this.act='explore'
      this.age=0
      this.wait=4
    }
  }

  reveal(found:boolean|null){
    if(this.act!=='hide')return
    this.act='explore'
    this.wait=7
    this.age=0
    if(found===null)return
    this.report('seek',found)
    this.games++
    if(!found)this.wins++
    this.enjoy(found?18:26)
    this.waveUntil=this.time+2.1
    this.quip(found?['Busted!','It was the eyes, huh?','One arm too many.']:['Ta-da!','Who, this rock?','Eight arms. Zero clues.'],0,true)
  }

  private go(act:Act,path:Vector3[],walk:Step[]=[]){
    this.tidy=undefined
    this.prey=this.seize=undefined
    this.prank=undefined
    this.act=act
    this.age=this.reach=this.suspicion=0
    this.touched=false
    this.path=path.slice(1)
    this.walk=walk.slice()
    this.back=walk.length?[{point:path.at(-1)!,normal:up}]:[]
    this.wait=3+this.random()*5
    return true
  }
  private travel(act:Act,to:Vector3){
    const path=this.reef.nav.plan(this.position,to)
    return !!path && this.go(act,path)
  }

  private sneak(){
    const {gus,reef}=this
    if(this.accomplice || gus.motion || gus.hunting || gus.site==='mud' || gus.crankiness>=56 ||
      gus.position.distanceTo(this.position)>36)return false
    for(const offset of [0,.44,-.44,.86,-.86,1.17,-1.17,1.43,-1.43]){
      const angle=gus.yaw+Math.PI+offset
      let trip:Trip|undefined
      if(gus.site==='shelf'){
        const bank=reef.shore.banks.find(b=>b.point.distanceTo(gus.bank)<.01)
        if(bank)trip=reef.climb(this.position,bank,angle,1.22)
      }else{
        const node=gus.position.clone().addScaledVector(facing(angle),1.43)
        node.y=-1.55
        const path=reef.nav.plan(this.position,node,{position:gus.position,radius:.66})
        if(path)trip={path,walk:[]}
      }
      if(!trip)continue
      const p=trip.walk.at(-1)?.point??trip.path.at(-1)!
      const tail=gus.position.clone().addScaledVector(facing(gus.yaw),-.41*frogScale)
      if(p.distanceTo(tail)>2.36 || reef.sight.blocked(p,tail))continue
      this.nextPrank=this.time+145+45*this.random()
      this.quip('Shhh...')
      return this.go('stalk',trip.path,trip.walk)
    }
    return false
  }

  // Only offered after a confirmed sighting. Approach a free cheek from
  // water beside the branch so the extended arm clears the bark.
  tryTease(g:Chameleon){
    // A sighting can interrupt an ordinary swim, even if Gus is still
    // getting a break from pranks. Leave at least 25s between attempts.
    if(this.act!=='explore' || this.preview || this.carrying || this.nextPrank-this.time>120 ||
      this.position.distanceTo(g.position)>9.5 || g.leaf)return false
    for(const side of [1,-1]){
      const node=g.position.clone()
      node.z+=side*.89
      node.y=-.68
      const target=g.position.clone()
      target.z+=side*.195
      if(node.distanceTo(target)>2.5 || this.reef.sight.blocked(node,target))continue
      const path=this.reef.nav.plan(this.position,node)
      if(!path)continue
      this.go('stalk',path)
      this.prank=g
      this.target.copy(target)
      this.nextPrank=this.time+145+45*this.random()
      return true
    }
    return false
  }

  private forage(){
    const options=this.reef.beds.filter(b=>!b.regrow)
      .map(b=>({b,score:this.position.distanceTo(b.node)+this.random()*9}))
      .sort((a,b)=>a.score-b.score)
    for(const {b} of options){
      if(!this.travel('snack',b.node))continue
      this.bed=b
      this.target.copy(b.point)
      return true
    }
    return false
  }

  // Opportunistic hunt. Do not abandon a prank, a jar or the walk back
  // down a bank. A shrimp can dodge after the arm commits to its strike.
  get wantsShrimp(){
    return this.hunger.value>=43 && this.time>=this.nextShrimp && !this.carrying &&
      !this.preview && !this.jar && !this.wave && this.position.y<-.45 &&
      (this.act==='explore' || (this.act==='snack' && !!this.path.length))
  }
  canCatch(prey:Shrimp){
    // No second contract. While a deal is open, only a previous defaulter
    // is on the menu. A new shrimp always gets its own first chance.
    return prey.alive && !prey.shot && !prey.jab && prey.order!=='enter' &&
      (prey.deal?prey.deal.state==='failed':!this.accomplice)
  }
  huntShrimp(prey:Shrimp,seize:()=>void){
    if(!this.wantsShrimp || !this.canCatch(prey))return false
    const p=prey.position,d=this.position.distanceTo(p)
    if(d>4.3 || this.reef.sight.blocked(this.position,p))return false
    const end=this.position.clone().lerp(p,d>2.25?1-1.68/d:0)
    if(!this.reef.nav.space.clear(this.position,end,this.reef.nav.radius))return false
    this.go('shrimp',d>2.25?[this.position,end]:[])
    this.prey=prey
    this.preySeed=prey.seed
    this.seize=seize
    this.target.copy(p)
    this.nextShrimp=this.time+6
    return true
  }
  private snatch(t:number){
    const prey=this.prey!
    const live=this.canCatch(prey) && prey.seed===this.preySeed
    if(t<.22 && live && this.position.distanceTo(prey.position)<2.36)
      this.target.copy(prey.position).addScaledVector(prey.velocity,.08)
    if(t<.22 && (!live || this.position.distanceTo(prey.position)>2.55 ||
        this.reef.sight.blocked(this.position,this.target))){
      this.prey=this.seize=undefined
      this.leave()
      return
    }
    this.reach=smooth(t,.09,.34)*(1-smooth(t,.39,.92))
    if(t>=.34 && !this.touched){
      this.touched=true
      if(live && prey.position.distanceTo(this.target)<.33 && this.position.distanceTo(prey.position)<2.54 &&
          !this.reef.sight.blocked(this.position,prey.position)){
        if(!prey.deal){
          this.accomplice=prey
          this.target.copy(prey.position)
          prey.acceptDeal()
          this.quip('Gus in the mud. One day.',0,true)
        }else{
          this.seize!()
          this.hunger.feed(27)
          this.meals++
          this.quip('A deal’s a deal.',.34)
        }
      }else this.quip('Too quick…')
    }
    if(this.touched && this.accomplice===prey && prey.seed===this.preySeed){
      this.reach=1-smooth(t,3.4,3.95)
      if(t<4)return
    }
    if(t>=1.02){this.prey=this.seize=undefined;this.leave()}
  }

  settleDeal(s:Shrimp,won:boolean){
    if(this.accomplice!==s)return
    this.accomplice=undefined
    if(won)this.enjoy(26)
    if(!this.jar && this.act!=='hide' && this.act!=='sleep')
      this.quip(won?s.name+' is off the menu!':'Time’s up, '+s.name+'.',0,true)
  }

  private bowl(){
    const stones=this.stones.stones
    const start=Math.floor(this.random()*Math.min(3,stones.length))
    for(let j=0;j<stones.length;j++){
      const i=(start+j)%stones.length
      const p=stones[i].mesh.position
      const node=p.clone()
      node.y=bed(p.x,p.z)+1.83
      if(this.reef.sight.blocked(node,p) || !this.travel('bat',node))continue
      this.stone=i
      this.target.copy(p)
      return true
    }
    return false
  }
  // Keep climb contacts and the way down from a bank. The normal
  // controller can continue a partial ascent after the bell.
  escape(ice:boolean){
    if(this.jar || this.hunt || this.holdingShell || this.act==='shrimp')return false
    if(!ice){
      if(this.back.length || this.walk.length)this.leave()
      return true
    }
    const pipe=this.lodging
    if(!pipe && this.walk.length && this.back.length && this.act!=='home')return true
    const start=this.path.length?this.position:pipe?.entrance??(this.act==='sleep'||this.act==='dig'?doorstep:this.position)
    const banks=this.reef.shore.banks.slice().sort((a,b)=>a.point.distanceToSquared(start)-b.point.distanceToSquared(start))
    for(const bank of banks.slice(0,10)){
      for(const angle of [0,.85,-.85,1.7,-1.7]){
        const trip=this.reef.climb(start,bank,angle,.36)
        if(!trip)continue
        if(start!==this.position)trip.path.unshift(this.position.clone())
        return this.go('shore',trip.path,trip.walk)
      }
    }
    return false
  }

  private land(){
    const banks=this.reef.shore.banks.filter(b=>Math.abs(b.point.x)<22 && b.point.distanceTo(this.gus.position)>2)
    const start=Math.floor(this.random()*banks.length)
    for(let j=0;j<banks.length;j++){
      const bank=banks[(start+j)%banks.length]
      // Approach the exposed shoulder beside the falling sheet.
      const falls=Math.abs(bank.point.x-fall.x)<2.5
      for(const angle of falls?[1.16,1.3,1.45]:[0,1,-1,1.55,-1.55]){
        const trip=this.reef.climb(this.position,bank,angle,.48)
        if(falls && trip?.walk.some(({point:p})=>p.y>0 && p.y<1.9 && p.x<fall.x+1.88))continue
        if(trip)return this.go('shore',trip.path,trip.walk)
      }
    }
    return false
  }

  private collect(){
    const trip=this.findShell?.()
    if(!trip)return false
    this.go('collect',trip.pickup)
    this.tidy=trip
    this.target.copy(trip.item.position).y+=.31
    return true
  }

  private tuckShell(t:number){
    const {item,pocket,delivery}=this.tidy!
    if(this.act==='collect'){
      this.reach=smooth(t,.26,1.17)*(1-smooth(t,1.36,2.24))
      if(t>=1.17 && !this.touched){
        this.touched=true
        this.quip(this.random()<.5?'Who left this?':'Finders keepers…')
      }
      if(t<2.24)return
      this.act='stash'
      this.age=0
      this.path=delivery.slice(1)
      this.target.copy(pocket.position).y+=.31
      return
    }
    // Press the whorl into sand, then brush silt over it with the tip.
    this.reach=smooth(t,.12,1.02)*(1-smooth(t,2.06,2.72))
    this.target.copy(pocket.position)
    this.target.y+=.31-.24*this.burying
    this.target.x+=.34*smooth(t,1.76,2.22)
    if(t>=1.89 && !item.buried){
      // Commit once. Interruption or a save before this point leaves
      // the original loose shell intact at its previous site.
      Object.assign(item,pocket,{buried:true})
      this.buriedToday++
      this.enjoy(6)
      this.quip(this.random()<.5?'What shell?':'Never saw a thing.')
    }
    if(t>=2.76)this.leave()
  }

  // Only divert an idle swimmer. This visit never creates a FoodJar,
  // consumes prey or interrupts a player's puzzle.
  inspectOffice(){
    if(this.act!=='explore'||this.preview||this.vessel||this.carrying||this.walk.length||this.accomplice)return false
    if(!this.travel('office',inspection))return false
    this.target.copy(jarRim)
    return true
  }
  private choose(evening:boolean){
    const pipe=this.reef.nav.space.outfall
    if(evening && pipe && this.random()<.45 && this.travel('home',pipe.entrance)){
      this.back=[{point:pipe.entrance,normal:up}]
      this.walk=[{point:pipe.pillow,normal:up}]
      return
    }
    if(evening && pipe && this.random()<.49 && this.travel('home',boarding)){
      this.back=[{point:boarding,normal:up}]
      this.walk=[{point:bunk,normal:up}]
      return
    }
    if(evening && this.travel('home',doorstep)){
      this.back=[{point:doorstep,normal:up}]
      this.walk=[{point:den.clone().setY(den.y+.32),normal:up}]
      return
    }
    if(this.hunger.value>43 && this.forage())return
    if(this.findShell && this.time>=this.nextTidy){
      this.nextTidy=this.time+27+this.random()*17
      if(this.collect())return
    }
    // Both banks are part of ordinary daytime exploration even when
    // there's no jar. The patrol doesn't use the hidden coordinates.
    if(this.time>=this.nextPatrol){
      this.nextPatrol=this.time+86+this.random()*26
      const goal=new Vector3(this.westward?-47:51,-5.44,6)
      this.westward=!this.westward
      if(this.travel('explore',goal))return
    }
    if(this.time>=this.nextPrank && this.fun<87){
      if(this.sneak())return
      this.nextPrank=this.time+15
    }
    if(this.time>=this.nextBat){
      this.nextBat=this.time+80+this.random()*47
      if(this.bowl())return
    }
    if(this.time>=this.nextShore){
      this.nextShore=this.time+125+this.random()*45
      if(this.land())return
    }
    // Check under the low fork occasionally, regardless of who's there.
    if(this.time>=this.nextLookout){
      this.nextLookout=this.time+54+this.random()*46
      if(this.travel('explore',new Vector3(this.random()*3-1.5,-1.22,1.36)))return
    }
    for(let i=0;i<18;i++){
      const goal=new Vector3(this.random()*66-33,-1.3-this.random()*4.35,this.random()*8-2)
      if(this.travel('explore',goal))return
    }
    this.age=0
  }

  private leave(){
    this.tidy=undefined
    this.prank=undefined
    // Before reaching the entry node we're still in free water and
    // can replan immediately, even if the target left mid-approach.
    this.walk=this.path.length?[]:this.back.slice()
    this.back=[]
    this.path=[]
    this.act='retreat'
    this.age=this.reach=0
    this.wait=1.6
  }

  private scoot(){
    this.leave()
    this.getaway=this.time+1.45
    if(this.walk.length || this.position.y>-.82)return
    for(const angle of [0,1.15,-1.15,Math.PI]){
      const away=this.position.clone().addScaledVector(facing(this.yaw+angle),-2.65)
      away.y=Math.max(-5.4,this.position.y-1.8)
      if(!this.reef.nav.space.clear(this.position,away,.48))continue
      this.path=[away]
      this.ripple(this.position)
      break
    }
  }

  private watch(dt:number){
    if(this.prank){
      const g=this.prank
      if(g.leaf){this.leave();return}
      // A defensive glance only counts on this committed attempt, never
      // just because he saw Octa swimming past on some other errand.
      this.suspicion=this.time>=this.distraction && g.seesOcta()?this.suspicion+dt:0
      if(this.suspicion>.19){
        this.report('foiled','gandalf',this.streak)
        this.streak=0
        this.spotted++
        this.embarrassed=this.time+5
        g.speech.say(['Behind me?','I have two eyes…','Oh. Sneaky.'])
        this.quip(['How?!','Those eyes!','Blink once, please.'],.35)
        this.scoot()
      }
      return
    }
    const {gus}=this
    if(gus.motion || gus.hunting || gus.site==='mud' || gus.crankiness>=60){
      this.nextPrank=this.time+38
      this.leave()
      return
    }
    this.target.copy(gus.position).addScaledVector(facing(gus.yaw),-.41*frogScale)
    this.target.y+=.04
    if(this.time>=this.distraction && noticed(gus,this.position,this.reef))this.suspicion+=dt*(1-.7*this.camo)
    else this.suspicion=0
    if(this.suspicion>.26){
      this.embarrassed=this.time+5
      this.report('foiled','gus',this.streak)
      this.streak=0
      this.spotted++
      gus.speech.say(['Ahem.','I see that arm.','Try next Tuesday.'])
      this.quip(['Who, me?','Just dusting!','This arm has alibis.'],.44)
      this.scoot()
    }
  }

  private touch(){
    const {gus}=this
    this.touched=true
    if(this.target.distanceTo(this.position)>2.54 || this.reef.sight.blocked(this.position,this.target)){
      this.leave()
      return
    }
    if(this.act==='poke'){
      if(this.prank)this.prank.poked()
      else gus.disturb('visitor')
      this.pokes++
      this.best=Math.max(this.best,++this.streak)
      this.enjoy(36)
      this.quip(['Boop!','Signed, arm seven.','Special delivery!','Gotcha.'],.12)
    }else if(this.act==='bat'){
      const dir=facing(this.random()*Math.PI*2)
      if(this.stones.push(this.stone,dir,3.1)){
        this.throws++
        this.report('strike')
        this.enjoy(15)
        this.quip('Strike!')
      }
    }else if(this.bed){
      this.bed.regrow=215
      this.carrying=true
    }
  }

  private idle(dt:number,evening:boolean){
    this.age+=dt
    const t=this.age
    switch(this.act){
      case 'office':
        if(t===dt)this.quip(['Delivery for eight?','A bite-sized snack!','No lid? My lucky day.'])
        this.reach=smooth(t,.45,1.72)*(1-smooth(t,2.42,2.97))
        this.target.y=jarRim.y-.31*smooth(t,1.66,2.18)*(1-smooth(t,2.22,2.58))
        if(t>1.72 && !this.touched){
          this.touched=true
          this.embarrassed=this.time+6
          this.ripple(jarRim)
          this.quip(['Just cleaning the glass.','Wrong jar. Wrong jar!','I knew that.'],1.98,true)
        }
        if(t>=4.95){
          const away=this.position.clone().add(new Vector3(2.15,-1.15,1.24))
          if(!this.travel('retreat',away))this.leave()
        }
        break
      case 'collect':case 'stash':this.tuckShell(t);break
      case 'shrimp':this.snatch(t);break
      case 'stalk':
        this.act='poke'
        this.age=0
        break
      case 'poke':case 'snack':case 'bat':{
        const poke=this.act==='poke'
        if(!this.touched && this.act==='bat')this.target.copy(this.stones.stones[this.stone].mesh.position)
        // Wind up, hesitate just short, flick the tip and coil it back.
        this.reach=(.79*smooth(t,.33,1.14)+.21*smooth(t,1.48,1.62))*(1-smooth(t,1.77,poke?2.18:2.58))
        if(t>=1.62 && !this.touched)this.touch()
        if(poke && t>=2.2){this.scoot();break}
        if(t<2.68)break
        if(this.act==='snack' && this.carrying){
          this.hunger.feed(39)
          this.meals++
          this.quip(['Shuck!','Shell service!','Compliments to the clam.'])
          for(const x of this.position.x<0?[-15,12.4]:[12.4,-15]){
            const dump=new Vector3(x,-4.75,5.73+this.random()*.93)
            const floor=dump.clone().setY(bed(x,dump.z)+.1)
            if(this.reef.sight.blocked(dump,floor))continue
            if(this.travel('ditch',dump))return
          }
          this.carrying=false
        }
        this.leave()
        break
      }
      case 'ditch':{
        const p=this.position.clone()
        p.y=bed(p.x,p.z)+.13
        this.discarded.push(p)
        if(this.discarded.length>6)this.discarded.shift()
        this.carrying=false
        this.leave()
        break
      }
      case 'shore':
        if(t>this.wait || evening)this.leave()
        break
      case 'home':
        if(this.lodging?.entrance===boarding){
          this.act='sleep'
          this.quip(['Window seat.','Wake me at landing.','First class.'])
          break
        }
        if(this.pipeBed){
          this.act='sleep'
          this.quip(['Heated seats.','Eight arms. One hot tub.','My secret spa.'])
          break
        }
        this.act='dig'
        this.age=0
        break
      case 'dig':
        this.cleared=this.time
        this.position.y=den.y+.32*(1-smooth(t,1.76,2.86))
        if(t>2.9)this.act='sleep'
        break
      case 'sleep':
        if(!this.lodging)this.cleared=this.time
        if(!evening)this.leave()
        break
      default:
        if(t>=this.wait || (evening && this.time>this.gleeful))this.choose(evening)
    }
  }

  private move(dt:number){
    const walking=!this.path.length || (!!this.jar && !!this.walk.length)
    const p=walking?this.walk[0].point:this.path[0]
    const stealth=this.act==='stalk' && this.position.distanceTo(this.prank?.position??this.gus.position)<4
    const escape=this.getaway>this.time
    const speed=walking?(escape || this.jar?1.6:.86):escape?4.5:this.jar?3.36:stealth?.88:this.act==='explore'?1.82:2.56
    const distance=this.position.distanceTo(p)
    const step=Math.min(distance,dt*speed*(walking?1:.96+.24*Math.sin(this.time*5)))
    if(distance>.00001)this.position.lerp(p,step/distance)
    this.stride+=step*5.8
    if(step===distance){
      if(walking){
        const passed=this.walk.shift()!
        if(this.back.length && this.walk.length)this.back.unshift(passed)
      }else this.path.shift()
    }
  }

  private orient(dt:number){
    const n=this.support
    const onBank=(!this.path.length || this.jar) && (this.walk.length || this.back.length)
    const distance=onBank?this.reef.sight.field.distance(this.position,.66,n):.66
    const grip=1-smooth(distance,.465,.656)
    this.grip=MathUtils.damp(this.grip,grip,14,dt)
    if(grip===0){
      const next=onBank && this.walk[0]
      if(next)n.lerpVectors(up,next.normal,1-smooth(next.point.distanceTo(this.position),.19,.86))
      else n.copy(up)
    }
    if(n.y<-.6)n.copy(up)
    // Orient the mantle away from the stone. Arm motion and aiming are
    // evaluated in this tangent frame, including on vertical surfaces.
    this.inverseTilt.setFromUnitVectors(up,n.normalize())
    this.tilt.slerp(this.inverseTilt,1-Math.exp(-dt*14))
    this.inverseTilt.copy(this.tilt).invert()
  }

  update(dt:number,evening:boolean,escaping=false){
    if(!dt || this.preview)return
    this.time+=dt
    this.speech.update(dt)
    this.wave=smooth(this.waveUntil-this.time,0,.4)*(1-smooth(this.waveUntil-this.time,1.68,2.1))
    if(this.time>this.nextBlink+.23)this.nextBlink=this.time+2.8+5*this.random()
    this.blink=this.act==='sleep'?.9:1-smooth(Math.abs(this.time-this.nextBlink),.012,.112)
    for(const b of this.reef.beds)b.regrow=Math.max(0,b.regrow-dt)
    this.hunger.advance(dt*(this.act==='sleep'?.18:1))
    if(this.act!=='sleep')this.fun=Math.max(0,this.fun-.235*dt)
    if(this.act==='hide')return
    if(this.camo<.08 || this.act!=='explore')this.cover=this.position.y>-.54?'moss':'slate'
    const before=this.previous.copy(this.position)
    if(this.hidden && !escaping)this.passJar(dt)
    if((this.act==='stalk'||this.act==='poke') && !this.touched)this.watch(dt)
    if(this.hunt && !this.walk.length)this.lookForJar(dt)
    if(this.act==='shrimp' && this.path.length && this.position.distanceTo(this.prey!.position)<2.12)
      this.path=[]
    const race=this.act==='explore' && !this.vessel && !this.walk.length && !escaping?this.raceTarget:undefined
    if(!race){
      if(this.path.length || this.walk.length)this.move(dt)
      else if(!this.jar && !escaping)this.idle(dt,evening)
    }
    if(this.jar)this.puzzle(dt)
    if((before.y<0)!==(this.position.y<0))this.ripple(this.position)
    const speed=before.sub(this.position).multiplyScalar(-1/dt)
    this.velocity.lerp(speed,1-Math.exp(-dt*6))
    this.orient(dt)
    const focus=(this.act==='office' && !this.path.length) || this.act==='poke' || this.act==='shrimp' || (!this.path.length && (this.tidy || this.act==='bat'||this.act==='snack'))
    const heading=before.copy(race??(focus?this.target:this.velocity))
    if(focus||race)heading.sub(this.position)
    heading.applyQuaternion(this.inverseTilt)
    const aim=this.jar && !this.path.length && !this.walk.length ? this.hunt?.turn??(.64+this.jar.lean) :
      this.act==='dig'?0:this.wave || heading.length()<.16 ?
      (this.grip>.4?this.yaw:.19*Math.sin(this.time*.83)):Math.atan2(heading.x,heading.z)
    const delta=aim-this.yaw
    this.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*4))
    const stealth=this.act==='sleep' || this.act==='poke' || this.act==='stalk' || this.act==='shrimp' ||
      this.act==='shore' || (this.act==='retreat' && this.time<this.gleeful)
    this.camo=MathUtils.damp(this.camo,stealth && !this.wave?1:this.wantsShrimp?.65:0,3.8,dt)
  }
}
