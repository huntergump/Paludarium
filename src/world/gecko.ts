import { MathUtils, Quaternion, Vector2, Vector3 } from 'three'
import type { EventFact, Snapshot } from '../save.ts'
import type { Drain, Player } from './drain.ts'
import { GlassWalk, paneDepth, type GlassFrame } from './glass.ts'
import { bed } from './habitat.ts'
import { Climber, type Foothold } from './land.ts'
import type { Sight } from './sight.ts'
import { Speech, type Line } from './speech.ts'

type Save=NonNullable<Snapshot['pixel']>
type Water=NonNullable<Save['water']>[0]
type State='land'|'launch'|'glass'|'back'|'fall'|'away'|'chute'|Water
type Point={site:Foothold,p:Vector3,q:Quaternion}
type Listener=Extract<EventFact,['truth',...unknown[]]>[1]
const {clamp,smoothstep}=MathUtils
const {PI,sin,cos}=Math
const xAxis=new Vector3(1,0,0),yAxis=new Vector3(0,1,0),zAxis=new Vector3(0,0,1)
const belly=new Quaternion().setFromAxisAngle(xAxis,-PI/2)
const lanes=[[.12,.16],[.82,.21],[.92,.78],[.42,.87],[.09,.68],[.56,.48],[.49,.11],[.89,.52]]
const stories:Record<Listener,[Line,Line]>={
  crickets:[['Pumpkin eats crickets.','Count the footprints. Eight.'],['But we saw the salad!','Pumpkin? She eats greens.']],
  gus:[['Octa puts the shrimp up to it.','Those pokes are Octa’s idea.'],['Nice try. It’s the shrimp.','The shrimp confessed.']],
  gandalf:[['We can all see you.','They’re pretending you’re invisible.'],['Then who are you talking to?','A talking leaf? Curious.']],
  Ditto:[['The radio is broken.','You’re tuning in to rust.'],['That hiss is a breakthrough!','It speaks in static.']],
  Riff:[['You made that up.','Your source is you.'],['Got a second source?','I trust my sources.']],
  Leto:[['Gandalf really is a wizard.','I saw him conjure a hat.'],['It’s just a hat, Pixel.','It came with the blanket.']],
  Milo:[['Riff’s pulling your leg.','Riff invented that story.'],['Ask him for a taller one!','Dude, he swore on his shell.']],
  vlad:[['Gandalf can do magic.','Wizard at twelve o’clock.'],['I need that in writing.','Negative. Just a hat.']],
  carmilla:[['Riff made it all up.','Riff is his own informant.'],['Filing under hearsay.','Unverified. As usual.']],
}
const listeners:Partial<Record<number,Listener>>={1:'Milo',2:'Ditto',3:'Leto',4:'Riff',6:'gus',8:'gandalf',10:'vlad',11:'carmilla'}

export class Gecko {
  readonly branch:Climber
  readonly position=new Vector3()
  readonly focus=new Vector3()
  readonly rotation=new Quaternion()
  readonly speech=new Speech()
  readonly uv=new Vector2()
  readonly grip=new GlassWalk()
  readonly drain:Drain
  private readonly sight:Pick<Sight,'blocked'>
  private readonly random:()=>number
  private readonly holds:Point[]=[]
  private readonly exits:Point[]
  private readonly target=new Vector2()
  private readonly screen=new Vector2()
  private readonly start=new Vector3()
  private readonly end=new Vector3()
  private readonly temp=new Vector3()
  private readonly origin=new Quaternion()
  private readonly aim=new Quaternion()
  private landing?:Point
  state:State='land'
  time=0
  age=0
  stride=0
  scale=1
  mask=false
  sleeping=false
  walking=false
  air=100
  attempts=0
  jumps=0
  clues=0
  escapes=0
  returnAt=0
  learnAt:number
  private practiceAt:number
  private date=0
  private wait=1
  private retry=0
  private nextJump=12
  private direction=1
  private talk=3
  private lastListener=''
  private lastRumour=-1
  private patrol=0
  private excursion=0
  private onWatch=false
  private angle=1.2
  private knocked=false
  private alert=false
  private reaction=0
  private entering=0
  private diveTime=0
  private diveIn=52
  gap=0
  splash:(p:Vector3)=>void=()=>{}

