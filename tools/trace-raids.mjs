// Optional instrumentation for tools/review-habitat.mjs. It is local to
// one simulated habitat and consumes no random draws in the full game.
export function traceRaids(game,flies,stage,mode){
  if(!['full','no-tags','no-lure'].includes(mode))throw new Error('Unknown CRAB_REVIEW mode: '+mode)
  // Failed tag attempts don't receive promotions. Scouts can still report
  // and crews can still open cages. Direct encounters and traps are intact.
  if(mode==='no-tags')game.defend=()=>false
  if(mode==='no-lure'){
    if(!stage)throw new Error('The lure control requires the mantises')
    flies.entice=()=>false
  }
  // Seconds from first dawn, actor, event, job, cargo, base, path edge,
  // horizontal position, consecutive failures, last known rival base.
  let time=0,events=[]
  const entry=(c,kind)=>[time,c.major,kind,c.job,c.loot,c.base,c.site.edge,
    +c.position.x.toFixed(1),c.failures,c.known]
  const tag=game.tag.bind(game)
  // The baseline shell game predates patrol waits and decoys.
  if(game.clearToGo){
    const fork=game.fork.bind(game)
    game.fork=(c,foe)=>{
      fork(c,foe)
      if(c.watching)events.push(entry(c,'watch'))
    }
    const clear=game.clearToGo.bind(game)
    game.clearToGo=(c,foe)=>{
      const watching=c.watching
      clear(c,foe)
      if(watching && !c.watching)events.push(entry(c,'clear'))
    }
    const send=game.sendScout.bind(game),draw=game.drawGuard.bind(game)
    game.sendScout=c=>{
      events.push(entry(c,c.lane==='sand'?'sendShrimp':'sendAir'))
      send(c)
    }
    game.drawGuard=(c,scout)=>{
      events.push(entry(c,'shrimp' in scout?'waterFeint':'airFeint'))
      draw(c,scout)
    }
  }
  game.tag=(owner,raider,trapped,recruit)=>{
    const kind=trapped?'trap':!recruit?'crab':'shrimp' in recruit?'shrimp':'dragonfly'
    events.push(entry(raider,kind))
    return tag(owner,raider,trapped,recruit)
  }
  const arrive=game.arrive.bind(game)
  game.arrive=(c,foe)=>{
    // Keep the approach in the trace, classify by what actually changed.
    const event=entry(c,c.job),captures=c.captures,moves=c.moves,drop=foe.drop
    const result=arrive(c,foe)
    if(c.captures>captures)event[2]='capture'
    else if(c.moves>moves)event[2]='move'
    else if(event[3]==='raid'||event[3]==='scout'){
      if(c.loot==='stolen')event[2]=drop?'retake':'pickup'
      else event[2]=c.job==='scout'?'miss':'empty'
    }else return result
    events.push(event)
    return result
  }
  const brief=game.brief.bind(game)
  game.brief=(team,intel,scout)=>{
    const crab=game.pair[team],before=crab.known
    const result=brief(team,intel,scout)
    events.push(entry(crab,before!==crab.known?'locate':'intel'))
    return result
  }
  const fresh=()=>({states:{},failures:0,holding:0,unknown:0,empty:0,far:0,dropped:0})
  let samples=game.pair.map(fresh)
  return {
    step(t){
      time=t
      for(let i=0;i<2;i++){
        const c=game.pair[i],s=samples[i]
        s.states[c.job]=(s.states[c.job]??0)+1
        s.failures=Math.max(s.failures,c.failures)
        s.holding+=Number(c.loot==='stolen')
        s.unknown+=Number(c.known<0)
        s.empty+=Number(!c.shells)
        s.far+=Number(c.base>=3)
        s.dropped+=Number(!!c.drop)
      }
    },
    finish(){
      const result={mode,stage:!!stage,events,samples}
      samples=game.pair.map(fresh)
      events=[]
      return result
    }
  }
}
