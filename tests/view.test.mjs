import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3, Vector4 } from 'three'
import { frameCamera, viewpoint } from '../src/world/view.ts'
import { cabin, pen } from '../src/world/campus.ts'
import { desk, lectern } from '../src/world/schoolData.ts'
import { AmbientDirector } from '../src/world/ambient.ts'
import { cropCamera } from '../src/world/cutaway.ts'
import { balloonStyle, placeBalloon } from '../src/dialogue.ts'

test('a cropped follow pass aligns with the full image at any zoom, lens shift and turn',()=>{
  const source=new PerspectiveCamera(60,1,.35,115),crop=source.clone()
  for(const [w,h,zoom] of [[1440,900,1],[3440,1260,1],[1440,900,5],[412,900,2]]){
    frameCamera(source,w,h,3,-2,.21,zoom,1)
    const rect=new Vector4(32,105,275,230)
    cropCamera(source,crop,rect,w,h)
    for(const p of [new Vector3(6,0,2),new Vector3(2,-5,-1)]){
      const a=p.clone().project(source),b=p.clone().project(crop)
      assert.ok(Math.abs((a.x+1)*w-(b.x+1)*rect.z-2*rect.x)<1e-7)
      assert.ok(Math.abs((a.y+1)*h-(b.y+1)*rect.w-2*rect.y)<1e-7)
      assert.equal(a.z,b.z)
    }
  }
})

test('Ambient reaches both classrooms at habitat scale and sees through the torn hull',t=>{
  globalThis.document={querySelector:()=>({toggleAttribute(){}})}
  t.after(()=>{delete globalThis.document})
  const seats=[lectern(0),...Array.from({length:8},(_,i)=>desk(0,i))]
  for(const [w,h] of [[1280,800],[1440,900],[1920,1080],[3440,1260],[5120,1440]]){
    const ui={camera:'ambient',revision:1,crab:-1,paused:false}
    const director=new AmbientDirector({branch:{}},{lagoon:{octa:{},game:{pair:[]}}})
    const view=viewpoint({addEventListener(){}},ui,()=>{}, {},()=>{},director)
    view.resize(w,h)
    let trapSeconds=0,cabinSeconds=0
    for(let tick=0;tick<15*185;tick++){
      view.update(1/15)
      if(tick%15!==0)continue
      const {camera}=view
      assert.equal(camera.zoom,1)
      const east=pen.clone().project(camera)
      if(Math.abs(east.x)<.75 && east.y>-.5 && east.y<.9)trapSeconds++
      if(Math.abs(cabin.clone().project(camera).x)<.8 &&
          seats.every(p=>Math.abs(p.clone().project(camera).x)<.84 && p.clone().project(camera).y>-.75))cabinSeconds++
    }
    assert.ok(trapSeconds>=10,w+' missed the lobster pot')
    assert.ok(cabinSeconds>=10,w+' missed the History class')
  }
})

test('busy Ambient holds both outer banks at 1× and resumes a visit interrupted by the radio',t=>{
  globalThis.document={querySelector:()=>({toggleAttribute(){}})}
  t.after(()=>{delete globalThis.document})
  const west=new Vector3(-55.8,-3,3.4),east=new Vector3(55.8,-1.4,3.4)
  for(const [w,h] of [[390,844],[430,752],[1280,800],[3440,1260],[5120,1440]]){
    const center=new Vector3(0,1,0)
    const drain={radio:{},mouse:{},milo:{beat:'climb',position:center},ditto:{}}
    const director=new AmbientDirector({branch:{}},{lagoon:{octa:{},game:{pair:[]}}},drain)
    const ui={camera:'ambient',revision:1,crab:-1,paused:false}
    const view=viewpoint({addEventListener(){}},ui,()=>{}, {},()=>{},director)
    view.resize(w,h)
    const runs=[0,0],longest=[0,0],p=new Vector3()
    let radioAt=0
    for(let tick=1;tick<=15*170;tick++){
      view.update(1/15)
      assert.equal(view.camera.zoom,1)
      if(!radioAt && east.clone().project(view.camera).x<.82){
        radioAt=tick
        drain.radio.focus=center
      }
      if(!radioAt)continue
      if(tick-radioAt===15*20){
        assert.ok(Math.abs(view.snapshot().x)<.1,'live game takes priority')
        drain.radio.focus=undefined
      }
      if(drain.radio.focus)continue
      for(const [i,edge] of [west,east].entries()){
        p.copy(edge).project(view.camera)
        runs[i]=Math.max(Math.abs(p.x),Math.abs(p.y))<.84?runs[i]+1:0
        longest[i]=Math.max(longest[i],runs[i])
      }
    }
    assert.ok(longest.every(n=>n>=15*8),w+' did not linger at both banks: '+longest)
  }
})

