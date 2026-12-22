import test from 'node:test'
import assert from 'node:assert/strict'
import { Frustum, Texture, Vector3 } from 'three'
import { layout, banks } from './residents.mjs'
import { pipe } from '../src/world/shrimp.ts'
import { FishSchool, schoolWater } from '../src/world/fish.ts'
import { fishTypes } from '../src/world/fishData.ts'
import { fishModels } from '../src/world/fishModel.ts'
import { makeUniforms } from '../src/world/space.ts'
import { snapshot } from '../src/save.ts'

const water=schoolWater(layout,banks,pipe)
const byName=(school,name)=>school.fish.find(f=>f.type.name===name)

test('offscreen fish keep simulating and reappear in the correct pose on the first visible frame',()=>{
  const school=new FishSchool(water),f=school.fish[0]
  const models=fishModels(school,makeUniforms(new Texture(),new Texture()))
  const first=models.group.children[0],lens=new Frustum()
  for(const plane of lens.planes)plane.constant=-500
  const phase=f.phase
  school.update(.1,false)
  models.update(lens)
  assert.equal(first.visible,false)
  assert.notEqual(f.phase,phase)
  assert.equal(first.material.uniforms.beat.value.x,phase)
  for(const plane of lens.planes)plane.constant=500
  models.update(lens)
  assert.equal(first.visible,true)
  assert.equal(first.material.uniforms.beat.value.x,f.phase)
  assert.ok(first.position.equals(f.position))
})

test('24 students and 4 staff have unique, correctly scaled rigs with moving fins and eyes',()=>{
  const school=new FishSchool(water)
  assert.equal(fishTypes.filter(t=>!t.adult).length,24)
  assert.equal(fishTypes.filter(t=>t.adult).length,4)
  for(const key of ['name','species','style'])assert.equal(new Set(fishTypes.map(t=>t[key])).size,28)
  const models=fishModels(school,makeUniforms(new Texture(),new Texture()))
  assert.equal(models.group.children.length,28)
  school.update(.25,false)
  models.update()
  for(const [i,mesh] of models.group.children.entries()){
    const f=school.fish[i],t=f.type
    assert.equal(mesh.name,t.name)
    assert.ok(mesh.position.equals(f.position))
    assert.ok(mesh.quaternion.equals(f.facing))
    assert.equal(mesh.material.uniforms.beat.value.x,f.phase)
    const {position,detail,normal}=mesh.geometry.attributes
    assert.ok(normal.array.every(Number.isFinite),t.name)
    assert.ok(position.array.every(Number.isFinite),t.name)
    const parts=new Set()
    let nose=-Infinity,tail=Infinity
    for(let j=0;j<position.count;j++){
      const k=detail.getX(j)
      parts.add(k)
      if(k===1)nose=Math.max(nose,position.getX(j))
      if(k===2)tail=Math.min(tail,position.getX(j))
    }
    for(const k of [1,2,3,4,7,8])assert.ok(parts.has(k),t.name)
    assert.ok(Math.abs((nose-tail)*mesh.scale.x*10-t.cm)<.001,t.name)
    assert.equal(mesh.material.transparent,t.name==='Pell')
    assert.equal(mesh.scale.x,mesh.scale.z)
  }
})

