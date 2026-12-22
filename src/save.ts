import * as z from 'zod/mini'
import { fishTypes } from './world/fishData.ts'
import { beats, parts, trees } from './world/drainData.ts'
import { trailIds } from './world/trails.ts'
import { landEdges, cricketCount, cricketName, patches } from './world/patches.ts'
import { edgeCount, sites } from './world/crabSites.ts'
import { algaeCount, designers, exits, floor, ground, looseLimit, sand, snailLimit } from './world/fashionData.ts'

const range=(from:number,to:number)=>z.number().check(z.gte(from),z.lte(to))
const component=range(-1.001,1.001)
const stone=z.tuple([range(-60,60),range(-16,8),component,component,component,component])
const count=z.int().check(z.gte(0),z.lte(1e9))
const edge=z.int().check(z.gte(0),z.lt(edgeCount))
const station=z.strictObject({edge,t:range(0,1)})
const site=z.int().check(z.gte(0),z.lt(sites.length))
const lane=z.enum(['bank','tree','sand','root'])
const area=range(-60,60)
const sighting=z.tuple([area,range(-12,0)])
const flight=z.tuple([area,range(0,24)])
const report=z.strictObject({
  base:z.optional(site),route:z.optional(lane),trap:z.optional(station),
  recon:z.optional(sighting),defence:z.optional(sighting),
  airRecon:z.optional(flight),airDefence:z.optional(flight),
})
export type Report=z.infer<typeof report>
const remaining=z.optional(range(0,180))
const intelLeft=z.strictObject({
  base:remaining,route:remaining,trap:remaining,recon:remaining,defence:remaining,
  airRecon:remaining,airDefence:remaining,
})
export const habitatDay=12*60
const deal=z.strictObject({
  state:z.enum(['active','retreat','immune','failed']),
  left:range(0,habitatDay),pokes:count,rest:range(0,90),
}).check(z.refine(d=>d.state==='failed'?d.left===0:d.left>0 && (d.state==='active' || d.pokes>0)))
const shrimp=z.strictObject({
  seed:count,team:z.union([z.literal(-1),z.literal(0),z.literal(1)]),
  role:z.enum(['wild','recon','defence']),tasks:count,meals:count,
  spot:z.tuple([area,range(-12,0),range(-16,8)]),
  hunger:range(0,100),fear:range(0,100),loyalty:range(0,100),intel:report,
  returning:z.boolean(),deal:z.optional(deal),
})
const shoal=z.array(shrimp).check(z.maxLength(7),z.refine(group=>{
  const roles=new Set(),names=new Set()
  let wild=0,pending=0
  for(const s of group){
    if((s.deal?.state==='active' || s.deal?.state==='retreat') && ++pending>1)return false
    if(names.has(s.seed) || (s.role==='wild')!==(s.team===-1))return false
    names.add(s.seed)
    if(s.team===-1){if(++wild>3)return false}
    else{
      const key=s.team+s.role
      if(roles.has(key))return false
      roles.add(key)
    }
  }
  return true
}))
const footing=(edges:number[])=>z.strictObject({edge:z.int().check(z.refine(i=>edges.includes(i))),t:range(0,1)})
const positive=z.int().check(z.gte(1),z.lte(1e9))
const dragonfly=z.strictObject({
  pilot:z.optional(z.literal(true)),
  seed:count,team:z.union([z.literal(-1),z.literal(0),z.literal(1)]),
  role:z.enum(['wild','recon','defence']),tasks:count,meals:count,rescues:count,
  spot:z.tuple([area,range(.01,24),range(-16,10)]),intel:report,
  hunger:range(0,100),fear:range(0,100),loyalty:range(0,100),cool:z.optional(range(0,90)),
})
const wing=z.array(dragonfly).check(z.maxLength(7),z.refine(rows=>{
  const jobs=new Set(),seeds=new Set()
  let wild=0,pilots=0
  for(const row of rows){
    if(row.pilot && (row.team!==-1 || ++pilots>1))return false
    if(seeds.has(row.seed) || (row.role==='wild')!==(row.team===-1) || row.rescues>row.tasks)return false
    seeds.add(row.seed)
    if(row.team===-1){if(++wild>3)return false}
    else{
      const key=row.team+row.role
      if(jobs.has(key))return false
      jobs.add(key)
    }
  }
  return true
}))
const landSite=footing(landEdges)
const plot=z.int().check(z.gte(0),z.lt(patches.length))
const meters={hunger:range(0,100),meals:count}
const garden=z.strictObject({
  tour:count,alibi:count,night:z.int().check(z.gte(-1),z.lte(1e9)),hunts:count,
  mode:z.enum(['home','cross','dine','chew','return','prowl','stalk','pounce','retreat']),
  site:landSite,goal:landSite,choice:plot,...meters,
  time:range(0,1e8),budget:range(0,240),tries:count,serial:positive,
  witness:z.string().check(z.maxLength(36)),target:z.int().check(z.gte(-1),z.lt(cricketCount)),
  missing:z.optional(z.strictObject({id:positive,day:positive,plant:plot})),
  crickets:z.array(z.strictObject({
    id:positive,site:landSite,plant:plot,alertness:range(0,100),returnDay:count,...meters,
  })).check(z.length(cricketCount)),
}).check(z.refine(g=>g.crickets.every(c=>c.id<=g.serial) &&
  new Set(g.crickets.map(c=>cricketName(c.id))).size===cricketCount))
