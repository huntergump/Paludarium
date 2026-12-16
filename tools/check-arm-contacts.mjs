// Run with node --experimental-strip-types tools/check-arm-contacts.mjs.
// Hold Octa in open water and then over the shrimp pipe. Time only the
// model update, and fingerprint every ring so speedups can be checked
// against the previous build even on a machine with different timings.
import { createHash } from 'node:crypto'
import { Texture, Vector3 } from 'three'
import { octopusModel } from '../src/world/octopusModel.ts'
import { pipe } from '../src/world/shrimp.ts'
import { makeUniforms } from '../src/world/space.ts'
import { make } from '../tests/residents.mjs'

const {o}=make()
const model=octopusModel(o,makeUniforms(new Texture(),new Texture()))
const hash=createHash('sha256')
const outlet=pipe.points.at(-1)
const samples=[]
for(const offset of [[0,3,0],[.2,.7,.68],[.44,.56,.44],[.33,.62,.65],[.42,.46,.52]]){
  const times=[]
  o.position.copy(outlet).add(new Vector3(...offset))
  o.yaw=0
  for(let i=0;i<80;i++){
    o.time+=1/60
    const t=performance.now()
    model.update()
    if(i>=10)times.push(performance.now()-t)
    hash.update(JSON.stringify(model.arms.paths))
  }
  times.sort((a,b)=>a-b)
  samples.push({offset,median:+times[35].toFixed(2),p95:+times[66].toFixed(2),max:+times.at(-1).toFixed(2)})
}
console.log(JSON.stringify({samples,sha256:hash.digest('hex')}))
