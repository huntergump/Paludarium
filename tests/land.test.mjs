import assert from 'node:assert/strict'
import test from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { Climber, LandMap, perches } from '../src/world/land.ts'
import { habitat } from '../src/world/habitat.ts'
import { Sight } from '../src/world/sight.ts'
import { survey } from '../src/world/scramble.ts'

const layout=habitat(),map=new LandMap(layout.trails)
const agile={minRadius:.01,maxSlope:Math.PI/2}
const find=name=>perches.find(p=>p.name===name)

test('a new boulder connects at a mid-branch intersection but never across a depth gap',()=>{
  const stone={center:new Vector3(4.32,1.19,2.23),radii:new Vector3(1.6,1.28,1.48),seed:842,moss:.9}
  const scene={...layout,rocks:[stone],limbs:Object.values(layout.trails),supports:[]}
  const paths=survey(scene)
  assert.ok(paths.some(r=>r.start.trail==='cove' && r.start.at>7 && r.start.at<10))
  const connected=new LandMap(scene.trails,paths,new Sight(scene).field)
  const stop=connected.perches.at(-1)
  assert.ok(stop.trail.startsWith('slate-'))
  assert.ok(connected.plan(perches[0],stop,agile))
  assert.ok(connected.plan(stop,perches[3],agile))
  stone.center.z=-1
  assert.deepEqual(survey(scene),[])
})

test('all perch pairs are connected by real, continuous lengths of bark',()=>{
  const p=new Vector3(),q=new Vector3(),before=new Quaternion(),after=new Quaternion()
  for(const a of perches)for(const b of perches){
    const path=map.plan(a,b,agile)
    assert.ok(path,a.name+' to '+b.name)
    map.limbs.get(a.trail).frame(a.at,p,before)
    let length=0
    for(const leg of path.legs){
      const branch=map.limbs.get(leg.trail)
      branch.frame(leg.from,q,after)
      assert.ok(p.distanceTo(q)<1e-6 && before.angleTo(after)<1e-6,leg.trail)
      assert.notEqual(leg.from,leg.to)
      length+=Math.abs(leg.from-leg.to)
      branch.frame(leg.to,p,before)
    }
    assert.ok(map.point(b,q).distanceTo(p)<1e-6)
    assert.ok(Math.abs(length-path.length)<1e-6)
  }
  assert.ok(map.point(find('West bank'),p).x < -50)
  assert.ok(map.point(find('East bank'),p).x > 50)
  assert.ok(perches.filter(site=>map.point(site,p).y>16).length>=4)
})

test('different climbers independently choose a shortcut, take a detour or stay put',()=>{
  const start=find('East fork'),goal=find('East bank')
  const wider={...agile,minRadius:.152}
  const small=new Climber(map,agile,start),large=new Climber(map,wider,start)
  assert.ok(small.go(goal) && large.go(goal))
  assert.ok(small.remaining<large.remaining)
  assert.equal(map.plan(start,goal,{...wider,maxSlope:1.2}),undefined)
  assert.equal(map.plan(start,{...goal,at:900},agile),undefined)
  const next=large.ahead(5,new Vector3())
  const center=new Vector3()
  for(let i=0;i<100;i++)large.advance(.05)
  assert.equal(large.trail,'lantern')
  assert.ok(map.point(large,center).distanceTo(next)<.051)
  assert.equal(small.at,start.at)
  for(let i=0;i<100;i++)small.advance(.05)
  assert.equal(small.trail,'arches')
  small.stop()
  assert.ok(!small.moving && large.moving)
  const fork={trail:'lantern',at:0}
  assert.ok(small.go(fork))
  for(let i=0;i<100 && small.moving;i++)small.advance(.1)
  assert.equal(small.trail,fork.trail)
  assert.equal(small.at,0)
})

test('both roots meet solid banks and all limbs leave room to climb above the bark',()=>{
  const stone=new Sight({...layout,limbs:[]}),sight=new Sight(layout)
  const center=new Vector3(),q=new Quaternion(),offset=new Vector3()
  for(const root of ['westRoot','eastRoot']){
    const limb=map.limbs.get(root)
    const r=limb.frame(root==='westRoot'?limb.length:0,center)
    assert.ok(Math.abs(stone.field.distance(center))<r)
  }
  for(const [id,limb] of map.limbs){
    for(let at=0;at<limb.length;at+=.1){
      const r=limb.frame(at,center,q)
      center.add(offset.set(0,r+.44,0).applyQuaternion(q))
      assert.ok(sight.field.distance(center,.3)>.23,id+' '+at)
      for(const side of [-1,1]){
        const head=offset.set(.59*side,-.025,0).applyQuaternion(q).add(center)
        assert.ok(sight.field.distance(head,.3)>.19,id+' '+at)
      }
    }
  }
})
