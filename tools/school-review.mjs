// Optional observer for review-habitat.mjs. No gameplay RNG or input.
import { office, cabin, trap } from '../src/world/campus.ts'
import { profiles } from '../src/world/schoolData.ts'
import { Vector3 } from 'three'

// A student's own acts, never a generic line, award or a classmate's feat.
// Pell's attempts have no journal entry. Observe the actual hiding run.
const focus=[
  ['flight','ride'],[],['relay'],['answer','extra'],['dance'],['dance'],['labDive','trial','exhibitFind'],
  ['search','solitude'],[],['hide'],[],[],['lift'],['rumour','whisper'],['recital','replay'],
  ['exhibitFind','exhibit'],['scrimmage'],['dance','recital'],['recital','replay'],['survey','answer'],
  ['replay','sent'],['survey','debate','trial'],[],['forecast','debate','trial'],
  ['replay'],['trial'],['drill'],['repair','wrongJar'],
]
export function schoolReview(academy,view,sight,hz){
  const fish=academy.fish
  const rows=fish.map(()=>({actions:0,framed:0,clear:0,quotes:0,quotedInView:0}))
  const byPeriod={},frames=[],pending=[],projection=new Vector3(),lastLine=fish.map(()=>null)
  const locations=[cabin,office,trap].map(()=>0)
  // A verdict and a whistle arrive after their journal event. Measure
  // a full second of the line itself separately from the action window.
  const replies={Velour:{spoken:0,clear:0},Marshal:{spoken:0,clear:0}}
  const streak=[0,0]
  // Some of the best character moments never reach the event feed.
  // Keep these separate because a hobby can overlap a logged action.
  const gestures={},jokers=[-1,-1,-1]
  let moments=0,fed=0
  function gesture(id,kind){
    const count=gestures[fish[id].type.name+' '+kind]??={actions:0,clear:0}
    count.actions++
    pending.push({id,at:step,run:0,clear:0,gesture:count})
  }
  let lastHide,step=0
  const add=id=>{
    const period=byPeriod[academy.phase]??={actions:0,clear:0}
    period.actions++
    rows[id].actions++
    pending.push({id,at:step,run:0,clear:0,period})
  }
  function visible(p){
    const {x,y,z}=projection.copy(p).project(view.camera)
    if(Math.abs(z)>1 || Math.max(Math.abs(x),Math.abs(y))>.96)return false
    // 1440 x 900 with clock, lighting dock and a populated event feed.
    return !(y<-.77 && Math.abs(x)<.31 || x>.49 && y<-.51)
  }
  const clear=p=>!sight.blocked(view.camera.position,p)
  return {
    log(kind,id,action,other){
      if(kind==='classmate')add(id)
      if(kind!=='school')return
      if(id<24 && focus[id].includes(action))add(id)
      if(other!==id && (action==='search'||action==='debate'||(action==='whisper'&&other===13)) && focus[other].includes(action))add(other)
      if(['replay','trial','drill','repair','wrongJar'].includes(action))add(action==='wrongJar'?27:other)
    },
    update(ms){
      frames.push(ms)
      for(let i=0;i<jokers.length;i++){
        const id=academy.rooms[i].joker
        if(id!==jokers[i] && id>=0)gesture(id,'class prank')
        jokers[i]=id
      }
      if((academy.fed & ~fed) & (1<<14))gesture(14,'lunch roll')
      fed=academy.fed
      const started=academy.moments & ~moments
      if(started)for(let id=0;id<24;id++)if(started&(1<<id))gesture(id,'hobby')
      moments=academy.moments
      const game=academy.games.find(g=>g.target===9 && g.hide && g.age>=1)
      if(game && game!==lastHide){add(9);lastHide=game}
      if(step%hz===0){
        for(const [i,p] of [cabin,office,trap].entries())if(visible(p)&&clear(p))locations[i]++
      }
      for(const [id,f] of fish.entries()){
        const line=f.speech.visible?f.speech.text:null
        if(id===11 || id===16){
          const i=id===11?0:1,report=i?replies.Marshal:replies.Velour
          const speaking=line && (i?line==='Clean tag. Play on.':/Front cover\.|would sell the look\./.test(line))
          if(speaking && lastLine[id]!==line)report.spoken++
          if(!speaking || lastLine[id]!==line)streak[i]=0
          if(speaking && streak[i]<hz){
            streak[i]=visible(f.position)&&clear(f.position)?streak[i]+1:0
            if(streak[i]===hz)report.clear++
          }
        }
        if(line && lastLine[id]!==line && (line===profiles[id][2]||line===profiles[id][3])){
          rows[id].quotes++
          if(visible(f.position)&&clear(f.position))rows[id].quotedInView++
        }
        lastLine[id]=line
      }
      for(let i=pending.length-1;i>=0;i--){
        const item=pending[i],p=fish[item.id].position,r=rows[item.id]
        if(step-item.at>2*hz){pending.splice(i,1);continue}
        const inView=visible(p)
        item.run=inView?item.run+1:0
        if(!item.gesture && !item.framed && item.run>=hz*.6){r.framed++;item.framed=true}
        item.clear=inView&&clear(p)?item.clear+1:0
        if(item.clear>=hz*.6){
          if(item.gesture)item.gesture.clear++
          else {r.clear++;item.period.clear++}
          pending.splice(i,1)
        }
      }
      step++
    },
    result(){
      frames.sort((a,b)=>a-b)
      return {locations,byPeriod,gestures,replies,rows:Object.fromEntries(fish.map((f,i)=>[f.type.name,rows[i]])),
        ms:[.5,.95,.99].map(p=>+frames[Math.floor(frames.length*p)].toFixed(3))}
    }
  }
}
