import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Ray, Texture, Vector3 } from 'three'
import { randomSource } from '../src/world/habitat.ts'
import { noticed } from '../src/world/octopus.ts'
import { octopusModel } from '../src/world/octopusModel.ts'
import { den, doorstep } from '../src/world/reef.ts'
import { makeUniforms } from '../src/world/space.ts'
import { frameCamera } from '../src/world/view.ts'
import { searchFrame } from '../src/seek.ts'
import { radii } from '../src/world/armContacts.ts'
import { coves, pickSand } from '../src/world/jarHunt.ts'
import { make, shore, sight } from './residents.mjs'

test('Octa skips hidden arm work, but solves reflections, carried items and re-entry',()=>{
  const {o}=make()
  const model=octopusModel(o,makeUniforms(new Texture(),new Texture()))
  let calls=0
  const update=model.arms.update
  model.arms.update=bob=>{calls++;update(bob)}
  const far={intersectsSphere:()=>false}
  const near={intersectsSphere:s=>s.center.equals(o.position) && s.radius>=3.6}
  for(let i=0;i<15;i++){o.update(.05,false);model.update(far,far)}
  assert.equal(calls,0)
  model.update(far,near)
  assert.equal(calls,1)
  o.update(.05,false)
  model.update(near)
  assert.equal(calls,2)
  o.update(.05,false)
  o.carrying=true
  model.update(far)
  assert.equal(calls,3)
  assert.ok(model.arms.paths.every(path=>path.every(p=>Number.isFinite(p.length()))))
})

for(const site of ['pool','shelf']){
  test('a '+site+' prank reaches Gus before annoying him, then respects his cooldown',()=>{
    const {o,gus}=make()
    const bank=shore.banks.find(b=>b.point.x===-17)
    const spot=site==='pool'?[1.7,3.5,0]:[bank.point.x,bank.point.z,-1]
    gus.restore({...gus.snapshot(),site,spot},0)
    const model=octopusModel(o,makeUniforms(new Texture(),new Texture()))
    assert.ok(o.sneak())
    for(let i=0;i<600 && !o.pokes;i++){
      assert.equal(gus.crankiness,0)
      o.update(.05,false)
    }
    assert.equal(o.streak,1)
    assert.equal(o.best,1)
    assert.equal(gus.crankiness,40)
    assert.ok(gus.motion)
    assert.equal(o.reach,1)
    if(site==='shelf')assert.ok(o.position.y>0)
    model.update()
    const paths=model.arms.paths
    assert.equal(paths.length,8)
    assert.ok(paths[0].at(-1).clone().applyQuaternion(o.tilt).add(o.position).distanceTo(o.target)<.001)
    assert.ok(paths.every(path=>path.every(p=>Number.isFinite(p.length()) && p.length()<3.25)))
    assert.ok(o.snapshot().cooldown>100)
    for(let i=0;i<16;i++)o.update(.05,false)
    assert.equal(o.act,'retreat')
    assert.equal(o.reach,0)
    for(let i=0;i<700;i++)o.update(.05,false)
    assert.equal(o.pokes,1)
  })
}

test('a sustained glance spoils the prank, but a blink gives no information',()=>{
  const {o,gus,reef}=make()
  gus.restore({...gus.snapshot(),site:'pool',spot:[1.7,3.5,0]},0)
  assert.ok(o.sneak())
  while(o.act==='stalk' && o.time<15)o.update(.05,false)
  assert.equal(o.act,'poke')
  gus.yaw=Math.PI
  gus.blink=1
  assert.equal(noticed(gus,o.position,reef),false)
  gus.blink=0
  assert.ok(noticed(gus,o.position,reef))
  o.streak=3
  for(let i=0;i<23;i++)o.update(.05,false)
  assert.equal(o.spotted,1)
  assert.equal(o.streak,0)
  assert.equal(gus.crankiness,0)
  assert.equal(o.mood,'Sheepish')
})

