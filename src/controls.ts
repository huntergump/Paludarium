import { ambience } from './sound'

import type { ClockMode, HabitatClock, Light, Weather } from './world/clock'
import type { Snapshot } from './save'

export type CameraMode='pixel'|'dahlia'|'marlowe'|'fish'|'family'|'habitat'|'aquarium'|'ambient'|'amber'|'coral'|'manual'|'gus'|'octa'|'gandalf'|'vlad'|'carmilla'|'shrimp'|'dragonfly'|'pumpkin'|'cricket'|'fly'|'hermit'|'snail'

const bios={
  pixel:'A mourning gecko with a scuba mask and a theory about everything. His best evidence is the wall nobody else can see. Any touch shakes him loose.',
  fish:'',family:'',
  gus:'A grumpy bullfrog who guards his peace and counts every fly. Just don’t call it a competition.',
  gandalf:'A shy old chameleon trying to out-eat Gus without being spotted. A blush can spoil his best streak.',
  octa:'A mischievous algae octopus. She cracks jars and hides stray shells in the sand. She’ll spare a shrimp for one good prank on Gus.',
  vlad:'A smug vampire crab. He recruits spies and steals shells for the west bank.',
  carmilla:'A patient vampire crab. She sets ambushes for Vlad and takes his shells east.',
  fly:'A restless shoreline fly. A sunny leaf makes a fine landing pad, unless Gus or Gandalf is watching.',
  shrimp:'',
  dragonfly:'',
  dahlia:'An orchid mantis with a weakness for applause. She’ll risk losing a fly just to make sure someone sees her catch it.',
  marlowe:'A ghost mantis pursuing a career in scenery. He wants you to look straight at him and see a dead leaf.',
  pumpkin:'A devoted vegetarian, according to everyone who’s seen her at lunch. After dark she takes a very quiet walk.',
  cricket:'A leaf nibbler and amateur detective. Hides by day, trades theories by night and sticks close to friends after a disappearance.',
  hermit:'',
  snail:'A quiet grazer from the pipe. A patch of green and a little distance from shell collectors would be lovely.',
}

