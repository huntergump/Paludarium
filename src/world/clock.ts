import { MathUtils, Vector3, Vector4 } from 'three'
import { habitatDay, type Snapshot } from '../save.ts'

export const phases=['dawn','day','dusk','night'] as const
export type Light=typeof phases[number]
export type ClockMode='cycle'|'local'
export type Weather='auto'|'clear'|'rain'|'mist'
const hours={dawn:6,day:12,dusk:18,night:0}
const calendarDay=(date:Date)=>Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000
const keys:[number,Light][]=[
  [0,'night'],[4.5,'night'],[6,'dawn'],[8,'day'],[16,'day'],[18,'dusk'],[19.5,'night'],[24,'night'],
]

function weights(hour:number,out:Vector4){
  const i=keys.findIndex(([at])=>at>hour)
  const [from,a]=keys[i-1], [to,b]=keys[i]
  const t=MathUtils.smoothstep(hour,from,to)
  out.set(0,0,0,0)
  out.setComponent(phases.indexOf(a),1-t)
  out.setComponent(phases.indexOf(b),a===b?1:t)
}

function dominant({x,y,z,w}:Vector4):Light{
  const max=Math.max(x,y,z,w)
  return x===max?'dawn':y===max?'day':z===max?'dusk':'night'
}

// A shower can be preceded by ground mist and leave a much longer veil.
// All times are elapsed seconds, independent of the displayed hour.
function nextFront(after:number,random:()=>number) {
  const range=(lo:number,hi:number)=>lo+(hi-lo)*random()
  const start=after+range(90,320)
  const onset=start+range(9,35)
  const clearing=onset+range(24,89)
  return {
    start,onset,clearing,end:clearing+range(16,66),
    rain:random()<.72?range(.5,1):0,
    mist:range(.36,1), gust:range(.14,.45),
  }
}

// All simulation uses the same unpaused seconds. Day count only advances
// through normal clock progression, never by clicking a light preset.
export class HabitatClock {
  mode:ClockMode='cycle'
  weather:Weather='auto'
  hour=12
  day=1
  seconds=0
  private localDay?:number
  private fixedHour?:number
  // Wildlife and ambient calls use habitat time. Only the renderer sees
  // the optional lighting override.
  readonly daylight=new Vector4(0,1,0,0)
  readonly sky=new Vector4(0,1,0,0)
  readonly sun=new Vector3(.45,1,.34).normalize()
  rain=0
  mist=0
  private random:()=>number
  private front:ReturnType<typeof nextFront>

  constructor(random=Math.random){
    this.random=random
    this.front=nextFront(0,random)
  }

  get isNight(){return this.daylight.w>.5}
  get phase(){return dominant(this.daylight)}
  get lightPhase(){return dominant(this.sky)}
  get fixed(){return this.fixedHour!==undefined}
  get minutes(){
    // Fractional hours can land just below an exact minute after rollover.
    return Math.min(1439,Math.floor(this.hour*60+1e-8))
  }
  get time(){
    const n=this.minutes
    return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
  }
  fix(light?:Light){
    this.fixedHour=light?hours[light]:this.fixedHour??this.hour
    this.updateLighting()
  }
  follow(){
    this.fixedHour=undefined
    this.updateLighting()
  }
  private updateLighting(){
    if(this.fixedHour===undefined)this.sky.copy(this.daylight)
    else weights(this.fixedHour,this.sky)
    const angle=((this.fixedHour??this.hour)-12)*Math.PI/12
    this.sun.set(.45-.34*Math.sin(angle),1,.34+.15*(1-Math.cos(angle))).normalize()
  }
  sync(mode:ClockMode,now=new Date()){
    if(this.mode===mode)return
    this.mode=mode
    this.localDay=undefined
    this.update(0,now)
  }
  snapshot():Snapshot['clock']{
    const saved:Snapshot['clock']={mode:this.mode,weather:this.weather,hour:this.hour,day:this.day}
    if(this.fixedHour!==undefined)saved.fixedHour=this.fixedHour
    return saved
  }
  restore(saved:Snapshot['clock'],elapsed:number,paused:boolean,now=new Date()){
    // Legacy fixed saves had no running clock. Resume from their exact
    // hour without awarding days for the time the clock was stopped.
    this.mode=saved.mode==='fixed'?'cycle':saved.mode
    this.fixedHour=saved.mode==='fixed'?saved.hour:saved.fixedHour
    this.localDay=undefined
    this.weather=saved.weather
    this.hour=saved.hour
    this.day=saved.day
    // Advance calendar time directly. Leaves, spray and shader time start
    // fresh, even if months have passed since the last visit.
    if(saved.mode==='cycle' && !paused){
      const hour=this.hour+elapsed*24/habitatDay
      this.day+=Math.floor(hour/24)
      this.hour=hour%24
    }
    if(this.mode==='local'){
      this.localDay=paused?calendarDay(now):undefined
      if(!paused)this.day+=Math.max(0,calendarDay(now)-calendarDay(new Date(now.getTime()-elapsed*1000)))
    }
    this.update(0,now)
  }
  update(dt:number,now?:Date){
    this.seconds+=dt
    if(this.mode==='local' && (dt>0 || this.localDay===undefined)){
      const date=now??new Date()
      const today=calendarDay(date)
      if(this.localDay!==undefined)this.day+=Math.max(0,today-this.localDay)
      this.localDay=today
      this.hour=date.getHours()+date.getMinutes()/60+date.getSeconds()/3600
    }else if(this.mode==='cycle'){
      const next=this.hour+dt*24/habitatDay
      this.day+=Math.floor(next/24)
      this.hour=next%24
    }
    weights(this.hour,this.daylight)
    this.updateLighting()
    const s=this.seconds
    while(s>=this.front.end)this.front=nextFront(this.front.end,this.random)
    const f=this.front
    const band=(a:number,b:number,c:number,d:number)=>MathUtils.smoothstep(s,a,b)*(1-MathUtils.smoothstep(s,c,d))
    const gust=.89+.08*Math.sin(s*f.gust)+.03*Math.sin(s*.58)
    this.rain=this.weather==='rain'?1:this.weather==='auto'?
      f.rain*gust*band(f.onset,f.onset+8,f.clearing-10,f.clearing):0
    this.mist=this.weather==='mist'?1:this.weather==='rain'?.46:this.weather==='auto'?
      f.mist*band(f.start,f.onset,f.clearing,f.end)*(1-.45*this.rain):0
  }
}