test('a day includes real land travel, renewable meals, litter removal, play and sleep',()=>{
  const {o,stones,gus,reef}=make(3)
  let shoreTime=0,meal=false,rolled=false
  for(let i=0;i<8000;i++){
    const night=i>=6000
    gus.update(.05,1,night)
    const before=o.position.clone(),hunger=o.hunger.value
    o.update(.05,night)
    stones.update(.05)
    if(o.position.y>.1 && o.act==='shore')shoreTime+=.05
    if(o.hunger.value<hunger)meal=true
    if(stones.stones.some(s=>s.velocity.length()>0))rolled=true
    assert.ok(o.position.distanceTo(before)<.28)
  }
  assert.ok(shoreTime>1 && rolled && meal)
  assert.ok(o.meals>=1 && o.throws>=1)
  assert.ok(o.discarded.length && o.discarded.every(p=>p.distanceTo(den)>9))
  assert.ok(reef.beds.some(b=>b.regrow>0))
  assert.equal(o.act,'sleep')
  assert.ok(o.position.distanceTo(den)<.001)
  const rig=octopusModel(o,makeUniforms(new Texture(),new Texture()))
  let pigment
  rig.group.traverse(m=>{if(m.material?.uniforms?.skin)pigment=m.material.uniforms})
  assert.ok(o.camo>.95 && pigment.camo.value===0)
  const yellow=pigment.skin.value.clone()
  assert.ok(yellow.x>.9 && yellow.y>.8 && yellow.z<.3)
  for(let i=0;i<110;i++)o.update(.05,false)
  assert.notEqual(o.act,'sleep')
  assert.ok(o.position.y>den.y+1)
  rig.update()
  assert.ok(pigment.skin.value.distanceTo(yellow)>.2)
  assert.equal(pigment.camo.value,o.camo)
  const saved=o.snapshot(),copy=make().o
  copy.restore(saved,0)
  for(const key of ['fun','meals','streak','best','pokes','spotted'])assert.equal(copy[key],saved[key])
  assert.equal(copy.hunger.value,saved.hunger)
  copy.restore(saved,240)
  assert.equal(copy.hunger.value,Math.min(100,saved.hunger+6000/465))
  assert.ok(copy.reef.beds.every(b=>!b.regrow))
})

test('the dry waterfall ledge supports the mantle and stationary grips on the way up and down',()=>{
  const {o,reef}=make()
  const bank=shore.banks.find(b=>Math.abs(b.point.x+6.69)<.02)
  const trip=reef.climb(o.position,bank,1.16,.48)
  assert.ok(trip && trip.walk.length>20)
  const model=octopusModel(o,makeUniforms(new Texture(),new Texture()))
  o.position.copy(trip.path.at(-1))
  o.go('shore',[o.position.clone()],trip.walk)
  const {paths,grips}=model.arms
  const sample=new Vector3(),last=grips.map(()=>new Vector3())
  let up=0,down=0,held=0,top=0,minRock=1,minArms=1
  for(let frame=0;frame<480;frame++){
    o.update(.05,false)
    model.update()
    top=Math.max(top,o.position.y)
    assert.ok(sight.field.distance(o.position)>.41)
    for(let i=0;i<paths.length;i++){
      const grip=grips[i]
      if(grip.planted){
        sample.copy(paths[i].at(-1)).applyQuaternion(o.tilt).add(o.position)
        assert.ok(sample.distanceTo(grip.point)<.001)
        assert.ok(Math.abs(sight.field.distance(sample))<.014)
        if(sample.distanceTo(last[i])<.001 && o.velocity.length()>.3){
          held++
          if(o.position.y>0 && o.velocity.y>.3)up++
          if(o.position.y>0 && o.velocity.y<-.3)down++
        }
        last[i].copy(sample)
      }
      for(let k=5;k<paths[i].length;k++){
        const p=paths[i][k]
        sample.copy(p).applyQuaternion(o.tilt).add(o.position)
        minRock=Math.min(minRock,sight.field.distance(sample,.25)-radii[k])
        for(let j=i+1;j<paths.length;j++)for(let l=5;l<paths[j].length;l++){
          minArms=Math.min(minArms,p.distanceTo(paths[j][l])-radii[k]-radii[l])
        }
      }
    }
  }
  assert.ok(top>2.5 && o.position.y<0)
  assert.ok(held>250 && up>90 && down>90)
  assert.ok(minRock>=-.001 && minArms>=-.001)
})

test('each round uses a fresh full-width habitat view with the hiding spot in sight',()=>{
  const {reef}=make()
  const rand=randomSource(713),lens=new PerspectiveCamera(50,1,.35,115)
  for(const [width,height] of [[1280,800],[3440,1240],[390,845]]){
    let previous
    const frames=new Set()
    for(let i=0;i<8;i++){
      const {point,camera}=searchFrame(reef,width,height,previous,rand)
      assert.equal(camera.zoom,1)
      assert.equal(camera.mode,'habitat')
      frames.add(camera.x)
      frameCamera(lens,width,height,camera.x,camera.y,camera.turn*Math.PI/180)
      const screen=point.clone().project(lens)
      assert.ok(Math.abs(screen.x)<.85 && screen.y>-.78 && screen.y<-.33)
      assert.ok(!sight.blocked(lens.position,point))
      if(previous)assert.ok(point.distanceTo(previous)>=2)
      previous=point
    }
    assert.ok(frames.size>4)
  }
})

