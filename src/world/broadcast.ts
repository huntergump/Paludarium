import { MathUtils, Quaternion, Vector3 } from 'three'
import type { Drain, Player, Save } from './drain.ts'
import type { CrabPaths, Station } from './crabPaths.ts'
import { at, box, buttons, radio, rafts, speakers, type Game } from './drainData.ts'
import { pipe } from './shrimp.ts'
import { Speech } from './speech.ts'
import { doorstep } from './reef.ts'
import { beaches, exits } from './fashionData.ts'

type Board=Save['radio']
export type Score=Board['scores'][number]
export const duration=22
const V=(x:number,y:number,z:number)=>new Vector3(x,y,z)
const yAxis=V(0,1,0)
const refuge=pipe.points.at(-1)!.clone().add(V(0,0,.62))
const lines={
  lava:['Hot lap, dudes!','Definitely said lava.','Dad! Stay there!','Called it. Molten moss.','Is this my kitchen?',
    'There goes my nap.','Eight hot feet!','The branch is fine.','My salad!','Evacuate the fort!','Tactical bath!'],
  ice:['Ice surfing!','I heard three syllables!','Everyone accounted for?','Did I say snow or ice?','Where did I park?',
    'I hate winter.','Save the jars!','I shall stay here.','Cold salad?','Abandon ship!','High ground. Now!'],
}

