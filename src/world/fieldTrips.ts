import { Vector3 } from 'three'
import type { Academy } from './academy.ts'
import { skiffPool, type Dragonfly } from './dragonfly.ts'
import type { Walker } from './tideline.ts'

const {sin,cos,PI}=Math
type Jump={start:Vector3,end:Vector3,t:number,flier?:Dragonfly,delay:number,attempted?:boolean,catch?:Vector3}
const side=new Vector3(),probe=new Vector3()
const jumpSpan=1.52,jumpHeight=1.7
const apex=new Vector3(jumpSpan/2,jumpHeight,0)
const seat=new Vector3(jumpSpan/2,jumpHeight+.24,0)

// Excursions temporarily borrow a free walker or a passing dragonfly.
// Everyone has a legal return point even when a bell interrupts the game.
export class FieldTrips {
  private jump?:Jump
  private runway?:Vector3
  private waiting=0
  private passenger?:{resident:Walker,origin:Vector3,t:number}
  private pickup?:{resident:Walker,goal:Vector3,shell:number}
  private scan=0
  private next=0
  private lift=0
  private chase=0
  broadcast=false
  // The lift is short. Let Ambient see the approach while the shell
  // is still on the bed, then keep the passenger in frame.
  get liftFocus(){return this.pickup?.goal??this.passenger?.origin}
  splash?: (p:Vector3)=>void

