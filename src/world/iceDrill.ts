import { Vector3 } from 'three'
import type { Fish, FishSchool } from './fish.ts'
import type { Outfall } from './outfall.ts'

type Swimmer={
  fish:Fish,stage:'start'|'swim'|'queue'|'enter'|'return'|'free',
  wait:number,pace:number,lane:Vector3
}

// The radio owns the countdown and results. The school still steers, beats
// its fins and swims each leg, including the short trip through the hole.
export class IceDrill {
  readonly pipe:Outfall
  private school:FishSchool
  private entries:Swimmer[]=[]
  private gate=0
  returning=false
  constructor(school:FishSchool,pipe:Outfall){
    this.school=school
    this.pipe=pipe
  }
  get active(){return this.entries.length!==0}
  start(random:()=>number){
    this.returning=false
    this.gate=0
    this.entries=this.school.fish.map((fish,i)=>{
      fish.course=undefined
      fish.speech.clear()
      fish.evacuating=true
      fish.startled=0
      fish.activity='Ice drill · Warm pipe!'
      const lane=this.pipe.entrance.clone().add(new Vector3(
        -.81*(i%3),-.69*Math.floor(i%7/2),.72*Math.floor(i/7)))
      if(this.school.water.obstacle(lane,fish.radius+.12) ||
          !this.school.water.clear(lane,this.pipe.entrance,fish.radius))lane.copy(this.pipe.entrance)
      return {fish,stage:'start',lane,wait:.12+random()*1.32,pace:5.06+random()*1.54}
    })
  }
  safe(f:Fish){
    // The nose touching the rim doesn't count. The body has to pass through.
    return !!f.pipeExit && f.position.z<this.pipe.lip.z-.38
  }
  release(){
    this.returning=true
    this.gate=.68
    for(const e of this.entries)if(!e.fish.pipeExit)this.free(e)
  }
  private free(e:Swimmer){
    const f=e.fish
    e.stage='free'
    f.activity=''
    f.course=undefined
    f.pipeExit=undefined
    f.evacuating=false
  }
  private cross({fish:f,lane}:Swimmer,enter:boolean){
    const {lip,entrance,bunks}=this.pipe
    // On a reload, everyone gets their own open-water starting point.
    // Only this short passage through the broken panel ignores the wall.
    f.pipeExit=lane
    f.avoid.setScalar(0)
    const goal=enter?bunks[f.type.index]:entrance
    const path=!enter && f.position.z>lip.z?[goal]:[lip,goal]
    f.course={goal,path,pace:3.35,face:Math.PI/2,ready:false}
    f.activity=enter?'Diving through the opening':'Leaving the warm pipe'
  }
  update(dt:number){
    if(!this.active)return
    this.gate-=dt
    let budget=2
    for(const e of this.entries){
      const f=e.fish
      if(e.stage==='free')continue
      if(this.returning){
        if(e.stage==='return'){
          if(f.course?.ready)this.free(e)
        }else if(this.gate<=0){
          e.stage='return'
          this.cross(e,false)
          this.gate=.29
        }
        continue
      }
      if(e.stage==='enter'){
        if(this.safe(f))f.activity='Safe · Inside the warm pipe'
        continue
      }
      if(e.stage==='start' || !f.course){
        if((e.wait-=dt)>0 || budget<=0 || f.outing)continue
        budget--
        if(!this.school.direct(f,e.lane,e.pace,0)){
          e.wait=.45
          continue
        }
        e.stage='swim'
      }
      if(e.stage==='swim' && f.course?.ready){
        if(!this.school.direct(f,this.pipe.entrance,3.7,-Math.PI/2))continue
        e.stage='queue'
      }
      if(e.stage==='queue' && f.course?.ready && this.gate<=0){
        e.stage='enter'
        this.cross(e,true)
        this.gate=.31
      }
    }
    if(this.returning && this.entries.every(e=>e.stage==='free')){
      this.entries=[]
      this.returning=false
    }
  }
}
