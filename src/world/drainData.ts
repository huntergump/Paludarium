import type { Station } from './crabPaths.ts'

export const names=['Milo','Ditto','Leto','Riff','Splint'] as const
export type Name=typeof names[number]
export const colours=[0xfe9c35,0xc290ff,0x56afff,0xf55642,0xe7b57d]
export const trees=['West fork','Falls','Orchid','East fork']
export const at=(edge:number,t:number):Station=>({edge,t})
export const sewer=at(29,.93),box=at(25,.66),radio=at(25,.27)
export const buttons={lava:at(2,.11),ice:at(26,.94)}
export type Game=keyof typeof buttons
export const titles={lava:'The Floor Is Lava',ice:'The Water Is Frozen'}
export const rafts=[at(18,.94),at(0,.48),at(1,.56),at(2,.76),at(25,.6),at(25,.97)]
export const speakers=[at(17,.32),at(4,.73),at(24,.61)]
export const parts=[at(0,.44),at(2,.55),at(16,.52),at(25,.79),at(27,.26),at(29,.38)]
export const objects=['nut','bolt','coil','washer','wire','spring']
export const crumbs=[at(25,.13),at(2,.63),at(25,.92),at(1,.65),at(29,.29)]
export const beats=['idle','scout','climb','fall','back','salvage','repair','static','help','chat','food','search','home','sleep','listen','button'] as const
export const traits=['Adventure','Optimism','Feeling helpful','Rumour buzz','Certainty']
export const bios=[
  'A patient surfer with an ambitious tree habit. A big fall still counts as a great adventure.',
  'A scrap collector and radio engineer. Every crackle means genius, right up until the silence.',
  'A volunteer for absolutely everything. Nobody gets left upside down, especially family.',
  'The drain’s news desk. Evidence is optional. At the first hint of static, he dives to warn his snail friends.',
  'A forgetful old pirate with a wooden front leg named Lefty. Four turtles keep calling him Dad.',
]