  private dismissPilot(a:Academy){
    const d=a.habitat?.air?.pilot
    if(d?.order!=='boarding')return
    d.order='lookout'
    d.path.length=0
    d.check=d.wait=0
  }
  // A clock change can skip straight to the next lesson during a loop.
  // The regular timetable leaves enough time to land before the bell.
  recall(a:Academy){
    if(!this.jump && !this.runway)return
    if(this.jump){
      const f=a.fish[0]
      if(this.jump.flier)this.jump.flier.passenger=false
      f.position.copy(this.jump.end)
      f.outing=undefined
      f.pitch=f.yaw=0
      this.jump=undefined
    }
    this.dismissPilot(a)
    this.runway=undefined
    a.release(0)
  }
  private launch(a:Academy,dt:number){
    const f=a.fish[0],water=a.school.water,air=a.habitat?.air,d=air?.pilot
    if(!this.runway){
      for(let i=0;i<12;i++){
        const p=d?new Vector3(skiffPool.x-1.75+a.rng()*2,-.79,skiffPool.z-.43+a.rng()*.85):
          new Vector3(f.position.x+a.rng()*12-6,-.79,4.25+a.rng()*2.46)
        if(Math.abs(p.x)>51||water.obstacle(p,.52))continue
        const end=p.clone().add(new Vector3(jumpSpan,0,0))
        if(water.obstacle(end,.53))continue
        if(!this.open(a,p))continue
        if(d && water.solid(probe.copy(p).add(apex),1))continue
        this.runway=p
        this.waiting=0
        if(d)a.say(0,f.speech.choose([d.name+'! You up there?', 'Meet you at the ripples!', 'Wings? Where are you?']))
        break
      }
    }
    if(!this.runway)return
    if(a.go(0,this.runway,2.9,0,d?'Looking for '+d.name:a.flights?'Looking for a pilot':'Lining up a jump')){
      const start=this.runway
      if(air && d){
        this.waiting+=dt
        f.activity='Waiting for '+d.name
        if(d.order==='lookout' && d.position.distanceToSquared(f.position)<d.vision**2 &&
          !a.sight.blocked(d.position,f.position) &&
          air.go(d,'boarding',start.clone().add(seat))){
          d.say(['There you are!', 'Skiff! Over here!', 'I knew you’d jump!'],true)
        }
        if(d.order==='boarding' && !d.path.length)f.activity='Ready for takeoff'
        else if(this.waiting<6)return
        else this.dismissPilot(a)
      }
      this.runway=undefined
      this.jump={start,end:start.clone().add(new Vector3(jumpSpan,0,0)),t:0,delay:0}
      f.outing=start
      if(d?.order!=='boarding')a.say(0,d?'One practice jump…':a.flights?'Any seats left?':'How high is outside?')
    }
  }
  private open(a:Academy,p:Vector3){
    const q=p.clone()
    for(let i=1;i<=12;i++){
      const t=i/12
      probe.copy(p)
      probe.x+=jumpSpan*t
      probe.y+=4*jumpHeight*t*(1-t)
      if(a.school.water.solid(probe,.4)||a.sight.blocked(q,probe))return false
      q.copy(probe)
    }
    return true
  }
  private leap(a:Academy,dt:number,j:Jump){
    const f=a.fish[0]
    const last=f.position.y
    if(j.flier && j.catch && j.delay<2.3){
      const d=j.flier
      j.delay+=dt
      const t=Math.min(1,j.delay/2.3)
      // A small banked loop, returning to the same point on the jump.
      side.set(.62*sin(2*PI*t),.57*sin(PI*t),-.33*(1-cos(2*PI*t)))
      f.position.copy(j.catch).add(side)
      d.velocity.copy(d.position).multiplyScalar(-1)
      d.position.copy(f.position);d.position.y+=.24
      d.velocity.add(d.position).multiplyScalar(1/dt)
      // Face along the same elliptical turn as the pilot.
      f.yaw=Math.atan2(-.33*sin(2*PI*t),.62*cos(2*PI*t))
      f.pitch=.21*cos(PI*t)
      f.activity=d.pilot?'Flying with '+d.name:'First class, window seat'
      if(t===1){
        d.passenger=false
        d.path.length=0;d.wait=d.check=0
        this.dismissPilot(a)
        f.yaw=0
      }
      return
    }
    j.t=Math.min(1,j.t+dt/1.32)
    const t=j.t
    f.position.lerpVectors(j.start,j.end,t)
    f.position.y+=4*jumpHeight*t*(1-t)
    f.pitch=Math.atan2(4*jumpHeight*(1-2*t),jumpSpan)
    f.yaw=0
    f.activity='Breaking the surface'
    if(last*f.position.y<=0)this.splash?.(f.position)
    if(!this.broadcast && !j.attempted && t>=.45 && t<.57 && a.habitat?.air){
      const air=a.habitat.air
      const pilot=air.pilot
      const close=(d:Dragonfly)=>d.position.distanceToSquared(f.position)<.55*.55 && d.position.y>f.position.y
      const d=pilot?.order==='boarding'?(close(pilot)?pilot:undefined):air.members.find(d=>d.alive && !d.watchingPlay && !d.passenger &&
        !d.pilot && !d.perch && d.team<0 && d.order==='patrol' && close(d))
      if(d)j.attempted=true
      if(d && (d.pilot || a.rng()<.12) && !a.school.water.solid(f.position,1) &&
          !a.sight.blocked(d.position,f.position)){
        j.catch=f.position.clone()
        j.flier=d;d.passenger=true
        a.flights++
        if(d.pilot){
          a.say(0,f.speech.choose(['I CAN SEE MY DESK!', 'Do the loop!', 'I saved you a bubble!']),0,true)
          d.say(['Worth the wait.', 'Same time tomorrow?', 'What’s a bell?'],true,1.65)
          a.exchange(0,{dragonfly:d.seed})
        }else{
          a.say(0,'I’M FLYING!',0,true)
          d.speech.say('Unscheduled charter.',{delay:1})
          a.log(0,'ride')
        }
        a.reward(0,100)
      }
    }
    if(t===1){
      f.outing=undefined
      f.pitch=-.45
      f.speed=.78
      a.release(0)
      this.jump=undefined
      this.dismissPilot(a)
      this.next=j.flier?.pilot?48:18+a.rng()*12
      if(!j.flier){a.reward(0,a.flights?4:14);a.log(0,'flight')}
    }
  }
  private elevator(a:Academy,dt:number){
    const habitat=a.habitat
    if(!habitat)return
    if(this.passenger){
      const v=this.passenger
      v.t=Math.min(1,v.t+dt/2.5)
      v.resident.position.copy(v.origin)
      v.resident.position.y+=1.1*sin(PI*v.t)
      if(v.t===1){
        v.resident.lifted=false
        v.resident.position.copy(v.origin)
        this.passenger=undefined
        a.release(12)
      }
      return
    }
    if(this.broadcast || !a.free || a.visitor===12 || a.seen[12]){
      if(this.pickup){a.release(12);this.pickup=undefined}
      return
    }
    if(this.lift>0)return
    const f=a.fish[12]
    if(!this.pickup && this.scan<=0){
      this.scan=2.2
      const walkers=[...habitat.snails,...habitat.hermits].filter(w=>w.position.y< -2.75 && w.shell &&
        ('entry' in w?w.alive && w.entry===1:!w.fitting&&!w.target&&!w.eating) &&
        !habitat.hermits.some(h=>h.target===w.shell)).sort((x,y)=>
          x.position.distanceToSquared(f.position)-y.position.distanceToSquared(f.position))
      for(const w of walkers){
        if(w.position.distanceToSquared(f.position)>18*18)break
        const goal=w.position.clone()
        goal.y+=1.63
        if(!a.school.water.obstacle(goal,.62) && !a.sight.blocked(goal,w.position.clone().add(new Vector3(0,.18,0)))){
          this.pickup={resident:w,goal,shell:w.shell}
          break
        }
      }
    }
    if(!this.pickup)return
    const {resident:w,goal,shell}=this.pickup
    if(!('shell' in w)||w.shell!==shell||habitat.hermits.some(h=>h.target===shell)||
      ('fitting' in w && w.fitting)||w.position.distanceTo(goal)>1.76){
      a.release(12);this.pickup=undefined
      return
    }
    if(a.go(12,goal,2.65,PI,'Offering a lift')){
      this.passenger={resident:w,origin:w.position.clone(),t:0}
      w.lifted=true
      this.pickup=undefined
      this.lift=45
      a.say(12,'Going up?',0,true)
      a.reward(12,19)
      a.log(12,'lift')
    }
  }
  update(a:Academy,dt:number){
    this.scan-=dt;this.lift-=dt;this.next-=dt;this.chase-=dt
    if(this.jump)this.leap(a,dt,this.jump)
    else if(!this.broadcast && a.breakLeft>4 && this.next<=0 && !a.seen[0] && a.visitor!==0)this.launch(a,dt)
    else if(this.runway)this.recall(a)
    this.elevator(a,dt)
    if(!this.broadcast && a.free && a.habitat && this.chase<=0 && !a.seen[10] && a.visitor!==10){
      this.chase=1.1
      const f=a.fish[10]
      const target=a.habitat.lagoon.shrimp.filter(r=>r.alive && !r.hidden && !r.shot && !r.onMission && !r.alert &&
        r.position.distanceToSquared(f.position)<100 && !a.sight.blocked(f.position,r.position))
        .sort((x,y)=>x.position.distanceToSquared(f.position)-y.position.distanceToSquared(f.position))[0]
      if(target){
        if(target.position.distanceTo(f.position)<1.05){
          this.chase=9
          a.say(10,'You’re it!')
          f.perform('flare')
          if(!target.speech.text)target.speech.say(['On my lunch break?','Logging this as overtime.','Tag me by algae mail.'],{delay:1.2})
          a.exchange(10,{shrimp:target.seed})
          a.reward(10,14)
          a.release(10)
        }else a.go(10,target.position,2.45,0,'Chasing a shrimp')
      }else if(f.course?.ready)a.release(10)
    }
  }
}
