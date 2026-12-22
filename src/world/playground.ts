import { Vector3 } from 'three'
import type { Academy } from './academy.ts'
import type { Speech } from './speech.ts'
import { aisle, pen, screen } from './campus.ts'
import { randomSource } from './habitat.ts'
import { classes } from './schoolData.ts'

type Partner={position:Vector3,speech:Speech}
type Visit={partner:Partner,valid:()=>boolean,exchange:()=>void}
type Plan={
  id:number,friend?:number,visit?:Visit,goal:Vector3,side:Vector3,
  stage:number,wait:number,expires:number,next:number
}
const labels:Record<number,string>={
  1:'Getting the fly score',2:'Carrying a message',3:'Calling on the teacher',
  4:'Practising a secret greeting',5:'Rehearsing a duet',6:'Salvaging lab parts',
  7:'Looking for a quiet corner',8:'Shadowing a shell raid',9:'Trying out a hiding spot',
  11:'Reviewing the spring collection',13:'Trading corridor gossip',14:'Rehearsing a sight gag',
  15:'Checking lost property',17:'Starting a relay',18:'Taking the stage',19:'Digging for history',
  20:'Practising a croak',21:'Measuring the torn net',22:'Cross-checking an alibi',23:'Predicting the next bell',
}
const exhibits=[aisle,screen,pen]
const lines:Record<number,readonly [string,string]>={
  2:['Post for the next class!','You read it, didn’t you?'],
  4:['Two flashes means hello.','Did I just say goodbye?'],
  5:['Follow my fin!','Which one?'],
  13:['The principal sleeps with both eyes open.','We all do.'],
  14:['Is the floor high today?','You’re upside down. Again.'],
  17:['One length. We finish together.','Even if I’m last?'],
  18:['My impression of a leaf.','Encore! With less wind!'],
  23:['I predict a bell.','You can see the clock.'],
}
const encore:typeof lines={
  4:['That flash was a question.','Then my answer is shiny.'],
  5:['Mirror me. No, my other left.','That’s my right!'],
  13:['She keeps a spare eye in the jar.','That explains Tuesday.'],
  14:['Do I look taller like this?','Your feet look lovely.'],
  17:['I saved you the last lap.','Race you to the bubbles?'],
  18:['One fish. Three acts. No interval.','I brought my own applause.'],
  23:['The bell will ring right on time.','Turn around. There’s a clock.'],
}
const discoveries:Record<number,string>={
  6:'A perfectly good loose wire!',7:'Finally. Just me.',9:'Even I can’t see me.',
  15:'One left key. No right key.',19:'Prehistoric crumbs.',21:'Two tails wide. Just.',
}
const facilities:Record<number,number>={6:1,7:2,9:2,15:1,19:0,21:2}

