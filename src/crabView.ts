import { MathUtils, Vector3 } from 'three'
import type { controls } from './controls'
import type { ShellGame } from './world/shellGame'

export function shellView(game:ShellGame,ui:ReturnType<typeof controls>){
  const map=document.querySelector<SVGSVGElement>('#raid-map')!
  const swap=document.querySelector<HTMLButtonElement>('#switch-crab')!
  const status=document.querySelector('#gus-status')!
  const plan=document.querySelector('#crab-plan')!,lane=document.querySelector('#crab-lane')!
  const cargo=document.querySelector('#crab-cargo')!
  const cells=document.querySelectorAll('#raid-score td')
  const p=new Vector3()
  const coords=(v:Vector3)=> (128+v.x*6.8).toFixed(1)+','+(44-v.y*4.3).toFixed(1)
  function shape(tag:string,attrs:Record<string,string>){
    const el=document.createElementNS(map.namespaceURI,tag)
    for(const [key,v] of Object.entries(attrs))el.setAttribute(key,v)
    map.appendChild(el)
    return el
  }
  function label(el:Element,text:string){
    if(el.textContent!==text)el.textContent=text
  }
  shape('path',{d:'M0 47H256V91H0Z',fill:'#3b8ebd2e',stroke:'none'})
  shape('path',{d:'M128 4V87',stroke:'#bad6cb68','stroke-dasharray':'2 4'})
  const routes=game.paths.edges.map(e=>'M'+e.points.filter((_,i,a)=>i%10===0||i===a.length-1).map(coords).join(' '))
  shape('path',{d:routes.join(''),fill:'none',stroke:'#82b49e77','stroke-width':'1.4'})
  const track=shape('path',{fill:'none',stroke:'#ffe292','stroke-width':'1.6','stroke-dasharray':'3 2'})
  const ring=shape('circle',{r:'7',fill:'none',stroke:'#fffbea','stroke-width':'1.3'})
  const markers=game.pair.map((c,i)=>{
    const color=i?'#ff816d':'#d994ff'
    const x=i?244:12
    shape('path',{d:'M'+(x-5)+' 46v-7l5-4 5 4v7z',fill:color,stroke:'none'})
    const trap=shape('path',{d:'M0 -4L4 0 0 4 -4 0Z',stroke:color,fill:'#10201a','stroke-width':'1.6'})
    const shell=shape('circle',{r:'3',fill:'#ffe292',stroke:'#fffefa'})
    const dot=shape('circle',{r:'4.8',fill:color,stroke:'#17251d'})
    const load=shape('circle',{r:'2.3',fill:'#ffe292',stroke:'#534129'})
    function place(el:Element,v:Vector3){
      el.setAttribute('transform','translate('+coords(v)+')')
    }
    return ()=>{
      place(dot,c.position)
      load.setAttribute('visibility',c.loot==='none'?'hidden':'visible')
      if(c.loot!=='none')place(load,c.position)
      if(ui.crab===i)place(ring,c.position)
      trap.setAttribute('visibility',c.trap?'visible':'hidden')
      shell.setAttribute('visibility',c.drop?'visible':'hidden')
      if(c.trap)place(trap,game.paths.point(c.trap,p))
      if(c.drop)place(shell,game.paths.point(c.drop,p))
      label(cells[3*i],String(c.shells))
      label(cells[3*i+1],String(c.captures))
      label(cells[3*i+2],String(c.tags))
    }
  })
  swap.onclick=()=>ui.select(ui.crab?'vlad':'carmilla')
  function update(){
    const id=ui.crab
    if(id===-1)return 5
    const c=game.pair[id]
    label(status,'Sgt. Maj. · '+c.status)
    label(swap,'Follow '+game.pair[1-id].name)
    label(plan,'Plan · '+c.planName)
    label(lane,c.laneName)
    label(cargo,{none:'',own:'Recovered shell',new:'Fresh shell',stolen:'Stolen shell'}[c.loot])
    for(const draw of markers)draw()
    let path='M'+coords(c.position)
    if(c.dive)path+=' '+coords(c.diveEnd)
    else c.route.forEach((leg,i)=>{
      const from=i===0 && c.site.edge===leg.edge?c.site.t:leg.from
      for(let j=1;j<=12;j++){
        path+=' '+coords(game.paths.edges[leg.edge].sample(MathUtils.lerp(from,leg.t,j/12),p))
      }
    })
    track.setAttribute('d',path)
    if(c.dive)return 3.6
    const gap=c.position.distanceTo(game.pair[1-id].position)
    // Widen for the chase, then close back in on the tag.
    if(gap<4.5)return 4+4*MathUtils.smoothstep(Math.abs(gap-2.25),.4,2.2)
    return c.speed>.18?8:11
  }
  return {update}
}