const captures=z.tuple([count,count])
// Store the facts used to draw each row, including the shell ID at the time
// of a change. Rebuild captions and participant lists on read.
const minute=z.int().check(z.gte(0),z.lt(1440))
const recruit=z.union([z.strictObject({shrimp:count}),z.strictObject({dragonfly:count})])
export type Recruit=z.infer<typeof recruit>
const visitor=z.union([z.strictObject({cricket:positive}),recruit])
const major=z.enum(['vlad','carmilla'])
const hunter=z.enum(['gus','gandalf'])
const designer=z.int().check(z.gte(0),z.lt(designers.length))
const treeIndex=z.int().check(z.gte(0),z.lt(trees.length))
export type Visitor=z.infer<typeof visitor>
const runner=z.int().check(z.gte(0),z.lte(2))
const order=z.array(runner).check(z.maxLength(3),z.refine(a=>new Set(a).size===a.length))
const derby=z.strictObject({
  mixedCourse:z.optional(z.literal(true)),
  day:positive,stage:z.enum(['training','racing','solo','cancelled','podium','done','missed']),
  age:range(0,1e9),order,splits:z.array(range(0,3600)).check(z.maxLength(3)),starts:count,cancelled:count,
  previous:z.optional(z.strictObject({day:positive,order,cancelled:z.boolean()}).check(z.refine(p=>p.order.length===(p.cancelled?0:3)))),
  racers:z.array(z.strictObject({
    meter:range(0,100),hunger:range(0,100),wins:count,meals:count,progress:range(0,1),
    work:z.optional(count),routine:z.optional(z.enum(['count','calm','fluster','flourish','drill'])),
    reverse:z.boolean(),pace:range(.5,2),best:range(0,3600),shortBest:z.optional(range(0,3600)),
  })).check(z.length(3)),
  picks:z.array(runner).check(z.length(6)),correct:z.array(count).check(z.length(6)),
}).check(z.refine(d=>d.correct.every(n=>n<=d.starts) &&
  d.racers.reduce((n,r)=>n+r.wins,0)===d.starts &&
  d.order.length===d.splits.length &&
  (d.stage==='podium'||d.stage==='done'?d.order.length===3:
    d.stage==='racing'?d.order.length<3 && d.racers.every((r,i)=>d.order.includes(i)===(r.progress===1)):
    !d.order.length && (d.stage!=='solo'||d.racers[2].progress<1))))