// Break plans reserve willing partners, never teleport one to the other.
// Use a separate draw so a successful meeting can't change tomorrow's work.
export class Playground {
  readonly snacks=new Map<number,Vector3>()
  private plans:Plan[]=[]
  private rng=randomSource(1)
  private queue:number[]=[]
  // One more invitation at the next break for a missed lead. No backlog
  // of daily interviews, which already have a slot at every break.
  private retry=new Set<number>()
  private retrying=new Set<number>()
  private missed(id:number){
    if(!this.retrying.has(id) && ![1,8,11,22].includes(id))this.retry.add(id)
  }
  private next=0
  private hush=0
  // Read-only camera hints while a plan is still in progress.
  destination(id:number){
    const live=this.plans.find(p=>p.id===id && !p.wait)
    if(live)return live.goal
    // The fixed destinations are known while the other students head
    // out. Give Ambient time to get to the right bank for the find.
    if((id===19 || id===15 || id===7) && this.queue.includes(id))return exhibits[facilities[id]]
  }
  reserved(id:number){return this.queue.includes(id)||this.busy(id)}
  busy(id:number){return this.plans.some(p=>p.id===id||p.friend===id)}
  reset(a:Academy){
    for(const plan of this.plans)if(!plan.wait)this.missed(plan.id)
    for(const id of this.queue)this.missed(id)
    this.plans=[]
    this.queue=[]
    this.snacks.clear()
    if(!a.free)return
    this.next=.45
    this.hush=0
    this.rng=randomSource(a.seed+a.day*1301+a.period*271)
    // Rotate the leads across both recesses and the long lunch.
    const offset=(a.day+(a.period===2?0:a.period===5?1:2))%3
    const pick=(...ids:number[])=>ids[offset]
    this.queue=[pick(1,8,22),pick(5,14,13),pick(19,6,9),pick(11,20,3),pick(4,17,2),pick(7,15,21)]
    if(a.phase==='lunch'){
      this.queue.push(18,23)
      for(let id=0;id<24;id++){
        if(id===a.visitor || a.fed&(1<<id))continue
        const f=a.fish[id]
        for(let j=0;j<16;j++){
          const turn=j*2.4+id
          const d=1.15+this.rng()*.85
          const goal=f.position.clone().add(new Vector3(Math.cos(turn)*d,this.rng()-.42,Math.sin(turn)*d))
          if(!a.school.water.clear(f.position,goal,f.radius+.11))continue
          this.snacks.set(id,goal)
          break
        }
      }
    }
    this.queue.push(11,8,1,22)
    this.retrying=new Set([...this.retry].filter(id=>!this.queue.includes(id)))
    this.retry.clear()
    this.queue=[...new Set([...this.queue.slice(0,2),...this.retrying,...this.queue.slice(2)])]
  }
  private visit(a:Academy,id:number):Visit|undefined{
    const h=a.habitat,fish=a.fish[id],o=h?.lagoon.octa
    const nearest=<T extends Partner>(all:T[])=>all.sort((a,b)=>
      fish.position.distanceToSquared(a.position)-fish.position.distanceToSquared(b.position))[0]
    if(id===3){
      const teacher=nearest(a.fish.slice(24,27))
      return {partner:teacher,valid:()=>true,exchange:()=>{
        a.say(3,fish.speech.choose(['Can I have extra homework?','Can I take tomorrow’s quiz now?','Will recess be on the test?']),0,true)
        a.say(teacher.type.index,['Absolutely!','Ask the regular teacher.','Survive recess first.'][teacher.type.index-24],1.6)
        fish.perform('nod')
        a.log(id,'extra',teacher.type.index)
      }}
    }
    if(!h||!o)return
    if(id===1||id===20){
      const gus=o.gus
      return {partner:gus,valid:()=>gus.site!=='mud' && !gus.hunting,exchange:()=>{
        const quip=id===1?gus.today+' '+fish.speech.choose(['so far, Gus. Comment?','on the board. Nervous?','today. Can we print that?']):
          fish.speech.choose(['JUG-O-RUM!','Ribbit. No, wait.','Jug-o... room?'])
        a.say(id,quip,0,true)
        gus.speech.say(id===1?['Who’s counting?','That’s unofficial.','Check the replay.']:['Needs more bass.','I sound NOTHING like that.'],{delay:1.55,duration:2.2})
        fish.perform(id===1?'nod':'drum')
        a.exchange(id,'gus')
      }}
    }
    if(id===8){
      const crab=nearest(h.lagoon.game.pair.filter(c=>c.position.y<1.74&&!c.dive&&(!c.hiding||c.peek>.6)))
      const agent=nearest(h.lagoon.shrimp.filter(s=>s.alive&&s.team>=0&&!s.onMission&&!s.shot&&!s.hidden))
      if(agent&&(!crab||fish.position.distanceToSquared(agent.position)<fish.position.distanceToSquared(crab.position)||
        !this.beside(a,id,crab))){
        return {partner:agent,valid:()=>agent.alive&&agent.team>=0&&!agent.onMission&&!agent.shot&&!agent.hidden,exchange:()=>{
          fish.perform('peek')
          a.say(8,agent.carrying?'Is that a field report?':fish.speech.choose(['Who’s winning?','Blink twice for a trap.','Is this an undercover lunch?']),0,true)
          agent.say(['That file is above your gill grade.','Talk to my manager.'],1.45)
          a.exchange(id,{shrimp:agent.seed})
        }}
      }
      if(!crab)return
      return {partner:crab,valid:()=>!crab.dive && (!crab.hiding || crab.peek>.6),exchange:()=>{
        fish.perform('peek')
        a.say(8,crab.loot!=='none'?'That shell looks familiar.':crab.captures+' captures. Off the record?',0,true)
        crab.say(['No cameras.','You saw a pebble.','Classified. Even from me.'],1.4)
        a.exchange(id,crab.major)
      }}
    }
    if(id===11){
      const critic=61
      const crab=nearest(h.hermits.filter(c=>!c.heard.includes(critic)))
      if(!crab)return
      return {partner:crab,valid:()=>!crab.fitting&&!crab.eating&&!crab.lifted&&!crab.target,exchange:()=>{
        fish.perform('flare',3)
        if(crab.ask({id:critic,name:'Velour',kind:'critic',speech:fish.speech},h.seed,a.day,h.shell(crab.shell))){
          crab.partner=fish.position
          a.exchange(id,{hermit:crab.index})
        }
      }}
    }
    if(id===22){
      const riff=h.neighbours?.[3]
      if(!riff)return
      return {partner:riff,valid:()=>!riff.inside,exchange:()=>{
        a.say(22,fish.speech.choose(h.garden?.missing?['Where were you last night?','Who heard the last chirp?']:['Any leads on the crickets?','Can a leaf be a witness?']),0,true)
        riff.speech.say(['I heard it was a leaf.','My source is a source.','You didn’t hear it from me.'],{delay:1.5,duration:2.1})
        fish.perform('peek')
        a.exchange(id,'Riff')
      }}
    }
  }