test('hide and seek has visible, escapable spots and no permanent follow or forced loss',()=>{
  const {o,reef}=make()
  const lens=new PerspectiveCamera(50,1,.35,115)
  frameCamera(lens,1440,900,0,-3.45,0,2.32)
  const choices=[]
  for(let x=-.7;x<=.7;x+=.1)for(let y=-.5;y<.5;y+=.2){
    const p=reef.hide(lens.position,new Vector3(x,y,1).unproject(lens))
    if(p && p.point.z> -6.4 && p.point.z<5.3 && p.point.y< -1.12 && p.point.y> -6.05)choices.push(p)
  }
  assert.ok(choices.length>=4)
  const saved=o.snapshot()
  for(const {point,cover} of choices){
    assert.ok(!sight.blocked(lens.position,point))
    assert.ok(reef.nav.plan(point,doorstep))
    o.hideAt(point,cover)
    o.update(.05,true)
    assert.ok(o.position.equals(point) && o.camo===1)
    assert.equal(o.speech.text,'')
    o.reveal(null)
  }
  assert.equal(o.games,0)
  o.hideAt(choices[0].point,choices[0].cover)
  o.reveal(false)
  o.hideAt(choices[1].point,choices[1].cover)
  o.reveal(true)
  assert.equal(o.games,2)
  assert.equal(o.wins,1)
  assert.ok(o.fun>saved.fun)
})

test('previewing a jar is reversible and rejects inaccessible or occupied sand',()=>{
  const {o,reef,stones}=make()
  const start=o.snapshot()
  assert.ok(o.previewJar(-.45,3.9))
  const preview=o.preview
  assert.equal(o.jar,undefined)
  assert.equal(o.previewJar(0,10),false)
  assert.equal(o.previewJar(NaN,0),false)
  assert.equal(o.previewJar(-1.36,1.82),false)
  assert.equal(o.preview,preview)
  o.update(4,false)
  assert.deepEqual(o.snapshot(),start)
  const top=preview.base.clone().setY(-5)
  const p=pickSand(new Ray(top,new Vector3(0,-1,0)),reef)
  assert.ok(p && p.distanceTo(preview.base)<.11)
  stones.stones[0].mesh.position.copy(preview.base)
  assert.equal(o.hideJar(),false)
  assert.equal(o.jar,undefined)
  o.preview=undefined
  assert.equal(o.hideJar(),false)
  assert.deepEqual(o.snapshot(),start)
})

test('only confirmed, uneaten jars survive a reload and a hint never grants the meal',()=>{
  const {o}=make(),{x,z}=coves.at(-1)
  assert.ok(o.previewJar(x,z))
  assert.equal(o.snapshot().jar,undefined)
  assert.ok(o.hideJar(false))
  for(let i=0;i<44;i++)o.update(.05,false)
  const save=o.snapshot(),copy=make().o
  assert.equal(o.stones.clearance.free(o.vessel.base,.4),false)
  assert.ok(save.jar.age>2 && !save.jar.told)
  copy.restore(save,600)
  assert.ok(copy.secret && !copy.jar && copy.reef.nav.obstacle)
  assert.deepEqual(copy.snapshot().jar,save.jar)
  assert.equal(copy.stones.clearance.free(copy.vessel.base,.4),false)
  assert.ok(copy.tellOcta())
  const search=make().o
  search.restore(copy.snapshot(),0)
  assert.ok(search.jar && !search.secret && !search.jar.eaten)
  for(let i=0;i<1800 && search.jar.time<4;i++)search.update(.05,false)
  assert.ok(search.jar.time>=4)
  const retry=make().o
  retry.restore(search.snapshot(),0)
  assert.equal(retry.meals,save.meals)
  assert.ok(retry.jar && retry.jar.base.equals(o.vessel.base))
  for(let i=0;i<1800 && !retry.jar.eaten;i++)retry.update(.05,false)
  assert.ok(retry.jar.eaten)
  assert.equal(retry.snapshot().jar,undefined)
  const final=make().o
  final.restore(retry.snapshot(),0)
  assert.ok(!final.vessel && final.meals===save.meals+1)
  const invalid=make().o
  invalid.restore({...save,jar:{...save.jar,x:59}},0)
  assert.ok(!invalid.vessel && !invalid.preview && !invalid.reef.nav.obstacle)
})

