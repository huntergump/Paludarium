import { MathUtils, Quaternion, Vector3 } from 'three'
import { Climber, type Foothold, type LandMap } from './land.ts'
import type { Landing } from './refuges.ts'
import type { Sight } from './sight.ts'
import { Speech } from './speech.ts'
import type { Snapshot } from '../save.ts'

export type PlaySave=NonNullable<Snapshot['theatre']>
export const stages=[
  {trail:'cove',at:4.35,name:'Spray pool'},
  {trail:'westRoot',at:4.55,name:'West landing'},
  {trail:'eastRoot',at:1.9,name:'East landing'},
  {trail:'spray',at:2.55,name:'Lily ledge'},
  {trail:'east',at:6.45,name:'Sun patch'},
  {trail:'grove',at:1.58,name:'Fallen tree'},
  {trail:'orchid',at:17.1,name:'Orchid top'},
  {trail:'moss',at:4.15,name:'Moss hook'},
  {trail:'sunset',at:5.3,name:'West bank'},
  {trail:'banyan',at:6.5,name:'Banyan'},
  {trail:'arches',at:10.7,name:'Twin arches'},
  {trail:'cove',at:11.65,name:'High crook'},
] as const
export function perch(site:number,offset=0):Foothold{
  const p=stages[site]
  return {trail:p.trail,at:p.at+offset}
}
export const grip={minRadius:0,maxSlope:Math.PI/2}
const Y=new Vector3(0,1,0)
const {damp,clamp}=MathUtils
export class Mantis {
  readonly id:0|1
  readonly name:string
  readonly key:'dahlia'|'marlowe'
  readonly branch:Climber
  readonly position=new Vector3()
  readonly rotation=new Quaternion()
  readonly eye=new Vector3()
  readonly gaze=new Vector3()
  readonly speech=new Speech()
  readonly credited=new Set<number>()
  readonly random:()=>number
  goal=0
  wait=0
  hunger=26
  meter=35
  meals=0
  record=0
  run=0
  shade=0
  quiet=0
  dead=0
  under=false
  tuck=0
  peek=0
  time=0
  support=0
  stride=0
  step=0
  turn=1
  looking=0
  bow=0
  applause=0
  point=0
  strike=0
  prey=0
  target=new Vector3()
  status='Settling in'
  private anchor=new Vector3()
  private basis=new Quaternion()
  private local=new Vector3()
  private fall?:{from:Vector3,to:Vector3,land:Foothold,time:number,duration:number}
  private freeze=0
  constructor(id:0|1,map:LandMap,random:()=>number,save?:PlaySave['pair'][number]){
    this.id=id;this.random=random
    this.key=id?'marlowe':'dahlia'
    this.name=id?'Marlowe':'Dahlia'
    this.goal=id?1:0
    this.wait=id?31:24
    this.branch=new Climber(map,grip,perch(this.goal))
    if(save){
      const {trail,at,credited,goal,...stats}=save
      Object.assign(this,stats)
      for(const key of credited)this.credited.add(key)
      this.goal=stages[goal]?goal:0
      if(map.limbs.has(trail))this.branch.restore({trail,at})
      if(!this.dead)this.go(this.goal)
    }
    this.pose(30)
  }
  snapshot():PlaySave['pair'][number]{
    const {trail,at}=this.fall?.land??this.branch
    const {goal,wait,hunger,meter,meals,record,run,quiet,dead,under,shade}=this
    return {trail,at,goal,wait:Math.max(0,wait),hunger,meter,meals,record,run,quiet,dead,under,shade,credited:[...this.credited]}
  }
  affect(change:number){this.meter=clamp(this.meter+change,0,100)}
  get still(){return !this.branch.moving && !this.dead && !this.fall && this.tuck<.08}
  get dropping(){return !!this.fall}
  go(site:number,offset=this.id?-.94:0){
    this.goal=site
    this.branch.stop()
    return this.branch.go(perch(site,offset))
  }
  look(p:Vector3,seconds=1.6){
    this.gaze.copy(p)
    this.looking=seconds
  }
  tick(dt:number){
    this.time+=dt
    this.speech.update(dt)
    this.looking=Math.max(0,this.looking-dt)
    this.quiet=Math.max(0,this.quiet-dt)
    this.bow=Math.max(0,this.bow-dt)
    this.applause=Math.max(0,this.applause-dt)
    this.point=Math.max(0,this.point-dt)
    this.strike=Math.max(0,this.strike-dt)
  }
  private pose(dt:number){
    const b=this.branch
    const radius=b.frame(b.at,this.anchor,this.basis)
    this.support=radius
    // Roll under the actual branch when a fall would end in water.
    const roll=this.under?this.tuck*Math.PI:0
    this.local.set(0,Math.cos(roll),Math.sin(roll)).applyQuaternion(this.basis)
    this.anchor.addScaledVector(this.local,radius+.018)
    this.basis.multiply(this.flip.setFromAxisAngle(this.axis,roll))
    if(this.turn<0)this.basis.multiply(this.flip.setFromAxisAngle(Y,Math.PI))
    this.rotation.rotateTowards(this.basis,dt*9)
    // The common ring at a junction may have a different radius.
    const gap=this.anchor.distanceTo(this.position)
    this.position.lerp(this.anchor,Math.min(1,dt*5/Math.max(.001,gap)))
    this.eye.set(.205,.35-.26*this.tuck,0).multiplyScalar(this.id?.76:1).applyQuaternion(this.rotation).add(this.position)
  }
  private axis=new Vector3(1,0,0)
  private flip=new Quaternion()
  walk(dt:number,speed:number){
    this.step=damp(this.step,this.branch.moving?1:0,10,dt)
    if(this.branch.moving){
      if(this.branch.gap)this.turn=Math.sign(this.branch.gap)
      const distance=dt*speed*(this.id?1+.51*Math.sin(5.6*this.time):1)
      this.stride+=distance
      this.branch.advance(distance)
    }
    this.pose(dt)
  }
  // Only fall to a foothold on the connected rock network. Sweep the
  // descent first, otherwise keep all four feet hooked under the bough.
  panic(sight:Sight){
    if(!this.id||this.dead||this.quiet||this.fall)return false
    this.branch.stop()
    this.meter=100;this.applause=0;this.prey=0
    this.dead=5+this.random()*4
    this.speech.clear()
    const origin=this.position,mid=origin.clone()
    let best=Infinity
    for(const p of this.branch.map.perches){
      if(!p.trail.startsWith('slate-'))continue
      const to=this.branch.map.point(p,new Vector3())
      to.y+=.05
      const h=origin.y-to.y,d=Math.hypot(origin.x-to.x,origin.z-to.z)
      if(h<.41||h>6||d>3.6||d+h*.25>=best)continue
      if(!this.branch.map.plan(p,perch(this.goal),grip))continue
      let clear=true
      const prior=origin.clone().addScaledVector(this.local,.11)
      for(let i=1;i<=9;i++){
        const t=i/10
        mid.lerpVectors(origin,to,t)
        mid.y+=h*t*(1-t)+.12
        if(sight.blocked(prior,mid)){clear=false;break}
        prior.copy(mid)
      }
      if(!clear)continue
      best=d+h*.25
      this.fall={from:origin.clone(),to,land:p,time:0,duration:Math.sqrt(2*h/84)}
    }
    this.under=!this.fall&&!this.branch.onTraverse
    this.wait=4
    return true
  }
  recover(dt:number,watched:boolean){
    if(this.fall){
      const f=this.fall,t=Math.min(1,(f.time+=dt)/f.duration)
      this.position.lerpVectors(f.from,f.to,t)
      this.position.y+=(f.from.y-f.to.y)*t*(1-t)
      this.tuck=Math.min(1,this.tuck+dt*9)
      this.status='Dropping into the leaf litter'
      if(t===1){this.branch.restore(f.land);this.fall=undefined}
      return true
    }
    if(this.dead){
      this.dead=Math.max(0,this.dead-dt)
      if(watched && this.dead<1.6)this.dead=1.6
      this.peek=this.dead<1.5?Math.sin(this.dead/1.5*Math.PI):0
      this.status=this.peek?'Checking with one antenna':this.under?'Hanging on by four toes':'Playing dead'
      if(!this.dead){this.meter=21;this.quiet=21}
    }
    this.tuck=damp(this.tuck,this.dead?1:0,6,dt)
    if(!this.dead && this.tuck<.02){this.under=false;this.tuck=0;return false}
    this.walk(dt,0)
    return true
  }
  escape(landings:Landing[]){
    this.branch.stop()
    if(this.fall){this.branch.restore(this.fall.land);this.fall=undefined}
    this.freeze=this.id?Math.min(4,this.dead+this.meter*.024):0
    this.dead=this.tuck=this.peek=this.prey=0;this.under=false
    let best=Infinity,exit:Landing|undefined
    for(const l of landings){
      if(!l.end)continue
      const route=this.branch.map.plan(this.branch,l.end,grip)
      if(route && route.length<best){best=route.length;exit=l}
    }
    if(exit?.end)this.branch.go(exit.end)
    return exit?.pad
  }
  flee(dt:number){
    this.tick(dt)
    if((this.freeze-=dt)>0){this.status='Frozen with fright';return}
    this.walk(dt,this.id?1.57:1.92)
    this.status=this.branch.moving?'Heading for floating wood':'Holding on'
  }
  release(){this.go(this.goal);this.wait=18}
}
