import test from 'node:test'
import assert from 'node:assert/strict'
import { FramePace } from '../src/framePace.ts'

function panel(){
  const pace=new FramePace()
  let time=100
  function run(hz,seconds,mobile=true){
    let frames=0
    for(let i=0;i<hz*seconds;i++){
      if(pace.due(time,mobile))frames++
      time+=1000/hz
    }
    return frames
  }
  return {run,pace}
}

test('fast phones preserve resolution at 60 fps and desktops retain their own refresh rate',()=>{
  for(const hz of [60,90,120]){
    const {run,pace}=panel()
    assert.ok(Math.abs(run(hz,12)-720)<=1)
    assert.equal(pace.scale,1)
    assert.equal(run(hz,3,false),hz*3)
  }
})

test('sustained missed frames lower pixel cost before limiting cadence, then slowly recover',()=>{
  const {run,pace}=panel()
  run(40,1);run(60,6)
  assert.equal(pace.scale,1)
  run(40,5)
  assert.ok(pace.scale<1)
  assert.equal(pace.target,60)
  run(40,5)
  assert.equal(pace.target,30)
  assert.equal(pace.scale,.7)
  assert.ok(Math.abs(run(60,10)-300)<=1)
  run(60,55)
  assert.equal(pace.target,60)
  assert.equal(pace.scale,1)
})

test('slow displays get every available frame and changing to desktop resets pacing',()=>{
  const {run,pace}=panel()
  assert.equal(run(24,12),288)
  assert.equal(pace.target,30)
  assert.equal(run(120,2,false),240)
  assert.equal(pace.scale,1)
  assert.equal(pace.target,60)
})
