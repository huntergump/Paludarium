// Accept both full review JSONL files and first-escape replays. Keep
// censored runs in the denominator for all elapsed-day percentiles.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {habitatDay} from '../src/save.ts'

const groups=new Map(),full=[]
const args=process.argv.slice(2)
const csv=args[0]==='--csv'?args.splice(0,2)[1]:undefined
const records=['trial,seed,width,height,inputIntervalSeconds,widerSight,firstLandingDays,firstNoticeDays,firstEscapeDays,followUpDays,allOpenings,trainedAndPresent,seenWhileEligible,seen,missed,firstNoticeOutcome,interruptedJumpsOrWalks']
for(const file of args){
  for(const r of readFileSync(file,'utf8').trim().split(/\r?\n/).map(JSON.parse)){
    if(r.pixelReview){full.push(r);continue}
    const key=r.width+'-'+r.interval+(r.wideSight?'-wideSight':'')
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(r)
  }
}
const sum=xs=>xs.reduce((a,b)=>a+b,0)
const counts=xs=>xs.reduce((m,s)=>{m[s]=(m[s]??0)+1;return m},{})
function funnel(events){
  const seen=events.filter(e=>e.seen!==undefined)
  const eligible=events.filter(e=>e.trained && e.state!=='away' && e.state!=='chute')
  const results=xs=>counts(xs.map(e=>e.result))
  return {all:events.length,eligible:eligible.length,eligibleSeen:eligible.filter(e=>e.seen!==undefined).length,
    glass:events.filter(e=>e.glass).length,seen:seen.length,results:results(events),
    first:results(seen.filter(e=>!e.prior)),sleeping:results(seen.filter(e=>e.sleeping)),
    awakeRepeat:results(seen.filter(e=>e.prior && !e.sleeping)),
    bySeconds:[2,3,4].map(n=>results(seen.filter(e=>Math.floor(e.duration)===n)))}
}
if(full.length){
  const rows=full.map(r=>r.pixelReview)
  const events=rows.flatMap(r=>r.events)
  const news=counts(full.flatMap(r=>r.gecko.news.map(e=>e[2])))
  assert.equal(news.escape??0,events.filter(e=>e.escaped!==undefined).length)
  assert.equal(news.miss??0,events.filter(e=>['reacting','walking','entering'].includes(e.result)).length)
  const sumKey=k=>sum(full.map(r=>r[k]))
  console.log(JSON.stringify({cycles:rows.length,news,...funnel(events),maxBytes:Math.max(...full.map(r=>r.maxBytes)),
    invalid:full.filter(r=>Object.keys(r.bad).length).map(r=>[r.seed,r.cycle,r.bad]),
    totals:Object.fromEntries(['v','c','frog','climber','pokes','losses'].map(k=>[k,sumKey(k)])),
    derby:counts(full.map(r=>r.derby.previous?.order[0])),
    flyWins:counts(full.map(r=>Math.sign(r.lastScore[0]-r.lastScore[1])))}))
}
for(const [key,rows] of groups){
  const n=rows.length
  assert.equal(new Set(rows.map(r=>r.trial)).size,n)
  const q=fn=>{
    const values=rows.map(r=>fn(r)??Infinity).sort((a,b)=>a-b)
    return [.1,.25,.5,.75,.9].map(f=>{
      const at=(n-1)*f,lo=Math.floor(at),hi=Math.ceil(at)
      return +(values[lo]+(values[hi]-values[lo])*(at-lo)).toFixed(3)
    })
  }
  const land=r=>(r.moves.find(m=>m[0]==='landed')?.[1]??Infinity)/habitatDay
  const clue=r=>(r.events.find(e=>e.seen!==undefined)?.seen??Infinity)/habitatDay
  const escape=r=>r.escaped?r.elapsed:Infinity
  if(csv){
    const days=t=>Number.isFinite(t)?t.toFixed(5):''
    for(const r of rows.sort((a,b)=>a.trial-b.trial)){
      const f=funnel(r.events)
      const first=r.events.find(e=>e.seen!==undefined)
      records.push([r.trial,r.seed,r.width,r.width===1440?900:1260,r.interval,Number(!!r.wideSight),
        days(land(r)),days(clue(r)),days(escape(r)),days(r.elapsed),f.all,f.eligible,f.eligibleSeen,
        f.seen,f.seen-Number(r.escaped),first?.result,r.disturbed].join(','))
    }
  }
  console.log(JSON.stringify({key,n,completed:rows.filter(r=>r.escaped).length,
    landed:q(land),noticed:q(clue),escaped:q(escape),fromLanding:q(r=>escape(r)-land(r)),
    firstTry:rows.filter(r=>r.events.find(e=>e.seen!==undefined)?.escaped!==undefined).length,
    byDay:[2,3,4,5,6,8,10,12,16].map(d=>rows.filter(r=>escape(r)<=d).length),
    decisions:q(r=>r.escaped?r.events.filter(e=>e.seen!==undefined).length:Infinity),
    knocks:sum(rows.map(r=>r.disturbed)),...funnel(rows.flatMap(r=>r.events))}))
}
if(csv)writeFileSync(csv,records.join('\n')+'\n')