test('each hiding spot requires a search and an unobstructed view before opening',()=>{
  const {o,reef}=make()
  const start=o.position.clone()
  for(const {name,x,z} of coves){
    o.position.copy(start)
    assert.ok(o.previewJar(x,z),name)
    const base=o.preview.base.clone()
    assert.ok(o.hideJar())
    const jar=o.jar
    assert.ok(!o.preview && !jar.found)
    assert.equal(o.status,'Searching for the jar')
    const meals=o.meals
    let spotted=false
    for(let i=0;i<1000 && o.jar;i++){
      const before=o.position.clone(),yaw=o.yaw
      o.update(.05,false)
      assert.ok(before.distanceTo(o.position)<.23)
      assert.ok(jar.position.equals(base))
      if(!jar.found){
        assert.equal(jar.time,0)
        assert.equal(jar.rotation,0)
        assert.equal(o.meals,meals)
      }else if(!spotted){
        assert.ok(i>=30 && before.distanceTo(jar.lid)<=4.5)
        before.y+=.15
        assert.ok(!reef.sight.blocked(before,jar.lid))
        assert.ok((x-before.x)*Math.sin(yaw)+(z-before.z)*Math.cos(yaw)>0)
        spotted=true
      }
    }
    assert.ok(spotted,name)
    assert.equal(o.meals,meals+1)
    assert.equal(o.jar,undefined)
  }
})

test('Octa braces the jar, regrips between turns and earns a single meal at the beak',()=>{
  const {o}=make()
  o.hunger.value=75
  const model=octopusModel(o,makeUniforms(new Texture(),new Texture()))
  const world=(i,k=36)=>model.arms.paths[i][k].clone().applyQuaternion(o.tilt).add(o.position)
  assert.ok(o.previewJar(-.45,3.9) && o.hideJar())
  assert.equal(o.hideJar(),false)
  assert.equal(o.previewJar(3.4,5.7),false)
  const jar=o.jar,events=[]
  const base=jar.base.clone()
  let last,grips=0,resets=0,inside=false,side=false,foodOut=false
  for(let frame=0;frame<600 && o.jar;frame++){
    const angle=jar.rotation,at=jar.time,appetite=o.hunger.value,fun=o.fun
    o.update(0,true)
    assert.equal(jar.time,at)
    assert.equal(jar.rotation,angle)
    o.update(.05,false)
    model.update()
    if(jar.sound && last!==jar.sound){
      events.push(jar.sound.cue)
      last=jar.sound
    }
    if(!jar.eaten){
      assert.equal(o.meals,0)
      assert.ok(o.hunger.value>=appetite)
    }else if(appetite>50){
      assert.ok(foodOut && world(0).distanceTo(o.position)<.3)
      assert.ok(o.hunger.value<appetite-45 && o.fun>fun+27)
    }
    if(!o.jar || !jar.found)continue
    assert.ok(jar.base.equals(base))
    const tip=world(0)
    if(jar.status==='Twisting the lid'){
      for(const [i,sign] of [[1,-1],[7,1]]){
        const p=world(i).sub(base)
        assert.ok(Math.abs(Math.hypot(p.x,p.z)-.52)<.01)
        // Opposing sucker rows brace front and back. The tips curl
        // farther around the glass, past the contact patches.
        assert.ok(world(i,27).sub(base).z*sign>.4)
      }
      assert.ok(Math.abs(jar.lid.y-base.y-1.19-.16*jar.rotation/(2*Math.PI))<.001)
      if(jar.rotation>angle){
        assert.ok(Math.abs(tip.distanceTo(jar.lid)-.504)<.017)
        grips++
      }else if(tip.distanceTo(jar.lid)>.59)resets++
    }
    if(jar.status==='Lifting the lid'){
      assert.ok(Math.abs(jar.rotation-2*Math.PI)<1e-6)
      if(jar.lid.x-base.x>.94)side=true
    }
    if(jar.status==='Retrieving shrimp'){
      if(tip.y<base.y+.54 && tip.distanceTo(jar.food)<.01)inside=true
      if(jar.food.y>base.y+1.5){
        assert.ok(side && inside && tip.distanceTo(jar.food)<.001)
        foodOut=true
      }
    }
    for(let i=0;i<8;i++)for(let k=5;k<=36;k++){
      const p=world(i,k).sub(jar.position)
      if(p.y<.04 || p.y>.92)continue
      const d=Math.hypot(p.x,p.z)
      if(i===0 && side && d<.39-radii[k])continue
      assert.ok(d>=.51+radii[k]-.001)
    }
  }
  assert.deepEqual(events,['land','tap','turn','turn','turn','turn','pop','bite'])
  assert.ok(grips>45 && resets>8 && foodOut)
  assert.equal(o.meals,1)
  assert.equal(o.jar,undefined)
  assert.equal(o.act,'explore')
  const copy=make().o
  copy.restore(o.snapshot(),0)
  assert.equal(copy.meals,1)
  assert.equal(copy.hunger.value,o.hunger.value)
  assert.equal(copy.fun,o.fun)
  assert.ok(o.previewJar(3.4,5.7) && o.hideJar())
})

