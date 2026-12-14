import { snapshot, type Snapshot } from './save'
import { account, type Account } from './account'

const path='/api/habitat'
const key='paludarium.v1'
type Session={account:Account|null,revision:number,state:Snapshot|null,elapsed:number}

function status(message:string){
  document.querySelector('#save-status')!.textContent=message
}

function localSession():Session{
  const raw=localStorage.getItem(key)
  if(!raw)return {account:null,revision:0,state:null,elapsed:0}
  const {state,revision,savedAt}=JSON.parse(raw)
  return {account:null,revision,state:snapshot.parse(state),elapsed:Math.max(0,(Date.now()-savedAt)/1000)}
}

export async function openHabitat():Promise<Session|undefined>{
  try{
    const user=await account()
    if(!user)return localSession()
    const response=await fetch(path,{
      method:user.signedIn?'POST':'GET',headers:await user.headers(),
      signal:AbortSignal.timeout(6000),cache:'no-store',
    })
    if(!response.ok)throw new Error()
    const {state,revision,elapsed}=await response.json()
    if(import.meta.env.DEV && !user.signedIn && !state){
      const old=localSession()
      if(old.state)return {...old,account:user,revision:0}
    }
    return {account:user,revision,elapsed,state:state===null?null:snapshot.parse(state)}
  }catch{
    // A failed load must never result in overwriting a good save with defaults.
    status('Your habitat could not be loaded. Saving is off until you reload.')
  }
}

// Ignore normal clock progression and the automatic camera tour when
// checking for edits. Include their precise values whenever we do save.
function signature(state:Snapshot){
  const {clock,camera,settings,stones,gus,octa,gandalf}=state
  // A moving meter alone shouldn't write a new revision every 1.5 seconds.
  const resident=gus && {...gus,quiet:undefined,hunger:Math.floor((gus.hunger??0)/10),
    crankiness:Math.floor((gus.crankiness??0)/10)}
  const trickster=octa && {...octa,spot:undefined,cooldown:undefined,beds:undefined,
    hunger:Math.floor(octa.hunger/10),fun:Math.floor(octa.fun/10)}
  const climber=gandalf && {...gandalf,perch:undefined,left:undefined,leaf:!!gandalf.leaf,
    best:Math.floor(gandalf.best/30),unseen:Math.floor(gandalf.unseen/30),
    hunger:Math.floor(gandalf.hunger/10),embarrassment:Math.floor(gandalf.embarrassment/10)}
  const crabs=state.crabs?.map(({shells,captures,tags,sprung,loot,trap,drop,base,known,checked,job,reports,meals,trapKind,caged,shock})=>
    [shells,captures,tags,sprung,loot,trap,drop,base,known,checked,job==='move',reports,meals,trapKind,!!caged,!!shock])
  const air=state.dragonflies?.map(d=>[d.seed,d.team,d.tasks,d.meals,Math.floor(d.hunger/10),d.intel])
  const shrimp=state.shrimp?.map(s=>[s.seed,s.team,s.role,s.tasks,s.meals,s.returning,
    Math.floor(s.loyalty/10),Math.floor(s.hunger/10),s.intel,s.deal?.state,s.deal?.pokes,
    s.deal && Math.ceil(s.deal.left/10)])
  const f=state.fashion
  const j=state.journal
  const g=state.garden
  const garden=g && [g.serial,g.tour,g.alibi,g.night,g.mode,g.hunts,g.crickets.map(c=>[c.meals,Math.floor(c.alertness/10)])]
  const journal=j && [j.day,j.last?.day,j.buried,j.streak,Math.floor(j.unseen/30),j.contract?.deal.state]
  const fashion=f && [f.day,f.serial,f.hermits.map(h=>[h.shell,h.heard.length,h.meals,h.wants,h.wins,
    Math.floor(h.confidence/10),Math.floor(h.hunger/10)]),f.snails.map(s=>[s.shell,s.meals]),
    f.loose.filter(s=>s.buried).map(s=>s.shell)]
  return JSON.stringify([settings,stones,resident,trickster,climber,crabs,shrimp,air,fashion,garden,journal,clock.mode,clock.weather,
    clock.day,clock.fixedHour,camera.mode==='manual'?camera:camera.mode])
}

export function autosave(session:Session,read:()=>Snapshot){
  let previous=!session.state?.journal || session.state.clock.mode==='fixed'?'':signature(read())
  let busy=false,queued=false,conflict=false,retryAt=0
  async function flush(leaving=false){
    if(conflict)return
    if(busy){queued ||= leaving;return}
    const state=read(), next=signature(state)
    if(!leaving && (Date.now()<retryAt || (previous===next && session.revision)))return
    busy=true
    try{
      const revision=session.revision
      if(!session.account){
        const current=JSON.parse(localStorage.getItem(key)??'null')
        conflict=(current?.revision??0)!==revision
        if(!conflict){
          localStorage.setItem(key,JSON.stringify({revision:revision+1,state,savedAt:Date.now()}))
          session.revision++
        }
      }else{
        const response=await fetch(path,{
          method:'PUT',headers:{'Content-Type':'application/json',...await session.account.headers()},
          body:JSON.stringify({revision,state}),keepalive:true,signal:AbortSignal.timeout(10000),
        })
        conflict=response.status===409
        if(!conflict){
          if(!response.ok)throw new Error()
          session.revision=(await response.json()).revision
          if(import.meta.env.DEV && !session.account.signedIn)localStorage.removeItem(key)
        }
      }
      if(conflict){
        status('Another tab has a newer save. Reload to continue from it.')
        return
      }
      previous=next
      status('')
    }catch{
      status('Unable to save changes. Retrying shortly.')
      retryAt=Date.now()+15000
      previous=''
    }finally{
      busy=false
      if(queued){queued=false;void flush(true)}
    }
  }
  window.setInterval(()=>{if(!document.hidden)void flush()},1500)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)void flush(true)})
  window.addEventListener('pagehide',()=>{if(!document.hidden)void flush(true)})
}
