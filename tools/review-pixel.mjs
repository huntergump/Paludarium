// One entry per actual Leto rescue. Pixel only reports the first clue per
// incarnation and can fall before he has time to report a miss.
const round=x=>+x.toFixed(4)
function distribution(xs){
  if(!xs.length)return
  xs.sort((a,b)=>a-b)
  const at=f=>round(xs[Math.floor((xs.length-1)*f)])
  return {n:xs.length,mean:round(xs.reduce((a,b)=>a+b,0)/xs.length),p50:at(.5),p95:at(.95),p99:at(.99),max:at(1)}
}
export function pixelReview(a,g,dt,timing=true){
  let ticks=0,window
  const time=()=>round(ticks*dt)
  let events=[],moves=[],durations={},costs={},slow={}
  const open=a.drain.onLetoFlip
  a.drain.onLetoFlip=()=>{
    open()
    window={at:time(),duration:round(a.gap),state:a.state,trained:!!a.jumps,version:a.version,prior:a.clues}
  }
  function finishWindow(result){
    window.result=result
    events.push(window)
    window=undefined
  }
  function record(name,ms){(costs[name]??=[]).push(ms)}
  function tick(day,hour){
    const {state,clues,jumps,sleeping,air}=a
    const searching=state==='land' && a.nextJump<=dt && (jumps || day+hour/24>=a.practiceAt) && a.retry<=dt
    const started=timing?performance.now():0
    a.update(dt,day,hour,g)
    if(timing){
      const ms=performance.now()-started
      record('pixel',ms)
      record(window?'opening':state==='glass'?'onPane':'elsewhere',ms)
      const action=searching?'launchSearch':state
      record('state-'+action,ms)
      if(ms>16.67)slow[action]=(slow[action]??0)+1
    }
    durations[state]=(durations[state]??0)+1
    if(jumps!==a.jumps)moves.push(['landed',time()])
    if(state==='chute' && a.state==='land')moves.push(['return',time()])
    if(air>0 && !a.air)moves.push(['air',time()])
    if(window){
      if(state==='glass')window.glass=true
      if(a.clues>clues){
        window.seen=time()
        window.sleeping=sleeping
        window.distance=round(Math.hypot((a.uv.x-g.seam.x)*g.width,(a.uv.y-g.seam.y)*g.height))
        window.reaction=round(a.reaction+dt)
      }
      if(state!=='away' && a.state==='away'){
        window.escaped=time()
        finishWindow('escaped')
      }else if(window.seen!==undefined && a.state!=='glass'){
        finishWindow(a.air===0?'outOfAir':'interrupted')
      }else if(!a.gap){
        finishWindow(window.seen!==undefined?(a.reaction>0?'reacting':a.entering?'entering':'walking'):
          window.glass?'outOfRange':window.state==='away'?'away':!window.trained?'learning':'offPane')
      }
    }
    ticks++
  }
  return {tick,cost:ms=>record('residents',ms),finish(){
    const result={events,moves,durations,slow,ms:Object.fromEntries(Object.entries(costs).map(([k,v])=>[k,distribution(v)]))}
    events=[];moves=[];durations={};costs={};slow={}
    return result
  }}
}
