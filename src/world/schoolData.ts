import { office, cabin, monitor, cage } from './campus.ts'
export { office } from './campus.ts'
import { Vector3 } from 'three'
import { randomSource } from './habitat.ts'

export const profiles=[
  ["Excitement","Find a clear runway to the surface","How high is outside?","I need a boarding pass."], // Skiff
  ["Scorecard","Catch a change in the fly race","Gus takes the lead! Quietly!","That one was a yawn."], // Ticker
  ["Delivery streak","Deliver news to another class","Post for the far arch!","I did not read the margins."], // Postie
  ["Mastery","Answer a question in front","I know! What’s the question?","Would you like the long proof?"], // Zip
  ["Connection","Swim alongside a new friend","Two flashes means hello.","Was that you or the jar?"], // Lumi
  ["Synchrony","Match another swimmer’s turn","Five, six, fin, turn!","Nobody freestyle yet."], // Kite
  ["Ingenuity","Help with an experiment","It only leaks bubbles.","That rattle is a feature."], // Rivet
  ["Solitude","Find a moment alone","Present. Technically.","I liked it before the tour."], // Slink
  ["Intel","Spot a change in the shell war","Both sides think I’m a rock.","I’m a very alert rock."], // Latch
  ["Elusiveness","Keep out of a seeker’s sight","You found my spine. Try again.","The seat is occupied."], // Pell
  ["Chase fever","Tag a shrimp or a classmate","You get a head start. Three—","Wait. I’m it?"], // Capers
  ["Trend sense","Show off a tail flare","Chartreuse. I called it.","I called chartreuse."], // Velour
  ["Mischief","Get away with a prank","Going up?","Ground floor. Mostly ground."], // Jinks
  ["Inside scoop","Hear gossip after Stillwater leaves","She said “briefly.” Twice.","That was her quiet fin."], // Vera
  ["Comic timing","Get a laugh while upside down","The ceiling is filthy.","I am facing the board."], // Topsy
  ["Order","Recover something for show-and-tell","Has anyone lost a left?","Please sign with a fin."], // Buttons
  ["Fair play","Referee a fair game","The tail counts. See clause two.","I withdraw my whistle."], // Marshal
  ["Belonging","Play with another class","There’s space by my tail.","You can just watch, too."], // Loop
  ["Stage presence","Take a bow in front of an audience","Behold! A very thin rock.","My good side is both sides."], // Halo
  ["Provenance","Find a specimen for class","That dent predates lunch.","It belongs in a lesson."], // Sift
  ["Repertoire","Imitate the bell","Krrr— That was me.","I do an excellent Gus."], // Kazoo
  ["Precision","Measure a good hiding spot","From the root or the moss?","Gravity confirms my estimate."], // Plumb
  ["Evidence","Check a public clue in the mystery","A salad proves lunch.","When did the salad happen?"], // Docket
  ["Prediction streak","Predict a Science result","That one is due.","The stars have revised their answer."], // Aster
  ["Class spirit","Celebrate an answer from the class","We were there for history!","A record number of almosts!"], // Ms. Marigold
  ["Lab integrity","Finish an experiment","I’m only here until Friday.","Which Friday is confidential."], // Mr. Standish
  ["Readiness","Get the class back under cover","Cover hides the whole fish.","I counted that rock twice."], // Coach Pike
  ["Candour","Hear a student own up","I’ll wait for the true version.","Remarkably straight rows."], // Principal Stillwater
] as const
export const classes=['Ripple','Pebble','Reedbed']
export const subjects=['History','Science','Survival']
export const halls=[cabin.x,monitor.x,cage.x,office.x]
export const desk=(room:number,seat:number)=>{
  const high=seat<4
  if(room===0)return new Vector3(-49.88+.96*(seat%4)+(high?0:.12),high?-2.65:-3.79,high?3.57:4.44)
  return new Vector3(halls[room]-1.04+1.24*(seat%4)+(high?0:.26),high?-1.69:-3.42,high?4.8:5.83)
}
export const lectern=(room:number)=>room===0?new Vector3(-51.12,-3.08,3.61):new Vector3(halls[room]-1.87,-2.54,3.71)
export const visitor=office.clone().add(new Vector3(1.92,.15,.48))
export const lounge=[new Vector3(-1.68,-2.64,4.8),new Vector3(.13,-2.54,3.71),new Vector3(1.76,-2.84,5.18)]
export const periods=[
  [6,'passing',0,'First bell'],[7.5,'lesson',0,'Morning class'],
  [9,'recess',0,'Morning recess'],[10,'passing',1,'Class change'],
  [11.25,'lesson',1,'Midday class'],[12.75,'lunch',1,'Lunch'],
  [14.75,'passing',2,'Class change'],[16,'lesson',2,'Afternoon class'],
  [17.5,'recess',2,'Last recess'],[18.5,'home',2,'After school'],[19.75,'night',2,'Lights out'],
] as const
export function periodAt(hour:number){
  for(let i=periods.length-1;i>=0;i--)if(hour>=periods[i][0])return i
  return periods.length-1
}
export function roster(seed:number){
  // One of each archetype per class. Seat order is independent of the draw.
  const ids=[1,8,22,0,7,9,12,14,10,3,19,23,11,20,13,16,17,5,15,6,2,4,18,21]
  const groups:number[][]=[[],[],[]]
  const rng=randomSource(seed+1691)
  for(let i=0;i<ids.length;i+=3){
    const pool=ids.slice(i,i+3)
    for(const group of groups)group.push(pool.splice(Math.floor(rng()*pool.length),1)[0])
  }
  return groups
}
export function seating(group:number[],day:number,room:number){
  const rng=randomSource(day*7+room*123+group[0]*83)
  const students=group.slice()
  for(let i=students.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1))
    const temp=students[j]
    students[j]=students[i]
    students[i]=temp
  }
  for(const [index,seat] of [[3,0],[7,7],[8,4]]){
    const i=students.indexOf(index)
    if(i>=0){students[i]=students[seat];students[seat]=index}
  }
  return students
}
