import type { Fashion } from './fashion.ts'
import { names, type Name } from './drainData.ts'
import type { Resident } from './view.ts'

const residents={gus:'Gus',octa:'Octa',gandalf:'Gandalf',pumpkin:'Pumpkin',vlad:'Vlad',carmilla:'Carmilla'}

// Report the actor separately from the drawing and the words. The same
// radio, for example, can feature Riff, Ditto or Leto.
export type Subject=keyof typeof residents | Name | 'crickets' |
  {hermit:number} | {shrimp:number} | {snail:number}
export type Report=[icon:string,line:string,subject:Subject]

export function resolveSubject(f:Fashion,subject:Subject):{name:string,who:Resident}|undefined{
  if(subject==='crickets'){
    // Follow a detective without giving away who made the victim disappear.
    const c=f.garden?.crickets.find(c=>c.alive)
    if(c)return {name:c.name,who:{kind:'cricket',index:c.index}}
  }else if(typeof subject==='string'){
    if(subject in residents){
      const who=subject as keyof typeof residents
      return {name:residents[who],who}
    }
    return {name:subject,who:{kind:'family',index:names.indexOf(subject as Name)}}
  }else if('hermit' in subject){
    const h=f.hermits[subject.hermit]
    return {name:h.name,who:{kind:'hermit',index:h.index}}
  }else if('shrimp' in subject){
    // Recruits and snails reuse slots. Resolve the individual at click time.
    const s=f.lagoon.shrimp.find(s=>s.alive && s.seed===subject.shrimp)
    if(s)return {name:s.name,who:{kind:'shrimp',index:s.index}}
  }else{
    const index=f.snails.findIndex(s=>s.alive && s.shell===subject.snail)
    if(index>=0)return {name:'Snail '+subject.snail,who:{kind:'snail',index}}
  }
}