test('the director watches school plans without changing them and yields to the radio',()=>{
  const point=new Vector3(8,-2,4),original=point.clone()
  const school={phase:'recess',free:true,trips:{},school:{},seen:[],fish:Array.from({length:24},()=>({position:point})),
    matchFocus:()=>undefined,recess:{destination:id=>id===14?point:undefined}}
  const d={mouse:{},milo:{},ditto:{},radio:{}}
  const director=new AmbientDirector({branch:{}},{lagoon:{octa:{},game:{pair:[]}}},d,school)
  assert.deepEqual(director.update(.05),original)
  assert.deepEqual(point,original)
  d.radio.focus=new Vector3(42,-6,3)
  assert.equal(director.update(.05),d.radio.focus)
  d.radio.focus=undefined
  school.free=false
  school.phase='lesson'
  school.rooms=[{elapsed:23},{elapsed:23},{elapsed:23}]
  school.day=1
  school.bell=[11.25,'lesson',1]
  assert.deepEqual(director.update(9),cabin)
})

test('Ambient anticipates Jinks, lets a brief reply interrupt, and watches Slink before the headcount',()=>{
  const goal=new Vector3(-9,-5,4),meeting=new Vector3(8,-3,4)
  const school={phase:'recess',free:true,trips:{liftFocus:goal},school:{},seen:[],
    fish:Array.from({length:24},()=>({position:new Vector3(0,-4,3)})),
    matchFocus:()=>undefined,recess:{destination:()=>undefined}}
  const director=new AmbientDirector({branch:{}},{lagoon:{octa:{},game:{pair:[]}}},undefined,school)
  assert.deepEqual(director.update(.4),goal)
  school.recess.destination=id=>id===11?meeting:undefined
  assert.deepEqual(director.update(2.1),meeting)
  director.reset()
  Object.assign(school,{phase:'lesson',free:false,day:1,bell:[7.5,'lesson',0],
    rooms:[{elapsed:12},{elapsed:12},{elapsed:12}],room:()=>1})
  assert.deepEqual(director.update(.1),school.fish[7].position)
})

test('a real shell review can finish before Ambient leaves for a routine repair',()=>{
  const point=new Vector3(-3,-5,4)
  let available=true
  const school={phase:'recess',free:true,trips:{},school:{},seen:[],
    fish:Array.from({length:24},()=>({position:point})),matchFocus:()=>undefined,
    recess:{destination:id=>id===11 && available?point:undefined}}
  const antenna=new Vector3(6,1,1)
  const d={mouse:{},milo:{},ditto:{beat:'repair',position:antenna},radio:{antenna}}
  const director=new AmbientDirector({branch:{}},{lagoon:{octa:{},game:{pair:[]}}},d,school)
  assert.deepEqual(director.update(.1),point)
  for(let i=0;i<105;i++)assert.deepEqual(director.update(1/15),point)
  available=false
  assert.deepEqual(director.update(2),point)
  assert.deepEqual(director.update(3),antenna)
})