const swimmer=z.int().check(z.gte(0),z.lt(fishTypes.length))
const student=z.int().check(z.gte(0),z.lt(24))
export const routineActions=['answer','trial','drill','replay','labDive','debate','tag','found','whisper','flight','lift'] as const
const classNote=z.tuple([minute,swimmer,z.enum(routineActions),swimmer])
const mantisEvent=z.enum(['debut','catch','miss','encore','private','duet','clap','fooled','seen','drop','fold','kind','taste','tumble','clue','scout','assist','gus','cheer','bow','early','late'])
const eventFact=z.union([
  z.tuple([z.literal('pixel'),z.enum(['practice','glass','clue','miss','escape','return','air','fall']),count]),
  z.tuple([z.literal('truth'),z.enum(['gus','gandalf','Ditto','Riff','Leto','Milo','crickets','vlad','carmilla']),count]),
  z.tuple([z.literal('mantis'),z.enum(['dahlia','marlowe']),mantisEvent,z.int().check(z.gte(0),z.lte(6e9)),count]),
  z.tuple([z.literal('derby'),runner,z.enum(['start','cancel','solo','win','focus','practice','escape','steady','boast','calm','fluster','flourish','drill'])]),
  z.tuple([z.literal('heckle'),z.union([z.enum(['octa','gus','gandalf','dahlia','Milo','Ditto','Leto','Riff','vlad','carmilla']),
    z.strictObject({fish:swimmer})]),z.int().check(z.gte(1),z.lte(26))]),
  z.tuple([z.literal('seahorseMeal'),runner,count]),
  z.tuple([z.literal('recap'),z.array(classNote).check(z.minLength(1),z.maxLength(16))]),
  z.tuple([z.literal('classmate'),student,z.union([z.enum(['Riff','gus','vlad','carmilla']),z.strictObject({hermit:designer}),z.strictObject({shrimp:count}),z.strictObject({dragonfly:count})])]),
  z.tuple([z.literal('school'),swimmer,z.enum([...routineActions,'search','return','sent','repair','exhibit','staff','assigned','ride','wrongJar','recital','relay','dance','solitude','exhibitFind','scrimmage','extra','forecast','survey','rumour']),swimmer]),
  z.tuple([z.enum(['gus','gandalf','vlad','carmilla','hat','jar','gusFly','gandalfFly','stash',
    'vladTag','carmillaTag','search','crumbs','found','lost','flip','help','signal','static','ice','lava',
    'prod','sulk','leaf','breakdown','assist','clue','strike'])]),
  z.tuple([z.enum(['seek','crossing']),z.boolean()]),
  z.tuple([z.literal('dodge'),positive,hunter]),
  z.tuple([z.literal('foiled'),hunter,count]),
  z.tuple([z.literal('spotted'),z.enum(['gus','octa']),positive]),
  z.tuple([z.enum(['race','raids']),count,count]),
  z.tuple([z.literal('runway'),z.int().check(z.gte(1),z.lt(1<<designers.length)),z.int().check(z.gte(0),z.lte(100))]),
  z.tuple([z.literal('trap'),major,z.enum(['leaf','spark','cage'])]),
  z.tuple([z.enum(['moveHQ','escort','free']),major]),
  z.tuple([z.literal('hire'),recruit,major,z.enum(['recon','defence'])]),
  z.tuple([z.literal('promotion'),recruit,major,z.int().check(z.gte(1),z.lte(3))]),
  z.tuple([z.enum(['extract','guard','discovery','decoy']),recruit,major]),
  z.tuple([z.literal('loss'),recruit,z.enum(['vlad','carmilla','octa']),z.nullable(major)]),
  z.tuple([z.literal('critique'),designer,z.enum(['gus','gandalf','octa']),z.boolean()]),
  z.tuple([z.literal('rivalry'),designer,designer]).check(z.refine(([,a,b])=>a!==b)),
  z.tuple([z.literal('lunch'),designer,positive]),
  z.tuple([z.literal('interview'),positive,z.union([z.string().check(z.maxLength(36)),visitor])]),
  z.tuple([z.enum(['newcomer','graze','rustle','unseen']),positive]),
  z.tuple([z.literal('dad'),z.enum(['Milo','Ditto','Leto','Riff'])]),
  z.tuple([z.literal('diversion'),hunter]),
  z.tuple([z.literal('peak'),treeIndex,positive]),
  z.tuple([z.literal('boop'),z.boolean()]),
  z.tuple([z.enum(['deal','immune','deadline','firstPoke']),count]),
  z.tuple([z.enum(['missing','warning','headStart','snailWin']),positive]),
  z.tuple([z.literal('salad'),z.union([z.string().check(z.maxLength(36)),visitor])]),
  z.tuple([z.literal('audience'),positive,z.string().check(z.maxLength(90))]),
  z.tuple([z.literal('rumour'),z.string().check(z.maxLength(90))]),
  z.tuple([z.enum(['climb','splash','fall']),treeIndex]),
  z.tuple([z.literal('part'),z.int().check(z.gte(0),z.lt(parts.length))]),
  z.tuple([z.literal('shell'),designer,positive]),
  z.tuple([z.literal('result'),count,count,z.boolean()]).check(z.refine(([,won,total])=>won<=total)),
])
export type EventFact=z.infer<typeof eventFact>
export type Reporter=(...fact:EventFact)=>void
export const eventLimit=100
const logEntry=z.tuple([positive,minute,eventFact])
export type LogEntry=z.infer<typeof logEntry>
export const archiveLimit=32
export function isMilestone([kind,id,action]:EventFact){
  switch(kind){
    case 'pixel':return id==='glass'||id==='clue'||id==='escape'||id==='return'
    case 'derby':return action==='win'||action==='cancel'||action==='solo'
    case 'school':return action==='ride'||action==='wrongJar'
    case 'mantis':return action==='duet'||action==='bow'||action==='debut'
    case 'race':case 'raids':case 'runway':case 'result':case 'peak':
    case 'immune':case 'missing':case 'jar':case 'boop':case 'seek':case 'unseen':
    case 'crossing':case 'found':case 'static':case 'vlad':case 'carmilla':return true
    default:return false
  }
}

