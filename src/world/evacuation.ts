import { MathUtils, Vector3 } from 'three'
import type { Drain, Player } from './drain.ts'
import type { Landing } from './refuges.ts'
import type { Station } from './crabPaths.ts'
import type { Cricket, Pumpkin } from './nightGarden.ts'
import type { Snail } from './tideline.ts'
import type { Fish } from './fish.ts'
import type { Hermit } from './hermit.ts'
import type { Shrimp } from './shrimp.ts'
import type { Dragonfly } from './dragonfly.ts'
import { exits } from './fashionData.ts'
import { at, rafts } from './drainData.ts'
import { pipe } from './shrimp.ts'

const refuge=pipe.points.at(-1)!.clone().add(new Vector3(0,0,.62))
const up=new Vector3(0,1,0)
type Step=(dt:number)=>void
type Plan={step:Step,release?:Step,done?:()=>boolean}

// The alarm chooses a goal. The resident owns its route, foot contacts,
// stride and current location throughout the countdown and all-clear.
export class Run {
  player:Player
  private d:Drain
  private ice:boolean
  private delay:number
  private pace:number
  private plan?:Plan
  private tip:boolean
  private landed=false
  private last:Vector3
  travelled=0
  carrying=false
  constructor(d:Drain,p:Player,ice:boolean,tipped:Set<number>){
    this.d=d;this.player=p;this.ice=ice
    this.last=p.position.clone()
    this.tip=p.role==='snail' && tipped.has((p.body as Snail).shell)
    this.delay=1+d.random()*8
    if(['cricket','dragonfly','turtle'].includes(p.role))this.delay+=d.random()*15
    if(p.id===3 && !ice || p.id===5 || this.tip)this.delay=0
    this.pace=.86+d.random()*.28
  }

  get arrived(){
    const {role,position}=this.player
    if(role==='fish' && this.player.id>=58)return !!this.d.derby?.racers[this.player.id-58]?.safe
    if(role==='fish')return !!this.d.school?.drill?.safe(this.player.body as Fish)
    if(role==='mouse')return false
    if(role==='shrimp')return position.distanceTo(refuge)<.46
    if(['dragonfly','climber','spider','cricket','mantis'].includes(role) || this.player.id===3 && !this.ice)return this.landed
    return this.ice?position.y>.07:position.y<-.08
  }
  step(dt:number){
    if((this.delay-=dt)>0){this.player.speech?.update(dt);return}
    this.plan??=this.start()
    this.plan.step(dt)
    const pos=this.player.position
    this.travelled+=this.last.distanceTo(pos)
    this.last.copy(pos)
  }
  release(dt:number){
    this.plan?.release?.(dt)
    return this.plan?.done?.()??true
  }

  private nearest(from:Station,goals:Station[],ground=false){
    const paths=this.d.paths
    let best=Infinity,choice=0
    goals.forEach((to,i)=>{
      const route=paths.route(from,to,undefined,-1,ground)
      const distance=route.reduce((n,l)=>n+Math.abs(l.t-l.from)*paths.edges[l.edge].length,0)
      if(distance<best){best=distance;choice=i}
    })
    return choice
  }

  private climb():Plan{
    const g=this.d.gandalf,b=g.branch
    let best=Infinity,goal:Landing|undefined
    for(const landing of this.d.radio.landings){
      if(!landing.end)continue
      const path=b.map.plan(b,landing.end,b.limits)
      if(path && path.length<best){best=path.length;goal=landing}
    }
    b.stop()
    if(goal?.end)b.go(goal.end)
    return {step:dt=>{
      g.speech.update(dt)
      g.escapeStep(dt)
      this.landed=!!goal && !b.moving && g.position.distanceTo(goal.pad)<.96
    },release:()=>b.stop()}
  }

  // A short sloping limb joins the dry-bank network to each piece of
  // flotsam. Only this last step has to be undone to get off the float.
  private board(from:Station,a:Cricket|Pumpkin|Drain['leto'],height:number,pace:number,walk:(dt:number)=>boolean,leave:()=>void):Plan{
    const index=this.nearest(from,rafts),{pad}=this.d.radio.landings[index]
    if('move' in a)a.move('help',rafts[index])
    else a.go(rafts[index])
    const foot=new Vector3(),dir=new Vector3(),tip=pad.clone().addScaledVector(up,height)
    if('index' in a && !('move' in a)){
      // Leave the centre of the perch free for larger passengers.
      tip.x+=(a.index%2?1:-1)*(.28+.13*Math.floor(a.index/2))
    }
    const turn=a.facing.clone()
    let t=0,length=0
    const cross=(dt:number,sign:number)=>{
      const old=t
      t=MathUtils.clamp(t+sign*dt*pace/length,0,1)
      a.speed=Math.abs(t-old)*length/dt
      a.stride+=a.speed*dt
      a.position.lerpVectors(foot,tip,t)
      if(a.speed){
        dir.subVectors(tip,foot).multiplyScalar(sign)
        turn.setFromAxisAngle(up,Math.atan2(-dir.z,dir.x))
        a.facing.rotateTowards(turn,dt*7)
      }
      this.landed=t===1
    }
    return {
      step:dt=>{
        if(!length){
          if(!walk(dt))return
          foot.copy(a.position)
          length=Math.max(.1,foot.distanceTo(tip))
        }else a.speech.update(dt)
        cross(dt,1)
      },
      release:dt=>{
        if(t)cross(dt,-1)
        if(!t){a.speed=0;leave()}
      },
      done:()=>!t,
    }
  }

