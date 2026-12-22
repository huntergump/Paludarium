import './style.css'
import { FramePace } from './framePace'
import { Frustum, Matrix4, Mesh, Scene, TextureLoader, WebGLRenderer, type Vector3 } from 'three'
import { Scenery } from './world/scenery'
import { makeUniforms } from './world/space'
import { hardscape } from './world/terrain'
import { habitat } from './world/habitat'
import { painted, printing, sunlight } from './world/ink'
import { distantSky, reflections, surface, waterfalls } from './world/water'
import { garden as foliage } from './world/plants'
import { particles } from './world/particles'
import { viewpoint, type Resident } from './world/view'
import { AmbientDirector } from './world/ambient'
import { controls } from './controls'
import { dialogue } from './dialogue'
import { guides } from './world/guides'
import { HabitatClock } from './world/clock'
import { places } from './world/places'
import { SwimSpace } from './world/swim'
import { Sight } from './world/sight'
import { pebbles } from './world/pebbles'
import { weather } from './world/weather'
import { FlightSurfaces } from './world/perches'
import { FlyPopulation } from './world/flies'
import { flyModel } from './world/flyModel'
import { Bullfrog } from './world/bullfrog'
import { Shore } from './world/shore'
import { frogModel } from './world/frogModel'
import { Octopus, colors } from './world/octopus'
import { octopusModel } from './world/octopusModel'
import { LandMap } from './world/land'
import type { Route } from './world/scramble'
import { Chameleon } from './world/chameleon'
import { chameleonModel } from './world/chameleonModel'
import { Gecko } from './world/gecko'
import { geckoModel } from './world/geckoModel'
import { geckoView } from './geckoView'
import { perchChallenge } from './perchChallenge'
import { CrabPaths, crabTerrain } from './world/crabPaths'
import { ShellGame } from './world/shellGame'
import { crabModels } from './world/crabModel'
import { shellView } from './crabView'
import { Lagoon, pipe, sidelines } from './world/shrimp'
import { pipeGeometry, shrimpModels, smallHit } from './world/shrimpModel'
import { NightGarden } from './world/nightGarden'
import { nightModel } from './world/nightModel'
import { nightView } from './nightView'
import { AirCrew } from './world/dragonfly'
import { dragonflyModels } from './world/dragonflyModel'
import { FishSchool, schoolWater } from './world/fish'
import { fishModels } from './world/fishModel'
import { Academy } from './world/academy'
import { schoolModel } from './world/schoolModel'
import { Theatre } from './world/theatre'
import { mantisModel } from './world/mantisModel'
import { mantisView } from './mantisView'
import { Derby } from './world/derby'
import { derbyModel } from './world/derbyModel'
import { fishView } from './fishView'
import { shrimpView } from './shrimpView'
import { Fashion } from './world/fashion'
import { fashionModels } from './world/fashionModel'
import { fashionView } from './fashionView'
import { arch, Drain } from './world/drain'
import { Outfall } from './world/outfall'
import { refuges } from './world/refuges'
import { drainModel } from './world/drainModel'
import { drainView } from './drainView'
import { Journal, lastFlyId } from './world/journal'
import { gatherings } from './world/gatherings'
import { journalView } from './journalView'
import { activityLog } from './activity'
import { Reef } from './world/reef'
import { hideAndSeek } from './seek'
import { jarPlacement } from './jarPlacement'
import { autosave, openHabitat } from './persistence'

declare const __HABITAT_ROUTES__:Route[]
const canvas = document.querySelector('canvas')!
const clock = new HabitatClock()
const ui = controls(clock)

// Reloads (including Clerk redirects) share the tab's visit. Keep this
// separate from the habitat save so returning players get the same welcome.
function newTabSession(){
  const key='paludarium.welcome'
  try{
    if(sessionStorage.getItem(key))return false
    sessionStorage.setItem(key,'shown')
  }catch{
    // Storage may be disabled. The habitat and guide still work.
  }
  return true
}

const arrival=document.getElementById('arrival')!
function reveal(){
  arrival.remove()
  document.querySelector('main')!.inert=false
}