const highlight=z.tuple([minute,
  z.enum(['gandalf','gus','vlad','carmilla','boop','hat','deal','immune','salad','missing','jar']),count])
  .check(z.refine(([,kind,id])=>kind==='missing'?id>0:kind==='boop'?id<=1:kind==='deal'||kind==='immune'||id===0))
export type Highlight=z.infer<typeof highlight>
export const highlightLimit=24
const quests={
  highlights:z.optional(z.array(highlight).check(z.maxLength(highlightLimit))),
  unseen:range(0,1e9),streak:count,buried:count,
  contract:z.optional(z.strictObject({seed:count,deal})),
  alibi:z.optional(z.string().check(z.maxLength(36))),missing:z.optional(positive),
}
const journal=z.strictObject({
  day:positive,start:captures,...quests,
  events:z.optional(z.array(logEntry).check(z.maxLength(eventLimit))),
  archive:z.optional(z.array(logEntry).check(z.maxLength(archiveLimit),z.refine(list=>list.every(e=>isMilestone(e[2]))))),
  last:z.optional(z.strictObject({
    day:positive,gus:count,gandalf:count,captures,
    confidence:z.array(z.int().check(z.gte(0),z.lte(100))).check(z.length(designers.length)),
    ...quests,
  })),
}).check(z.refine(j=>!j.last || j.last.day<j.day))
const hour=z.number().check(z.gte(0),z.lt(24))
const hermit=z.strictObject({
  site:footing(ground),shell:positive,hunger:range(0,100),confidence:range(0,100),
  meals:count,changes:count,wins:count,wants:z.optional(positive),
  heard:z.array(z.int().check(z.gte(1),z.lte(3e9))).check(z.maxLength(48),
    z.refine(keys=>new Set(keys).size===keys.length)),
})
const snail=z.strictObject({
  // A tip from Riff can send grazers up a bank before the ice alarm.
  site:footing([...floor,...exits]),shell:positive,hunger:range(0,100),meals:count,entry:range(0,1),
})
const fashion=z.strictObject({
  day:positive,seed:count,serial:positive,arrival:range(0,60),
  last:z.optional(z.strictObject({day:positive,score:range(0,100),winners:z.int().check(z.gte(1),z.lte(31))})),
  hermits:z.array(hermit).check(z.length(designers.length)),
  snails:z.array(snail).check(z.maxLength(snailLimit)),
  loose:z.array(z.strictObject({
    site:footing(ground),shell:positive,buried:z.optional(z.literal(true)),
  }).check(z.refine(s=>!s.buried || sand.includes(s.site.edge)))).check(z.maxLength(looseLimit)),
  algae:z.array(range(0,120)).check(z.length(algaeCount)),
}).check(z.refine(f=>{
  const ids=[...f.hermits,...f.snails,...f.loose].map(a=>a.shell)
  return ids.every(id=>id<=f.serial) && ids.length===new Set(ids).size && (!f.last || f.last.day<f.day)
}))
const sergeant=z.strictObject({
  site:station,goal:station,trap:z.optional(station),drop:z.optional(station),
  trapKind:z.optional(z.enum(['leaf','cage','spark'])),caged:z.optional(range(0,86400)),shock:z.optional(range(0,1.6)),
  base:z.optional(site),known:z.optional(z.union([site,z.literal(-1)])),moves:z.optional(count),
  checked:z.optional(z.int().check(z.gte(0),z.lt(1<<sites.length))),
  job:z.enum(['brief','set','guard','raid','haul','retreat','recover','search','return','intercept','patrol','move','scout']),
  intel:z.optional(report),reports:z.optional(count),meals:z.optional(count),
  intelLeft:z.optional(intelLeft),spent:z.optional(station),
  failures:z.optional(count),failedLane:z.optional(lane),
  setbacks:z.optional(z.array(z.strictObject({
    edge,lane,by:z.union([z.literal('crab'),z.literal('trap'),recruit]),haul:z.boolean(),
  })).check(z.maxLength(6))),
  lane,loot:z.enum(['none','stolen','own','new']),
  shells:count,captures:count,tags:count,sprung:count,plan:z.int().check(z.gte(0),z.lte(5)),
  balance:range(-60,60),wait:range(0,10),pause:range(0,6),dive:range(0,4),lastTrap:z.int().check(z.gte(-1),z.lte(16)),
})
const climb=z.union([z.enum(trailIds),z.custom<`drift-${number}`>(s=>typeof s==='string' && /^drift-[0-5]$/.test(s)),
  z.custom<`slate-${string}`>(s=>
  typeof s==='string' && /^slate-[a-z0-9-]{3,64}$/.test(s))])

