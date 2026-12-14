import { MathUtils, Vector3 } from 'three'
import { bed } from './habitat.ts'
import type { Reef } from './reef.ts'
import type { pebbles } from './pebbles.ts'

const smooth=MathUtils.smoothstep
const V=(x:number,y:number,z:number)=>new Vector3(x,y,z)
const up=V(0,1,0)
const roll=V(0,0,1)
const turn=Math.PI/2
export const jarRadius=.51, rim=1.19, lidRadius=.492
const startTurn=3.1,stroke=1.19,open=startTurn+4*stroke, eat=open+4.52
const coves=[[2.6,5.9],[0,4.5],[-.45,3.9],[3.4,5.7],[-1.32,6.6],[-15.8,6.7],[-18.9,6.4],[20.6,6.1]]

// Fit the whole drop column, a clear opening for the lid and an approach
// just behind the jar. Use the same swim planner as for a mussel hunt.
export function planJar(reef:Reef,from:Vector3,stones:ReturnType<typeof pebbles>,gus:Vector3){
  const sites=coves.map(([x,z])=>V(x,bed(x,z),z))
  sites.sort((a,b)=>a.distanceTo(from)-b.distanceTo(from))
  for(const base of sites){
    const {x,z}=base
    const near=(p:Vector3)=>Math.hypot(p.x-x,p.z-z)
    if(near(from)<1.08 || near(gus)<1.56 || stones.stones.some(s=>near(s.mesh.position)<s.r+.57))continue
    let clear=true
    for(let y=base.y+.5;y<2;y+=.25){
      if(reef.nav.space.solid(V(x,y,z),.62)){clear=false;break}
    }
    if(!clear)continue
    const visit=base.clone().add(V(-.98,1.66,-.71))
    const center=base.clone().addScaledVector(up,.85)
    const path=reef.nav.plan(from,visit,{position:center,radius:.67})
    if(!path || reef.sight.blocked(visit,center) ||
      reef.sight.blocked(V(x-.45,-1,23),base.clone().addScaledVector(up,.5)))continue
    return {base,path}
  }
}

export type JarCue='splash'|'land'|'tap'|'turn'|'pop'|'bite'
export class FoodJar {
  readonly base:Vector3
  readonly position=new Vector3()
  readonly lid=new Vector3()
  readonly food=new Vector3()
  readonly focus=new Vector3()
  private hand=new Vector3()
  private wrist=new Vector3()
  private span=new Vector3()
  private angle=0
  private release=0
  private speed=0
  private settledAt=Infinity
  private elapsed=0
  private say:(text:string)=>void
  private splash:(p:Vector3)=>void
  sound?:{cue:JarCue,at:number}
  time=0
  rotation=0
  lean=0
  lidTilt=0
  wobble=0
  opacity=1
  foodSize=1
  eaten=false
  done=false
  get settled(){return this.elapsed>=this.settledAt}
  get gulp(){return smooth(this.time,eat-.09,eat+.2)*(1-smooth(this.time,eat+.26,eat+.74))}
  get dust(){
    const age=this.elapsed-this.settledAt
    return smooth(age,0,.15)*(1-smooth(age,.2,1.25))*.62
  }
  get status(){
    const t=this.time
    if(!this.settled)return 'Jar dropping'
    if(!t)return 'Following the jar'
    if(t<1.7)return 'Inspecting the lid'
    if(t<startTurn)return 'Testing the grip'
    if(t<open)return 'Twisting the lid'
    if(t<open+1.47)return 'Lifting the lid'
    if(t<eat)return 'Retrieving shrimp'
    return 'Snack time'
  }

  constructor(base:Vector3,say:(text:string)=>void,splash:(p:Vector3)=>void){
    this.base=base
    this.say=say
    this.splash=splash
    this.position.copy(base).setY(1.4)
    this.focus.copy(this.position).add(V(-.42,-.72,-.23))
    this.lid.copy(this.position).addScaledVector(up,rim)
    this.food.copy(this.position).addScaledVector(up,.44)
  }

  private cue(cue:JarCue){this.sound={cue,at:this.elapsed}}
  get cueAge(){return this.sound?this.elapsed-this.sound.at:Infinity}

