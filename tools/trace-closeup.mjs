// Call with a fresh Playwright Page at 3440 × 1260, DPR 1, on the
// guest preview. Close the page after the run to remove the probes.
// The first pair in each result is the median and p95 frame interval (ms).
export async function trace(page,base='http://127.0.0.1:4194/'){
  await page.addInitScript(()=>{
    const proto=WebGL2RenderingContext.prototype
    let row,actual,compiled=0
    const reset=()=>row={cut:0,compile:0,draw:0,query:0,reads:0,samples:0,covered:0}
    reset()
    // Count the secondary viewport and newly compiled shaders by frame.
    // The trace observes WebGL calls without forcing GPU synchronisation.
    const frames=[]
    const long=[]
    if(PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')){
      new PerformanceObserver(list=>{for(const e of list.getEntries())long.push([Math.round(e.duration),...e.scripts.map(s=>Math.round(s.duration))])}).observe({type:'long-animation-frame'})
    }
    function next(now){
      if(actual && now>actual)frames.push({...row,dt:now-actual})
      actual=now
      reset()
      requestAnimationFrame(next)
    }
    requestAnimationFrame(next)
    for(const key of ['viewport','readPixels','drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','compileShader','getQueryParameter','beginQuery']){
      const orig=proto[key]
      proto[key]=function(...args){
        const result=orig.apply(this,args)
        if(key==='viewport'){
          if(args[0]>0 || args[1]>0)row.cut=1
        }else if(key==='readPixels')row.reads++
        else if(key==='compileShader'){row.compile++;compiled++}
        else if(key==='beginQuery')row.query++
        else if(key==='getQueryParameter'){
          if(args[1]===this.QUERY_RESULT){row.samples++;if(result)row.covered++}
        }else row.draw++
        return result
      }
    }
    window.sampleFrames=async n=>{
      frames.length=0
      while(frames.length<=n)await new Promise(r=>requestAnimationFrame(r))
      const set=frames.slice(1,n+1)
      const sum=k=>set.reduce((a,b)=>a+b[k],0)
      const durations=set.map(r=>r.dt).sort((a,b)=>a-b)
      return {ms:[.5,.95].map(q=>+durations[Math.floor(n*q)].toFixed(1)),late:set.filter(r=>r.dt>24).length,
        cut:sum('cut'),draw:Math.round(sum('draw')/n),queries:sum('query'),answers:sum('samples'),covered:sum('covered'),reads:sum('reads'),shaders:sum('compile'),total:compiled,long:long.splice(0).slice(-2)}
    }
  })
  await page.goto(base,{waitUntil:'domcontentloaded'})
  await page.locator('#arrival').waitFor({state:'detached',timeout:33000})
  if(await page.locator('#habitat-guide').isVisible())await page.keyboard.press('Escape')
  await page.keyboard.press('i')
  await page.locator('#fish-select').selectOption('24')
  const take=(n=120)=>page.evaluate(n=>window.sampleFrames(n),n)
  await page.waitForTimeout(2100)
  const follow=await take()
  await page.locator('#close-up').click()
  const transition=await take(100),initial=await take(),settled=await take()
  // Follow the same teacher into open water during lunch.
  await page.waitForTimeout(13000)
  const leaving=await take(),passing=await take()
  return {follow,transition,initial,settled,leaving,passing}
}

// Use a new page for each repetition. Keep these timings separate from
// trace(), which instruments WebGL and follows a different timeline.
// Optional Chromium sampling targets the inspected page only.
export async function pace(page,base='http://127.0.0.1:4194/',profile=false){
  await page.goto(base,{waitUntil:'domcontentloaded'})
  await page.locator('#arrival').waitFor({state:'detached',timeout:33000})
  if(await page.locator('#habitat-guide').isVisible())await page.keyboard.press('Escape')
  const sample=()=>page.evaluate(async()=>{
    const frames=[],canvas=document.querySelector('canvas')
    let last=await new Promise(requestAnimationFrame)
    for(let i=0;i<120;i++){
      const now=await new Promise(requestAnimationFrame)
      frames.push(now-last)
      last=now
    }
    frames.sort((a,b)=>a-b)
    return {ms:[60,114,118].map(i=>+frames[i].toFixed(1)),late:frames.filter(f=>f>24).length,
      buffer:[canvas.width,canvas.height]}
  })
  await page.waitForTimeout(2200)
  const ambient=await sample()
  await page.keyboard.press('i')
  await page.locator('#fish-select').selectOption('24')
  await page.waitForTimeout(2100)
  const follow=await sample()
  const session=profile?await page.context().newCDPSession(page):null
  try{
    await session?.send('Profiler.enable')
    await page.locator('#close-up').click()
    await page.waitForTimeout(2100)
    await session?.send('Profiler.start')
    const initial=await sample()
    let cpu
    if(session){
      const {profile:{nodes}}=await session.send('Profiler.stop')
      const parent=new Map()
      for(const n of nodes)for(const child of n.children??[])parent.set(child,n)
      const stack=n=>{
        const path=[]
        while(n && path.length<8){
          path.push(n.callFrame.functionName||'?')
          n=parent.get(n.id)
        }
        return path.join(' ← ')
      }
      cpu=nodes.sort((a,b)=>b.hitCount-a.hitCount).slice(0,10).map(n=>[stack(n),n.hitCount])
    }
    const settled=await sample()
    return {ambient,follow,initial,settled,cpu}
  }finally{
    await session?.detach()
  }
}
