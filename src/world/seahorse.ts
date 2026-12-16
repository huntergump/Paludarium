import { type CatmullRomCurve3, MathUtils, Vector3 } from 'three'
import { Speech } from './speech.ts'
import { lanes } from './raceCourse.ts'
import { riders } from './derbyData.ts'
import type { Snapshot } from '../save.ts'
import type { Navigation } from './navigation.ts'
import type { Outfall } from './outfall.ts'

export type DerbySave=NonNullable<Snapshot['derby']>
const {sin,cos,atan2}=Math
export const podium=new Vector3(14.9,-5.22,6.35)

export class Seahorse {
  readonly id:number
  readonly name:string
  readonly position=new Vector3()
  readonly speech=new Speech()
  readonly lane:CatmullRomCurve3
  readonly radius=.59
  meter=0
  hunger=36
  progress=0
  reverse=false
  pace=1
  wins=0
  meals=0
  best=0
  shortBest=0
  time=0
  yaw=0
  aim?:number
  lean=0
  speed=0
  camo=0
  strike=0
  startle=0
  hunting=0
  rest=0
  status='Warming up'
  chat=0
  work=0
  routine?:DerbySave['racers'][number]['routine']
  gesture=0
  private previous=new Vector3()
  private path:Vector3[]=[]
  private back:Vector3[]=[]
  private headingHome=false
  private entered=false
  private retry=0
  constructor(id:number,save?:DerbySave['racers'][number]){
    this.id=id
    this.name=riders[id].name
    this.lane=lanes[id]
    this.progress=[.1,.68,.47][id]
    this.reverse=id===1
    this.meter=[15,32,88][id]
    this.chat=3+id*3
    this.rest=6+id*3
    if(save){
      Object.assign(this,save)
      // Keep the old 69-unit course record out of the longer course's PBs.
      if(save.shortBest===undefined){this.shortBest=save.best;this.best=0}
    }
    this.locate()
  }
  snapshot(){
    const {progress,reverse,meter,hunger,wins,meals,best,shortBest,pace}=this
    return {progress,reverse,meter,hunger,wins,meals,best,shortBest,pace,work:this.work,
      ...(this.routine?{routine:this.routine}:{})}
  }
  say(line:string,delay=0){
    this.speech.say(line,{delay,important:true,duration:2.35})
  }
  locate(){this.lane.getPointAt(this.progress,this.position)}
  tick(dt:number){
    this.previous.copy(this.position)
    this.time+=dt
    this.speech.update(dt)
    this.chat-=dt
    this.gesture=Math.max(0,this.gesture-dt)
    this.strike=Math.max(0,this.strike-dt*3)
    this.startle=Math.max(0,this.startle-dt)
    this.hunger=Math.min(100,this.hunger+dt*.104)
  }
  animate(dt:number){
    const dx=this.position.x-this.previous.x,dz=this.position.z-this.previous.z
    if(!this.strike && !this.hunting)this.aim=undefined
    const target=this.aim??(Math.hypot(dx,dz)>.001?atan2(-dz,dx):this.speed<.06?-.55:this.yaw)
    const turn=target-this.yaw
    this.yaw+=MathUtils.clamp(atan2(sin(turn),cos(turn)),-3*dt,3*dt)
    this.speed=MathUtils.damp(this.speed,this.position.distanceTo(this.previous)/dt,6,dt)
    this.lean=MathUtils.damp(this.lean,MathUtils.clamp(this.speed*.19,-.1,.31),5,dt)
    this.camo=MathUtils.damp(this.camo,this.hunting>0?1:0,3,dt)
  }
  move(goal:Vector3,distance:number){
    const gap=this.position.distanceTo(goal)
    if(gap<=distance){this.position.copy(goal);return true}
    this.position.lerp(goal,distance/gap)
    return false
  }

  // Retrace just the portion actually swum, even if the alarm ends
  // a long way short of the pipe. Normal practice resumes at that spot.
  // The open-water planner uses a sphere large enough to turn freely.
  // In a tight gate, follow the known lane to open water before turning.
  private exitRoute(nav:Navigation,goal:Vector3){
    const direct=nav.plan(this.position,goal)
    if(direct)return direct
    const path=[this.position.clone()]
    const step=.18/this.lane.getLength()
    for(let t=this.progress+step;t<=1;t+=step){
      const p=this.lane.getPointAt(t)
      path.push(p)
      if(nav.space.obstacle(p,this.radius+.1))continue
      const route=nav.plan(p,goal)
      if(route)return path.concat(route.slice(1))
    }
    return null
  }
  get away(){return !!(this.path.length||this.back.length)}
  get safe(){return this.entered&&!this.headingHome}
  drill(dt:number,nav:Navigation,pipe:Outfall,enter:boolean){
    if(!enter && !this.away)return false
    this.hunting=0
    if(enter&&!this.away && (this.retry-=dt)<=0){
      this.retry=1
      const route=this.exitRoute(nav,pipe.entrance)
      if(route){
        this.back=[route[0]]
        this.path=[...route.slice(1),pipe.lip,pipe.pillow.clone().add(new Vector3(0,.33*(this.id-1),0))]
      }
    }
    if(!enter && !this.headingHome){
      this.headingHome=true
      this.path=this.back.reverse()
      this.back=[]
    }
    const goal=this.path[0]
    if(goal && this.move(goal,dt*(this.headingHome?1.05:1.55))){
      this.path.shift()
      if(!this.headingHome)this.back.push(goal)
      if(!this.path.length){
        this.entered=!this.headingHome
        this.headingHome=false
        this.retry=0
      }
    }
    this.status=this.headingHome?'Back to the course':this.safe?'Warm and safe':'Making for the warm pipe'
    return true
  }
}