export function controls(clock:HabitatClock) {
  const get = <T extends HTMLElement>(selector:string) => document.querySelector<T>(selector)!
  const panel = get('#panel')
  const journal=get('#journal'),clockButton=get('#habitat-clock')
  const guide=get<HTMLDialogElement>('#habitat-guide')
  const settings = get('#settings')
  const expand = get('#expand')
  const motion = get<HTMLInputElement>('#motion')
  const bubbles = get<HTMLInputElement>('#bubbles')
  const paths = get<HTMLInputElement>('#paths')
  const pause = get<HTMLInputElement>('#pause')
  const sound = get<HTMLButtonElement>('#sound')
  const gusStatus=get('#gus-status')
  const inspection=get('#inspection')
  const play=get<HTMLButtonElement>('#play')
  const feed=get<HTMLButtonElement>('#feed'),feedLabel=get('#feed span')
  const setup=get('#jar-setup')
  let unavailableUntil=0
  const mood=get('#mood'),record=get('#streak')
  function meter(id:string){
    const output=get(id+' output'),bar=get(id+' [role=meter]')
    return (level:number)=>{
      const value=String(level<100?Math.min(99,Math.round(level)):100)
      if(bar.getAttribute('aria-valuenow')===value)return
      bar.setAttribute('aria-valuenow',value)
      bar.style.setProperty('--value',value+'%')
      output.textContent=value+'%'
    }
  }
  const hunger=meter('#hunger'),personality=meter('#personality')
  const trait=get('#trait')
  const mix=ambience(sound,pause)
  const quietTalk=get<HTMLInputElement>('#quiet-talk')
  const falls=get<HTMLInputElement>('#falls-level'),wild=get<HTMLInputElement>('#wild-level')
  function levels(waterfall=100,wildlife=100){
    falls.value=String(waterfall)
    wild.value=String(wildlife)
    get('#falls-value').textContent=falls.value+'%'
    get('#wild-value').textContent=wild.value+'%'
    mix.levels(waterfall/100,wildlife/100)
  }
  falls.oninput=wild.oninput=()=>levels(+falls.value,+wild.value)
  get('#reset-audio').onclick=()=>levels()
  sound.addEventListener('click',()=>{
    get('#audio-hint').textContent=sound.getAttribute('aria-pressed')==='true'?
      'Press M to mute the habitat.':'Muted. Press M to hear your changes.'
  })
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    motion.checked = false
    pause.checked = true
  }
  const all=(attr:string)=>document.querySelectorAll<HTMLButtonElement>('[data-'+attr+']')
  const following=()=>camera==='amber'||camera==='coral'
  let camera:CameraMode='habitat', revision=0, idle:number
  const state = {
    onGlass:false,
    get camera(){return camera},
    get crab(){return camera==='vlad'?0:camera==='carmilla'?1:-1},
    shrimp:0,dragonfly:0,fly:0,nextShrimp:()=>{},nextDragonfly:()=>{},
    hermit:0,snail:0,nextWalker:(_kind:'hermit'|'snail')=>{},
    cricket:0,nextCricket:()=>{},
    fish:0,nextFish:(_index?:number)=>{},
    family:0,nextFamily:(_index?:number)=>{},broadcast:false,
    get onStage(){return camera==='dahlia' || camera==='marlowe'},
    get onWatch(){return camera==='pumpkin' || camera==='cricket'},
    get onFoot(){return camera==='hermit' || camera==='snail'},
    get revision(){return revision},
    get motion() { return motion.checked },
    get paused() { return pause.checked },
    get bubbles() { return bubbles.checked },
    get quietTalk() { return quietTalk.checked },
    get paths() { return paths.checked },
    snapshot():Snapshot['settings']{
      return {motion:motion.checked,bubbles:bubbles.checked,paused:pause.checked,
        quietTalk:quietTalk.checked,waterfall:+falls.value,wildlife:+wild.value}
    },
    restore(saved:Snapshot['settings']){
      motion.checked=saved.motion
      pause.checked=saved.paused
      bubbles.checked=saved.bubbles
      quietTalk.checked=saved.quietTalk??false
      levels(saved.waterfall,saved.wildlife)
      readClock(true)
    },
    select,showGuide,readClock,mix,readTemper:meter('#deal-meter'),showToday:()=>{},
    dismiss:()=>{},closeUp:false,
    playing:false,
    cancelGame:()=>{},
    get placing(){return !setup.hidden},
    placeJar:()=>false,
    cancelJar:()=>{},
    readOcta(action:string,feeling:string,color:number,streak:number,best:number,feeding:boolean,carrying:boolean,secret:boolean){
      const summary='Algae octopus · '+action
      if(gusStatus.textContent!==summary)gusStatus.textContent=summary
      if(mood.textContent!==feeling){
        mood.textContent=feeling
        mood.style.setProperty('--mood','#'+color.toString(16).padStart(6,'0'))
      }
      const text='Poke streak '+streak+' · Best '+best
      if(record.textContent!==text)record.textContent=text
      const busy=pause.checked || feeding || state.broadcast
      inspection.classList.toggle('feeding',feeding)
      if(play.disabled!==(busy || secret))play.disabled=busy || secret
      if(feed.disabled!==(busy || carrying))feed.disabled=busy || carrying
      const label=feeding?'Jar hidden':pause.checked?'Resume to feed':carrying?'Finishing a mussel':
        secret?'Tell Octa now':performance.now()<unavailableUntil?'No clear spot · Retry':'Hide food jar'
      if(feedLabel.textContent!==label)feedLabel.textContent=label
      const paused=pause.checked?'Resume to play':'Play hide & seek'
      if(play.lastChild!.textContent!==paused)play.lastChild!.textContent=paused
    },
    readMeters(appetite:number,traitName:string,mood:number){
      hunger(appetite)
      if(trait.textContent!==traitName)trait.textContent=traitName
      personality(mood)
    },
    readGus(action:string,meals:number){
      const text=action+' · '+meals+(meals===1?' fly':' flies')+' today'
      if(gusStatus.textContent!==text)gusStatus.textContent=text
    },
    seekCover: (_index:number)=>false,
  }
  feed.onclick=()=>{
    if(!state.placeJar())unavailableUntil=performance.now()+2500
    get('main > canvas').focus()
  }

  function active(attr:string,value:string){
    all(attr).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[attr]===value)))
  }
  function select(value:CameraMode){
    if(state.placing)return
    if(state.playing && value!=='habitat' && value!=='aquarium' && value!=='manual')return
    if(!journal.hidden)showJournal(false)
    camera=value
    revision++
    active('view',camera)
    const octa=camera==='octa',gandalf=camera==='gandalf'
    const crab=state.crab>=0
    const shrimp=camera==='shrimp',fly=camera==='fly'
    inspection.hidden=!(camera in bios)
    if(!octa)inspection.classList.remove('feeding')
    if(!inspection.hidden){
      inspection.scrollTop=0
      get('#bio').textContent=bios[camera as keyof typeof bios]
      get('.vitals').hidden=crab || fly
      get('#hunger').hidden=camera==='pixel'
      get('#pixel-card').hidden=camera!=='pixel'
      get('#pixel-icon').toggleAttribute('hidden',camera!=='pixel')
      get('#fish-card').hidden=camera!=='fish'
      get('#fish-icon').toggleAttribute('hidden',camera!=='fish')
      get('#personality').hidden=camera==='snail' || camera==='pumpkin'
      get('#pumpkin-icon').toggleAttribute('hidden',camera!=='pumpkin')
      get('#cricket-icon').toggleAttribute('hidden',camera!=='cricket')
      get('#night-watch').hidden=!state.onWatch
      get('#mantis-icon').toggleAttribute('hidden',!state.onStage)
      get('#mantis-card').hidden=!state.onStage
      get('#family-card').hidden=camera!=='family'
      get('#baby-icon').toggleAttribute('hidden',camera!=='family' || state.family===4)
      get('#mouse-icon').toggleAttribute('hidden',camera!=='family' || state.family!==4)
      get('#fashion').hidden=!state.onFoot
      get('#shell-icon').toggleAttribute('hidden',!state.onFoot)
      get('#shrimp-actions').hidden=!shrimp && camera!=='dragonfly'
      get('#dragonfly-icon').toggleAttribute('hidden',camera!=='dragonfly')
      get('#shrimp-icon').toggleAttribute('hidden',!shrimp)
      get('#fly-icon').toggleAttribute('hidden',!fly)
      get('#crab-actions').hidden=!crab
      get('#crab-icon').toggleAttribute('hidden',!crab)
      inspection.dataset.crab=crab?camera:''
      get('#resident-name').textContent=crab?camera==='vlad'?'Vlad ♂':'Carmilla ♀':octa?'Octa':gandalf?'Gandalf':'Grandpa Gus'
      get('#gandalf-actions').hidden=!gandalf
      get('#octa-actions').hidden=!octa
      get('#gandalf-icon').toggleAttribute('hidden',!gandalf)
      get('#octa-icon').toggleAttribute('hidden',!octa)
      get('#gus-icon').toggleAttribute('hidden',camera!=='gus')
    }
    for(const button of all('view')){
      if(button.dataset.view==='amber'||button.dataset.view==='coral')
        button.textContent=button.dataset.view===camera?'Stop following':'Follow'
    }
    if(camera==='ambient'||!inspection.hidden)toggle(false)
    wake()
  }
  all('view').forEach(button=>button.onclick=()=>{
    const view=button.dataset.view as CameraMode
    if(view==='fish'){state.nextFish();return}
    if(view==='family'){state.nextFamily();return}
    if(view==='cricket'){state.nextCricket();return}
    if(view==='dragonfly'){state.nextDragonfly();return}
    if(view==='hermit' || view==='snail'){state.nextWalker(view);return}
    select(following() && view===camera?'manual':view)
  })
  get('#reset').onclick=()=>select('habitat')
  get('#dismiss').onclick=()=>state.dismiss()
  all('section').forEach(button=>button.onclick=()=>{
    const section=button.dataset.section!
    active('section',section)
    for(const name of ['camera','world','audio','swim'])get('#'+name).hidden=section!==name
    panel.scrollTop=0
  })
  paths.onchange=()=>{
    get('#probes').hidden=!paths.checked
    get('#feedback').textContent=''
    if(!paths.checked && following())select('aquarium')
  }
  all('hide').forEach(button=>button.onclick=()=>{
    const ok=state.seekCover(Number(button.dataset.hide))
    get('#feedback').textContent=ok?'':'No reachable cover right now. Try again when the other swimmer moves.'
  })
  const dial=get('#habitat-clock span'),time=get('#time')
  const hourHand=document.querySelector('#hour-hand')!,minuteHand=document.querySelector('#minute-hand')!
  let previous=''
  function readClock(force=false){
    const conditions=clock.rain>.05?'Rain':clock.mist>.05?'Mist':'Clear'
    const key=[clock.time,clock.day,clock.mode,clock.fixed,clock.lightPhase,conditions,clock.weather].join('/')
    if(!force && key===previous)return
    previous=key
    active('light',clock.fixed?clock.lightPhase:'auto')
    active('lighting',clock.fixed?'fixed':'auto')
    active('clock',clock.mode)
    active('weather',clock.weather)
    dial.textContent=time.textContent='Day '+clock.day+' · '+clock.time
    clockButton.setAttribute('aria-label',dial.textContent+' · Daily standings and quests')
    const minutes=clock.minutes
    hourHand.setAttribute('transform','rotate('+minutes/2+' 12 12)')
    minuteHand.setAttribute('transform','rotate('+minutes*6+' 12 12)')
    get('#light-phase').textContent=clock.lightPhase[0].toUpperCase()+clock.lightPhase.slice(1)
    get('#conditions').textContent=conditions
  }
  all('clock').forEach(b=>b.onclick=()=>{clock.sync(b.dataset.clock as ClockMode);readClock()})
  for(const b of [...all('light'),...all('lighting')])b.onclick=()=>{
    const value=b.dataset.light??b.dataset.lighting
    if(value==='auto')clock.follow()
    else clock.fix(value==='fixed'?undefined:value as Light)
    readClock()
  }
  all('weather').forEach(b=>b.onclick=()=>{clock.weather=b.dataset.weather as Weather;clock.update(0);readClock()})

  function toggle(open:boolean) {
    if(open)showJournal(false)
    panel.hidden = !open
    wake()
    settings.setAttribute('aria-expanded',String(open))
  }
  function showJournal(open:boolean){
    journal.hidden=!open
    clockButton.setAttribute('aria-expanded',String(open))
    if(open){
      toggle(false)
      state.showToday()
      journal.scrollTop=0
      get('#today').focus({preventScroll:true})
    }
    wake()
  }
  const closeJournal=()=>{showJournal(false);clockButton.focus()}
  function showGuide(){
    toggle(false)
    showJournal(false)
    guide.showModal()
    get('#habitat-guide .stories').scrollTop=0
  }
  get('#info').onclick=showGuide
  get('#close-guide').onclick=()=>guide.close()
  get('#guide-standings').onclick=()=>{
    guide.close()
    showJournal(true)
  }
  guide.onclick=e=>{
    if(e.target!==guide)return
    const {left,right,top,bottom}=guide.getBoundingClientRect()
    if(e.clientX<left || e.clientX>right || e.clientY<top || e.clientY>bottom)guide.close()
  }
  guide.onclose=wake
  clockButton.onclick=()=>showJournal(journal.hidden)
  get('#close-journal').onclick=closeJournal
  settings.onclick = () => toggle(panel.hidden)
  get('#close').onclick = () => { toggle(false); settings.focus() }
  document.addEventListener('pointerdown', e=>{
    if(!journal.hidden && !journal.contains(e.target as Node) && !clockButton.contains(e.target as Node))showJournal(false)
    if (!panel.hidden && !panel.contains(e.target as Node) && !settings.contains(e.target as Node)) toggle(false)
  })
  function wake() {
    document.body.classList.remove('quiet')
    clearTimeout(idle)
    if (document.fullscreenElement || camera==='ambient') {
      idle = window.setTimeout(()=>{
        if (panel.hidden && journal.hidden && !guide.open) document.body.classList.add('quiet')
      },2700)
    }
  }
  document.addEventListener('fullscreenchange',()=>{
    const full = !!document.fullscreenElement
    const label = full ? 'Exit fullscreen' : 'Enter fullscreen'
    expand.setAttribute('aria-label',label)
    expand.title = label+' (F)'
    expand.setAttribute('aria-pressed',String(full))
    wake()
  })
  if (!document.fullscreenEnabled) expand.hidden = true
  expand.onclick = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen()
  }
  // Keep the compact row under a finger until the tap lands. Waking on
  // touch-down would slide both the event and its chevron out of reach.
  const activity=get('#activity-panel')
  function wakeOnPointer(e:PointerEvent){
    if(e.pointerType==='touch' && activity.contains(e.target as Node))return
    wake()
  }
  activity.addEventListener('click',wake)
  document.addEventListener('pointermove',wakeOnPointer)
  document.addEventListener('pointerdown',wakeOnPointer)
  document.addEventListener('focusin',wake)
  document.addEventListener('keydown', e=>{
    if(get('main').inert || guide.open || get('#station').hasAttribute('open'))return
    if(e.key==='Escape' && e.target===get('#fish-select')){state.dismiss();return}
    if(e.target instanceof Element && e.target!==document.body){
      if(!e.target.closest('main') || e.target.closest('#user-button, input[type=text], select, textarea, [contenteditable]'))return
    }
    wake()
    if(e.key==='Escape' && !journal.hidden)closeJournal()
    else if (e.key==='Escape' && !panel.hidden) {
      toggle(false)
      settings.focus()
    }else if(e.key==='Escape' && state.placing)state.cancelJar()
    else if(e.key==='Escape' && state.playing)state.cancelGame()
    else if(e.key==='Escape' && !inspection.hidden)state.dismiss()
    else if(e.key==='Escape' && (camera==='ambient'||following()))select('habitat')
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    if (e.key.toLowerCase()==='f' && document.fullscreenEnabled) expand.click()
    if (e.key.toLowerCase()==='m') sound.click()
    if (e.key.toLowerCase()==='p') paths.click()
    if (e.key==='1')select('habitat')
    if (e.key==='2')select('aquarium')
    if (e.key==='3')select('ambient')
    if (e.key==='4')select('vlad')
    if (e.key==='5')select('carmilla')
    if (e.key==='6')state.nextShrimp()
    if (e.key==='9')state.nextDragonfly()
    if (e.key==='0')select('pumpkin')
    if (e.key.toLowerCase()==='i')state.nextFish()
    if (e.key.toLowerCase()==='c')state.nextCricket()
    if (e.key.toLowerCase()==='t')state.nextFamily()
    if (e.key.toLowerCase()==='s')state.nextFamily(4)
    if (e.key.toLowerCase()==='r')get('#radio-games').click()
    if (e.key==='7')state.nextWalker('hermit')
    if (e.key==='8')state.nextWalker('snail')
    if (e.code==='Space' && !document.activeElement?.matches('button, input')) {
      e.preventDefault()
      pause.click()
    }
  })
  select('habitat')
  readClock(true)
  return state
}
