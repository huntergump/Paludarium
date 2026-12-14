import { edgeCount } from './crabSites.ts'

// Stable IDs shared with the habitat save. The first five shells belong
// to the founders. All later arrivals keep their shell ID through trades.
export const designers=['Bijou','Dapper','Moxie','Velvet','Basilio'] as const
export const palette=[
  ['Coral',0xff4c32],['Gold',0xffbf17],['Green',0x48ee58],
  ['Blue',0x259dff],['Violet',0xb55aff],['Pink',0xff5095],
] as const
export const patterns=['ribbons','pearls','flames'] as const
export const beaches=[0,1,2,18,25]
export const margins=[edgeCount,edgeCount+1]
export const floor=[19,6,7,8,26,...margins]
export const sand=floor.filter(edge=>edge!==8) // Edge 8 is raised slate.
export const exits=[13,14,15,16,20,27]
export const ground=[...floor,...beaches,...exits]
export const snailLimit=20,looseLimit=18,looseReserve=8,algaeCount=26

// A stable draw for an individual, independent of the order in which the
// camera visits the residents or a school is restored.
function hash(n:number){
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return (n^(n>>>16))>>>0
}
export function favourite(seed:number,day:number,resident:number){
  return hash(hash(resident)^hash(seed+day))%palette.length
}
export function design(seed:number,id:number){
  const n=hash(seed^hash(id)),size=palette.length
  const main=id<=23?(id-1+seed)%size:n%size
  const other=(main+1+(n>>>12)%(size-1))%size
  const dual=id<=23?id>8:(n>>>8)%100<55
  return {id,main,accent:dual?other:main,pattern:(n>>>18)%patterns.length}
}
export type Shell=ReturnType<typeof design>
export function matches(shell:Shell,colour:number){return colour===shell.main || colour===shell.accent}
export function colours(shell:Shell){
  return palette[shell.main][0]+(shell.accent===shell.main?'':' & '+palette[shell.accent][0])
}