const identity=z.int().check(z.gte(1),z.lte(6e9))
const game=z.enum(['ice','lava'])
const address=z.strictObject({edge:z.int().check(z.gte(0),z.lt(edgeCount+2)),t:range(0,1)})
const row=z.tuple([identity,z.string().check(z.maxLength(24)),count,count,count,count])
  .check(z.refine(a=>a[3]<=a[2] && a[5]<=a[4]))
const drain=z.strictObject({
  day:positive,night:z.int().check(z.gte(-1),z.lte(1e9)),peg:z.optional(address),aware:z.boolean(),
  crew:z.array(z.strictObject({
    site:address,goal:address,beat:z.enum(beats),wait:range(0,180),age:range(0,1e9),
    sea:z.optional(z.tuple([area,range(-12,0),area])),inside:z.optional(range(0,1)),
    meter:range(0,100),hunger:range(0,100),today:count,total:count,
  })).check(z.length(5)),
  recovered:z.boolean(),heights:z.array(range(0,12)).check(z.length(4)),tree:z.int().check(z.gte(0),z.lt(4)),
  part:z.int().check(z.gte(0),z.lt(parts.length)),attempts:count,cargo:z.boolean(),errand:z.int().check(z.gte(-1),z.lte(9)),
  rumour:z.strictObject({line:z.string().check(z.maxLength(90)),age:range(0,1e9),quiet:range(0,1e9),
    heard:z.array(identity).check(z.maxLength(64)),best:count,longest:range(0,1e9),serial:count}),
  radio:z.strictObject({
    scores:z.array(row).check(z.maxLength(96),z.refine(rows=>new Set(rows.map(r=>r[0])).size===rows.length)),
    rounds:z.tuple([count,count]),pending:z.optional(game),
    snailWins:z.optional(count),assists:z.optional(count),
    last:z.optional(z.strictObject({kind:game,winners:z.array(identity).check(z.maxLength(96)),
      entrants:z.array(identity).check(z.maxLength(96)),rescued:z.boolean()})),
  }),
})