test('Ambient can leave a repair for the sideline and keeps the call in frame',()=>{
  const antenna=new Vector3(10,0,0),side=new Vector3(-30,-2,6)
  const school={free:true,phase:'recess',trips:{},school:{},seen:[],fish:[],age:9,
    matchFocus:()=>undefined,recess:{destination:()=>undefined}}
  const d={mouse:{},milo:{},ditto:{beat:'repair',position:antenna},radio:{antenna}}
  const director=new AmbientDirector({branch:{}},{lagoon:{octa:{},game:{pair:[]}}},d,school)
  assert.deepEqual(director.update(.1),antenna)
  school.matchFocus=id=>id===16?side:undefined
  assert.deepEqual(director.update(1),antenna)
  assert.deepEqual(director.update(1.1),side)
  assert.equal(director.panSpeed(-36),6.6)
  assert.equal(director.panSpeed(8),3.6)
  d.radio.focus=antenna
  assert.equal(director.update(0),antenna)
  assert.equal(director.panSpeed(-36),3.6)
  d.radio.focus=undefined
  school.matchFocus=()=>undefined
  assert.deepEqual(director.update(3.5),side)
})

test('Ambient fits a nearby match beside a review without moving either goal',()=>{
  const meeting=new Vector3(-14,-6,5),sideline=new Vector3(2,-2,4)
  const school={free:true,phase:'recess',trips:{},school:{},seen:[],age:10,
    matchFocus:id=>id===16?sideline:undefined,recess:{destination:id=>id===11?meeting:undefined}}
  const director=new AmbientDirector({branch:{}},{lagoon:{octa:{},game:{pair:[]}}},undefined,school)
  const aim=director.update(.1)
  assert.ok(aim.x>meeting.x && aim.x<sideline.x)
  assert.equal(aim.y,meeting.y)
  assert.equal(meeting.x,-14)
  assert.equal(sideline.x,2)
})

test('Ambient anticipates the last poke and stays on Gus through his dive',()=>{
  const gus={position:new Vector3(6,0,1),crankiness:81}
  const deal={state:'active',rest:18}
  const octa={gus,accomplice:{deal}}
  const director=new AmbientDirector({branch:{}},{lagoon:{octa,game:{pair:[]}}})
  assert.equal(director.update(.1),undefined)
  deal.rest=8
  assert.ok(director.update(.1).equals(gus.position))
  deal.state='retreat'
  gus.position.set(12,-7,3)
  assert.ok(director.update(.1).equals(gus.position))
  octa.accomplice=undefined
  assert.ok(director.update(2).equals(gus.position))
  assert.equal(director.update(3),undefined)
})

test('Ambient eases into a prank, holds the reaction, respects pause and releases on a pan',t=>{
  globalThis.document={querySelector:()=>({toggleAttribute(){}})}
  t.after(()=>{delete globalThis.document})
  const o={act:'stalk',gus:{position:new Vector3(24,0,0)}}
  const director=new AmbientDirector({branch:{}},{lagoon:{octa:o,game:{pair:[]}}})
  const ui={camera:'ambient',revision:1,crab:-1,paused:false,select(mode){this.camera=mode;this.revision++}}
  const canvas={addEventListener(){}}
  const view=viewpoint(canvas,ui,()=>{}, {},()=>{},director)
  view.resize(1440,900)
  let x=0
  for(let i=0;i<200;i++){
    view.update(.05)
    const next=view.snapshot()
    assert.ok(Math.abs(next.x-x)<=.181)
    assert.equal(next.zoom,1)
    x=next.x
  }
  assert.ok(x>23)
  ui.paused=true
  o.act='explore'
  const still=view.snapshot()
  for(let i=0;i<200;i++)view.update(.05)
  assert.deepEqual(view.snapshot(),still)
  ui.paused=false
  for(let i=0;i<60;i++)view.update(.05)
  assert.ok(view.snapshot().x>23)
  for(let i=0;i<100;i++)view.update(.05)
  assert.ok(view.snapshot().x<20)
  canvas.onkeydown({key:'ArrowLeft'})
  view.update(.05)
  o.act='poke'
  const manual=view.snapshot()
  for(let i=0;i<100;i++)view.update(.05)
  assert.equal(manual.mode,'manual')
  assert.deepEqual(view.snapshot(),manual)
})