async function start() {
  const renderer = new WebGLRenderer({canvas, alpha:true, powerPreference:'high-performance'})
  const loader = new TextureLoader()
  const [stone,bark,session] = await Promise.all([
    loader.loadAsync('/slate.png'), loader.loadAsync('/bark.png'), openHabitat(),
  ])
  // Give the browser time to paint Gus between expensive geometry batches.
  let slice=performance.now()
  async function yieldToPaint(){
    if(document.hidden || performance.now()-slice<42)return
    await new Promise(resolve=>setTimeout(resolve,0))
    slice=performance.now()
  }
  const uniforms = makeUniforms(stone,bark)
  if(session?.state){
    const {settings,clock:saved}=session.state
    clock.restore(saved,session.elapsed,settings.paused)
    ui.restore(settings)
    uniforms.sun.value.copy(clock.sun)
    uniforms.sky.value.copy(clock.sky)
    uniforms.rain.value=clock.rain
    uniforms.mistLevel.value=clock.mist
  }
  const layout = habitat()
  const material = painted(uniforms)
  const scene = new Scene()
  const land = new Scenery()
  const surfaces=new FlightSurfaces()
  for(let i=-80;i<80;i+=10){
    for(const build of [hardscape,foliage]){
      const geometry=build(layout,i,i+10)
      surfaces.add(geometry)
      land.grove(geometry,material)
      await yieldToPaint()
    }
  }
  const crabPaths=new CrabPaths(),banks=crabTerrain(crabPaths)
  land.add(gatherings(crabPaths,uniforms))
  for(const geometry of [...banks.sections,banks.leaves]){
    surfaces.add(geometry)
    land.add(new Mesh(geometry,material))
  }
  const outfall=new Outfall(arch(crabPaths))
  const space=new SwimSpace(layout,[...banks.roots,pipe],outfall)
  const shore=new Shore(layout,space,surfaces)
  const population=new FlyPopulation(layout,surfaces,Math.random,shore.banks,lastFlyId(session?.state?.journal?.events))
  const school=new FishSchool(schoolWater(layout,banks,pipe,outfall),session?.state?.fish,729,population.flies)
  const swimmers=fishModels(school,uniforms)
  scene.add(swimmers.group)
  await yieldToPaint()
  const insects=flyModel(population.flies,uniforms)
  const bake = sunlight(land,uniforms,renderer)
  const reflect = reflections(renderer,land,uniforms)
  const spray = particles(uniforms,outfall.lip)
  const water = surface(uniforms)
  const lens=new Frustum()
  const elbow=pipeGeometry()
  const sight=new Sight(layout,[...banks.sections,elbow])
  const paths=guides(sight,space,places(layout))
  ui.seekCover=paths.hide
  const stones=pebbles(space,sight,material)
  if(session?.state)stones.restore(session.state.stones)
  const rings=uniforms.ripples.value
  let ripple=0, small=0
  const gus=new Bullfrog(population,shore,(p,power,entry)=>{
    if(entry)ui.mix.splash(p,false)
    rings[ripple++%5].set(p.x,p.z,clock.seconds,power)
    if(power>.1 && ui.bubbles)spray.emit(p)
  })
  if(session?.state?.gus)gus.restore(session.state.gus,ui.paused?0:session.elapsed)
  const frog=frogModel(gus,uniforms)
  const octa=new Octopus(new Reef(layout,shore,sight),gus,stones,p=>{
    if(p.y<-.4){if(ui.bubbles)spray.emit(p)}
    else rings[ripple++%5].set(p.x,p.z,clock.seconds,.085)
  })
  if(session?.state?.octa)octa.restore(session.state.octa,ui.paused?0:session.elapsed)
  const octopus=octopusModel(octa,uniforms)
  await yieldToPaint()
  const landMap=new LandMap(layout.trails,__HABITAT_ROUTES__,sight.field)
  if(session?.state?.gandalf?.trail?.startsWith('drift-'))refuges(crabPaths,landMap)
  const gandalf=new Chameleon(landMap,population,gus,octa)
  if(session?.state?.gandalf)gandalf.restore(session.state.gandalf,ui.paused?0:session.elapsed)
  const chameleon=chameleonModel(gandalf,uniforms)
  const challenge=perchChallenge(gandalf,ui)
  const heist=new ShellGame(crabPaths,sight,(p,jump)=>{
    if(jump)ui.mix.splash(p,true)
    rings[5+small++%3].set(p.x,p.z,clock.seconds,.09)
  })
  if(session?.state?.crabs)heist.restore(session.state.crabs)
  const lagoon=new Lagoon(space,sight,heist,octa)
  if(session?.state?.shrimp)lagoon.restore(session.state.shrimp,session.state.gus?.site==='mud')
  const air=new AirCrew(heist,sight,population)
  const crabs=crabModels(heist,uniforms),watch=shellView(heist,ui,lagoon,air)
  if(session?.state?.dragonflies)air.restore(session.state.dragonflies)
  const fashion=new Fashion(lagoon,gandalf,sight,clock.day)
  fashion.air=air
  const savedDay=session?.state?.clock.day??clock.day
  if(session?.state?.fashion)fashion.restore(session.state.fashion,savedDay)
  const garden=new NightGarden(fashion,gandalf,sight,clock.day)
  fashion.garden=garden
  if(session?.state?.garden)garden.restore(session.state.garden)
  await yieldToPaint()
  const nocturnal=nightModel(garden,uniforms)
  const nightWatch=nightView(garden,ui)
  land.add(nocturnal.beds)
  scene.add(nocturnal.group)
  const journal=new Journal(fashion,gandalf,savedDay,session?.state?.journal)
  const academy=new Academy(school,journal,sight,fashion.seed,session?.state?.school,fashion)
  if(!session?.state?.fish)academy.enrol(clock.day,clock.hour)
  academy.trips.splash=p=>{
    ui.mix.splash(p,true)
    rings[5+small++%3].set(p.x,p.z,clock.seconds,.075)
  }
  const lessons=schoolModel(academy,uniforms)
  scene.add(lessons.group)
  const family=new Drain(fashion,gandalf,journal,savedDay)
  family.school=school
  const derby=new Derby(family,academy,clock.day,session?.state?.derby,clock.hour)
  const stage=new Theatre(family,sight,clock.day,session?.state?.theatre)
  const actors=mantisModel(stage,uniforms)
  const play=mantisView(stage,ui)
  scene.add(actors.group)
  const track=derbyModel(derby,uniforms)
  scene.add(track.group)
  const pupils=fishView(academy,ui,derby)
  const swimmersById=[...school.fish,...derby.racers]
  if(session?.state?.drain)family.restore(session.state.drain)
  const pixel=new Gecko(family,sight,clock.day+clock.hour/24,session?.state?.pixel)
  pixel.splash=p=>{
    ui.mix.splash(p,true)
    rings[5+small++%3].set(p.x,p.z,clock.seconds,.075)
    if(p.y<-.2 && ui.bubbles)spray.emit(p)
  }
  const escapist=geckoModel(pixel,uniforms)
  scene.add(escapist.group)
  const {radio}=family
  family.sound=(cue,p)=>cue==='splash'?ui.mix.splash(p,true):ui.mix.radio(cue,radio.pending)
  const brood=drainModel(family,uniforms,material)
  land.add(brood.props)
  scene.add(brood.group)
  const crew=drainView(family,ui)
  const standings=journalView(journal,fashion,gandalf,derby)
  ui.showToday=standings.showToday
  const wardrobe=fashionModels(fashion,uniforms)
  const style=fashionView(fashion,ui)
  const shoal=shrimpModels(lagoon,uniforms)
  const wings=dragonflyModels(air,uniforms)
  const little=shrimpView(lagoon,population.flies,ui,air)
  const comment=sidelines(heist,sight,gus,gandalf)
  shoal.group.add(new Mesh(elbow,shoal.material))
  scene.add(wings.group,shoal.group,wardrobe.group)
  land.add(frog.group,octopus.group,chameleon.group,crabs.group)
  const lines=dialogue(sight)
  lines.add('Pixel',pixel.speech,p=>p.copy(pixel.position).setY(pixel.position.y+.23*pixel.scale),()=>ui.camera==='pixel')
  for(const r of derby.racers)lines.add(r.name,r.speech,p=>p.copy(r.position).setY(r.position.y+.59),
    ()=>ui.camera==='fish' && ui.fish===school.fish.length+r.id)
  for(const f of school.fish)lines.add(f.type.name,f.speech,p=>p.copy(f.position).setY(f.position.y+f.type.length*.38),
    ()=>ui.camera==='fish' && ui.fish===f.type.index)
  for(const a of family.crew)lines.add(a.name,a.speech,p=>p.copy(a.position).setY(a.position.y+.44),
    ()=>ui.camera==='family' && ui.family===a.index)
  for(const s of radio.speakers)lines.add('PA',s.speech,p=>p.copy(s.position).setY(s.position.y+.23))
  lines.add('Radio',radio.transmission,p=>p.copy(radio.antenna).setY(radio.antenna.y+1))
  for(const a of stage.pair)lines.add(a.name,a.speech,p=>p.copy(a.eye).setY(a.eye.y+.17),()=>ui.camera===a.key)
  lines.add('Pumpkin',garden.pumpkin.speech,p=>p.copy(garden.pumpkin.position).setY(garden.pumpkin.position.y+.22),()=>ui.camera==='pumpkin')
  garden.crickets.forEach(c=>lines.add(()=>c.name,c.speech,p=>p.copy(c.position).setY(c.position.y+.16),
    ()=>ui.camera==='cricket' && ui.cricket===c.index))
  lines.add('Grandpa Gus',gus.speech,frog.speechAnchor)
  lines.add('Octa',octa.speech,octopus.speechAnchor)
  lines.add('Gandalf',gandalf.speech,chameleon.speechAnchor)
  heist.pair.forEach((c,i)=>lines.add(c.name,c.speech,crabs.models[i].anchor,()=>ui.crab===i))
  lagoon.shrimp.forEach(s=>lines.add(()=>s.name,s.speech,p=>p.copy(s.position).setY(s.position.y+.13),
    ()=>ui.camera==='shrimp' && ui.shrimp===s.index))
  air.members.forEach(d=>lines.add(()=>d.name,d.speech,p=>p.copy(d.position).setY(d.position.y+.17),
    ()=>ui.camera==='dragonfly' && ui.dragonfly===d.index))
  fashion.hermits.forEach((h,i)=>lines.add(h.name,h.speech,p=>p.copy(h.position).setY(h.position.y+.52),
    ()=>ui.camera==='hermit' && ui.hermit===i))
  for(const fly of population.flies)lines.add('Fly',fly.speech,p=>p.copy(fly.position))
  // Include moving residents in reflections, but never bake them into the static sun map.
  function sunlightChanged(force=false){
    frog.group.visible=octopus.group.visible=chameleon.group.visible=crabs.group.visible=false
    bake(force)
    frog.group.visible=octopus.group.visible=chameleon.group.visible=crabs.group.visible=true
  }
  const climate=weather(layout,uniforms,material,space,p=>{
    rings[5+small++%3].set(p.x,p.z,clock.seconds,.048)
  })
  scene.add(land,distantSky(uniforms),water,...waterfalls(uniforms),spray.group,paths.group,
    stones.group,climate.group,insects.group)
  const view = viewpoint(canvas,ui,i=>i===13?pixel.focus:i===12?play.focus:i===11?pupils.focus:i===10?crew.focus:i===9?nightWatch.focus:i===8?style.focus:i===7?little.focus:i>=5?watch.focus:i===4?challenge.focus:i===3?octa.focus:i===2?gus.position:paths.position(i),{
    pick(ray){return !ui.playing && (this.inspect(ray) || stones.pick(ray))},
    inspect(ray,nearby){
      if(ui.playing)return false
      const hit=frog.hit(ray),other=octopus.hit(ray),climber=chameleon.hit(ray)
      let closest=Math.min(hit?.distance??Infinity,other?.distance??Infinity,climber?.distance??Infinity)
      // Exact hits always win. Only inspection offers a second chance for
      // tiny residents, measured in screen pixels and still respecting cover.
      let fallback:Resident|false=false,best=Infinity
      function consider(p:Vector3,who:Resident){
        if(!nearby || closest<Infinity)return
        const distance=nearby(p)
        if(distance<best && !sight.blocked(ray.ray.origin,p)){
          best=distance
          fallback=who
        }
      }
      if(nearby){
        consider(gus.position,'gus')
        consider(octa.position,'octa')
        consider(gandalf.position,'gandalf')
        consider(garden.pumpkin.position,'pumpkin')
        if(pixel.state!=='away')consider(pixel.position,'pixel')
      }
      let crab:'vlad'|'carmilla'|undefined
      crabs.models.forEach((model,i)=>{
        if(nearby)consider(heist.pair[i].position,i?'carmilla':'vlad')
        const contact=model.hit(ray)
        if(contact && contact.distance<closest && (ui.crab===i || !sight.blocked(ray.ray.origin,contact.point))){
          closest=contact.distance
          crab=i?'carmilla':'vlad'
        }
      })
      let tiny:{kind:'fish'|'family'|'fly'|'cricket'|'dragonfly'|'shrimp'|'hermit'|'snail',index:number}|undefined
      for(const r of derby.racers){
        const contact=smallHit(ray,r.position,.49),index=school.fish.length+r.id
        if(nearby)consider(r.position,{kind:'fish',index})
        if(contact && contact.distance<closest && ((ui.camera==='fish' && ui.fish===index) ||
            !sight.blocked(ray.ray.origin,contact.point))){
          closest=contact.distance
          tiny={kind:'fish',index}
        }
      }
      for(const f of school.fish){
        if(nearby)consider(f.position,{kind:'fish',index:f.type.index})
        const contact=smallHit(ray,f.position,Math.max(.115,f.type.length*.41))
        if(contact && contact.distance<closest && ((ui.camera==='fish' && ui.fish===f.type.index) ||
          !sight.blocked(ray.ray.origin,contact.point))){
          closest=contact.distance
          tiny={kind:'fish',index:f.type.index}
        }
      }
      for(const a of family.crew){
        if(nearby)consider(a.position,{kind:'family',index:a.index})
        const contact=smallHit(ray,a.position,.44)
        if(contact && contact.distance<closest && ((ui.camera==='family' && ui.family===a.index) ||
          !sight.blocked(ray.ray.origin,contact.point))){
          closest=contact.distance
          tiny={kind:'family',index:a.index}
        }
      }
      for(const kind of ['hermit','snail'] as const){
        const group=kind==='hermit'?fashion.hermits:fashion.snails
        for(const [index,r] of group.entries()){
          if(!r.shell)continue
          const centre=r.position.clone().setY(r.position.y+.2)
          if(nearby)consider(centre,{kind,index})
          const contact=smallHit(ray,centre,kind==='hermit'?.32:.25)
          if(contact && contact.distance<closest && ((ui.camera===kind && ui[kind]===index) ||
            !sight.blocked(ray.ray.origin,contact.point))){
            closest=contact.distance
            tiny={kind,index}
          }
        }
      }
      for(const kind of ['shrimp','fly','dragonfly','cricket'] as const){
        const group=kind==='cricket'?garden.crickets:kind==='shrimp'?lagoon.shrimp:kind==='dragonfly'?air.members:population.flies
        for(const [index,r] of group.entries()){
          if(!r.alive || ('carried' in r && r.carried))continue
          if(nearby)consider(r.position,{kind,index})
          const contact=smallHit(ray,r.position,kind==='fly'?.067:.184)
          if(contact && contact.distance<closest && !sight.blocked(ray.ray.origin,contact.point)){
            closest=contact.distance
            tiny={kind,index}
          }
        }
      }
      let actor:'dahlia'|'marlowe'|undefined
      for(const a of stage.pair){
        const centre=a.position.clone().lerp(a.eye,.51)
        if(nearby)consider(centre,a.key)
        const hit=smallHit(ray,centre,a.id?.29:.39)
        if(hit && hit.distance<closest && (ui.camera===a.key || !sight.blocked(ray.ray.origin,hit.point))){
          actor=a.key
          closest=hit.distance
        }
      }
      const gecko=pixel.state!=='away' && smallHit(ray,pixel.position,.35*pixel.scale)
      if(gecko && gecko.distance<closest && (pixel.stuck || !sight.blocked(ray.ray.origin,gecko.point)))return 'pixel'
      const pumpkin=smallHit(ray,garden.pumpkin.position,.445)
      if(pumpkin && pumpkin.distance<closest && (ui.camera==='pumpkin' || !sight.blocked(ray.ray.origin,pumpkin.point)))return 'pumpkin'
      if(actor)return actor
      if(tiny)return tiny
      if(crab)return crab
      if(climber && (!hit || climber.distance<hit.distance) && (!other || climber.distance<other.distance)
          && (ui.camera==='gandalf' || !sight.blocked(ray.ray.origin,climber.point)))return 'gandalf'
      if(other && (!hit || other.distance<hit.distance) && !sight.blocked(ray.ray.origin,other.point))return 'octa'
      return (!!hit && !sight.blocked(ray.ray.origin,hit.point)) || fallback
    },
    interact(ray){
      if(ui.placing){placement.move(ray.ray);return true}
      if(ui.playing){
        const hit=octopus.hit(ray)
        seek.tryFind(ray,!!hit && !sight.blocked(ray.ray.origin,hit.point))
        return true
      }
      if(radio.holding)return true
      const who=this.inspect(ray)
      if(!who){
        const moved=stones.interact(ray)
        if(moved)edited?.()
        return moved
      }
      if(typeof who==='object'){
        if(who.kind==='fish'){
          const horse=derby.racers[who.index-school.fish.length]
          if(horse){derby.tap(horse);edited?.()}
          else school.fish[who.index].startle()
        }else if(who.kind==='family'){
          crew.tap(who.index)
          edited?.()
        }else if(who.kind==='hermit'){
          const h=fashion.hermits[who.index]
          if(!h.speech.text && !h.fitting){h.flourish=h.wait=2;h.speech.say('My good side.',{important:true})}
        }else if(who.kind==='cricket'){
          garden.crickets[who.index].tap()
        }else if(who.kind==='dragonfly'){
          const d=air.members[who.index]
          d.say(d.pilot?(d.passenger?'Precious cargo!':['Have you seen Skiff?', 'Seat’s taken.', 'No jobs. I promised Skiff.']):'By appointment only.',true)
        }else if(who.kind==='snail'){
          const s=fashion.snails[who.index]
          s.retreat=1
          s.wait=2
        }
        return true
      }
      edited?.()
      if(who==='vlad' || who==='carmilla')heist.pair[who==='vlad'?0:1].salute()
      else if(who==='dahlia'||who==='marlowe')stage.tap(who==='dahlia'?stage.orchid:stage.ghost)
      else if(who==='pumpkin')garden.pumpkin.tap()
      else if(who==='pixel')pixel.speech.say(['You know too much.','I can see you too.','Who sent you?'],{important:true})
      else if(who==='gandalf')gandalf.tap()
      else if(who==='octa')octa.waveBack()
      else gus.disturb('tap')
      return true
    },
  },p => {
    if (ui.paused) return
    if (p.y<0 && ui.bubbles) spray.emit(p)
    const delay = p.y<0 && ui.bubbles ? -p.y*.39 : 0
    rings[ripple++ % 5].set(p.x,p.z,clock.seconds+delay,.132)
  },new AmbientDirector(gandalf,fashion,family,academy))
  journal.connect(family,clock)
  activityLog(family,ui,view.followEvent)
  const pane=geckoView(pixel,view.camera,ui)
  const seek=hideAndSeek(octa,ui,view)
  const placement=jarPlacement(octa,ui,view.camera,canvas)
  const art=printing(renderer,view.camera,uniforms,land)

  const mobile=matchMedia('(max-width:740px), (pointer:coarse) and (max-width:1100px)')
  const pace=new FramePace()
  let dirty = true, width = 0, height = 0, ratio = 0
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    // The pixel budget limits GPU work only. Layout, projection and input
    // always use the entire visible canvas, including across monitor changes.
    const density=Math.min(Math.max(1.35,devicePixelRatio),2)
    const dpr=Math.min(Math.max(1,density*pace.scale),Math.sqrt(4000000/(w*h)))
    if (width===w && height===h && ratio===dpr) return
    width=w
    height=h
    ratio=dpr
    renderer.setDrawingBufferSize(w,h,dpr)
    view.resize(w,h)
    art.resize(canvas.width,canvas.height)
    dirty = true
  }
  size()
  const welcome=newTabSession()
  if(welcome || !session?.state)ui.select('ambient')
  else view.restore(session.state.camera)
  const edited=session && autosave(session,()=>({
    format:1,settings:ui.snapshot(),clock:clock.snapshot(),stones:stones.snapshot(),camera:seek.snapshot(),
    gus:gus.snapshot(),octa:octa.snapshot(),gandalf:gandalf.snapshot(),crabs:heist.snapshot(),shrimp:lagoon.snapshot(),
    dragonflies:air.snapshot(),fashion:fashion.snapshot(),garden:garden.snapshot(),pixel:pixel.snapshot(),
    journal:journal.snapshot(),drain:family.snapshot(),derby:derby.snapshot(),theatre:stage.snapshot(),fish:school.snapshot(),school:academy.snapshot(),
  }))
  new ResizeObserver(size).observe(canvas)
  window.addEventListener('resize',size)
  canvas.addEventListener('webglcontextrestored',()=>{ratio=0; sunlightChanged(true); size()})
  let last = performance.now()
  const lastView = new Matrix4()
  const projection = new Matrix4()
  let lastBubbles = ui.bubbles
  let lastQuiet=ui.quietTalk
  function frame(now:number){
    const realTime=Math.max(0,(now-last)*.001)
    const dt = Math.min(realTime,.075)
    last = now
    const elapsed=ui.paused?0:dt
    clock.update(elapsed)
    journal.newDay(clock.day)
    ui.readClock()
    seek.update(document.hidden?0:Math.min(realTime,.5))
    uniforms.time.value=clock.seconds
    const markersChanged=paths.update(ui.paths,elapsed,clock.isNight)
    // Radio games take control of the same walkers and dragonflies.
    derby.update(elapsed,clock.day,clock.hour,clock.mode==='local')
    academy.trips.broadcast=radio.busy
    academy.update(elapsed,clock.day,clock.hour)
    family.update(elapsed,clock.day,clock.hour)
    ui.broadcast=radio.busy
    if(!radio.holding){
      heist.update(elapsed)
      lagoon.update(elapsed)
      air.update(elapsed)
      garden.update(elapsed,clock.day,clock.hour)
      fashion.update(elapsed,clock.day)
    }
    const crewZoom=crew.update()
    const smallZoom=little.update(width/height)
    const close=play.update()??pupils.update(width/height)??style.update(width/height)??crewZoom??nightWatch.update()??smallZoom??watch.update(width/height)
    const zoom = view.update(dt,octa.inspectionZoom(width/height),octa.jar?.found,challenge.frame(width,height),close)
    pane(elapsed,clock.day,clock.hour,width,height)
    if(ui.placing)placement.update()
    uniforms.pixels.value = canvas.height*zoom
    const from = uniforms.sky.value
    const to = clock.sky
    let changing = !from.equals(to)
    if (changing) {
      from.lerp(to,1-Math.exp(-dt*3.3))
      if (Math.abs(from.x-to.x)+Math.abs(from.y-to.y)+
          Math.abs(from.z-to.z)+Math.abs(from.w-to.w)<.0005)from.copy(to)
    }
    const sun=uniforms.sun.value
    if(!sun.equals(clock.sun)){
      sun.lerp(clock.sun,1-Math.exp(-dt*2.7)).normalize()
      if(sun.distanceToSquared(clock.sun)<1e-7)sun.copy(clock.sun)
      sunlightChanged()
      changing=true
    }
    for(const [setting,target] of [[uniforms.rain,clock.rain],[uniforms.mistLevel,clock.mist]] as const){
      if(setting.value===target)continue
      setting.value+=(target-setting.value)*(1-Math.exp(-dt*1.95))
      if(Math.abs(setting.value-target)<.001)setting.value=target
      changing=true
    }
    // Pausing should idle the GPU but still allow deliberate camera and light changes.
    projection.multiplyMatrices(view.camera.projectionMatrix,view.camera.matrixWorldInverse)
    const still = projection.elements.every((n,i)=>Math.abs(lastView.elements[i]-n)<1e-6)
    if (ui.paused && !dirty && !changing && lastBubbles===ui.bubbles && lastQuiet===ui.quietTalk && !markersChanged && still) return
    lastQuiet=ui.quietTalk
    dirty = false
    lastView.copy(projection)
    lastBubbles = ui.bubbles
    stones.update(elapsed)
    climate.update(clock.seconds)
    if(!radio.holding){
      population.update(elapsed,uniforms.rain.value,clock.isNight)
      gandalf.newDay(clock.day)
      gus.update(elapsed,clock.day,clock.isNight || clock.phase==='dusk')
      octa.update(elapsed,clock.phase==='night'||clock.phase==='dusk')
      gandalf.update(elapsed,clock.day,clock.isNight)
      comment(elapsed)
    }
    stage.update(elapsed,clock.day,clock.hour)
    journal.observe(clock.minutes)
    standings()
    lens.setFromProjectionMatrix(projection)
    swimmers.update(lens)
    actors.update(elapsed,view.camera,canvas)
    escapist.update()
    track.update()
    lessons.update()
    brood.update(lens)
    shoal.update(lens)
    wings.update(lens)
    nocturnal.update(lens)
    crabs.update(radio.holding?0:elapsed)
    const g=gandalf.position
    uniforms.climber.value.set(g.x,g.y,g.z,0)
    water.visible=lens.intersectsBox(water.geometry.boundingBox!)
    const reflection=water.visible?reflect.prepare(view.camera):undefined
    frog.update()
    octopus.update(lens,reflection)
    wardrobe.update(octopus.tip,lens)
    chameleon.update()
    challenge.update(view.camera,width,height)
    lines.update(view.camera,width,height,ui.quietTalk)
    if(ui.camera==='gus'){
      ui.readGus(gus.status,gus.today)
      ui.readMeters(gus.hunger.value,'Crankiness',gus.crankiness)
    }else if(ui.camera==='octa'){
      ui.readOcta(octa.status,octa.mood,colors[octa.mood],octa.streak,octa.best,!!octa.jar,octa.carrying,octa.secret)
      ui.readMeters(octa.hunger.value,'Fun',octa.fun)
    }
    insects.update(clock.seconds,lens)
    ui.mix(view.camera,clock.daylight,uniforms.rain.value,population.flies,gus,octa.jar,garden.crickets)
    spray.update(uniforms.time.value,lastBubbles,derby)
    if(water.visible)reflect.render()
    land.clip(projection)
    art.print(scene,ui.camera==='gandalf' && gandalf.branch.onTraverse && !gandalf.visitor,
      ui.camera==='pixel' && !ui.onGlass?pixel.position:ui.camera==='fish'?swimmersById[ui.fish].position:ui.camera==='family'?crew.focus:ui.onStage?play.focus:ui.onWatch?nightWatch.focus:ui.crab>=0?watch.focus:ui.onFoot?style.subject:ui.camera==='shrimp'||ui.camera==='dragonfly'||ui.camera==='fly'?little.focus:undefined,ui.onFoot,
      ui.camera==='fish'?swimmersById[ui.fish].radius:undefined)
  }

  // Render once inside the startup error boundary, even for a paused save.
  // A modal lives in the browser's top layer, so wait to open the guide.
  frame(last)
  document.addEventListener('visibilitychange',()=>{
    pace.reset()
    last=performance.now()
  })
  renderer.setAnimationLoop(now=>{
    if(document.hidden)return
    const scale=pace.scale
    if(!pace.due(now,mobile.matches))return
    if(scale!==pace.scale)size()
    // 'last' advances only on accepted frames. All residents, including
    // those out of view, still get the elapsed habitat time.
    frame(now)
  })
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    await arrival.animate([{opacity:1},{opacity:0}],{duration:300,easing:'ease-out',fill:'forwards'}).finished
  }
  reveal()
  if(welcome)ui.showGuide()
}

start().catch(error => {
  console.error(error)
  reveal()
  const notice = document.querySelector<HTMLElement>('#notice')!
  notice.textContent = 'The live scene could not start. Check that WebGL 2 is enabled and reload.'
  notice.hidden = false
})
