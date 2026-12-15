import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { viewpoint } from '../src/world/view.ts'
import { placeBalloon } from '../src/dialogue.ts'

test('comic balloons point inward near edges and never stack on top of another speaker',()=>{
  const first=placeBalloon(260,90,100,55,300,false,[])
  assert.ok(first.leftward && first.right<300)
  assert.equal(placeBalloon(250,90,90,50,300,true,[first]),undefined)
  const reply=placeBalloon(138,90,90,50,300,false,[first])
  assert.ok(reply.leftward && reply.right<first.left)
  assert.equal(placeBalloon(40,30,80,50,300,false,[]),undefined)
})

test('inspection is transient, left-click only interacts, and gestures never poke',t=>{
  const fields=new Map()
  globalThis.document={querySelector(id){
    if(!fields.has(id))fields.set(id,{style:{},toggleAttribute(){},classList:{toggle(){}}})
    return fields.get(id)
  }}
  t.after(()=>{delete globalThis.document})
  const canvas={addEventListener(type,fn){this[type]=fn},setPointerCapture(){},classList:{add(){},remove(){}}}
  const ui={camera:'habitat',revision:0,paused:false,select(mode){this.camera=mode;this.revision++},
    get crab(){return ['vlad','carmilla'].indexOf(this.camera)}}
  let pokes=0,splashes=0,hit=true
  const view=viewpoint(canvas,ui,()=>new Vector3(8,1,1),{
    interact(){if(hit)pokes++;return hit},inspect:()=>hit,
  },()=>splashes++)
  view.resize(1440,900)
  view.update(1)
  const pointer=(button,delta=0,touch=false)=>{
    const down={pointerId:1,pointerType:touch?'touch':'mouse',button,clientX:720,clientY:450,timeStamp:10}
    const up={...down,clientX:720+delta,timeStamp:touch?620:80}
    canvas.onpointerdown(down)
    if(delta)canvas.onpointermove(up)
    canvas.onpointerup(up)
    view.update(1)
  }
  const home=view.snapshot()
  view.restore({...home,mode:'ambient',zoom:1.62})
  assert.equal(view.camera.zoom,1)
  ui.playing=true
  const randomView={...home,x:13,turn:4}
  view.restore(randomView)
  ui.select('aquarium')
  view.update(1)
  ui.select('habitat')
  view.update(1)
  assert.deepEqual(view.snapshot(),randomView)
  ui.playing=false
  view.restore(home)
  view.restore({...home,mode:'gus',zoom:5})
  assert.equal(ui.camera,'habitat')
  pointer(0)
  assert.equal(pokes,1)
  assert.deepEqual(view.snapshot(),home)
  pointer(2,40)
  assert.equal(ui.camera,'manual')
  assert.ok(view.snapshot().turn<0)
  const previous=view.snapshot()
  pointer(2)
  assert.equal(ui.camera,'gus')
  const zoom=z=>assert.ok(Math.abs(view.camera.zoom-z)<.001,`wanted ${z}, got ${view.camera.zoom}`)
  const magnify=()=>{fields.get('#close-up').onclick();view.update(1)}
  zoom(1)
  magnify()
  zoom(5)
  magnify()
  zoom(1)
  canvas.wheel({preventDefault(){},deltaY:-Math.log(2)*1000,clientX:175,clientY:56})
  view.update(1)
  zoom(2)
  canvas.onkeydown({key:'+'})
  view.update(1)
  zoom(2.25)
  const finger=(pointerId,clientX)=>({pointerId,clientX,clientY:450,button:0,pointerType:'touch',timeStamp:80})
  canvas.onpointerdown(finger(1,600))
  canvas.onpointerdown(finger(2,900))
  canvas.onpointermove(finger(2,1000))
  canvas.onpointerup(finger(2,1000))
  canvas.onpointermove(finger(1,601))
  canvas.onpointerup(finger(1,601))
  view.update(1)
  zoom(3)
  assert.equal(ui.camera,'gus')
  fields.get('#zoom').valueAsNumber=1.5
  fields.get('#zoom').oninput()
  view.update(1)
  zoom(1.5)
  assert.equal(ui.camera,'gus')
  assert.deepEqual(view.snapshot(),previous)
  pointer(0)
  assert.equal(pokes,2)
  assert.equal(ui.camera,'gus')
  hit=false
  pointer(2)
  assert.deepEqual(view.snapshot(),previous)
  assert.equal(ui.camera,'manual')
  zoom(1)
  assert.equal(splashes,0)
  hit=true
  pointer(0,0,true)
  assert.equal(ui.camera,'gus')
  hit='octa'
  pointer(2)
  assert.equal(ui.camera,'octa')
  assert.deepEqual(view.snapshot(),previous)
  ui.placing=true
  for(let i=0;i<8;i++){
    view.update(1,4.6)
    assert.ok(Math.abs(view.camera.zoom-1)<.001)
  }
  ui.placing=false
  view.update(1)
  zoom(1)
  hit='gandalf'
  pointer(2)
  assert.equal(ui.camera,'gandalf')
  view.update(1,5,false,2.6)
  zoom(1)
  magnify()
  view.update(1,5,false,2.6)
  zoom(2.6)
  magnify()
  assert.deepEqual(view.snapshot(),previous)
  for(hit of ['vlad','carmilla']){
    pointer(2)
    view.update(1,5,false,5,11)
    assert.equal(ui.camera,hit)
    zoom(1)
    magnify()
    view.update(2,5,false,5,11)
    zoom(11)
    magnify()
    view.update(1)
    zoom(1)
    assert.deepEqual(view.snapshot(),previous)
  }
  hit=true
  ui.dismiss()
  view.update(1)
  view.restore({...previous,zoom:2.4})
  for(const mode of ['vlad','shrimp','fly','dragonfly','octa']){
    ui.select(mode)
    view.update(1,3,false,5,10)
    zoom(2.4)
  }
  ui.placing=true
  view.update(1)
  zoom(1)
  ui.placing=false
  view.update(1)
  zoom(2.4)
  ui.dismiss()
  view.update(1)
  assert.deepEqual(view.snapshot(),{...previous,zoom:2.4})
  pointer(0,40)
  assert.equal(ui.camera,'manual')
  assert.equal(pokes,2)
  ui.paused=true
  pointer(0)
  assert.equal(pokes,2)
  assert.equal(splashes,0)
  pointer(2)
  assert.equal(ui.camera,'gus')
})

