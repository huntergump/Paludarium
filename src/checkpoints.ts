import type { Snapshot } from './save.ts'

// A checkpoint contains the full snapshot. Only durable milestones and player
// choices justify an early write. Keep movement and routine chatter out of this key.
export function milestones(state:Snapshot){
  const {settings,camera,clock,crabs,gandalf,octa,garden,shrimp,journal}=state
  return JSON.stringify([
    settings,camera.mode==='manual'?camera:camera.mode,
    clock.mode,clock.weather,clock.fixedHour,clock.day,
    gandalf?.attempts,gandalf?.clears,octa?.games,octa?.wins,
    crabs?.map(c=>c.captures),garden?.hunts,garden?.serial,garden?.alibi,
    shrimp?.filter(s=>s.deal).map(s=>[s.seed,s.deal!.state,s.deal!.pokes]),
    journal?.contract?.deal.state,journal?.highlights?.at(-1),
    octa?.jar && [octa.jar.x,octa.jar.z,octa.jar.told],
    state.derby?.stage,state.theatre?.plays,
    state.drain?.radio.rounds,state.drain?.radio.pending,state.drain?.peg,
  ])
}

export class Checkpoints {
  private saved?:string
  private next=0
  private edits=0

  constructor(initial:Snapshot|null,now=Date.now()){
    if(initial?.journal && initial.clock.mode!=='fixed')this.commit(this.key(initial),now)
  }

  edited(){this.edits++}
  key(state:Snapshot){return this.edits+milestones(state)}
  due(key:string,paused:boolean,now=Date.now()){
    return key!==this.saved || (!paused && now>=this.next)
  }
  // Commit the key captured before the request. Edits made in flight are
  // still pending, and a failed request never advances the checkpoint.
  commit(key:string,started:number){
    this.saved=key
    this.next=started+12000
  }
}