test('a jar waits for Octa to descend the waterfall or leave her den',()=>{
  for(const night of [false,true]){
    const {o,reef}=make()
    if(night){
      for(let i=0;i<800 && o.act!=='sleep';i++)o.update(.05,true)
      assert.equal(o.act,'sleep')
    }else{
      const bank=shore.banks.find(b=>Math.abs(b.point.x+6.69)<.02)
      const trip=reef.climb(o.position,bank,1.16,.48)
      o.go('shore',trip.path,trip.walk)
      for(let i=0;i<800 && o.position.y<2.5;i++)o.update(.05,false)
      assert.ok(o.position.y>2.49)
    }
    assert.ok(o.previewJar(-.45,3.9) && o.hideJar())
    const jar=o.jar
    for(let i=0;i<800 && o.jar;i++){
      const p=o.position.clone()
      o.update(.05,night)
      assert.ok(p.distanceTo(o.position)<.23)
      if(jar.time>0){
        assert.ok(jar.found)
        assert.ok(o.position.distanceTo(jar.base)<2.1)
      }
    }
    assert.equal(o.meals,1)
  }
})

test('a silent jar leaves Octa on her usual patrol until it is close enough to investigate',()=>{
  const {o,reef}=make(12),control=make(12).o
  const west=coves[0],east=coves.at(-1)
  assert.ok(west.x< -45 && east.x>45 && coves.length>=16)
  assert.ok(coves.every((c,i)=>!i || c.x>coves[i-1].x))
  assert.ok(o.previewJar(west.x,west.z) && o.hideJar(false))
  const jar=o.vessel
  assert.equal(o.previewJar(east.x,east.z),false)
  assert.equal(o.jar,undefined)
  assert.equal(o.secret,true)
  for(let i=0;i<400;i++){
    o.update(.05,false)
    control.update(.05,false)
    assert.equal(o.act,control.act)
    assert.equal(o.speech.text,control.speech.text)
    assert.ok(o.position.equals(control.position))
    assert.equal(jar.found,false)
  }
  let smelled=false,seen=false
  for(let i=0;i<5000 && o.vessel;i++){
    const before=o.position.clone()
    o.update(.05,false)
    if(!smelled && !o.secret){
      assert.ok(before.distanceTo(jar.lid)<=5.6)
      assert.ok(!reef.sight.blocked(before,jar.lid))
      smelled=true
    }
    if(!seen && jar.found){
      assert.ok(smelled && before.distanceTo(jar.lid)<=4.5)
      seen=true
    }
    if(!seen)assert.equal(jar.time,0)
  }
  assert.ok(seen && jar.eaten && !o.vessel)
  assert.equal(reef.nav.obstacle,undefined)
})

test('a secret jar can wait through the night and a later hint starts a search without revealing the lid',()=>{
  const {o}=make()
  for(let i=0;i<800 && o.act!=='sleep';i++)o.update(.05,true)
  const {x,z}=coves.at(-1)
  assert.ok(o.previewJar(x,z) && o.hideJar(false))
  const jar=o.vessel
  for(let i=0;i<200;i++)o.update(.05,true)
  assert.ok(o.secret && !jar.found && o.act==='sleep')
  assert.ok(o.tellOcta())
  assert.equal(o.tellOcta(),false)
  assert.equal(o.jar,jar)
  assert.equal(o.status,'Searching for the jar')
  assert.ok(!jar.found && !o.secret)
  const meals=o.meals
  for(let i=0;i<1200 && o.jar;i++)o.update(.05,true)
  assert.equal(o.meals,meals+1)
  assert.ok(jar.done && !o.vessel)
})