test('the radio, asides, exclamations and answers have distinct silhouettes',()=>{
  assert.equal(balloonStyle('LAVA!', 'startled','PA'),'static')
  assert.equal(balloonStyle('Krrz…', 'quiet','Radio'),'static')
  assert.equal(balloonStyle('Dad!', 'plain','Leto'),'burst')
  assert.equal(balloonStyle('Oh dear…', 'plain','Gandalf'),'thought')
  assert.equal(balloonStyle('Son?', 'plain','Splint'),'reply')
  assert.equal(balloonStyle('False alarm.', 'plain','Gus'),'plain')
})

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

  // A log event drops close-up, even when switching between residents.
  canvas.onkeydown({key:'+'})
  view.update(1)
  const beforeLog=view.snapshot()
  view.followEvent({kind:'family',index:3})
  view.update(1)
  assert.equal(ui.camera,'family')
  assert.equal(ui.family,3)
  zoom(1)
  magnify()
  view.followEvent('octa')
  view.update(1)
  assert.equal(ui.camera,'octa')
  assert.equal(ui.closeUp,false)
  zoom(1)
  ui.dismiss()
  view.update(1)
  assert.deepEqual(view.snapshot(),beforeLog)
  zoom(1.25)
  ui.playing=true
  view.followEvent('octa')
  assert.equal(ui.camera,'manual')
  ui.playing=false
  view.restore(previous)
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

function gestureScene(t){
  const fields=new Map()
  globalThis.document={querySelector(id){
    if(!fields.has(id))fields.set(id,{style:{},toggleAttribute(){},classList:{toggle(){}}})
    return fields.get(id)
  }}
  t.after(()=>{delete globalThis.document})
  const canvas={addEventListener(type,fn){this[type]=fn},setPointerCapture(){},classList:{add(){},remove(){},toggle(){}}}
  const ui={camera:'habitat',revision:0,crab:-1,select(mode){this.camera=mode;this.revision++}}
  const scene={hit:'octa',pokes:0}
  const view=viewpoint(canvas,ui,()=>new Vector3(0,0,0),{
    interact(){scene.pokes++;return true},
    inspect(ray,nearby){scene.distance=nearby(new Vector3(0,3.9,0));return scene.hit},
  },()=>{})
  view.resize(400,800)
  view.update(1)
  const event=(props={})=>({pointerId:1,pointerType:'mouse',button:0,timeStamp:50,
    clientX:200,clientY:400,preventDefault(){this.prevented=true},...props})
  return {view,ui,canvas,scene,event,field:id=>fields.get('#'+id)}
}

test('Control-click, trackpad context menus and right drag never poke or select twice',t=>{
  const {ui,canvas,scene,event}=gestureScene(t)
  const ctrl=event({ctrlKey:true})
  canvas.onpointerdown(ctrl)
  canvas.oncontextmenu(ctrl)
  assert.equal(ctrl.prevented,true)
  assert.equal(ui.revision,0)
  canvas.onpointerup(ctrl)
  canvas.oncontextmenu(ctrl)
  assert.equal(ui.revision,1)
  assert.equal(ui.camera,'octa')
  scene.hit='gus'
  canvas.oncontextmenu(event({timeStamp:1000}))
  assert.equal(ui.camera,'gus')
  const right=event({button:2,timeStamp:1500})
  const end=event({...right,clientX:260,timeStamp:1660})
  canvas.onpointerdown(right)
  canvas.onpointermove(end)
  canvas.onpointerup(end)
  canvas.oncontextmenu(end)
  assert.equal(ui.camera,'manual')
  assert.equal(scene.pokes,0)
})

