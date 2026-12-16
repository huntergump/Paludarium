import type { PerspectiveCamera, Vector3, Vector4 } from 'three'
import { ListenerView, type FlyingSource } from './world/acoustics.ts'
import type { Cricket } from './world/nightGarden'
import type { Bullfrog } from './world/bullfrog.ts'
import type { FoodJar, JarCue } from './world/foodJar.ts'

// Start and end frequencies, decay, peak gain and number of pulses.
const jarNotes:Record<JarCue,number[]>={
  land:[126,59,.19,.052,1],
  tap:[600,533,.13,.023,1], turn:[362,291,.071,.014,3],
  pop:[218,628,.145,.059,1], bite:[303,132,.092,.026,2],
}

const phrases={
  bird:{base:1280,range:1030,peak:.005,bend:1.17,end:.86,length:()=>.09+Math.random()*.093,pitch:()=>.87+.25*Math.random()},
  cricket:{base:3100,range:930,peak:.0023,bend:1.03,end:.98,length:()=>.028+Math.random()*.012,pitch:()=>1},
  bubbles:{base:185,range:120,peak:.021,bend:1.34,end:1.7,length:()=>.085,pitch:()=>.82+Math.random()*.7},
}

// Local stereo water ambience. A broad, soft wash sits behind the more
// directional splash of drops hitting the pool at the left bank.
function waterfall(context: BaseAudioContext) {
  const rate = 24000
  const buffer = context.createBuffer(2, 19*rate, rate)
  for (let channel=0;channel<2;channel++) {
    const data = buffer.getChannelData(channel)
    let deep = 0, spray = 0, bass = 0
    for (let i = 0;i<data.length;i++) {
      const white = Math.random()*2-1
      deep += .035*(white-deep)
      bass += .012*(deep-bass)
      spray += .32*(white-spray)
      data[i] = (deep-bass)*.32 + (spray-deep)*.047
    }
    for (let t=0; t<buffer.duration; t+=.003+Math.random()*.032) {
      const start = Math.floor(t*rate)
      const pitch = 360 + 1650*Math.random()**2
      const volume = (.004+.046*Math.random()**6)*(channel===0?1:.75)
      const decay = 60+Math.random()*92
      for (let i=0;i<rate*.09;i++) {
        const s = i/rate
        const envelope = Math.min(1,s*900)*Math.exp(-s*decay)
        data[(i+start)%data.length] += volume*envelope*Math.sin(pitch*2*Math.PI*s*(1+2.9*s))
      }
    }
  }
  return buffer
}

// Independent stereo noise beds. Filtered gusts sit below the higher,
// grainier patter on the canopy. Playback speeds drift independently.
function texture(context:BaseAudioContext,seconds:number,rain:boolean){
  const rate=24000
  const buffer=context.createBuffer(2,seconds*rate,rate)
  for(let c=0;c<2;c++){
    const samples=buffer.getChannelData(c)
    let low=0,mid=0,drop=0
    for(let i=0;i<samples.length;i++){
      const noise=Math.random()*2-1
      low+=.012*(noise-low)
      mid+=(rain?.64:.069)*(noise-mid)
      if(rain && Math.random()<.006)drop=Math.random()**3
      drop*=.974
      samples[i]=(mid-low)*(rain?.058+drop*.29:.069)
    }
  }
  return buffer
}