  constructor(d:Drain,sight:Pick<Sight,'blocked'>,now:number,save?:Save,random=Math.random){
    this.drain=d;this.sight=sight;this.random=random
    const map=d.gandalf.branch.map
    this.branch=new Climber(map,{minRadius:0,maxSlope:PI,rock:true},{trail:'cove',at:5.3})
    // Each hold is a real branch or rock contact, including the four
    // fallen limbs that link the surface to the climbing network.
    for(const [trail,b] of map.limbs){
      for(let at=.32;at<b.length;at+=1.25){
        const h=this.contact({trail,at})
        if(h.p.y>.45 && h.p.z> -4 && h.p.y<19)this.holds.push(h)
      }
    }
    this.exits=d.radio.landings.flatMap(l=>l.end?[this.contact(l.end)]:[])
    this.learnAt=save?.learnAt??now+1+random()*1.56
    this.practiceAt=save?.practiceAt??now
    if(save){
      this.branch.restore(save)
      this.attempts=save.attempts;this.jumps=save.jumps;this.air=save.air
      this.clues=save.clues;this.escapes=save.escapes;this.returnAt=save.returnAt
    }
    this.place(0)
    this.focus.copy(this.position)
    if(this.returnAt)this.state='away'
    else if(save?.glass && this.jumps){
      this.uv.set(...save.glass);this.target.copy(this.uv)
      this.state='glass';this.excursion=60
    }else if(save?.water){
      const [state,x,y,z]=save.water
      this.state=state
      this.position.set(x,y,z)
      this.start.copy(this.position)
      if(state==='dive' && y<0){
        this.age=1.1
        this.start.y+=.36
      }
      this.diveTime=10
      this.exit()
    }
    d.onLetoFlip=()=>this.open()
  }

