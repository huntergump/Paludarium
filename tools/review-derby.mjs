// node --experimental-strip-types tools/review-derby.mjs <habitat-review.jsonl>
// The full simulation supplies each morning's real exchanges, start meters
// and lane lengths. Replays vary only form, using paired draws for each case.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {randomSource} from '../src/world/habitat.ts'
import {racePace,stroke} from '../src/world/raceCourse.ts'
import {riders} from '../src/world/derbyData.ts'

const rows=readFileSync(process.argv[2],'utf8').trim().split(/\r?\n/).map(s=>JSON.parse(s))
const mean=a=>a.reduce((n,v)=>n+v,0)/a.length
const round=x=>+x.toFixed(2)
const range=xs=>[Math.min(...xs),mean(xs),Math.max(...xs)].map(round)
const draws=5000,random=randomSource(17251)
const counts=riders.map(()=>({base:0,zero:0,full:0,delta:0,neutral:0,flipped:0,lower:0,upper:0}))
const winning=times=>times.indexOf(Math.min(...times))
const starts=rows.map(r=>r.derby.meters)
const typical=riders.map((_,id)=>mean(starts.map(m=>m[id])))
const wins=[0,0,0]
const talks=[],staff={},habits={}
let visible=0,lateDays=0,lateSwings=0,lateWins=0
for(const {hz,derby:d,framing,bad} of rows){
  assert.deepEqual(bad,{})
  assert.ok(d.meters && d.times && d.previous.order.length===3)
  const conversations=d.exchanges.filter(([id,,,before,after])=>id===2 && after<before)
  talks.push(...conversations)
  const late=conversations.filter(([, ,time])=>time>=d.start-60 && time<d.start)
  // With only steady recovery after the last hit, adding back its loss
  // exactly restores the unheckled start, up to the meter cap. A second
  // late hit could have involved clamping and needs its own treatment.
  if(late.length)lateDays++
  const last=late.at(-1)
  const restored=last && Math.min(100,d.meters[2]+last[3]-last[4])
  for(const [,who] of conversations)staff[who]=(staff[who]??0)+1
  visible+=framing.distraction?.directed??0
  wins[d.previous.order[0]]++
  // Accumulate a unit-speed stroke once, then interpolate within the
  // crossing tick, just like Derby.run. Check against the original race.
  const clocks=riders.map((_,id)=>{
    const distance=[0]
    for(let i=0;distance[i]<d.lengths[id]*1.15;i++)
      distance.push(distance[i]+stroke(id,i/hz)/hz)
    return pace=>{
      const target=d.lengths[id]/pace
      let lo=0,hi=distance.length-1
      while(hi-lo>1){
        const mid=(lo+hi)>>1
        if(distance[mid]<target)lo=mid
        else hi=mid
      }
      // Older captures timestamped the first tick one step early.
      return (lo-(d.clockAtStart?0:1)+(target-distance[lo])/(distance[hi]-distance[lo]))/hz
    }
  })
  const actual=clocks.map((finish,i)=>finish(d.paces[i]))
  d.previous.order.forEach((id,k)=>assert.ok(Math.abs(actual[id]-d.times[k])<.0001))
  const dayWins=riders.map(()=>0)
  for(let j=0;j<draws;j++){
    const form=riders.map(()=>random())
    const finish=(i,m)=>clocks[i](racePace(i,m,form[i]))
    const times=d.meters.map((m,i)=>finish(i,m)),first=winning(times)
    counts[first].base++
    dayWins[first]++
    if(last){
      lateWins+=+(first===2)
      lateSwings+=+(first!==2 && finish(2,restored)<Math.min(times[0],times[1]))
    }
    counts.forEach((c,i)=>{
      const next=Math.min(times[(i+1)%3],times[(i+2)%3])
      const zero=finish(i,0),full=finish(i,100)
      c.zero+=+(zero<next)
      c.full+=+(full<next)
      c.delta+=full-zero
      c.lower+=+(finish(i,Math.max(0,d.meters[i]-20))<next)
      c.upper+=+(finish(i,Math.min(100,d.meters[i]+20))<next)
      // Replacing one meter with its own typical value isolates how
      // much the variation seen in the tank actually decides the race.
      const normal=finish(i,typical[i])
      c.flipped+=+((normal<next)!==(i===first))
      c.neutral+=Math.abs(normal-times[i])
    })
  }
  // Summarise the situations that occurred naturally. Opponents also
  // differ across these groups. Only the paired comparisons isolate a meter.
  d.routines?.slice(0,2).forEach((action,i)=>{
    const key=action??riders[i].name+' skipped'
    const group=habits[key]??={days:0,meter:0,wins:0}
    group.days++
    group.meter+=d.meters[i]
    group.wins+=dayWins[i]
  })
}
const n=draws*rows.length
const pct=x=>round(x*100/n)
const cases=counts.map((c,i)=>({
  racer:riders[i].name,wins:wins[i],meter:range(starts.map(a=>a[i])),
  winPct:pct(c.base),minus20:pct(c.lower),plus20:pct(c.upper),zero:pct(c.zero),full:pct(c.full),
  deltaSeconds:round(c.delta/n),typicalChangeSeconds:round(c.neutral/n),flippedPct:pct(c.flipped)
}))
const perf=phase=>[0,1,2].map(i=>Math.round(mean(rows.map(r=>r.derby.costMs[phase][i]))*1000))
const routines=Object.fromEntries(Object.entries(habits).map(([key,{days,meter,wins}])=>
  [key,{days,meanMeter:round(meter/days),winPct:round(100*wins/(days*draws))}]))
const inShot=kind=>rows.reduce(({seen,total},{framing:f})=>({
  seen:seen+(f[kind]?.directed??0),total:total+(f[kind]?.total??0)
}),{seen:0,total:0})
console.log(JSON.stringify({days:rows.length,replays:n,cases,routines,
  practiceFraming:inShot('practice'),lateFraming:inShot('lateDistraction'),distractions:talks.length,
  perDay:range(rows.map(r=>r.derby.exchanges.filter(t=>t[0]===2&&t[4]<t[3]).length)),
  inFrame:visible,lastHour:talks.filter(t=>t[2]>=1050).length,lateDays,
  lastHit:lateDays?{winPct:round(lateWins*100/(draws*lateDays)),
    restoredPct:round((lateWins+lateSwings)*100/(draws*lateDays))}:null,
  meanLoss:round(mean(talks.map(t=>t[3]-t[4]))),staff,
  microseconds:{training:perf('training'),race:perf('race')},
  duration:range(rows.map(r=>r.derby.times[2]))},null,2))