export function soundscape(ctx:BaseAudioContext){
  const master=ctx.createGain()
  master.gain.value=0
  master.connect(ctx.destination)
  const filter=ctx.createBiquadFilter()
  filter.type='lowpass'
  filter.frequency.value=16000
  filter.Q.value=-3
  filter.connect(master)
  const wildlife=ctx.createGain(),falls=ctx.createGain()
  wildlife.connect(filter)
  falls.connect(filter)
  function levels(waterfall:number,animals:number){
    falls.gain.setTargetAtTime(waterfall,ctx.currentTime,.035)
    wildlife.gain.setTargetAtTime(animals,ctx.currentTime,.035)
  }
  const ear=new ListenerView()
  function channel(destination:AudioNode=filter){
    const volume=ctx.createGain(),stereo=ctx.createStereoPanner()
    volume.gain.value=0
    volume.connect(stereo).connect(destination)
    return {volume,pan:stereo.pan}
  }
  function loop(buffer:AudioBuffer,offset=0,destination:AudioNode=filter){
    const bus=channel(destination)
    const source=ctx.createBufferSource()
    source.buffer=buffer
    source.loop=true
    source.connect(bus.volume)
    source.start(0,offset)
    return {...bus,speed:source.playbackRate}
  }
  // Share one buffer, with staggered offsets so each drop has its own spray.
  const water=waterfall(ctx)
  const submerged=loop(water,8.6,falls)
  const waterfallGain=10**(-7/20) // -7 dB across all five overlapping sources.
  const drops=ear.drops.map((drop,i)=>({
    drop, ...loop(water,i*water.duration/ear.drops.length,falls),
  }))
  const forest=loop(texture(ctx,13,false))
  // Short swishes from a single reusable buffer. The gust moves across
  // the canopy, with individual leaves following a little behind it.
  const leaves=ctx.createBuffer(1,24000,24000)
  const rustle=leaves.getChannelData(0)
  let branch=0,leaf=0,fluttering=0
  for(let i=0;i<rustle.length;i++){
    const noise=Math.random()*2-1
    branch+=.13*(noise-branch)
    leaf+=.48*(noise-leaf)
    if(Math.random()<.004)fluttering=Math.random()
    fluttering*=.994
    rustle[i]=(leaf-branch)*(.13+fluttering)*Math.sin(Math.PI*i/rustle.length)**2
  }
  const canopy=ctx.createGain()
  canopy.gain.value=0
  canopy.connect(filter)
  function gust(t:number){
    const direction=Math.random()<.5?-1:1
    for(let i=0;i<4;i++){
      const source=ctx.createBufferSource(),pan=ctx.createStereoPanner()
      source.buffer=leaves
      source.playbackRate.value=.52+Math.random()*.49
      pan.pan.value=direction*(.72-.44*i)
      source.connect(pan).connect(canopy)
      source.start(t+i*(.34+Math.random()*.24))
      source.onended=()=>{source.disconnect();pan.disconnect()}
    }
  }
  const shower=loop(texture(ctx,11,true))
  const wings=channel(wildlife)
  const tone=ctx.createOscillator()
  tone.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(8),
    new Float32Array([0,.42,.58,.29,.15,.085,.044,.02])))
  tone.connect(wings.volume)
  tone.start()

  // A low pulsed reed with two broad resonances. Drive its amplitude and
  // changing pitch from Gus's throat animation, including pauses and taps.
  const croak=channel(wildlife),reed=ctx.createOscillator(),rasp=ctx.createOscillator()
  reed.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(14),
    new Float32Array([0,.67,.94,.84,.42,.23,.28,.41,.32,.15,.09,.081,.045,.02])))
  const flutter=ctx.createGain()
  rasp.frequency.value=23
  flutter.gain.value=3.4
  rasp.connect(flutter).connect(reed.frequency)
  reed.connect(croak.volume)
  reed.start()
  rasp.start()
  const snap=channel(wildlife),click=ctx.createOscillator()
  click.connect(snap.volume)
  click.start()
  const bearing=ear.focus.clone()

  // A short phrase at a random bearing, followed by a stretch of quiet.
  // Whistles and night chirps give way to small rising pops underwater.
  function call(kind:keyof typeof phrases,level:number,singer?:Cricket,balance=0){
    const phrase=phrases[kind],bubbles=kind==='bubbles'
    const voice=ctx.createOscillator(),env=ctx.createGain(),pan=ctx.createStereoPanner()
    pan.pan.value=singer?balance:Math.random()*1.68-.84
    voice.connect(env).connect(pan).connect(bubbles?filter:wildlife)
    const pitch=phrase.base+phrase.range*(singer?(singer.id*37%97)/97:Math.random())
    const notes=singer?5+singer.id%3:2+Math.floor(Math.random()*3)
    const peak=level*phrase.peak
    let at=ctx.currentTime+.03
    env.gain.value=0
    voice.start(at)
    for(let n=0;n<notes;n++){
      const length=phrase.length(),freq=pitch*phrase.pitch()
      voice.frequency.setValueAtTime(freq,at)
      voice.frequency.exponentialRampToValueAtTime(freq*phrase.bend,at+length*.31)
      voice.frequency.exponentialRampToValueAtTime(freq*phrase.end,at+length)
      env.gain.setValueAtTime(0,at)
      env.gain.linearRampToValueAtTime(peak*(.67+Math.random()*.33),at+length*(bubbles?.06:.26))
      if(bubbles)env.gain.exponentialRampToValueAtTime(.00001,at+length)
      else env.gain.linearRampToValueAtTime(0,at+length)
      at+=length+(kind==='cricket'?.035:.084+Math.random()*.095)
    }
    voice.stop(at)
    voice.onended=()=>{voice.disconnect();env.disconnect();pan.disconnect()}
  }
  let lastCue:FoodJar['sound']
  function jarSound(jar:FoodJar,camera:PerspectiveCamera){
    if(!jar.sound || lastCue===jar.sound || jar.cueAge>.19)return
    lastCue=jar.sound
    const p=bearing.copy(jar.position).project(camera)
    const level=(.36+.128*camera.zoom)/(1+.6*(p.x**2*camera.aspect**2+p.y**2))
    const [start,end,length,peak,pulses]=jarNotes[jar.sound.cue]
    const voice=ctx.createOscillator(),env=ctx.createGain(),pan=ctx.createStereoPanner()
    pan.pan.value=Math.max(-.9,Math.min(.9,p.x))
    voice.type='triangle'
    voice.connect(env).connect(pan).connect(filter)
    let at=ctx.currentTime
    voice.start(at)
    for(let i=0;i<pulses;i++){
      voice.frequency.setValueAtTime(start*(1+i*.18),at)
      voice.frequency.exponentialRampToValueAtTime(end,at+length)
      env.gain.setValueAtTime(0,at)
      env.gain.linearRampToValueAtTime(peak*level/(1+i*.36),at+.005)
      env.gain.exponentialRampToValueAtTime(.00001,at+length)
      at+=length+.018
    }
    voice.stop(at)
    voice.onended=()=>{voice.disconnect();env.disconnect();pan.disconnect()}
  }
  // One short burst of spray followed by the rising notes of trapped air.
  const entry=ctx.createBuffer(1,12000,24000),samples=entry.getChannelData(0)
  let low=0
  for(let i=0;i<samples.length;i++){
    const t=i/24000
    low+=.24*(Math.random()*2-1-low)
    samples[i]=low*Math.min(1,t*260)*Math.exp(-t*18)
    for(const [start,pitch] of [[.023,148],[.066,284],[.124,389],[.21,516]]){
      const a=t-start
      if(a>0)samples[i]+=.25*Math.sin(2*Math.PI*pitch*a*(1+2.7*a))*Math.exp(-a*31)
    }
  }
  let listener:PerspectiveCamera|undefined
  function splash(position:Vector3,small:boolean){
    if(!listener)return
    const p=bearing.copy(position).project(listener)
    const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
    source.buffer=entry
    source.playbackRate.value=(small?1.39:.94)+.12*Math.random()
    pan.pan.value=Math.max(-.92,Math.min(.92,p.x))
    gain.gain.value=(small?.116:.21)*(.12+.88/(1+.58*(p.x*p.x+p.y*p.y)))
    source.connect(gain).connect(pan).connect(filter)
    source.onended=()=>{source.disconnect();gain.disconnect();pan.disconnect()}
    source.start()
  }
  // The receiver cuts in and out. Brief, filtered vowel sounds under
  // the static make the two calls recognisable even without captions.
  function radio(cue:'signal'|'static'|'alarm'|'tick',game?:'lava'|'ice'){
    const now=ctx.currentTime
    function burst(offset:number,length:number,hz:number,level:number,formant=0){
      const start=now+offset,gain=ctx.createGain()
      const voice=hz?ctx.createOscillator():ctx.createBufferSource()
      if('frequency' in voice){
        voice.type=formant?'sawtooth':'sine'
        voice.frequency.setValueAtTime(hz,start)
        voice.frequency.exponentialRampToValueAtTime(hz*(formant?.82:1.18),start+length)
      }else{
        const buffer=ctx.createBuffer(1,Math.ceil(length*ctx.sampleRate),ctx.sampleRate)
        const noise=buffer.getChannelData(0)
        for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1
        voice.buffer=buffer
      }
      const band=ctx.createBiquadFilter()
      band.type='bandpass';band.frequency.value=formant || hz || 2020
      band.Q.value=formant?4:.74
      gain.gain.setValueAtTime(0,start)
      gain.gain.linearRampToValueAtTime(level,start+.013)
      gain.gain.exponentialRampToValueAtTime(.0001,start+length)
      voice.connect(band).connect(gain).connect(wildlife)
      voice.onended=()=>{voice.disconnect();band.disconnect();gain.disconnect()}
      voice.start(start);voice.stop(start+length)
    }
    if(cue==='tick'){burst(0,.1,820,.052);return}
    if(cue==='alarm'){
      for(let i=0;i<4;i++)burst(i*.22,.38,(game==='ice'?652:442)*(i%2?1.34:1),.074)
      return
    }
    burst(0,.43,0,.19);burst(.21,.18,0,.12);burst(.39,.26,0,.15)
    if(cue==='signal'){
      const vowels=game==='ice'?[460,320,2160]:[570,810,640]
      vowels.forEach((v,i)=>burst(.12+i*.28,.29,152+i*14,.18,v))
      burst(.56,.54,0,.18)
    }
  }
  const songs=new WeakMap<Cricket,number>()
  let nextCall=ctx.currentTime+2+Math.random()*4, nextMix=-1,nextGust=ctx.currentTime+1
  function update(camera:PerspectiveCamera,sky:Vector4,rain:number,flies:readonly FlyingSource[],frog?:Bullfrog,jar?:FoodJar,crickets:readonly Cricket[]=[]){
    listener=camera
    const t=ctx.currentTime
    if(t<nextMix)return
    nextMix=t+.03
    ear.update(camera,flies)
    const set=(param:AudioParam,value:number,lag=.11)=>param.setTargetAtTime(value,t,lag)
    const depth=ear.underwater
    set(filter.frequency,16000*(1-depth)**3+540+depth*69*Math.sin(t*2.4))
    set(submerged.volume.gain,waterfallGain*ear.submergedGain)
    set(submerged.pan,ear.submergedPan)
    set(submerged.speed,.57+.036*Math.sin(t*3.1)+.021*Math.sin(t*4.9),.06)
    if(jar)jarSound(jar,camera)
    for(const {drop,volume,pan,speed} of drops){
      set(volume.gain,waterfallGain*drop.gain*(1-depth*.44))
      set(pan,drop.pan*.84)
      set(speed,1+(1-drop.strength)*.24+.015*Math.sin(t*.28)+.009*Math.sin(t*.69),.3)
    }
    const wind=.51+.12*Math.sin(t*.191)+.08*Math.sin(t*.413+.93)
    const air=(1-rain*.88)*(1-depth)
    set(canopy.gain,.11*wind*air*(1-.47*sky.w))
    if(t>=nextGust){
      if(air>.12)gust(t)
      nextGust=t+6+Math.random()*11
    }
    set(forest.volume.gain,wind*(1-.33*sky.w)*(1-.7*depth))
    set(forest.pan,.31*Math.sin(.094*t))
    set(forest.speed,.9+wind*.19)
    set(shower.volume.gain,rain*(.78+.24*wind)*(1-depth*.67))
    set(shower.speed,1+.031*Math.sin(t*.41))
    set(wings.volume.gain,ear.buzz*.006,.044)
    set(wings.pan,ear.buzzPan,.055)
    set(tone.frequency,ear.pitch+4.8*Math.sin(t*34)+2.7*Math.sin(t*63),.025)
    if(frog){
      const p=bearing.copy(frog.position).project(camera)
      const pan=Math.max(-.94,Math.min(.94,p.x))
      const level=(.64+.072*camera.zoom)*(1-.55*depth)/(1+.38*(p.x**2*camera.aspect**2+p.y**2))
      const a=frog.callTime,s=frog.strikeTime
      const voice=frog.voice
      const note=frog.reaction?83+frog.reaction*9-21*Math.min(a,.56):a<.32?94:a<.55?81:72
      set(croak.pan,pan)
      set(croak.volume.gain,level*voice*(.245+.027*Math.sin(t*78)),.024)
      set(reed.frequency,note+voice*14-.09*frog.crankiness+1.3*Math.sin(t*41),.027)
      set(snap.pan,pan)
      const smack=Math.exp(-(((s-.52)/.042)**2))+.56*Math.exp(-(((s-.75)/.04)**2))
      set(snap.volume.gain,smack*.041*level,.011)
      set(click.frequency,s<.53?410:172,.012)
    }
    for(const c of crickets){
      if(!c.alive || c.hidden || !c.chirp || c.chirp<.3 || t<(songs.get(c)??0))continue
      songs.set(c,t+1)
      const p=bearing.copy(c.position).project(camera)
      const gain=(1-depth*.94)*(1-.74*rain)*(.14+(1+.13*camera.zoom)/(1+.54*(p.x**2*camera.aspect**2+p.y**2)))
      call('cricket',gain,c,Math.max(-.94,Math.min(.94,p.x)))
    }
    if(t>=nextCall){
      const night=sky.w>.45
      if(depth>.55)call('bubbles',depth)
      else if(air>.12 && !night)call('bird',air)
      nextCall=t+(depth>.55?4+Math.random()*7:night?1.4+Math.random()**2*8:4+Math.random()**2*14)
    }
  }
  return {master,update,splash,levels,radio}
}

