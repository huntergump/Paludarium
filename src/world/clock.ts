import { MathUtils, Vector3, Vector4 } from 'three'
import type { Snapshot } from '../save.ts'

export const phases=['dawn','day','dusk','night'] as const
export type Light=typeof phases[number]
export type ClockMode='cycle'|'local'|'fixed'
export type Weather='auto'|'clear'|'rain'|'mist'
const hours={dawn:6,day:12,dusk:18,night:0}
const calendarDay=(date:Date)=>Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000
const keys:[number,Light][]=[
  [0,'night'],[4.5,'night'],[6,'dawn'],[8,'day'],[16,'day'],[18,'dusk'],[19.5,'night'],[24,'night'],
]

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

  get isNight(){return this.sky.w>.5}
  get phase(){
    const {x,y,z,w}=this.sky
    const max=Math.max(x,y,z,w)
    return x===max?'dawn':y===max?'day':z===max?'dusk':'night'
  }
  get time(){
    const n=Math.floor(this.hour*60)
    return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
  }
  fix(light:Light){
    this.mode='fixed'
    this.hour=hours[light]
    this.update(0)
  }
  sync(mode:ClockMode,now=new Date()){
    this.mode=mode
    this.localDay=undefined
    this.update(0,now)
  }
  snapshot():Snapshot['clock']{
    return {mode:this.mode,weather:this.weather,hour:this.hour,day:this.day}
  }
  restore(saved:Snapshot['clock'],elapsed:number,paused:boolean,now=new Date()){
    this.mode=saved.mode
    this.weather=saved.weather
    this.hour=saved.hour
    this.day=saved.day
    // Advance calendar time directly. Leaves, spray and shader time start
    // fresh, even if months have passed since the last visit.
    if(this.mode==='cycle' && !paused){
      const hour=this.hour+elapsed/30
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
      const next=this.hour+dt/30 // twelve real minutes per habitat day
      this.day+=Math.floor(next/24)
      this.hour=next%24
    }
    const i=keys.findIndex(([at])=>at>this.hour)
    const [from,a]=keys[i-1], [to,b]=keys[i]
    const t=MathUtils.smoothstep(this.hour,from,to)
    this.sky.set(0,0,0,0)
    this.sky.setComponent(phases.indexOf(a),1-t)
    this.sky.setComponent(phases.indexOf(b),a===b?1:t)
    const angle=(this.hour-12)*Math.PI/12
    this.sun.set(.45-.34*Math.sin(angle),1,.34+.15*(1-Math.cos(angle))).normalize()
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
