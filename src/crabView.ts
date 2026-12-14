import { MathUtils, Vector3 } from 'three'
import type { controls } from './controls'
import type { ShellGame } from './world/shellGame'
import type { Lagoon } from './world/shrimp'
import type { AirCrew } from './world/dragonfly'
import { sites } from './world/crabSites'

export function shellView(game:ShellGame,ui:ReturnType<typeof controls>,lagoon:Lagoon,air:AirCrew){
  const map=document.querySelector<SVGSVGElement>('#raid-map')!
  const swap=document.querySelector<HTMLButtonElement>('#switch-crab')!
  const status=document.querySelector('#gus-status')!
  const plan=document.querySelector('#crab-plan')!,lane=document.querySelector('#crab-lane')!
  const cargo=document.querySelector('#crab-cargo')!
  const own=document.querySelector('#hq-site')!,report=document.querySelector('#rival-site')!
  const hqLabel=document.querySelector('#hq-label')!
  const visit=document.querySelector<HTMLButtonElement>('#watch-hq')!
  const focus=new Vector3()
  let watching=false,revision=-1
  const cells=document.querySelectorAll('#raid-score td')
  const p=new Vector3()
  const coords=(v:Vector3)=> (128+v.x*2.23).toFixed(1)+','+(51-v.y*3.47).toFixed(1)
  function shape(tag:string,attrs:Record<string,string>){
    const el=document.createElementNS(map.namespaceURI,tag)
    for(const [key,v] of Object.entries(attrs))el.setAttribute(key,v)
    map.appendChild(el)
    return el
  }
  function label(el:Element,text:string){
    if(el.textContent!==text)el.textContent=text
  }
  shape('path',{d:'M0 51H256V91H0Z',fill:'#3b8ebd2e',stroke:'none'})
  shape('path',{d:'M128 4V87',stroke:'#bad6cb68','stroke-dasharray':'2 4'})
  const routes=game.paths.edges.map(e=>'M'+e.points.filter((_,i,a)=>i%10===0||i===a.length-1).map(coords).join(' '))
  shape('path',{d:routes.join(''),fill:'none',stroke:'#82b49e77','stroke-width':'1.4'})
  const track=shape('path',{fill:'none',stroke:'#ffe292','stroke-width':'1.6','stroke-dasharray':'3 2'})
  const ring=shape('circle',{r:'7',fill:'none',stroke:'#fffbea','stroke-width':'1.3'})
  const markers=game.pair.map((c,i)=>{
    const color=i?'#ff816d':'#d994ff'
    const flag=shape('path',{d:'M0 0V-12H9L6 -9L9 -6H0',stroke:color,'stroke-width':'1.45'})
    const pads=c.bases.map(node=>shape('circle',{cx:'0',cy:'0',r:'2.15',stroke:color,
      fill:'#12251f',transform:'translate('+coords(game.paths.nodes[node])+')'}))
    const trap=shape('path',{d:'M0 -4L4 0 0 4 -4 0Z',stroke:color,fill:'#10201a','stroke-width':'1.6'})
    const scouts=(['recon','defence','airRecon','airDefence'] as const).map(key=>{
      const crew=key.startsWith('air')?air:lagoon
      const role=key==='recon'||key==='airRecon'?'recon':'defence'
      const marker=shape('path',{d:'M0 -3.5L3.4 2.5H-3.4Z',stroke:color,'stroke-width':'1.4'})
      const title=document.createElementNS(map.namespaceURI,'title')
      marker.append(title)
      return (local:boolean,viewer:number)=>{
        const seen=game.pair[viewer].intel[key]
        const member=local?crew.crew(i,role):undefined
        const position=member?.position??(!local && seen?p.set(seen[0],seen[1],0):undefined)
        marker.setAttribute('visibility',position?'visible':'hidden')
        if(!position)return
        marker.setAttribute('fill',local?color:'none')
        label(title,member?member.name+' · '+role:'Last sighting · '+role)
        place(marker,position)
      }
    })
    const shell=shape('circle',{r:'3',fill:'#ffe292',stroke:'#fffefa'})
    const dot=shape('circle',{r:'4.8',fill:color,stroke:'#17251d'})
    const load=shape('circle',{r:'2.3',fill:'#ffe292',stroke:'#534129'})
    function place(el:Element,v:Vector3){
      el.setAttribute('transform','translate('+coords(v)+')')
    }
    return (viewer:number)=>{
      const local=viewer===i
      const observer=game.pair[viewer]
      const slot=local?c.base:observer.known
      flag.setAttribute('visibility',slot<0?'hidden':'visible')
      flag.setAttribute('fill',local?color:'none')
      const position=local && c.moving?c.position:game.paths.nodes[c.bases[slot]]
      if(position){
        const invert=position.y>8?-1:1
        flag.setAttribute('transform','translate('+coords(position)+') scale('+(-c.side)+' '+invert+')')
      }
      pads.forEach((pad,k)=>pad.setAttribute('opacity',!local && observer.checked & (1<<k)?'.16':'.8'))
      place(dot,c.position)
      load.setAttribute('visibility',c.loot==='none'?'hidden':'visible')
      if(c.loot!=='none')place(load,c.position)
      if(local)place(ring,watching?position:c.position)
      for(const draw of scouts)draw(local,viewer)
      const location=local?c.trap:observer.intel.trap
      trap.setAttribute('visibility',location?'visible':'hidden')
      trap.setAttribute('fill',local?color:'none')
      shell.setAttribute('visibility',c.drop?'visible':'hidden')
      if(location)place(trap,game.paths.point(location,p))
      if(c.drop)place(shell,game.paths.point(c.drop,p))
      label(cells[4*i],String(c.shells))
      label(cells[4*i+1],String(c.captures))
      label(cells[4*i+2],String(c.tags))
      label(cells[4*i+3],String(c.moves))
    }
  })
  swap.onclick=()=>ui.select(ui.crab?'vlad':'carmilla')
  visit.onclick=()=>{watching=!watching}
  function update(aspect:number){
    const id=ui.crab
    if(id===-1)return 5
    const c=game.pair[id]
    if(revision!==ui.revision){revision=ui.revision;watching=false}
    label(visit,watching?'Follow '+c.name:'View HQ')
    visit.setAttribute('aria-pressed',String(watching))
    label(hqLabel,c.moving?'Moving HQ to':'Home base')
    label(own,sites[c.moving?c.destination:c.base])
    label(report,c.known<0?'Unknown':sites[c.known])
    label(status,'Sgt. Maj. · '+c.status)
    label(swap,'Follow '+game.pair[1-id].name)
    label(plan,(c.job==='raid'?'Raid · ':c.job==='haul'?'Escape · ':'Plan · ')+c.planName)
    label(lane,c.laneName+(c.trap?' · '+c.trapName:''))
    label(cargo,c.moving?'HQ in transit':{none:'',own:'Recovered shell',new:'Fresh shell',stolen:'Stolen shell'}[c.loot])
    for(const draw of markers)draw(id)
    let path='M'+coords(c.position)
    if(c.dive)path+=' '+coords(c.diveEnd)
    else c.route.forEach((leg,i)=>{
      const from=i===0 && c.site.edge===leg.edge?c.site.t:leg.from
      for(let j=1;j<=12;j++){
        path+=' '+coords(game.paths.edges[leg.edge].sample(MathUtils.lerp(from,leg.t,j/12),p))
      }
    })
    track.setAttribute('d',path)
    focus.copy(c.position)
    if(c.moving){
      focus.y+=.15*c.lift
      return aspect<.7?6.8:8
    }
    if(watching){
      game.paths.dock(c.home,focus)
      focus.y+=.15
      return 10
    }
    if(aspect<.7 && c.position.distanceTo(game.paths.nodes[c.home])<.65){
      focus.x+=c.side*.24
      return 7
    }
    if(c.dive)return 3.6
    const gap=c.position.distanceTo(game.pair[1-id].position)
    // Widen for the chase, then close back in on the tag.
    if(gap<4.5)return 4+4*MathUtils.smoothstep(Math.abs(gap-2.25),.4,2.2)
    return c.speed>.18?8:11
  }
  return {update,focus}
}