test('a phone hold follows the initial creature before release, despite drift and finger jitter',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {ui,canvas,scene,event,field}=gestureScene(t)
  const start=event({pointerType:'touch',clientX:216})
  canvas.onpointerdown(start)
  assert.ok(Math.abs(scene.distance-16)<.001)
  assert.equal(field('hold-ring').hidden,false)
  scene.hit='gandalf'
  canvas.onpointermove({...start,clientX:222})
  t.mock.timers.tick(499)
  assert.equal(ui.camera,'habitat')
  t.mock.timers.tick(1)
  assert.equal(ui.camera,'octa')
  assert.equal(field('hold-ring').hidden,true)
  canvas.onpointermove({...start,clientX:240})
  canvas.onpointerup({...start,timeStamp:900})
  assert.equal(ui.revision,1)
  assert.equal(scene.pokes,0)
})

test('pan, lost contact and pinch cancel holds, while a short tap still interacts',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {ui,canvas,scene,event,view}=gestureScene(t)
  const first=event({pointerType:'touch',clientX:140})
  const second={...first,clientX:260,pointerId:2}
  canvas.onpointerdown(first)
  assert.equal(scene.distance,Infinity)
  canvas.onpointercancel(first)
  canvas.onpointerdown(first)
  canvas.onlostpointercapture(first)
  t.mock.timers.tick(600)
  assert.equal(ui.camera,'habitat')
  canvas.onpointerdown(first)
  canvas.onpointermove({...first,clientX:100})
  t.mock.timers.tick(600)
  canvas.onpointerup(first)
  assert.equal(ui.camera,'manual')
  const x=view.snapshot().x
  canvas.onpointerdown(first)
  canvas.onpointerdown(second)
  canvas.onpointermove({...second,clientX:380})
  t.mock.timers.tick(600)
  canvas.onpointerup(second)
  canvas.onpointermove({...first,clientX:170})
  canvas.onpointerup(first)
  view.update(1)
  assert.equal(view.snapshot().zoom,2)
  assert.ok(view.snapshot().x<x)
  assert.equal(ui.camera,'manual')
  assert.equal(scene.pokes,0)
  canvas.onpointerdown(first)
  canvas.onpointerup(first)
  assert.equal(scene.pokes,1)
})

test('Mac pinch sources keep the same focal point and zoom buttons preserve inspection',t=>{
  const {ui,canvas,view,event,field}=gestureScene(t)
  const wheel=event({clientX:310,ctrlKey:true,deltaY:-100*Math.log(2)})
  canvas.wheel(wheel)
  view.update(1)
  assert.equal(wheel.prevented,true)
  assert.equal(view.snapshot().zoom,2)
  const p=new Vector3(110*26.6/800,3.9,0)
  const anchor=()=>assert.ok(Math.abs(p.clone().project(view.camera).x-.55)<.001)
  anchor()
  canvas.gesturestart(wheel)
  canvas.gesturechange({...wheel,scale:1.2})
  canvas.wheel(wheel)
  canvas.gesturechange({...wheel,scale:1.5})
  canvas.gestureend(wheel)
  view.update(1)
  anchor()
  assert.equal(view.snapshot().zoom,3)
  canvas.oncontextmenu(event())
  view.update(1)
  for(const [key,level] of [['zoom-in','3.5×'],['zoom-out','3×'],['zoom-reset','1×']]){
    field(key).onclick()
    view.update(1)
    assert.equal(ui.camera,'octa')
    assert.equal(field('zoom-reset').textContent,level)
  }
  assert.equal(field('zoom-out').disabled,true)
  ui.dismiss()
  view.update(1)
  assert.equal(view.snapshot().zoom,3)
  canvas.onkeydown({key:'0'}) // Reserved for Pumpkin.
  assert.equal(view.snapshot().zoom,3)
  canvas.onkeydown({key:'z'})
  assert.equal(view.snapshot().zoom,1)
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