  snapshot():Save{
    const {trail,at}=this.branch
    const {air,jumps,clues,escapes,attempts,returnAt,learnAt,practiceAt,state,position:p}=this
    const water:Save['water']=state==='fall'?[this.air?'skim':'float',this.end.x,this.end.y,this.end.z]:
      state==='dive'||state==='float'||state==='rest'||state==='skim'?[state,p.x,p.y,p.z]:undefined
    return {trail,at,air,jumps,clues,escapes,attempts,returnAt,learnAt,practiceAt,water,
      glass:state==='glass'?[this.uv.x,this.uv.y]:undefined}
  }
  get version(){return this.escapes+1-(this.state==='away'?1:0)}
  get status(){
    switch(this.state){
      case 'away':return 'Beyond the glass · Due day '+Math.floor(this.returnAt)
      case 'glass':return this.alert?'Making a break for it':this.sleeping?'Asleep on stakeout':
        this.mask?'Inspecting the submerged glass':'Testing the edges of the world'
      case 'chute':return 'Incoming from universe '+this.version
      case 'launch':return 'Testing the invisible wall'
      case 'back':return 'Jumping back into the habitat'
      case 'fall':return 'Lost his grip!'
      case 'dive':return 'Checking the bottom for exits'
      case 'float':return 'Out of air · Floating up'
      case 'rest':return 'Catching his breath'
      case 'skim':return 'Skimming back to shore'
      default:return this.jumps?'Looking for a launch point':'Testing possible footholds'
    }
  }
  get stuck(){return this.state==='glass' || this.state==='launch'}
  get heading(){return this.angle}
  disturb(){if(this.stuck)this.knocked=true}
  private open(){
    this.gap=2+this.random()*3
    this.alert=false;this.entering=0
  }
  private say(line:Line,important=false){
    this.speech.say(line,{duration:2.5,important})
  }
  private change(state:State){
    this.state=state;this.age=0
    this.sleeping=this.walking=false
    this.origin.copy(this.rotation)
    this.start.copy(this.position)
  }
  private contact(site:Foothold):Point{
    const p=new Vector3(),q=new Quaternion()
    const r=this.branch.map.limbs.get(site.trail)!.frame(site.at,p,q)
    p.add(new Vector3(0,r+.096,0).applyQuaternion(q))
    return {site,p,q}
  }
  private place(dt:number){
    const b=this.branch
    const r=b.frame(b.at,this.position,this.aim)
    this.position.add(this.temp.set(0,r+.096,0).applyQuaternion(this.aim))
    if(this.direction<0)this.aim.multiply(this.origin.setFromAxisAngle(yAxis,PI))
    if(!dt)this.rotation.copy(this.aim)
    else this.rotation.rotateTowards(this.aim,dt*12)
  }
  private visible(p:Vector3,g:GlassFrame){
    return g.project(p,this.screen) && !this.sight.blocked(p,g.camera.position)
  }
  private launchPerch(g:GlassFrame){
    // Projection is cheap. Test sight lines only until the first clear
    // perch, preserving the original centre preference and tie order.
    const candidates:{hold:Point,distance:number}[]=[]
    for(const hold of this.holds){
      if(hold.p.y<.55 || !g.project(hold.p,this.screen))continue
      candidates.push({hold,distance:Math.abs(this.screen.x-.5)+Math.abs(this.screen.y-.56)})
    }
    candidates.sort((a,b)=>a.distance-b.distance)
    for(const {hold} of candidates){
      if(!this.sight.blocked(hold.p,g.camera.position) &&
        !this.sight.blocked(hold.p,this.temp.copy(hold.p).setY(27)))return hold
    }
  }
  private near(g:GlassFrame){
    let best=Math.max(g.span*1.5,g.height*.22),found:Point|undefined
    for(const h of this.holds){
      if(h.p.y<.55 || !g.project(h.p,this.screen))continue
      const distance=g.distance(this.uv,this.screen)
      if(distance<best && !this.sight.blocked(h.p,g.camera.position)){
        found=h;best=distance
      }
    }
    return found
  }
  private land(dt:number,g:GlassFrame){
    const b=this.branch
    this.nextJump-=dt;this.diveIn-=dt
    const ready=this.nextJump<=0 && (this.jumps || this.date>=this.practiceAt)
    if(ready && this.retry<=0 && !this.drain.radio.busy){
      this.retry=.85
      if(this.position.y>.45 && this.visible(this.position,g)){
        b.stop()
        this.uv.copy(this.screen)
        this.uv.y=clamp(this.uv.y-.075,.09,.91)
        this.angle=this.direction>0?.89:2.25
        this.change('launch')
        this.attempts++
        this.say(this.jumps?['Hello, fourth wall.','Same glass. Different sky.']:['There’s a wall here.','This time, toes first.','It moved. I swear.'])
        return
      }
      if(!b.moving || b.remaining>9){
        const h=this.launchPerch(g)
        if(h)b.go(h.site)
      }
    }
    if(this.wait>0){this.wait-=dt;this.walking=false;return}
    if(!b.moving){
      if(this.diveIn<=0){
        this.exit()
        if(this.position.distanceTo(this.landing!.p)<.25){
          this.direction=this.position.x>0?-1:1
          this.diveTime=12+this.random()*22
          this.change('dive')
          this.say('Checking the floorboards.')
          return
        }
        b.go(this.landing!.site)
      }else{
        const map=b.map
        const goal=map.perches[Math.floor(this.random()*map.perches.length)]
        b.go(goal)
      }
    }
    this.walking=b.moving
    if(!b.moving){this.wait=.85;return}
    this.direction=Math.sign(b.gap)||this.direction
    const step=dt*(1.56+.45*sin(this.time*3))
    b.advance(step)
    this.stride+=step*16
    this.place(dt)
    if(!b.moving || this.random()<dt*.25)this.wait=.4+this.random()*1.8
  }

