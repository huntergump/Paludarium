// node --experimental-strip-types tools/replay-pixel.mjs FIRST COUNT path1.jsonl ...
// Reuse real Leto rescue times and both Ambient paths from PIXEL_REVIEW=record.
// Each case ends at first escape or at the end of the final recorded block.
// PIXEL_REVIEW=old-wide replays the pre-fix circular sight range as a control.
import { readFileSync } from 'node:fs'
import { PerspectiveCamera } from 'three'
import { banks,crabPaths,layout,sight } from '../tests/residents.mjs'
import { randomSource } from '../src/world/habitat.ts'
import { habitatDay } from '../src/save.ts'
import { LandMap } from '../src/world/land.ts'
import { survey } from '../src/world/scramble.ts'
import { refuges } from '../src/world/refuges.ts'
import { Gecko } from '../src/world/gecko.ts'
import { GlassFrame } from '../src/world/glass.ts'
import { frameCamera } from '../src/world/view.ts'
import { SwimSpace } from '../src/world/swim.ts'
import { Outfall } from '../src/world/outfall.ts'
import { arch } from '../src/world/drain.ts'
import { pipe } from '../src/world/shrimp.ts'
import { pixelReview } from './review-pixel.mjs'

const [first,count,...files]=process.argv.slice(2)
const hz=15,dayTicks=habitatDay*hz
const paths=files.map(file=>{
  const rows=readFileSync(file,'utf8').trim().split(/\r?\n/).map(JSON.parse)
  const seed=rows[0].seed
  const bytes=readFileSync('tmp/ambient-'+seed+'.bin')
  const frames=new Float64Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/8)
  if(rows.some(r=>r.hz!==hz || r.seed!==seed) || frames.length!==rows.length*dayTicks*6)
    throw Error('Expected complete 15 Hz recordings')
  const flips=new Set(rows.flatMap(r=>r.pixelReview.events.map(e=>Math.round(e.at*hz))))
  return {seed,frames,flips}
})
if(paths.length!==4 || !(Number(count)>0))throw Error('Expected a start index, sample count and four recordings')
const map=new LandMap(layout.trails,survey(layout),sight.field)
const landings=refuges(crabPaths,map)
const space=new SwimSpace(layout,[...banks.roots,pipe],new Outfall(arch(crabPaths)))
const camera=new PerspectiveCamera(60,1,.35,115)
const glass=new GlassFrame(camera)
const oldSight=process.env.PIXEL_REVIEW==='old-wide'
if(oldSight)glass.seesSeam=p=>glass.distance(p,glass.seam)<glass.height*.53
function run(trial,seed,order,width,height,interval){
  glass.resize(width,height)
  const right=width-Math.min(.0265*width,56)
  const box={left:right-327,right,width:327,top:height-Math.min(.038*height,46)-165,height:165}
  // A separate Pixel cannot change the actions behind a recorded camera
  // path. Suppress conversation partners, journal writes and Riff's replies.
  const d={gandalf:{branch:{map}},radio:{landings,busy:false},fashion:{lagoon:{nav:{space}}},
    rumour:{},cast:()=>[],report(){},pixelNews(){}}
  const a=new Gecko(d,sight,1.25,undefined,randomSource(seed))
  const observer=pixelReview(a,glass,1/hz,false)
  let t=0,disturbed=0
  for(const {frames,flips} of order){
    for(let i=0;i<frames.length/6;i++){
      const at=i*6+(width===1440?0:3)
      frameCamera(camera,width,height,frames[at],frames[at+1],frames[at+2])
      if(flips.has(i))d.onLetoFlip()
      if(interval && t && t%(hz*interval)===0 && a.stuck){a.disturb();disturbed++}
      glass.log(box,true,a.gap>0)
      const date=1.25+(++t)/dayTicks
      observer.tick(Math.floor(date),date%1*24)
      if(a.escapes)break
    }
    if(a.escapes)break
  }
  const {moves,events,durations}=observer.finish()
  console.log(JSON.stringify({trial,seed,width,interval,wideSight:width===3440&&!oldSight,disturbed,order:order.map(p=>p.seed),
    elapsed:t/dayTicks,escaped:!!a.escapes,moves,events,durations}))
}
function orders(xs){
  return xs.length?xs.flatMap(x=>orders(xs.filter(y=>x!==y)).map(tail=>[x,...tail])):[[]]
}
const blocks=orders(paths)
const seedSource=randomSource(2491257)
for(let trial=0;trial<Number(first)+Number(count);trial++){
  const seed=Math.floor(seedSource()*2**32)
  if(trial<Number(first))continue
  const order=blocks[trial%blocks.length]
  run(trial,seed,order,1440,900,0)
  run(trial,seed,order,3440,1260,0)
  run(trial,seed,order,1440,900,60)
  run(trial,seed,order,3440,1260,60)
}
