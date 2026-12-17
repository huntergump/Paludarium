// Run in isolation with node --experimental-strip-types tools/benchmark-pixel.mjs.
// Compare the old running minimum with Gecko's actual launch and return search.
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector2, Vector3 } from 'three'
import { crabPaths, layout, sight } from '../tests/residents.mjs'
import { LandMap } from '../src/world/land.ts'
import { survey } from '../src/world/scramble.ts'
import { refuges } from '../src/world/refuges.ts'
import { Gecko } from '../src/world/gecko.ts'
import { GlassFrame } from '../src/world/glass.ts'
import { frameCamera, cameraBounds } from '../src/world/view.ts'
import { randomSource } from '../src/world/habitat.ts'

const map=new LandMap(layout.trails,survey(layout),sight.field)
const d={gandalf:{branch:{map}},radio:{landings:refuges(crabPaths,map)}}
let rays=0
const check={blocked(from,to){rays++;return sight.blocked(from,to)}}
const a=new Gecko(d,check,1.25,undefined,randomSource(75))
const camera=new PerspectiveCamera(60,1,.35,115),g=new GlassFrame(camera)
const screen=new Vector2(),above=new Vector3()
function previous(){
  let found,best=Infinity
  for(const h of a.holds){
    if(h.p.y<.55 || !g.project(h.p,screen))continue
    const distance=Math.abs(screen.x-.5)+Math.abs(screen.y-.56)
    if(distance<best && !check.blocked(h.p,camera.position)){
      if(check.blocked(h.p,above.copy(h.p).setY(27)))continue
      found=h;best=distance
    }
  }
  return found
}
function stats(samples){
  samples.sort((a,b)=>a-b)
  const at=q=>+samples[Math.ceil(q*samples.length)-1].toFixed(3)
  return {median:at(.5),p95:at(.95),max:at(1),over16:samples.filter(v=>v>16.67).length}
}
for(const [width,height] of [[1440,900],[3440,1260]]){
  const results=[[],[]],plan=[],calls=[0,0],n=120
  let equal=0
  g.resize(width,height)
  for(let i=-10;i<n;i++){
    const turn=8*Math.sin(i*.18)
    const {left,right}=cameraBounds(width/height,1,turn)
    const x=left+(right-left)*(.5+.5*Math.sin(i*.074))
    frameCamera(camera,width,height,x,3+3.85*Math.cos(i*.21),turn*Math.PI/180)
    const found=[]
    for(const k of i%2?[0,1]:[1,0]){
      rays=0
      const start=performance.now()
      found[k]=k?a.launchPerch(g):previous()
      if(i>=0){
        results[k].push(performance.now()-start)
        calls[k]+=rays
      }
    }
    if(i<0)continue
    if(found[0]===found[1])equal++
    if(found[0]){
      const start=performance.now()
      a.branch.go(found[0].site)
      plan.push(performance.now()-start)
    }
  }
  console.log({width,n,equal,calls,previousMs:stats(results[0]),currentMs:stats(results[1]),routeMs:stats(plan)})
  assert.equal(equal,n,'changed the chosen perch')
}