function distance(points:Vector3[]){
  let d=0
  for(let i=1;i<points.length;i++)d+=points[i].distanceTo(points[i-1])
  return d
}
function track(paths:CrabPaths,from:Station,to:Station,height:number,ground=false){
  const pts=[paths.point(from)]
  for(const leg of paths.route(from,to,undefined,-1,ground)){
    const n=Math.max(1,Math.ceil(Math.abs(leg.t-leg.from)*paths.edges[leg.edge].length/.34))
    for(let i=1;i<=n;i++)pts.push(paths.point(at(leg.edge,MathUtils.lerp(leg.from,leg.t,i/n))))
  }
  for(const p of pts)p.y+=height
  return pts
}
function closest(points:Vector3[],p:Vector3){
  let i=0
  for(let j=1;j<points.length;j++)if(p.distanceToSquared(points[j])<p.distanceToSquared(points[i]))i=j
  return i
}
function arc(a:Vector3,b:Vector3,h:number){
  return Array.from({length:12},(_,i)=>{
    const t=(i+1)/12,p=a.clone().lerp(b,t)
    p.y+=h*Math.sin(t*Math.PI)
    return p
  })
}
export function eligible(role:Player['role'],game:Game){
  if(role==='mouse')return true
  if(role==='shrimp')return game==='ice'
  if(['spider','climber','cricket','mouse','dragonfly'].includes(role))return game==='lava'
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

// A temporary journey owns locomotion during an alarm. Retracing the
// traversed section returns every resident to the exact interrupted task.
type Rig={speed?:number,stride?:number,distance?:number,facing?:Quaternion,velocity?:Vector3,
  time?:number,age?:number,kick?:number,yaw?:number,planted?:number,perch?:unknown,caged?:number}
class Run {
  player:Player
  points:Vector3[]
  lengths=[0]
  pace:number
  delay:number
  travelled=0
  retreat=0
  start:Vector3
  target?:Vector3
  rescuedAt=Infinity
  rig:Rig
  private turn=new Quaternion()
  private axis=new Vector3()
  private original:Rig
  private offset=new Vector3()
  private extras:Vector3[]=[]
  constructor(p:Player,points:Vector3[],pace:number,delay:number,d:Drain){
    this.player=p;this.pace=pace;this.delay=delay
    this.start=p.position.clone()
    this.points=[this.start,...points]
    for(let i=1;i<this.points.length;i++)
      this.lengths.push(this.lengths[i-1]+this.points[i].distanceTo(this.points[i-1]))
    this.rig=p.body as Rig
    const {speed,stride,distance,facing,velocity,time,age,kick,yaw,planted,perch}=this.rig
    this.original={speed,stride,distance,facing:facing?.clone(),velocity:velocity?.clone(),time,age,kick,yaw,planted,perch}
    const g=d.gandalf
    if(p.role==='climber')this.extras=[g.head,g.mouth,g.tongue,...g.feet.map(f=>f.point)]
    const gus=d.fashion.lagoon.octa.gus
    if(p.role==='frog')this.extras=[gus.mouth,gus.tongue]
  }
  get length(){return this.lengths.at(-1)!}
  get arrived(){return this.travelled>=this.length-.001}
  place(next:Vector3){
    this.offset.subVectors(next,this.player.position)
    for(const point of this.extras)point.add(this.offset)
    this.player.position.copy(next)
  }
  step(dt:number,returning:number){
    const p=this.player,r=this.rig
    const old=this.travelled
    this.delay-=dt
    if(returning>=0)this.travelled=this.retreat*(1-MathUtils.smoothstep(returning,0,Math.max(3,this.retreat/3.4)))
    else if(this.delay<=0)this.travelled=Math.min(this.length,old+dt*this.pace)
    const delta=this.travelled-old
    if(Object.hasOwn(r,'speed'))r.speed=Math.abs(delta)/dt
    if(r.stride!==undefined)r.stride+=Math.abs(delta)
    if(p.role==='spy')r.distance!+=Math.abs(delta)
    if(r.time!==undefined)r.time+=dt
    if(r.age!==undefined)r.age+=dt
    if(p.role==='dragonfly')r.perch=!delta && this.arrived
    if(!delta){r.velocity?.setScalar(0);return}
    let i=1
    while(i<this.points.length-1 && this.lengths[i]<this.travelled)i++
    const a=this.points[i-1],b=this.points[i]
    const u=(this.travelled-this.lengths[i-1])/Math.max(1e-7,this.lengths[i]-this.lengths[i-1])
    const next=this.axis.lerpVectors(a,b,u)
    this.place(next)
    const dir=this.axis.subVectors(b,a).normalize().multiplyScalar(Math.sign(delta))
    r.velocity?.copy(dir).multiplyScalar(this.pace)
    if(r.facing){
      this.turn.setFromAxisAngle(yAxis,Math.atan2(-dir.z,dir.x))
      r.facing.slerp(this.turn,1-Math.exp(-dt*10))
    }
    if(p.role==='frog'){
      r.kick=.5+.5*Math.sin(this.travelled*4)
      r.yaw=Math.atan2(dir.x,dir.z)
      r.planted=0
    }
  }
  finish(){
    this.place(this.start)
    const {facing,velocity,...fields}=this.original
    if(facing)this.rig.facing!.copy(facing)
    if(velocity)this.rig.velocity!.copy(velocity)
    for(const k of Object.keys(fields) as (keyof typeof fields)[]){
      if(Object.hasOwn(this.rig,k))Object.assign(this.rig,{[k]:fields[k]})
    }
  }
}

export class Broadcast {
  private d:Drain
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
  private rest=0
  private random:()=>number
  private signal=0
  private after=0
  private tipped=new Set<number>()
  constructor(d:Drain){
    this.d=d;this.random=d.random
    const point=(s:Station)=>d.paths.point(s)
    this.antenna=point(radio)
    this.alarms={lava:point(buttons.lava),ice:point(buttons.ice)}
    this.pads=rafts.map(s=>{const p=point(s);p.y=.08;p.z+=1.24;return p})
    this.speakers=speakers.map(s=>({position:point(s).add(V(0,1,-.56)),speech:new Speech()}))
  }
  get holding(){return this.stage==='race'||this.stage==='return'}
  get busy(){return this.stage!=='idle'}
  get focus(){
    if(this.stage==='call'||this.stage==='listen'||this.stage==='button')return this.d.ditto.position
    if(this.stage==='race')return this.leto?.player.position??this.runners.find(r=>!r.arrived)?.player.position
  }
  snapshot():Board{
    return {scores:this.scores.map(r=>[...r]),rounds:[...this.rounds],pending:this.pending,last:this.last}
  }
  restore(save:Board){
    this.scores=save.scores;this.rounds=save.rounds;this.last=save.last
    // A reload before the deadline replays the call from a safe starting
    // position. A scored round has no pending signal and cannot pay twice.
    if(save.pending)this.start(save.pending)
  }
  atRest<T>(read:()=>T):T{
    if(!this.holding)return read()
    const positions=this.runners.map(r=>r.player.position.clone())
    this.runners.forEach(r=>r.place(r.start))
    try{return read()}finally{this.runners.forEach((r,i)=>r.place(positions[i]))}
  }
  start(kind:Game){
    const d=this.d
    if(this.busy || d.gandalf.challenge>=0 || d.fashion.lagoon.octa.act==='hide')return false
    this.pending=kind;this.stage='call';this.age=0;this.signal=0
    this.tipped.clear()
    // A popular correspondent can tip off a few grazers during the
    // transmission. They still have to crawl the real distance to shore.
    if(kind==='ice' && d.rumour.heard.length>=2 && this.random()<.65){
      const snails=d.fashion.snails.filter(s=>s.alive && s.entry===1 && s.position.y<0)
      const roots=exits.map(e=>at(e,.18))
      const tips=snails.map(s=>{
        let cost=Infinity,goal=roots[0]
        for(const target of roots){
          const route=d.paths.route(s.site,target,undefined,-1,true)
          if(route.some(l=>beaches.includes(l.edge)))continue
          const length=route.reduce((v,l)=>v+Math.abs(l.t-l.from)*d.paths.edges[l.edge].length,0)
          if(length<cost){cost=length;goal=target}
        }
        return {s,goal,cost}
      })
      for(const {s,goal} of tips.filter(t=>isFinite(t.cost)).sort((a,b)=>a.cost-b.cost).slice(0,2)){
        s.wait=s.grazing=0
        s.goal=-1
        s.go(goal)
        this.tipped.add(s.shell)
      }
      if(this.tipped.size)d.riff.say('Psst. Snow day. Tell the snails!',true)
    }
    d.ditto.move('listen',radio)
    d.ditto.say('Wait. That’s my frequency!',true)
    this.after=0
    return true
  }
  private rail(p:Player,ice:boolean){
    const paths=this.d.paths
    const goals=ice?beaches.map(e=>at(e,.5)):exits.map(e=>at(e,.43))
    const ground=p.role==='snail'||p.role==='hermit'
    const foot=p.role==='turtle'?.15:p.role==='spy'?.1:0
    let best:Vector3[]=[],short=Infinity
    for(const goal of goals){
      if(paths.point(goal).distanceTo(p.position)>short+6)continue
      const route=track(paths,p.site!,goal,foot,ground)
      const cut=route.findIndex(q=>ice?q.y>.17:q.y<-.32)
      if(cut>=0)route.length=Math.min(route.length,cut+3)
      const cost=distance(route)
      if(cost<short){short=cost;best=route}
    }
    return best
  }
  private raft(p:Player,from=p.site!){
    const paths=this.d.paths
    const i=closest(this.pads,paths.point(from)),pad=this.pads[i].clone()
    pad.x+=.25*((p.id%3)-1)
    const h=p.role==='spider'?.15:p.role==='cricket'?.076:.17
    pad.y+=h
    const route=track(paths,from,rafts[i],h)
    return [...route,...arc(route.at(-1)!,pad,.42)]
  }
  private climb(){
    const g=this.d.gandalf,{map,limits}=g.branch
    const low=map.perches.map(site=>({site,p:map.point(site,new Vector3())}))
      .filter(s=>s.p.y<3.5).sort((a,b)=>a.p.distanceToSquared(g.position)-b.p.distanceToSquared(g.position))
    for(const {site,p} of low){
      const plan=map.plan(g.branch,site,limits)
      if(!plan)continue
      const route:Vector3[]=[]
      for(const leg of plan.legs){
        const n=Math.ceil(Math.abs(leg.to-leg.from)/.22)
        for(let j=1;j<=n;j++){
          const q=new Vector3()
          const r=map.limbs.get(leg.trail)!.frame(MathUtils.lerp(leg.from,leg.to,j/n),q)
          q.y+=r+.43;route.push(q)
        }
      }
      const pad=this.pads[closest(this.pads,p)].clone()
      pad.y+=.43
      return [...route,...arc(route.at(-1)??g.position,pad,.33)]
    }
    return []
  }
  private frog(ice:boolean){
    const o=this.d.fashion.lagoon.octa,g=o.gus,shore=o.reef.shore
    if(!ice)return arc(g.position,g.waterEntry,.84)
    const from=g.position.clone().setY(-2.15)
    const banks=shore.banks.slice().sort((a,b)=>from.distanceToSquared(a.node)-from.distanceToSquared(b.node))
    for(const b of banks.slice(0,10)){
      const path=shore.route(from,b.node)
      if(path)return [...path,b.entry,...arc(b.entry,b.point,.96)]
    }
    return []
  }
  private octa(ice:boolean){
    const o=this.d.fashion.lagoon.octa,reef=o.reef
    const start=o.act==='sleep'?doorstep:o.position
    const banks=reef.shore.banks.slice().sort((a,b)=>a.point.distanceToSquared(start)-b.point.distanceToSquared(start))
    if(!ice)return banks.length?[banks[0].entry,banks[0].node]:[]
    for(const b of banks.slice(0,6)){
      for(const angle of [0,.85,-.85,1.7,-1.7]){
        const trip=reef.climb(start,b,angle,.36)
        if(trip)return [...trip.path,...trip.walk.map(w=>w.point)]
      }
    }
    return []
  }
  private plan(p:Player,ice:boolean){
    const {d}=this
    const speed={turtle:1.15,mouse:.57,spy:1.61,spider:1.36,cricket:1.1,climber:.87,dragonfly:3.2,
      shrimp:1.69,hermit:.62,snail:.3,octopus:1.73,frog:2.12}[p.role]
    let delay=1+this.random()*8
    if(p.role==='cricket'||p.role==='dragonfly'||p.role==='turtle')delay+=this.random()*17
    if(p.role==='snail' && this.tipped.has((p.body as {shell:number}).shell))delay=0
    let pts:Vector3[]=[]
    if(p.id===1 && d.milo.beat==='back')return new Run(p,[],0,0,d)
    if(p.role==='mouse'){
      const m=d.mouse
      const doorway=m.inside?[d.paths.point(box).add(V(0,.17,0))]:[]
      const edge=m.site.edge,turn=at(edge,m.site.t>.5?m.site.t-.14:m.site.t+.14)
      const lap=track(d.paths,m.site,turn,.17)
      pts=ice?[...doorway,...lap,...lap.slice().reverse(),...lap]:[...doorway,...lap,...lap.slice().reverse(),p.position.clone()]
      delay=0
    }else if(p.role==='shrimp'){
      pts=d.fashion.lagoon.nav.plan(p.position,refuge)??[]
    }else if(p.role==='spider'||p.role==='cricket')pts=this.raft(p)
    else if(p.role==='climber')pts=this.climb()
    else if(p.role==='dragonfly'){
      const pad=this.pads[closest(this.pads,p.position)].clone().add(V(.34,.09,.12))
      pts=arc(p.position,pad,1.14)
    }else if(p.id===3 && !ice){
      const m=d.mouse,site=m.inside?box:m.site
      const toMouse=track(d.paths,p.site!,site,.15)
      if(m.inside)toMouse.push(m.position.clone())
      pts=[...toMouse,...this.raft(p,site)]
      const run=new Run(p,pts,speed,0,d)
      run.rescuedAt=run.lengths[toMouse.length]
      return run
    }else if(ice?p.position.y<=.07:p.position.y>=-.08){
      if(p.role==='frog')pts=this.frog(ice)
      else if(p.role==='octopus')pts=this.octa(ice)
      else if(p.site && !(p.body as Rig).caged)pts=this.rail(p,ice)
    }
    const run=new Run(p,pts,speed*(.83+.36*this.random()),delay,d)
    if(pts.length)run.target=pts.at(-1)
    return run
  }
  private safe(r:Run){
    const {role,position}=r.player
    if(role==='mouse')return this.rescued && !!this.leto?.arrived
    if(r===this.leto)return this.rescued && r.arrived
    if(role==='shrimp')return position.distanceTo(refuge)<.46
    if(['dragonfly','climber','spider','cricket'].includes(role))
      return !!r.target && r.arrived && this.pads.some(q=>q.distanceTo(position)<.8)
    return this.pending==='ice'?position.y>.07:position.y<-.08
  }
  get safeCount(){return this.runners.reduce((n,r)=>n+Number(this.safe(r)),0)}
  private alarm(){
    const d=this.d,kind=this.pending!,ice=kind==='ice'
    this.stage='race';this.age=0;this.left=duration;this.rescued=false
    d.sound('alarm',this.alarms[kind])
    this.runners=d.cast().filter(p=>{
      if(!eligible(p.role,kind))return false
      // A snail already on the bottom shouldn't win every lava game.
      // Raft and pipe users must reach a particular refuge regardless of height.
      if(p.role==='snail' && this.tipped.has((p.body as {shell:number}).shell))return true
      if(p.role==='mouse' || p.role==='shrimp' || p.id===3 && !ice)return true
      if(['frog','octopus','spy','turtle','hermit','snail'].includes(p.role))
        return ice?p.position.y<=.07:p.position.y>=-.08
      return true
    }).map(p=>this.plan(p,ice))
    this.leto=this.runners.find(r=>!ice && r.player.id===3)
    this.splint=this.runners.find(r=>r.player.id===5)
    if(this.leto && this.splint){
      // Splint doubles back. Keep the two paths in sync so Leto
      // actually meets him at the pickup point.
      const m=this.splint,t=this.leto.rescuedAt/this.leto.pace
      const reach=Math.min(m.length/2,t*m.pace/2)
      const out:Vector3[]=[]
      for(let i=1;i<m.points.length && m.lengths[i-1]<reach;i++){
        const a=m.lengths[i-1],b=m.lengths[i]
        out.push(m.points[i-1].clone().lerp(m.points[i],Math.min(1,(reach-a)/Math.max(b-a,1e-6))))
      }
      const path=[...out,...out.slice(0,-1).reverse(),m.start]
      this.splint=new Run(m.player,path,m.pace,0,d)
      this.runners[this.runners.indexOf(m)]=this.splint
    }
    const entered=new Set(this.runners.map(r=>r.player.body))
    for(const p of d.cast())if(!entered.has(p.body))p.speech?.clear()
    for(const r of this.runners){
      const p=r.player
      if(p.speech && (p.id<=11 || this.random()<.23)){
        const text=lines[kind][p.id-1]??({cricket:'Question the ice!',hermit:'Save the outfit!',shrimp:'Remote work!',dragonfly:'Landing clearance?'} as Record<string,string>)[p.role]
        p.speech.say(text??'Run!',{delay:this.random()*5,important:p.id<=5,duration:2.1})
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
    this.rest=8
    for(const r of this.runners){
      const {id,name,speech}=r.player
      entrants.push(id)
      let score=this.scores.find(row=>row[0]===id)
      if(!score){score=[id,name,0,0,0,0];this.scores.push(score)}
      score[col]++
      const won=this.safe(r)
      if(won){score[kind==='lava'?3:5]++;winners.push(id)}
      r.retreat=r===this.splint && this.rescued?0:r.travelled
      this.rest=Math.max(this.rest,4+r.retreat/3.4)
      if(id<=5 || this.random()<.12)speech?.say(id===5?(won?'Son?':'Did I win bingo?'):
        id===2?'Curious. Nothing happened.':won?'Safe!':'That counted?',{delay:this.random()*2})
    }
    if(this.rescued && this.leto?.arrived)this.d.helped()
    this.last={kind,winners,entrants,rescued:winners.includes(5)}
    // Bound departed recruits without ever evicting a current player
    // or either game's highest score.
    if(this.scores.length>96){
      const current=new Set(this.d.cast().map(p=>p.id))
      const top=new Set([...ranking(this.scores,'lava').slice(0,12),...ranking(this.scores,'ice').slice(0,12)].map(r=>r[0]))
      const keep=(row:Score)=>Number(current.has(row[0]) || top.has(row[0]))
      this.scores.sort((a,b)=>keep(b)-keep(a) || b[3]+b[5]-a[3]-a[5])
      this.scores.length=96
    }
    this.pending=undefined;this.stage='return';this.age=0
    this.announce('False alarm. Again.')
    this.after=32
  }
  private move(dt:number){
    const returning=this.stage==='return'?Math.max(0,this.age-3):-1
    for(const r of this.runners){
      r.player.speech?.update(dt)
      r.step(dt,returning)
    }
    const l=this.leto,m=this.splint
    if(l && m && l.travelled>=l.rescuedAt){
      if(!this.rescued){this.d.mouse.say('You look like your mother.',true);this.rescued=true}
      m.place(l.player.position.clone().add(V(0,.32,0)))
      this.d.mouse.speed=0
    }
    if(m && this.rescued && l && l.travelled<l.rescuedAt)m.place(m.start)
    if(returning>=0 && this.age>this.rest){
      for(const r of this.runners)r.finish()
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
      t.say(this.pending==='ice'?'Ice! Or rice?':'Lava! Or llama?',true)
    }else if(this.stage==='button' && t.resting && this.age>=14.5 && d.milo.beat!=='fall'){
      t.gesture=.9
      this.alarm()
    }
  }
}