  private drop(dt:number){
    const p=this.position
    if(!this.settled && this.elapsed>.56){
      const air=p.y>0
      // Accelerate in air and brake on entry, then approach terminal speed.
      this.speed+=dt*(air?16:10-3.22*this.speed)
      p.y-=this.speed*dt
      if(air && p.y<=0){
        this.cue('splash')
        this.splash(p.clone().setY(0))
        this.splash(p.clone().setY(-.49))
        this.speed*=.39
      }
      if(p.y<=this.base.y){
        this.settledAt=this.elapsed
        this.cue('land')
        p.y=this.base.y
      }
    }
    const age=this.elapsed-this.settledAt
    this.wobble=this.settled?.067*Math.sin(age*15)*Math.exp(-age*5):
      .095*Math.sin((this.elapsed-.56)*4.3)*smooth(this.elapsed,.56,1.12)
    if(this.settled)p.y=this.base.y+.095*Math.abs(Math.sin(age*12))*Math.exp(-age*6)
  }

  // Each stroke turns the cap a quarter revolution. It stays put while
  // the turning arm lets go and returns to the near side of the grip.
  private twist(t:number){
    const test=smooth(t,1.68,2.04)*(1-smooth(t,2.06,2.43))
    const count=MathUtils.clamp((t-startTurn)/stroke,0,4)
    const turns=Math.floor(count),phase=count-turns
    const pull=smooth(phase,.03,.61)
    this.rotation=(turns+pull)*turn-.16*test
    this.lean=.12*test+.089*Math.sin(pull*Math.PI)-.1*smooth(t,2.29,2.52)*(1-smooth(t,2.56,2.98))
    const lift=smooth(t,open,open+.61),aside=smooth(t,open+.36,open+1.29)
    this.lid.copy(this.position)
    this.lid.y+=rim+.16*(turns+pull)/4+.52*lift
    this.lid.x+=.97*aside
    this.lid.z-=.34*aside
    this.lidTilt=-.37*aside
    // Release the loose lid beside the jar, with a little underwater flutter.
    const fall=smooth(t,open+1.31,open+2.76)
    this.lid.x+=.25*fall
    this.lid.y=MathUtils.lerp(this.lid.y,bed(this.lid.x,this.lid.z)+.09,fall)
    this.lidTilt*=1-fall
    this.lidTilt+=.34*Math.sin(fall*8)*Math.sin(fall*Math.PI)
    const regrip=turns===3?0:smooth(phase,.61,.98)
    this.release=turns===3?0:Math.sin(regrip*Math.PI)
    this.angle=-1.17+turn*(pull-regrip)-.16*test+(turns===4?turn:0)
    this.grip(1,this.hand)
  }

  private grip(u:number,out:Vector3){
    const a=this.angle-.93*(1-u)/.3
    const r=lidRadius+.012+.13*(1-u)**.81+.128*this.release
    out.set(Math.sin(a)*r,.13*this.release,Math.cos(a)*r)
    out.applyAxisAngle(roll,this.lidTilt).add(this.lid)
  }

  update(dt:number,arrived:boolean,mouth:Vector3){
    if(!dt || this.done)return
    this.elapsed+=dt
    this.drop(dt)
    const before=this.time
    if(arrived && this.elapsed>this.settledAt+.4)this.time+=dt
    const t=this.time
    const crossed=(at:number)=>before<at && t>=at
    if(crossed(.27))this.say('Hmm...')
    if(crossed(1.65))this.cue('tap')
    if(crossed(2.42))this.say('Aha!')
    for(let i=0;i<4;i++)if(crossed(startTurn+stroke*(i+.15)))this.cue('turn')
    if(crossed(open)){
      this.cue('pop')
      this.splash(this.lid)
      this.say('Pop!')
    }
    this.twist(t)
    const move=t-open
    // Enter from above, retrieve the shrimp vertically through the neck,
    // then draw it under the arm crown to the beak.
    this.food.copy(this.position)
    this.food.y+=.44+1.22*smooth(move,3.01,3.79)
    const bite=smooth(move,3.79,4.5)
    this.food.lerp(mouth,bite)
    this.food.y-=.12*Math.sin(Math.PI*bite)
    if(move>1.31){
      this.hand.copy(this.position).addScaledVector(up,1.81).lerp(this.food,smooth(move,2.06,3))
    }
    this.foodSize=1-smooth(t,eat-.08,eat+.24)
    if(crossed(eat)){
      this.eaten=true
      this.cue('bite')
      this.say('Too easy!')
    }
    this.opacity=1-smooth(t,eat+1.35,eat+2.52)
    this.done=this.opacity===0
    this.focus.copy(this.position)
    this.focus.x-=.42
    this.focus.y+=1.17-1.89*(1-smooth(this.elapsed,.59,1.83))
    this.focus.z-=.23
    // After the splash, widen out to include a late arrival from shore.
    // Ease back to the jar as Octa moves into reach.
    this.span.subVectors(mouth,this.focus)
    this.span.multiplyScalar(smooth(this.elapsed-this.settledAt,.16,1.1)*smooth(this.span.length(),1.2,3.8))
    this.focus.addScaledVector(this.span,.5)
  }