  private rescue():Plan{
    const d=this.d,l=d.leto,m=d.mouse
    l.move('help',m.site)
    let crossing:Plan|undefined
    const walk=(dt:number)=>{
      l.step(dt,l.swimming?2.5:1.15)
      return l.resting
    }
    return {
      step:dt=>{
        if(!crossing){
          if(!walk(dt) || l.position.distanceTo(m.position)>.66)return
          this.carrying=true
          m.say('You look like your mother.',true)
          crossing=this.board(l.site,l,.15,1.15,walk,()=>l.move('idle'))
        }else crossing.step(dt)
      },
      release:dt=>{
        if(crossing)crossing.release?.(dt)
        else l.move('idle')
      },
      done:()=>crossing?.done?.()??true,
    }
  }
  private start():Plan{
    const {d,player:p,ice}=this
    const f=d.fashion,o=f.lagoon.octa
    const idle:Plan={step:dt=>p.speech?.update(dt)}
    if(p.role==='mantis'){
      const a=d.theatre!.pair[p.id-17]
      const pad=a.escape(d.radio.landings)
      return {step:dt=>{
        a.flee(dt)
        this.landed=!!pad && !a.branch.moving && a.position.distanceTo(pad)<.85
      },release:()=>a.release()}
    }
    if(p.role==='climber')return this.climb()
    if(p.role==='frog')return {step:dt=>{p.speech?.update(dt);o.gus.escapeStep(dt,ice)}}
    if(p.role==='octopus'){
      if(!o.escape(ice))return idle
      return {step:dt=>o.update(dt,false,true)}
    }
    if(p.role==='shrimp'){
      const s=p.body as Shrimp
      const path=f.lagoon.nav.plan(s.position,refuge)
      if(!path || s.jab || s.shot)return idle
      s.path=path.slice(1);s.greeting=s.hiding=0;s.order='roam'
      return {step:dt=>{s.speech.update(dt);s.age+=dt;f.lagoon.followPath(s,dt)},
        release:()=>{s.path=[];s.think=0;s.wait=.55}}
    }
    if(p.role==='dragonfly'){
      const a=p.body as Dragonfly
      const pads=d.radio.pads.slice().sort((u,v)=>u.distanceToSquared(a.position)-v.distanceToSquared(a.position))
      const pad=pads.find(q=>f.air!.go(a,'patrol',q.clone().add(new Vector3(.27,.08,.12))))
      if(!pad)return idle
      return {step:dt=>{
        a.speech.update(dt);a.time+=dt;f.air!.fly(a,dt)
        this.landed=a.perch && a.position.distanceTo(pad)<.65
      },release:()=>{a.path=[];a.check=0;a.wait=.6}}
    }
    if(p.role==='mouse'){
      const m=d.mouse
      const searching=m.beat==='search'
      const turn=at(m.site.edge,m.site.t>.5?m.site.t-.14:m.site.t+.14)
      m.move('idle',ice?turn:m.site)
      return {step:dt=>{
        m.step(dt,.57)
        if(ice && m.resting)m.move('idle',at(turn.edge,MathUtils.clamp(m.site.t+(m.direction>0?-.14:.14),0,1)),.6)
      },release:()=>d.afterAlarm(searching)}
    }
    if(p.id===3 && !ice)return this.rescue()
    if(p.role==='spider'||p.role==='cricket'){
      const a=p.body as Cricket|Pumpkin,pace=this.pace*(p.role==='spider'?1.4:1.25)
      if('porch' in a){a.mode='return';a.target=-1;a.bluff=0}
      return this.board(a.site,a,a.height,pace,dt=>{
        if('porch' in a)a.walkPorch(dt,pace,false)
        else{a.hidden=false;a.step(dt,pace,false)}
        return !a.walking
      },()=>f.garden!.resume(a))
    }
    const goals=exits.map(e=>at(e,ice?0:.32))
    const goal=goals[this.nearest(p.site!,goals,p.role==='snail'||p.role==='hermit')]
    if(p.role==='turtle'){
      const a=d.crew[p.id-1]
      if(a.beat==='back')return idle
      const shore=ice && a.cruising?d.water.nearestPoint(a.position).site.edge:goal.edge
      a.move('idle',at(shore,goal.t))
      return {step:dt=>a.step(dt,(a.swimming?2.45:1.15)*this.pace),
        release:()=>a.move('idle',a.site,.45)}
    }
    if(p.role==='spy'){
      const a=f.lagoon.game.pair[p.id-10]
      if(a.detained || a.dive || a.moving)return idle
      const task=a.job,target=a.goal
      a.go('patrol',goal)
      return {step:dt=>a.step(dt,()=>{}),release:()=>{
        if(a.loot!=='none' || task==='retreat')a.go(task,target)
        else a.go('patrol',a.site)
      }}
    }
    const a=p.body as Snail|Hermit
    if('entry' in a && a.entry<1)return idle
    a.wait=0;a.go(goal)
    if('job' in a){a.job='parade';a.target=undefined;a.eating=a.fitting=0}
    else{a.goal=-1;a.grazing=0}
    return {step:dt=>{p.speech?.update(dt);a.walk(dt,this.pace*('job' in a?.68:.31))},
      release:()=>{a.stop();a.wait=.45}}
  }
}