export function ambience(button: HTMLButtonElement, pause: HTMLInputElement) {
  let audio: AudioContext | undefined
  let mixer:ReturnType<typeof soundscape> | undefined
  let enabled = true
  let waterfall=1,wildlife=1
  let stopTimer: number
  const shouldPlay=()=>enabled && !document.hidden && !pause.checked
  function resume(){
    if(audio && audio.state!=='running' && shouldPlay()){
      // Autoplay can be blocked until a user gesture. Retry in that gesture.
      void audio.resume().catch(()=>{})
    }
  }
  function sync() {
    const play=shouldPlay()
    if(play && !audio){
      try{
        audio=new AudioContext()
        mixer=soundscape(audio)
        mixer.levels(waterfall,wildlife)
      }catch(error){
        console.warn('Habitat sound unavailable',error)
        void audio?.close()
        enabled=false
        button.hidden=true
        return
      }
    }
    if (!audio || !mixer) return
    clearTimeout(stopTimer)
    if (play) resume()
    mixer.master.gain.setTargetAtTime(play ? .62 : 0,audio.currentTime,play ? .24 : .08)
    if (!play) stopTimer = window.setTimeout(()=>void audio?.suspend(),480)
  }
  button.onclick = () => {
    enabled = !enabled
    const label = enabled ? 'Mute sound' : 'Turn on sound'
    button.setAttribute('aria-label',label)
    button.setAttribute('aria-pressed',String(enabled))
    button.title = label+' (M)'
    sync()
  }
  document.addEventListener('pointerdown',event=>{
    if(!button.contains(event.target as Node))resume()
  })
  document.addEventListener('pointerup',event=>{
    if(event.pointerType!=='mouse' && !button.contains(event.target as Node))resume()
  })
  document.addEventListener('keydown',event=>{
    if(event.key.toLowerCase()!=='m' && event.target!==button)resume()
  })
  document.addEventListener('visibilitychange',sync)
  pause.addEventListener('change',sync)
  function mix(camera:PerspectiveCamera,sky:Vector4,rain:number,flies:readonly FlyingSource[],frog:Bullfrog,jar?:FoodJar,crickets:readonly Cricket[]=[]){
    if(!shouldPlay())return
    // Wait for the first scene frame so restored pause and camera settings apply.
    if(!audio)sync()
    if(audio?.state==='running')mixer?.update(camera,sky,rain,flies,frog,jar,crickets)
  }
  mix.radio=(cue:Parameters<ReturnType<typeof soundscape>['radio']>[0],game?:'lava'|'ice')=>{
    if(shouldPlay() && audio?.state==='running')mixer?.radio(cue,game)
  }
  mix.splash=(position:Vector3,small:boolean)=>{
    if(shouldPlay() && audio?.state==='running')mixer?.splash(position,small)
  }
  mix.levels=(water:number,animals:number)=>{
    waterfall=water
    wildlife=animals
    mixer?.levels(water,animals)
  }
  return mix
}