  // Try positions around a real resident, with a clear sightline from
  // the water. A visitor can watch a bank without swimming onto land.
  private beside(a:Academy,id:number,partner:Partner){
    const p=partner.position,eye=p.clone()
    eye.y+=.13
    for(const [dx,dy,dz] of [[-1.21,.4,.24],[1.24,.39,.37],[0,.52,1.3],[-.53,1.37,0],[.88,-.9,1.2],[.18,.4,-1.45],[-.36,1.82,1.45],[.3,.9,2.36],[1.73,.32,1.02]]){
      const q=new Vector3(p.x+dx,Math.min(-.97,p.y+dy),p.z+dz)
      if(q.distanceToSquared(p)<10 && !a.school.water.obstacle(q,a.fish[id].radius+.12) && !a.sight.blocked(q,eye))return q
    }
  }
  private plan(a:Academy,id:number){
    if(this.busy(id)||a.seen[id]||id===a.visitor||(id!==7 && a.occupied(id)))return
    const f=a.fish[id],visit=this.visit(a,id)
    let friend:number|undefined,goal:Vector3|undefined
    if(visit)goal=this.beside(a,id,visit.partner)
    else if(id in facilities)goal=exhibits[facilities[id]]
    else if(id in lines){
      const peers=a.fish.slice(0,24).map((_,k)=>k).filter(k=>k!==id && !this.busy(k) &&
        !a.occupied(k) && !this.queue.includes(k) && a.groupOf[k]!==a.groupOf[id])
      peers.sort((i,j)=>f.position.distanceToSquared(a.fish[i].position)-f.position.distanceToSquared(a.fish[j].position))
      for(const candidate of peers.slice(0,2)){
        const partner=a.fish[candidate]
        if(partner.startled || a.school.water.obstacle(partner.position,partner.radius+.13))continue
        goal=this.beside(a,id,partner)
        if(goal){friend=candidate;break}
      }
    }
    if(!goal)return
    const side=friend===undefined?goal.clone():a.fish[friend].position.clone()
    const expires=a.age+Math.min(37,10+f.position.distanceTo(goal)/2.3)
    this.plans.push({id,friend,visit,goal,side,stage:0,wait:0,expires,next:0})
    return true
  }
  private duet(a:Academy,p:Plan,friend:number){
    const {id,goal,side}=p,f=a.fish[id],other=a.fish[friend]
    if(!p.stage){
      const [line,reply]=(a.day%2 && encore[id])||lines[id]
      const message=id===2?classes[a.groupOf[friend]]+'! '+(a.exhibit?.[1]===a.groupOf[friend]?'Bring a spring!':'Meet at the plane!'):line
      a.say(id,message,0,true)
      a.say(friend,reply,1.47)
      f.perform(id===18?'bow':id===14?'roll':id===4?'flash':id===13?'peek':'nod',1.85)
      other.perform('nod')
      if(id===5||id===17){
        // Plot a parallel lap for the pair before promising a relay.
        for(const dx of [3.4,-3.4,1.76,-1.76]){
          const d=new Vector3(dx,.36,-.14),end=goal.clone().add(d),mate=side.clone().add(d)
          if(!a.school.water.clear(goal,end,.57)||!a.school.water.clear(side,mate,.57))continue
          goal.copy(end);side.copy(mate)
          p.stage=1
          return
        }
      }
    }
    const dancing=p.stage===1 || id===4
    if(dancing){
      f.perform('flash',1.73)
      other.perform('flash',1.73)
    }
    a.reward(id,14);a.reward(friend,7)
    a.log(id,dancing?'dance':id===2?'relay':id===13?'rumour':id===23?'forecast':'recital',friend)
    p.wait=2.75
  }
  update(a:Academy,dt:number){
    if(!a.free)return
    if(a.dining){
      for(const [id,goal] of this.snacks){
        const fish=a.fish[id]
        if(id===a.visitor||fish.outing)continue
        const facing=Math.atan2(goal.z-fish.position.z,goal.x-fish.position.x)
        if(!a.go(id,goal,1.86,facing,'Chasing a flake of algae'))continue
        fish.perform(id===14?'roll':id===18?'bow':'drum',.85)
        this.snacks.delete(id)
        a.scores[id][1]=Math.max(0,a.scores[id][1]-66)
        a.fed|=1<<id
        a.release(id)
        if(a.seen[id])continue
        if(id===14)a.say(id,'Lunch is looking up.')
        if(id===7)a.say(id,'Table for one.')
        if(id===20)a.say(id,'Crunch. That was me.')
      }
      return
    }
    if(this.snacks.size){
      for(const id of this.snacks.keys())if(id!==a.visitor)a.release(id)
      this.snacks.clear()
    }
    this.next-=dt;this.hush-=dt
    if(this.next<=0 && this.queue.length && this.plans.length<5){
      const id=this.queue.shift()!
      if(!this.plan(a,id))this.missed(id)
      this.next=1.21+this.rng()*1.28
    }
    for(let i=this.plans.length-1;i>=0;i--){
      const p=this.plans[i],{id,friend,visit,goal,side}=p,f=a.fish[id]
      const meet=friend===undefined?visit?.partner:a.fish[friend]
      const stop=a.age>p.expires || a.visitor===id || a.seen[id] || f.startled ||
        (friend!==undefined && (a.seen[friend]||a.visitor===friend||a.fish[friend].startled)) || a.trips.broadcast
      if(stop || (p.wait>0 && (p.wait-=dt)<=0)){
        if(stop && !p.wait)this.missed(id)
        this.plans.splice(i,1)
        if(id!==a.visitor)a.release(id)
        if(friend!==undefined && friend!==a.visitor)a.release(friend)
        continue
      }
      if(p.wait>0)continue
      if(visit && (p.next-=dt)<=0){
        p.next=.84
        if(goal.distanceToSquared(visit.partner.position)>5.5){
          const q=this.beside(a,id,visit.partner)
          if(!q)continue
          goal.copy(q)
        }
      }
      const face=meet?Math.atan2(meet.position.z-goal.z,meet.position.x-goal.x):0
      const ready=a.go(id,goal,id===7?2.13:3.14,face,labels[id])
      if(friend!==undefined && !a.go(friend,side,3.14,face+Math.PI,'Joining '+f.type.name))continue
      if(this.hush>0 || (!ready && (!visit || f.position.distanceToSquared(visit.partner.position)>4.84)))continue
      if(meet && (f.position.distanceToSquared(meet.position)>9 || a.sight.blocked(f.position,meet.position)))continue
      if(visit){
        if(!visit.valid()||visit.partner.speech.text||f.speech.text)continue
        if(!ready)a.school.direct(f,f.position,1,Math.atan2(visit.partner.position.z-f.position.z,visit.partner.position.x-f.position.x))
        visit.exchange()
        a.reward(id,15)
        p.wait=3.3
      }else if(friend!==undefined)this.duet(a,p,friend)
      else {
        if(id===7 && a.fish.some((peer,k)=>k!==id&&peer.position.distanceToSquared(f.position)<5))continue
        a.say(id,discoveries[id])
        f.perform(id===7||id===9?'peek':'bow')
        a.reward(id,14)
        if(id===7)a.log(id,'solitude')
        else if(id===6||id===15)a.log(id,'exhibitFind')
        else a.log(id,'survey',24+facilities[id])
        p.wait=id===7?6:2.5
        p.expires=Math.max(p.expires,a.age+p.wait+1)
      }
      this.hush=1.36
    }
  }
}
