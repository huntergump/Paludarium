// Usage: node tools/summarize-raids.mjs before.jsonl after.jsonl [controls.jsonl ...]
// Each file can contain any number of complete runs from review-habitat.mjs.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const files=process.argv.slice(2)
assert(files.length,'Provide CRAB_REVIEW traces')
const rows=files.flatMap(path=>{
  const bytes=readFileSync(path)
  const text=bytes.toString(bytes[0]===0xff?'utf16le':'utf8').trim()
  return text.split(/\r?\n/).map(line=>JSON.parse(line))
})
const sources=['crab','dragonfly','shrimp','trap']
const tag=e=>sources.includes(e[2])
const count=(values,test)=>values.filter(test).length
const times=(events,kind)=>count(events,e=>e[2]===kind)
const label=d=>d.raids.mode+(d.raids.stage?' + mantises':'')
const groups=Object.groupBy(rows,label)
const seeds=[...new Set(rows.map(d=>d.seed))].sort((a,b)=>a-b)
const cycles=Math.max(...rows.map(d=>d.cycle))
const bySeed=seeds.map(seed=>({seed}))
const summary=[],defence=[],stalls=[],tactics=[]
// The review samples jobs once a second, even when a crab is caged.
const duration=d=>Object.values(d.raids.samples[0].states).reduce((a,b)=>a+b,0)
const dayLength=duration(rows[0])
for(const day of rows){
  const {events}=day.raids
  assert.equal(duration(day),dayLength)
  assert.equal(day.hz,rows[0].hz)
  assert.equal(times(events,'capture'),day.v+day.c)
  assert.equal(count(events,tag),day.tv+day.tc)
  assert.equal(times(events,'trap'),day.sv+day.sc)
  assert.equal(times(events,'shrimp'),day.waterTags)
  assert.equal(times(events,'dragonfly'),day.airTags)
  assert.deepEqual(day.bad,{})
}
for(const [mode,days] of Object.entries(groups)){
  let pending=0,stuck=0,afterDecoy=0
  const gaps=[]
  const events=days.flatMap(d=>d.raids.events)
  const picks=times(events,'pickup')+times(events,'retake')
  const scores=times(events,'capture')
  const drops=count(events,e=>tag(e)&&e[4]==='stolen')
  const outbound=events.filter(e=>tag(e)&&['raid','scout'].includes(e[3]))
  for(const row of bySeed){
    const run=days.filter(d=>d.seed===row.seed).sort((a,b)=>a.cycle-b.cycle)
    assert.deepEqual(run.map(d=>d.cycle),Array.from({length:cycles},(_,i)=>i+1),mode+' seed '+row.seed)
    // A gap straddling one or more dawns counts just once. Include both
    // partial gaps at the ends, and never join two independent seeds.
    const carrying=new Set(),assisted=new Set(),timesOfScores=[0]
    for(const {raids} of run)for(const e of raids.events){
      const [time,who,kind,,cargo]=e
      if(kind==='airFeint'||kind==='waterFeint')assisted.add(who)
      if(kind==='capture'){
        timesOfScores.push(time)
        if(assisted.has(who))afterDecoy++
      }
      if(tag(e)||kind==='capture'||kind==='empty')assisted.delete(who)
      if(kind==='pickup'||kind==='retake'){
        assert(!carrying.has(who))
        carrying.add(who)
      }
      if(kind==='capture'||(tag(e)&&cargo==='stolen'))assert(carrying.delete(who))
    }
    timesOfScores.push(cycles*dayLength)
    const waits=timesOfScores.slice(1).map((t,i)=>t-timesOfScores[i])
    gaps.push(...waits)
    if(waits.some(t=>t>=dayLength))stuck++
    pending+=carrying.size
    row[mode]=run.reduce((n,d)=>n+d.v+d.c,0)
  }
  assert.equal(picks,scores+drops+pending)
  stalls.push({mode,starts:seeds.length,stuck,fullDay:count(gaps,t=>t>=dayLength),
    twoDays:count(gaps,t=>t>=2*dayLength),longestSec:Math.max(...gaps)})
  if(times(events,'watch')||times(events,'sendAir')||times(events,'sendShrimp')){
    tactics.push({mode,watch:times(events,'watch'),clear:times(events,'clear'),
      airSent:times(events,'sendAir'),airDrawn:times(events,'airFeint'),
      shrimpSent:times(events,'sendShrimp'),waterDrawn:times(events,'waterFeint'),afterDecoy})
  }
  const daily=Array.from({length:cycles},(_,i)=>days.filter(d=>d.cycle===i+1).reduce((n,d)=>n+d.v+d.c,0))
  summary.push({mode,days:days.length,picks,scores,drops,pending,scoreless:count(days,d=>d.v+d.c===0),byDay:daily.join(' / ')})
  for(const source of sources){
    defence.push({mode,source,total:times(events,source),outbound:times(outbound,source),
      drops:count(events,e=>e[2]===source&&e[4]==='stolen')})
  }
}
console.table(summary)
console.table(stalls)
if(tactics.length)console.table(tactics)
console.table(bySeed)
console.table(defence)

// Check timing separately from the final score. A tiny delay in a scout's
// arrival can eventually change every subsequent encounter.
if(groups.full && groups['full + mantises'] && groups['no-lure + mantises']){
  const first=(mode,seed)=>groups[mode].find(d=>d.seed===seed&&d.cycle===1).raids.events
  console.table(seeds.map(seed=>{
    const base=first('full',seed)
    function divergence(mode){
      const test=first(mode,seed)
      const i=base.findIndex((e,i)=>JSON.stringify(e)!==JSON.stringify(test[i]))
      if(i<0)return test[base.length]?.[0]??'same first day'
      return Math.min(base[i][0],test[i]?.[0]??Infinity)
    }
    return {seed,first180s:count(base,e=>e[0]<180),
      firstChangeSec:divergence('full + mantises'),noLureChangeSec:divergence('no-lure + mantises')}
  }))
}