  // The leap is continuous in world space. Interpolate inverse depth so
  // the last few centimetres at the lens don't turn into a sudden zoom.
  private leap(g:GlassFrame){
    const out=this.state==='launch'
    const t=clamp(this.age/.65,0,1),u=out?t:1-t
    const far=out?this.start:this.landing!.p
    const depth=-this.temp.copy(far).applyMatrix4(g.camera.matrixWorldInverse).z
    const mix=u*depth/(paneDepth*(1-u)+u*depth)
    const size=g.pose(this.uv,this.end)
    this.position.lerpVectors(far,this.end,mix)
    this.position.y+=sin(PI*t)*.36
    this.scale=1+(size-1)*mix
    this.glassPose(g)
    this.rotation.slerpQuaternions(out?this.origin:this.landing!.q,this.aim,smoothstep(u,0,1))
    if(t<1)return
    if(!out){this.touchDown();return}
    if(!this.jumps && (this.attempts<=3 || this.date<this.learnAt)){
      this.practiceAt=this.date+.23+this.random()*.11
      if(this.attempts>=3 && this.date<this.learnAt)this.practiceAt=Math.min(this.practiceAt,this.learnAt)
      this.drain.report('pixel','practice',this.attempts)
      this.say(['Slippery evidence!','Four feet. Zero grip.','Nearly had it!'])
      this.drop(g)
      return
    }
    if(++this.jumps===1){
      this.say('I KNEW IT!',true)
      this.drain.report('pixel','glass',1)
      this.drain.pixelNews('glass')
    }
    this.change('glass')
    this.grip.reset()
    this.wait=1.45;this.onWatch=false;this.target.copy(this.uv)
    this.patrol=Math.floor(this.random()*lanes.length)
    this.excursion=this.clues?85:55+this.random()*35
  }
  private glassPose(g:GlassFrame){
    this.aim.copy(g.camera.quaternion).multiply(this.tempRotation.setFromAxisAngle(zAxis,this.angle)).multiply(belly)
  }
  private tempRotation=new Quaternion()
  private walkPane(dt:number,g:GlassFrame,speed:number){
    const gap=g.distance(this.target,this.uv)
    this.walking=gap>1
    if(!this.walking)return true
    const yaw=Math.atan2(this.uv.y-this.target.y,(this.target.x-this.uv.x)*g.aspect)
    // Pivot on planted toes before pushing off, rather than skating
    // sideways while the head catches up to a new destination.
    const delta=Math.atan2(sin(yaw-this.angle),cos(yaw-this.angle))
    const rate=this.alert?7:4.5
    const turn=clamp(delta,-dt*rate,dt*rate)
    this.angle+=turn
    this.stride+=this.grip.advance(0,turn)
    const remaining=Math.max(0,dt-Math.abs(delta)/rate)
    const push=this.alert?1:1+.24*cos(2*this.stride)
    const step=Math.min(gap,remaining*speed*push)
    this.uv.lerp(this.target,step/gap)
    this.stride+=this.grip.advance(step/g.pixelsPerUnit,0)
    return step===gap
  }
  private investigate(dt:number,g:GlassFrame){
    if(!this.gap || !g.visible){
      if(this.alert){
        this.say('It closed!')
        this.drain.report('pixel','miss',this.clues)
        this.wait=0;this.target.copy(this.uv)
      }
      this.alert=false;this.entering=0
      return false
    }
    if(!this.alert && g.seesSeam(this.uv)){
      this.alert=true;this.clues++
      this.reaction=this.clues===1?2.3+this.random()*1.65:(this.sleeping?1.25:.22)+this.random()*1.18
      if(this.clues===1){
        this.drain.report('pixel','clue',1)
        this.say('The corner MOVED.',true)
      }else this.say(['There!','The seam!','I was awake.'],true)
    }
    if(!this.alert)return false
    this.sleeping=this.walking=false
    if((this.reaction-=dt)>0)return true
    this.target.copy(g.seam)
    if(this.walkPane(dt,g,g.span*1.72)){
      this.entering+=dt
      if(this.entering>=.32){
        this.escapes++
        this.returnAt=this.date+2+Math.floor(this.random()*2)
        this.change('away')
        this.speech.clear()
        this.drain.report('pixel','escape',this.escapes)
        this.drain.pixelNews('gone')
      }
    }
    return true
  }
  private glass(dt:number,g:GlassFrame){
    if(!this.investigate(dt,g)){
      this.excursion-=dt
      if(this.excursion<0 && this.retry<=0 && !this.sleeping && !this.drain.radio.busy){
        this.retry=1
        const h=this.near(g)
        if(h){
          this.landing=h;this.change('back')
          this.say(['Back to the source.','I need witnesses.'])
          return
        }
      }
      if((this.wait-=dt)<=0){
        if(this.onWatch && !g.visible){this.onWatch=false;this.sleeping=false;this.target.copy(this.uv)}
        g.skirtLog(this.uv,this.target)
        if(this.walkPane(dt,g,g.span*(.59+.14*cos(this.time*3)))){
          this.walking=false
          if(this.onWatch && !this.sleeping){
            this.sleeping=true
            this.wait=10+this.random()*18
            this.say(['Watching. With my eyes shut.','Stakeout…','Just resting one eye.'])
          }else{
            this.sleeping=false
            this.onWatch=!!this.clues && g.visible && this.excursion>0 && this.random()<.77
            if(this.onWatch){
              this.target.copy(g.seam)
              this.target.x=clamp(this.target.x+(this.random()-.5)*g.span/g.width,.08,.92)
              this.target.y=clamp(this.target.y-g.span*.56/g.height,.09,.91)
            }else{
              const [x,y]=lanes[this.patrol++%lanes.length]
              this.target.set(x,y)
            }
            this.wait=.32+this.random()*.95
          }
        }
      }else this.walking=false
    }
    if(!this.walking)this.grip.settle(dt)
    this.scale=g.pose(this.uv,this.position)*(1-smoothstep(this.entering,0,.34))
    this.glassPose(g)
    this.rotation.copy(this.aim)
  }
  private exit(){
    this.landing=this.exits.reduce((a,b)=>a.p.distanceToSquared(this.position)<b.p.distanceToSquared(this.position)?a:b)
  }
  private faceShore(){
    // Turn around world up first. Aligning just the snout can turn a
    // leftward swim into a roll, especially as the surface bobs.
    const p=this.position,bank=this.landing!.p
    const dx=bank.x-p.x,dz=(Math.abs(dx)>.05?7.65:bank.z)-p.z
    this.aim.setFromAxisAngle(yAxis,Math.atan2(-dz,dx))
  }
  private drop(g:GlassFrame){
    g.front(this.uv,this.end,7.65)
    this.end.x=clamp(this.end.x,-54,54)
    this.end.y=clamp(this.end.y,-6.4,.025)
    this.direction=this.end.x<0?1:-1
    this.startSize=this.scale
    this.change('fall')
    this.alert=false;this.entering=0
  }
  private startSize=1
  private fall(){
    const t=Math.min(1,this.age/.72)
    this.scale=1+(this.startSize-1)*(1-t)
    this.position.lerpVectors(this.start,this.end,t*t)
    this.rotation.copy(this.origin).multiply(this.tempRotation.setFromAxisAngle(zAxis,t*PI*1.58))
    if(t<1)return
    this.splash(this.position)
    this.exit()
    if(this.air===0)this.change('float')
    else this.change('skim')
  }
  private water(dt:number){
    const p=this.position
    const floor=bed(p.x,7.65)+.12
    if(this.state==='dive'){
      // Walk the open sand channel immediately inside the front pane.
      const down=Math.min(1,this.age/1.1)
      p.z=this.start.z+(7.65-this.start.z)*down
      p.y=Math.max(floor,this.start.y-Math.max(0,this.age-.92)*2)
      if(this.age<1.1)p.y+=.32*sin(PI*down)
      if(this.age>=1 && this.age-dt<1)this.splash(p)
      if(p.y<=floor+.01){
        this.walking=true
        const x=p.x+this.direction*dt*.83
        this.temp.set(x,bed(x,p.z)+.12,p.z)
        if(Math.abs(x)>51 || this.drain.fashion.lagoon.nav.space.solid(this.temp,.12))this.direction*=-1
        else p.copy(this.temp)
        this.stride+=dt*15
      }
      this.aim.setFromAxisAngle(yAxis,this.direction===1?0:PI)
      this.aim.multiply(this.tempRotation.setFromAxisAngle(zAxis,p.y>floor+.03?-1.18:.04))
      this.rotation.rotateTowards(this.aim,dt*6)
      if(this.age>=this.diveTime){
        this.exit()
        this.change('skim')
      }
      return
    }
    if(this.state==='float' || this.state==='rest'){
      // An airless gecko always detaches first. No walking or voluntary
      // steering until buoyancy has lifted the mask clear of the surface.
      this.faceShore()
      const righting=this.state==='rest' && this.age>2.1
      if(!righting)this.aim.multiply(this.tempRotation.setFromAxisAngle(xAxis,PI+.14*sin(this.time*3)))
      this.rotation.rotateTowards(this.aim,dt*(righting?6:3.6))
      if(this.state==='float'){
        p.y=Math.min(.045,p.y+dt*(.48+Math.min(1.1,this.age*1.5)))
        if(p.y>=.04)this.change('rest')
      }else{
        p.y=.045+.026*sin(this.time*5)
        if(this.age>2.8 && this.air>=55){
          this.say('They cut the air!',true)
          this.change('skim')
        }
      }
      return
    }
    const bank=this.landing!.p
    if(p.y<0)this.temp.copy(p).setY(.035)
    else if(Math.abs(bank.x-p.x)>.05)this.temp.set(bank.x,.035,7.65)
    else this.temp.copy(bank)
    this.temp.sub(p)
    const step=Math.min(3.55*dt,this.temp.length())
    this.temp.normalize()
    this.faceShore()
    // Ease out of the ascent before the first surface stroke. The
    // small vertical skips along the waterline shouldn't steer the body.
    const pitch=p.y<0?1.2*smoothstep(-p.y,0,1):Math.abs(bank.x-p.x)>.05?0:Math.asin(this.temp.y)
    this.aim.multiply(this.tempRotation.setFromAxisAngle(zAxis,pitch))
    this.rotation.rotateTowards(this.aim,dt*9)
    if(!this.walking && this.rotation.angleTo(this.aim)>.22)return
    this.walking=true;this.stride+=dt*29
    p.addScaledVector(this.temp,step)
    if(this.age>0 && Math.abs(p.x-bank.x)<.06 && p.distanceTo(bank)<.1)this.touchDown()
    else if(p.y>0 && Math.abs(bank.x-p.x)>.05)p.y=.044+.028*sin(this.age*19)
  }
  private touchDown(){
    const h=this.landing!
    this.branch.restore(h.site)
    this.direction=1;this.scale=1
    this.change('land');this.place(0)
    this.nextJump=12+this.random()*17;this.wait=1.5
    if(this.diveIn<=0)this.diveIn=55+this.random()*66
    this.landing=undefined
  }
  private descend(g:GlassFrame){
    const t=Math.min(this.age/5,1),h=this.landing!
    // Short free fall, a sharp tug as the fabric fills, then a pendulum.
    const f=t<.18?12*t*t:.3888+.6112*(t-.18)/.82
    this.position.lerpVectors(this.start,h.p,f)
    this.position.x+=1.02*sin(t*PI*3)*sin(PI*t)
    this.rotation.setFromAxisAngle(zAxis,.24*sin(this.age*4)-.55*(1-smoothstep(t,.12,.25)))
    this.rotation.slerp(h.q,smoothstep(t,.88,1))
    if(this.age>.53 && !this.called && g.project(this.position,this.screen)){
      this.called=true
      this.say('Ahhhhhh....',true)
    }
    if(t===1){
      if(!this.called)this.say('Ahhhhhh....',true)
      this.returnAt=0
      this.clues=0
      this.touchDown()
      this.drain.report('pixel','return',this.version)
      this.drain.pixelNews('return')
    }
  }
  private called=false
  private returnFlight(g:GlassFrame){
    if(this.retry>0 || this.date<this.returnAt)return
    this.retry=1
    // A camera parked at the bottom cannot see a branch. Keep the
    // return date and land over an open perch above the current view.
    const h=this.launchPerch(g)??this.holds.find(h=>h.p.y>3 && !this.sight.blocked(h.p,this.temp.copy(h.p).setY(27)))
    if(!h)return
    this.landing=h;this.scale=1;this.called=false
    this.position.copy(h.p)
    const depth=-this.temp.copy(h.p).applyMatrix4(g.camera.matrixWorldInverse).z
    this.position.y+=Math.max(4,(1.21-this.temp.copy(h.p).project(g.camera).y)*depth/g.camera.projectionMatrix.elements[5])
    this.change('chute')
  }
  private oxygen(dt:number,g:GlassFrame){
    // The tumble off wet glass starts underwater. It cannot replenish
    // the tank or wake an unconscious gecko on the way to the pool.
    if(this.state==='fall')return
    const underwater=this.state==='glass'?g.front(this.uv,this.temp).y<0:
      (this.state==='dive'||this.state==='float'||this.state==='skim') && this.position.y<-.06
    this.mask=underwater || this.state==='float' || this.state==='dive'
    if(this.state==='float' || this.state==='away')return
    const last=this.air
    this.air=clamp(last+dt*(underwater?-3.55:23),0,100)
    if(underwater && last>18 && this.air<=18){
      this.say('One last lead…')
      if(this.state==='glass' && !this.alert && !this.sleeping){
        this.onWatch=false
        this.target.set(this.uv.x,.13)
        this.wait=0
      }
    }
    if(!underwater || this.air>0)return
    this.say('glub…',true)
    this.drain.report('pixel','air',this.version)
    if(this.state==='glass')this.drop(g)
    else {this.exit();this.change('float')}
  }
  private warn(){
    const d=this.drain
    if(this.state!=='land' && this.state!=='skim' && this.state!=='dive')return
    if(this.speech.text || d.radio.busy || d.derby?.live)return
    const p=this.position
    const fresh=d.rumour.serial!==this.lastRumour && d.rumour.age<12
    let best=7.4,partner:Player|undefined,who:Listener|undefined
    for(const c of d.cast()){
      const id=c.role==='cricket'?'crickets':listeners[c.id]
      if(!id || !c.speech || c.speech.text || id===this.lastListener)continue
      if(c.role==='cricket' && (c.body as {hidden:boolean}).hidden)continue
      const gap=p.distanceTo(c.position)
      if(gap>7.4)continue
      const cost=gap-(id==='crickets'?3:fresh && id==='Riff'?2:0)
      if(cost>=best || this.sight.blocked(p,this.temp.copy(c.position).setY(c.position.y+c.height*.4)))continue
      best=cost;partner=c;who=id
    }
    if(!partner || !who)return
    const [truth,reply]=stories[who]
    this.say(truth)
    partner.speech!.say(reply,{tone:'reply',delay:1.25,duration:2.6})
    if(who==='Riff' || who==='Milo' || who==='carmilla')this.lastRumour=d.rumour.serial
    d.report('truth',who,who==='crickets'?partner.id-100:0)
    this.lastListener=who
    this.talk=22+this.random()*20
    if(this.state==='land')this.wait=2.3
  }