// Shared by the browser and Node. Only durable habitat state crosses the wire.
const playbill=z.strictObject({
  day:positive,public:count,fooled:count,duets:count,
})
const mantis=z.strictObject({
  trail:climb,at:range(0,200),goal:z.int().check(z.gte(0),z.lt(32)),wait:range(0,300),
  hunger:range(0,100),meter:range(0,100),meals:count,credited:z.array(identity).check(z.maxLength(96)),
  record:count,run:count,quiet:range(0,120),dead:range(0,60),under:z.boolean(),shade:range(0,2),
})
const theatre=z.strictObject({
  day:positive,pair:z.tuple([mantis,mantis]),previous:z.optional(playbill),
  duets:count,kindness:count,ovations:count,clues:count,wins:count,plays:count,
  shared:z.boolean(),discovery:z.boolean(),interview:z.boolean(),curtain:count,
})
export const snapshot=z.strictObject({
  format:z.literal(1),
  camera:z.strictObject({
    mode:z.enum(['habitat','aquarium','ambient','manual','gus']),
    x:range(-60,60),y:range(-9,22),turn:range(-48,48),zoom:range(1,5),tour:range(0,1e9),
  }),
  clock:z.strictObject({
    // 'fixed' is accepted for saves from before lighting had its own setting.
    mode:z.enum(['cycle','local','fixed']),weather:z.enum(['auto','clear','rain','mist']),
    hour,fixedHour:z.optional(hour),day:positive,
  }),
  settings:z.strictObject({motion:z.boolean(),bubbles:z.boolean(),paused:z.boolean(),
    quietTalk:z.optional(z.boolean()),waterfall:z.optional(range(0,150)),wildlife:z.optional(range(0,150))}),
  stones:z.array(stone).check(z.length(6)),
  crabs:z.optional(z.tuple([sergeant,sergeant])),
  shrimp:z.optional(shoal),
  dragonflies:z.optional(wing),
  garden:z.optional(garden),
  theatre:z.optional(theatre),
  pixel:z.optional(z.strictObject({
    trail:climb,at:range(0,200),air:range(0,100),jumps:count,clues:count,escapes:count,
    attempts:count,learnAt:range(0,1e9),practiceAt:range(0,1e9),
    returnAt:range(0,1e9),glass:z.optional(z.tuple([range(0,1),range(0,1)])),
    water:z.optional(z.tuple([z.enum(['dive','float','rest','skim']),area,range(-16,1),range(-16,9)])),
  }).check(z.refine(s=>Number(!!s.returnAt)+Number(!!s.glass)+Number(!!s.water)<=1))),
  drain:z.optional(drain),
  derby:z.optional(derby),
  fashion:z.optional(fashion),
  journal:z.optional(journal),
  school:z.optional(z.strictObject({
    seed:count,day:positive,period:z.int().check(z.gte(0),z.lte(10)),
    roster:z.array(student).check(z.length(24),z.refine(a=>new Set(a).size===24)),
    scores:z.array(z.tuple([range(0,100),range(0,100),count])).check(z.length(fishTypes.length)),
    visitor:z.nullable(student),exhibit:z.nullable(z.tuple([positive,z.int().check(z.gte(0),z.lte(2)),count])),
    nextVisit:z.optional(positive),fed:z.optional(z.int().check(z.gte(0),z.lt(1<<24))),
    speakers:z.optional(z.array(z.tuple([z.int().check(z.gte(-1),z.lt(24)),range(0,45),z.int().check(z.gte(-1),z.lt(24))])).check(z.length(3))),
    presented:count,trial:z.int().check(z.gte(0),z.lte(2)),flights:count,
    lab:z.optional(z.tuple([student,range(0,6),range(0,2),z.union([z.literal(0),z.literal(1)]),range(.2,.5),range(.2,.5)])),
    lessons:z.array(z.tuple([range(0,45),count,z.int().check(z.gte(-1),z.lt(24))])).check(z.length(3)),
  })),
  fish:z.optional(z.array(z.tuple([area,range(-12,0),range(-16,8),range(-Math.PI,Math.PI),range(-1.2,1.2)]))
    .check(z.length(fishTypes.length))),
  gandalf:z.optional(z.strictObject({
    trail:z.optional(climb),perch:range(0,37),left:z.boolean(),hunger:range(0,100),embarrassment:range(0,100),
    unseen:range(0,1e9),best:range(0,1e9),leaf:range(0,20),
    day:z.int().check(z.gte(1)),today:count,meals:count,record:count,gusRecord:count,
    wins:count,gusWins:count,clears:count,attempts:count,
  }).check(z.refine(s=>s.trail!==undefined || (s.perch>=1 && s.perch<=13)))),
  octa:z.optional(z.strictObject({
    spot:z.tuple([range(-60,60),range(-12,4),range(-16,8)]),
    hunger:range(0,100),fun:range(0,100),meals:count,streak:count,best:count,pokes:count,
    spotted:count,games:count,wins:count,cooldown:range(0,200),
    beds:z.array(range(0,215)).check(z.maxLength(100)),
    jar:z.optional(z.strictObject({x:area,z:range(-16,8),age:range(0,5),told:z.boolean()})),
  })),
  gus:z.optional(z.strictObject({
    site:z.enum(['shelf','pool','mud']),
    temper:z.optional(z.int().check(z.gte(0),z.lte(3))), // First-generation saves
    hunger:z.optional(range(0,100)),crankiness:z.optional(range(0,100)),quiet:z.optional(range(0,20)),
    spot:z.optional(z.tuple([range(-49,49),range(-7,7),range(-Math.PI,Math.PI)])),
    day:z.int().check(z.gte(1)),today:z.int().check(z.gte(0)),meals:z.int().check(z.gte(0)),
  })),
})
export type Snapshot=z.infer<typeof snapshot>

// Older local saves could keep the Science result on screen after the
// speaker left. Discard just that animation. API writes stay strict.
export function restoreGuest(state:Snapshot){
  const school=state?.school
  if(school?.lab?.[0]===-1 && school.speakers?.[1]?.[0]===-1){
    return snapshot.parse({...state,school:{...school,lab:undefined}})
  }
  return snapshot.parse(state)
}

export const saveRequest=z.strictObject({
  revision:z.int().check(z.gte(0),z.lt(2147483647)),state:snapshot,
})