test('the school stays clear of the crab footings, roots, rocks, bed and waterline at 15 Hz',()=>{
  for(const p of [[32.38,-.776,5.76],[-30.07,-.568,4.49]]){
    assert.ok(water.obstacle(new Vector3(...p),.15))
  }
  const school=new FishSchool(water)
  const stats=school.fish.map(f=>({p:f.position.clone(),distance:0,y:0,stall:0}))
  let backwards=false,belly=false,upright=false,glide=false,burst=false
  const frames=160*15
  for(let i=0;i<frames;i++){
    school.update(1/15,false)
    for(const [j,f] of school.fish.entries()){
      const s=stats[j],step=s.p.distanceTo(f.position),name=f.type.name
      assert.equal(water.obstacle(f.position,f.radius),null,name)
      assert.ok(step<.27,name)
      assert.ok(Math.abs(f.facing.length()-1)<1e-6,name)
      s.stall=step<.0001?s.stall+1:0
      assert.ok(s.stall<15*10,name+' stopped moving')
      s.distance+=step
      s.y+=f.position.y
      s.p.copy(f.position)
      if(name==='Capers')backwards||=f.speed<-.05
      if(name==='Topsy'){
        belly||=f.roll>2.9
        upright||=f.roll<.45
      }
      if(name==='Zip'){
        glide||=f.speed>.5 && f.effort<.45
        burst||=f.speed>1.35
      }
      if(f.type.adult && f.type.style!=='inspect')assert.ok(Math.abs(f.position.x-f.type.home)<5,name)
    }
  }
  for(const [i,{distance,y}] of stats.entries()){
    const {name,zone}=school.fish[i].type
    assert.ok(distance>15,name)
    if(zone==='Surface')assert.ok(y/frames>-2,name)
    if(zone==='Bed')assert.ok(y/frames< -5,name)
    if(zone==='Midwater')assert.ok(y/frames> -5 && y/frames< -1,name)
  }
  assert.ok(backwards && belly && upright && glide && burst)
})

test('Ticker shadows a passing fly from underwater without taking it from the fly race',()=>{
  const fly={position:new Vector3(),flying:true}
  const school=new FishSchool(water,undefined,729,[fly])
  const ticker=byName(school,'Ticker')
  fly.position.copy(ticker.position).setY(.5)
  fly.position.x+=1.5
  ticker.rest=0
  school.update(1/30,false)
  const [goal]=ticker.route
  assert.equal(goal.x,fly.position.x)
  assert.equal(goal.z,fly.position.z)
  assert.ok(goal.y<0 && fly.flying)
  fly.flying=false
  ticker.route.length=0
  school.update(1/30,false)
  assert.notEqual(ticker.route[0]?.x,fly.position.x)
})

test('staff retire later, sleeping fish slow their fins, and a tap wakes a fish',()=>{
  const school=new FishSchool(water),principal=byName(school,'Principal Stillwater')
  school.update(70,true,20)
  for(const f of school.fish.filter(f=>f.type.adult))assert.equal(f.sleep,0)
  assert.ok(school.fish.filter(f=>f.sleep>.8).length>=15)
  school.update(50,true,21.5)
  assert.equal(principal.sleep,0)
  school.update(60,true,23)
  const resting=school.fish.filter(f=>f.sleep>.8)
  assert.ok(resting.length>=18)
  const f=resting[0]
  const phase=f.finPhase
  school.update(1/30,true,23)
  assert.ok((f.finPhase-phase+Math.PI*2)%(Math.PI*2)<.32)
  f.startle()
  assert.equal(f.sleep,0)
  assert.equal(f.status,'Darting away')
  school.update(5,false)
  assert.ok(school.fish.every(f=>f.sleep<.01 && f.rest<6))
})

test('old saves enrol the fish, checkpoints keep positions and facing, paused fish hold their pose',()=>{
  const schema=snapshot.shape.fish
  const school=new FishSchool(water,schema.parse(undefined))
  school.update(24,false)
  const saved=school.snapshot()
  const phase=school.fish.map(f=>f.phase)
  school.update(0,true)
  assert.deepEqual(school.snapshot(),saved)
  assert.deepEqual(school.fish.map(f=>f.phase),phase)
  const copy=new FishSchool(water,schema.parse(JSON.parse(JSON.stringify(saved))))
  assert.deepEqual(copy.snapshot(),saved)
  assert.equal(schema.safeParse(saved.slice(1)).success,false)
  saved[1][1]=1
  assert.equal(schema.safeParse(saved).success,false)
  saved[1]=[32.38,-.776,5.76,0,0]
  const moved=new FishSchool(water,saved).fish[1]
  assert.equal(water.obstacle(moved.position,moved.radius),null)
})