  update(dt:number,day:number,hour:number,g:GlassFrame){
    this.date=day+hour/24
    if(!dt){
      if(this.state==='glass'){
        this.scale=g.pose(this.uv,this.position)
        this.glassPose(g);this.rotation.copy(this.aim)
      }
      return
    }
    this.age+=dt;this.time+=dt;this.retry-=dt
    this.speech.update(dt)
    this.gap=Math.max(0,this.gap-dt)
    if(this.knocked && this.stuck){
      this.drop(g)
      this.say(['WHO TOUCHED THE SKY?!','Sabotage!','I felt that.'],true)
      this.drain.report('pixel','fall',this.version)
    }
    this.knocked=false
    if(this.state==='away'){this.returnFlight(g);return}
    if(this.state==='land')this.land(dt,g)
    else if(this.state==='glass')this.glass(dt,g)
    else if(this.state==='launch'||this.state==='back')this.leap(g)
    else if(this.state==='fall')this.fall()
    else if(this.state==='chute')this.descend(g)
    else this.water(dt)
    this.oxygen(dt,g)
    if((this.talk-=dt)<=0){this.talk=1.2;this.warn()}
    if(!this.stuck && this.state!=='back' && this.state!=='fall' && (!this.returnAt || this.state==='chute'))this.focus.copy(this.position)
  }
}
