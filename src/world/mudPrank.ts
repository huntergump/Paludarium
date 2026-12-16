import { MathUtils, Vector3 } from 'three'
import type { Navigation } from './navigation.ts'
import { noticed, type Octopus } from './octopus.ts'
import type { Shrimp } from './shrimp.ts'
import type { Sight } from './sight.ts'

const up=new Vector3(0,1,0)
const contact=.72
const duration=1.16
const smooth=MathUtils.smoothstep

// The one shrimp under contract uses the same water volume as the rest
// of the school. The frog's next destination is deliberately unknown.
export class MudPrank {
  private octa:Octopus
  private nav:Navigation
  private sight:Sight
  private random:()=>number

  constructor(octa:Octopus,nav:Navigation,sight:Sight,random:()=>number){
    this.octa=octa
    this.nav=nav
    this.sight=sight
    this.random=random
  }

  settle(s:Shrimp,won:boolean){
    const deal=s.deal!
    deal.state=won?'immune':'failed'
    deal.rest=0
    s.fear=won?0:100
    if(!won)this.octa.report('deadline',s.seed)
    this.octa.settleDeal(s,won)
    s.say(won?'Permanent contract!':'I’m on the menu…',.62,true)
    s.path=[]
    s.order='roam'
    s.wait=1.9
  }

  // Let the offer, pause and reply play out at the tip of Octa's arm.
  private negotiate(s:Shrimp,dt:number){
    if(s.wait>.82 && s.wait-dt<=.82 && this.octa.act==='shrimp')
      this.octa.speech.say('For life.',{tone:'reply',important:true})
    s.wait=Math.max(0,s.wait-dt)
    if(s.wait>0)return
    s.order='roam'
    s.flip=.42
    s.say('Deal!',.48,true)
    const away=s.position.clone().sub(this.octa.position).normalize().multiplyScalar(1.32).add(s.position)
    if(this.nav.space.clear(s.position,away,this.nav.radius))s.path=[away]
    s.think=1.6
  }

  private retreat(s:Shrimp){
    s.path=[]
    s.order='roam'
    s.deal!.rest=6+6*this.random()
    s.cool=0
    s.say('He looked!')
  }

  approach(s:Shrimp){
    const gus=this.octa.gus,p=s.position
    if(gus.motion || gus.site!=='pool'){
      // Wait below the landing, never crawl onto a bank or dig after him.
      if(s.order==='stakeout' && s.path.length)return
      s.order='stakeout'
      s.path=[]
      if(gus.site==='shelf' && !gus.motion){
        const goal=gus.waterEntry.clone().setY(-1.68)
        if(p.distanceTo(goal)>.35)s.path=this.nav.plan(p,goal)?.slice(1)??[]
      }
      s.think=1.1
      return
    }
    if(s.order==='stalk'){
      if(gus.position.distanceTo(p)<2.4 && noticed(gus,p,this.octa.reef)){
        this.retreat(s)
        return
      }
      if(s.path.length)return
      if(gus.hunting)return
      const d=p.distanceTo(gus.position)
      if(d>.55 && d<1.52 && !this.sight.blocked(p,gus.position)){
        // Aim for the underside of the near flank. Keep the shrimp's
        // centre just outside the belly so its forelegs make contact.
        s.origin.copy(p)
        s.target.copy(p).lerp(gus.position,1-.55/d)
        if(!this.nav.space.clear(p,s.target,this.nav.radius))return
        s.velocity.subVectors(s.target,p).normalize()
        s.order='poke'
        s.jab=.001
        return
      }
    }
    // Stage behind a hip, with a fallback directly under the frog in
    // narrower pools. Stay outside the body on the swim into position.
    const side=this.random()<.5?-1:1
    for(const x of [side,-side,0]){
      const goal=new Vector3(x*.79,-.84,x?-.47:-.24).applyAxisAngle(up,gus.yaw).add(gus.position)
      const avoid=p.distanceTo(gus.position)>.79?{position:gus.position,radius:.61}:undefined
      const path=this.nav.plan(p,goal,avoid)
      if(!path)continue
      s.order='stalk'
      s.path=path.slice(1)
      return
    }
    s.think=1.3
  }

  private poke(s:Shrimp,dt:number){
    const d=s.deal!,gus=this.octa.gus
    const before=s.jab,t=s.jab+=dt
    // A little wind-up, a sudden tap, then a backwards tail flip.
    const stroke=.24*smooth(t,.05,.42)+.76*smooth(t,.54,contact)-smooth(t,contact,1.07)
    s.position.lerpVectors(s.origin,s.target,stroke)
    if(before<contact && t>=contact){
      const reached=d.state==='active' && gus.site==='pool' && !gus.motion && !gus.hunting &&
        gus.crankiness<100 && s.position.distanceTo(gus.position)<.65 && !this.sight.blocked(s.position,gus.position)
      if(reached){
        // Kick out sideways before Gus dives through the approach lane.
        const kick=s.origin.clone().sub(gus.position).setY(0).normalize().multiplyScalar(.64).add(s.origin)
        if(this.nav.space.clear(s.target,kick,this.nav.radius))s.origin.copy(kick)
        gus.disturb('shrimp')
        d.pokes++
        if(d.pokes===1)this.octa.report('firstPoke',s.seed)
        s.say(d.pokes===1?'Boop!':d.pokes%2?'Nothing personal.':'Sorry, Gus.',.16)
        // Only the poke that actually trips the threshold buys immunity.
        // The deadline stops on that poke, then we wait for the real burial.
        if(gus.crankiness>=100)d.state='retreat'
        else d.rest=16+this.random()*10+(1-s.risk)*5
      }else if(d.state==='active'){
        d.rest=4
        s.say('Missed…')
      }
      s.flip=.46
    }
    if(t>=duration){
      s.jab=0
      s.order='roam'
      s.velocity.setScalar(0)
      s.position.copy(s.origin)
    }
  }

  // Return true while the action controls the rig. Pauses and time away
  // spend no contract time because the shrimp cannot work while away.
  update(s:Shrimp,dt:number){
    const d=s.deal!
    if(d.state==='active'){
      d.left=Math.max(0,d.left-dt)
      d.rest=Math.max(0,d.rest-dt)
      if(!d.left)this.settle(s,false)
    }
    if(s.jab){this.poke(s,dt);return true}
    if(s.order==='bargain'){this.negotiate(s,dt);return true}
    if(d.state==='retreat'){
      const gus=this.octa.gus
      if(!gus.motion){
        if(gus.site==='mud')this.settle(s,true)
        else d.state='active'
      }
      return true
    }
    return false
  }
}