test('the shifted lens keeps a seabed lookout at the front glass in frame',t=>{
  const button={}
  const marker={style:{},toggleAttribute(name,hide){this.hidden=hide}}
  const card={classList:{toggle(name,on){card.right=on}}}
  globalThis.document={querySelector(id){return ({'#close-up':button,'#follow-marker':marker,'#inspection':card})[id]??{}}}
  t.after(()=>{delete globalThis.document})
  const canvas={addEventListener(){}}
  const ui={camera:'vlad',crab:0,revision:1,paused:true}
  const p=new Vector3(-6,-8.5,7.5)
  const view=viewpoint(canvas,ui,()=>p,{},()=>{})
  for(const [w,h] of [[1280,800],[390,844],[3440,1440]]){
    view.resize(w,h)
    view.update(1,5,false,5,11)
    assert.equal(view.camera.zoom,1)
    const wide=p.clone().project(view.camera)
    assert.ok(Math.abs(wide.x)<.9 && Math.abs(wide.y)<.85)
    assert.equal(marker.hidden,false)
    if(w<700)assert.ok(wide.y>.2,'seabed subject above the portrait card')
    button.onclick()
    view.update(2,5,false,5,11)
    const screen=p.clone().project(view.camera)
    assert.equal(marker.hidden,true)
    assert.ok(Math.abs(screen.x)<.5 && Math.abs(screen.y)<.6)
    assert.ok(screen.y>-.1)
    button.onclick()
    view.update(10)
  }
  view.resize(1280,800)
  p.set(-51,1,7)
  view.update(2)
  assert.equal(card.right,true)
  p.x=0
  view.update(2)
  assert.equal(card.right,false)
})
