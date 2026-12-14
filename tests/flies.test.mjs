import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { fall, habitat, lips, randomSource } from '../src/world/habitat.ts'
import { garden } from '../src/world/plants.ts'
import { hardscape } from '../src/world/terrain.ts'
import { FlightSurfaces } from '../src/world/perches.ts'
import { FlyPopulation } from '../src/world/flies.ts'
import { flyModel } from '../src/world/flyModel.ts'
import { ListenerView } from '../src/world/acoustics.ts'
import { frameCamera } from '../src/world/view.ts'

const layout=habitat(),surfaces=new FlightSurfaces()
for(let x=-60;x<60;x+=10){
  surfaces.add(hardscape(layout,x,x+10))
  surfaces.add(garden(layout,x,x+10))
}
const population=()=>new FlyPopulation(layout,surfaces,randomSource(364))

test('flies dart in three dimensions, alight on modeled surfaces and leave again',()=>{
  const pop=population()
  const history=pop.flies.map(f=>({last:f.position.clone(),perch:null,departures:0}))
  const kinds=new Set()
  let movedWithLeaf=false
  for(let i=0;i<3600;i++){
    pop.update(1/60,0,false)
    pop.flies.forEach((f,j)=>{
      const h=history[j]
      assert.ok(f.position.y>.08)
      assert.ok(f.position.distanceTo(h.last)<.4)
      assert.ok(Math.abs(f.rotation.length()-1)<.0001)
      if(f.perch){
        const p=f.perch
        kinds.add(p.kind)
        assert.equal(f.flying,false)
        assert.ok(Math.abs(p.normal.length()-1)<1e-6)
        assert.ok(Math.abs(p.weights.x+p.weights.y+p.weights.z-1)<1e-6)
        const contact=f.position.clone().addScaledVector(p.normal,-.019*f.size)
        assert.ok(p.point.distanceTo(contact)<1e-6)
        if(p===h.perch){
          const delta=f.position.distanceTo(h.last)
          if(p.kind==='leaf' && delta>1e-6)movedWithLeaf=true
          if(p.kind!=='leaf')assert.ok(delta<1e-6)
        }
      }else if(h.perch)h.departures++
      h.last.copy(f.position)
      h.perch=f.perch
    })
  }
  assert.ok(movedWithLeaf)
  assert.deepEqual(kinds,new Set(['leaf','wood','stone']))
  assert.ok(history.every(h=>h.departures>0))
  pop.update(0,1,true)
  pop.flies.forEach((fly,i)=>assert.ok(fly.position.equals(history[i].last)))
})

test('future prey can be consumed once within reach and is replenished with a fresh ID',()=>{
  const pop=population(), model=flyModel(pop.flies,{})
  const fly=pop.flies[0], id=fly.id
  const here=fly.position.clone(),far=here.clone().addScalar(5)
  assert.equal(pop.nearest(here,.1),fly)
  assert.equal(pop.consume(id,far,.1),false)
  assert.equal(pop.consume(id,here,.1),true)
  assert.equal(pop.consume(id,here,.1),false)
  assert.equal(pop.nearest(here,.1),undefined)
  assert.equal(fly.flying,false)
  model.update(0)
  const [bodies,wings]=model.group.children
  assert.equal(bodies.count,pop.flies.length-1)
  assert.equal(wings.count,2*bodies.count)
  assert.ok(fly.absent>=60 && fly.absent<=180)
  pop.update(fly.absent+.1,0,false)
  assert.ok(fly.alive && fly.id!==id)
  assert.equal(pop.consume(id,fly.position,.1),false)
  model.update(180)
  assert.equal(bodies.count,pop.flies.length)
  assert.equal(wings.count,bodies.count*2)
})

const level=ear=>Math.hypot(...ear.drops.map(d=>d.gain))

test('at 5× the whole waterfall stays audible, growing louder toward the pool',()=>{
  const ear=new ListenerView(),camera=new PerspectiveCamera()
  const points=[...lips,[fall.x,0,fall.z]]
  const peaks=[]
  for(const [i,[x,y,z]] of points.entries()){
    const [a,b,c]=points[i+1]??points[i]
    for(let step=0;step<16;step++){
      const t=step/16, turn=1-(1-t)**2, drop=Math.max(0,(t-.26)/.74)**2
      const depth=(z+(c-z)*turn)/23
      frameCamera(camera,1440,900,x+(a-x)*turn,(y+(b-y)*drop+1.085*depth)/(1-.45*depth),0,5)
      ear.update(camera,[])
      assert.ok(level(ear)>.46)
      if(!step){
        assert.ok(Math.abs(ear.drops[i].pan)<.001)
        peaks.push(level(ear))
      }
    }
  }
  assert.ok(peaks[0]<peaks[2] && peaks[2]<peaks[4])
})

test('listener pans with camera, attenuates distant falls, and suppresses out-of-view or resting wings',()=>{
  const ear=new ListenerView(),camera=new PerspectiveCamera()
  const fly={position:new Vector3(0,3.9,2),flying:true,wingHz:211}
  const look=(x,y,zoom)=>{
    frameCamera(camera,1440,900,x,y,0,zoom)
    ear.update(camera,[fly])
  }
  look(0,3.9,1)
  const home=level(ear),quiet=ear.buzz
  assert.ok(quiet>0 && quiet<.025 && ear.drops.every(d=>d.pan<0))
  look(0,3.9,5)
  assert.ok(ear.buzz>quiet*10 && ear.pitch===fly.wingHz)
  fly.flying=false
  look(0,3.9,5)
  assert.equal(ear.buzz,0)
  fly.flying=true
  look(-6.25,1.3,4)
  assert.ok(level(ear)>home && ear.buzz===0)
  look(-30,4,1)
  assert.ok(level(ear)<home*.4 && ear.drops.every(d=>d.pan>0))
  look(0,-3.45,2.32)
  assert.equal(ear.underwater,1)
  assert.equal(ear.buzz,0)
})