  zoom(aspect:number){
    const width=3.55+Math.abs(this.span.x)
    const height=3.55+Math.abs(this.span.y)
    return MathUtils.lerp(5,MathUtils.clamp(18/Math.max(width/aspect,height),1,5),this.opacity)
  }

  weight(i:number){
    const t=this.time
    if(i===1 || i===7)return smooth(t,.3+(i===7?.26:0),1.25)*(1-smooth(t,open+2.99,open+3.98))
    return i===0?smooth(t,.87,1.61)*(1-smooth(t,eat+.08,eat+.9)):0
  }

  // Sample bracing curves on opposite sides of the glass. The third arm
  // follows a material point of the metal lid during each power stroke.
  pose(i:number,u:number,root:Vector3,out:Vector3){
    if(i!==0){
      const front=i===7
      const curl=smooth(this.time,.72,1.54)*(1-smooth(this.time,open+2.73,open+3.41))
      const theta=front?-1.44+1.79*curl*smooth(u,.52,1):-2.91-1.65*curl*smooth(u,.52,1)
      const radius=jarRadius+.012+.13*(1-u)**.81
      out.set(radius*Math.sin(theta),front?.41+.16*(1-u):.63+.17*(1-u),radius*Math.cos(theta))
      out.add(this.position)
      const v=Math.min(1,u/.61)
      out.lerpVectors(root,out,1-(1-v)**1.45)
      out.x-=.16*Math.sin(v*Math.PI)
      return
    }
    const t=this.time-open
    const free=smooth(t,1.31,2.06)
    if(free<1){
      this.grip(Math.max(.7,u),out)
      if(u<.7){
        // Approach from below the eyes. The terminal sucker rows follow
        // the ridges in lid space, even as the detached lid tilts.
        const v=u/.7,arc=Math.sin(Math.PI*v)
        out.lerpVectors(root,out,v)
        out.x-=.15*arc
        out.z+=.13*arc
        out.y+=arc*(.24*v-.32+.1*smooth(t,0,1.1))
      }
    }
    if(free){
      const inside=1-smooth(t,3.69,4.46)
      const v=Math.min(1,u/.52)
      const wrist=this.wrist.lerpVectors(root,this.hand,MathUtils.lerp(u,v,inside))
      wrist.y+=inside*((this.position.y+1.73-this.hand.y)*Math.min(v,(1-u)/.48)
        -.14*Math.sin(Math.PI*2*v))-(1-inside)*.38*Math.sin(Math.PI*u)
      out.lerp(wrist,free)
    }
  }

  // Keep free arms outside the glass. Only the feeding arm may pass
  // through the open mouth, and only while the lid is off.
  exclude(p:Vector3,r:number,i:number){
    const c=this.position,y=p.y-c.y
    const top=this.time<open?this.lid.y-c.y+.1:rim-.02
    if(y< -r || y>top+r)return
    const dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz)
    if(d>jarRadius+r)return
    if(i===0 && this.time>open+1.36 && this.time<eat && d<.39-r)return
    const radius=(y>1.04?lidRadius:jarRadius)+r
    if(d>=radius)return
    const vertical=top+r-y
    if(vertical<radius-d)p.y+=vertical
    else if(d>.0001){
      p.x=c.x+dx*radius/d
      p.z=c.z+dz*radius/d
    }
  }
}
