import { CatmullRomCurve3, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { bed, randomSource, type Limb, type Stone, type XYZ } from './habitat.ts'
import { BARK, MeshData, ROCK, V, sweep } from './mesh.ts'
import { blade, frond, vine } from './plants.ts'
import { boulder } from './terrain.ts'
import { baseNodes, edgeCount } from './crabSites.ts'
import { ground } from './fashionData.ts'

export type Station={edge:number,t:number}
export type Leg=Station & {from:number}
export type Lane='bank'|'tree'|'sand'|'root'
const up=V(0,1,0)
const {clamp}=MathUtils

// The path is the top of the support, not the centre of its trunk.
// Share the same arc length and local frame with geometry and feet.
class Crossing {
  a:number
  b:number
  lane:Lane
  points:Vector3[]
  frames:Quaternion[]=[]
  length=0
  constructor(a:number,b:number,lane:Lane,knots:Vector3[]){
    this.a=a
    this.b=b
    this.lane=lane
    // Roll over the *outside* of ledges instead of crossing the solid
    // section below them. Approach the moss pocket from its open side.
    const descending=knots[knots.length-1].y<knots[0].y
    if(lane==='root' && a<12){
      const top=descending?knots[0]:knots[knots.length-1]
      const offset=V(a===0?-.15:a===3?.15:a===1?.77:-.74,0,descending?1.25:.45)
      const rim=top.clone().add(offset),bend=rim.clone().add(V(0,-.27,.13))
      if(descending){
        const side=rim.clone().add(V(0,-1.13,.09))
        const ledge=top.clone().add(V(offset.x,.012,.18))
        knots.splice(1,0,ledge,rim,bend,side)
      }else knots.splice(knots.length-1,0,bend,rim,top.clone().add(V(offset.x*.86,0,.07)))
    }
    const curve=new CatmullRomCurve3(knots)
    if(lane==='sand' && a!==10){
      const floor=curve.getSpacedPoints(130)
      for(const p of floor)p.y=bed(p.x,p.z)+.044
      curve.points=floor
      curve.updateArcLengths()
    }
    this.length=curve.getLength()
    this.points=curve.getSpacedPoints(Math.ceil(this.length/(b>=12?.12:.064)))
    const basis=new Matrix4()
    this.points.forEach((_,i)=>{
      const x=this.points[Math.min(i+1,this.points.length-1)].clone().sub(this.points[Math.max(0,i-1)]).normalize()
      // On a near-vertical trunk, crossing with world up would flip the
      // crab and its support at each bend. Transport the outward face.
      const z=x.clone().cross(up).normalize()
      if(lane==='root'){
        const along=this.length*i/(this.points.length-1)
        const d=descending?along:this.length-along
        const wrap=MathUtils.smoothstep(d,descending?.86:.42,descending?1.49:1.03)
        const tilt=1.28-.94*MathUtils.smoothstep(Math.min(along,this.length-along),.3,1.28)
        const normal=V((descending?1:-1)*Math.cos(tilt),0,Math.sin(tilt))
        normal.lerp(up,1-wrap)
        z.crossVectors(x,normal).normalize()
      }
      const y=z.clone().cross(x)
      this.frames.push(new Quaternion().setFromRotationMatrix(basis.makeBasis(x,y,z)))
    })
  }
  sample(t:number,p:Vector3,q?:Quaternion){
    const f=clamp(t,0,1)*(this.points.length-1),i=Math.min(this.points.length-2,Math.floor(f))
    if(q)q.slerpQuaternions(this.frames[i],this.frames[i+1],f-i)
    return p.lerpVectors(this.points[i],this.points[i+1],f-i)
  }
}

export class CrabPaths {
  readonly nodes=[
    V(-15.1,.69,4.14),V(-5.9,.45,2.73),V(5.85,.58,2.21),V(15.15,.78,4.31),
    V(-15.4,5.91,4.16),V(-5.8,6.42,2.24),V(5.66,5.56,1.43),V(15.9,5.02,4.43),
    ...[[-14.11,6.82],[-6.33,6.94],[6.13,5.4],[15.75,6.84]].map(([x,z])=>V(x,bed(x,z)+.044,z)),
    V(-23,10.2,4.6),V(23,11,4.5),
    ...[-23.5,22.7].map(x=>V(x,bed(x,7.23)+.044,7.23)),
    V(-31.2,.88,5.45),V(31.6,.76,5.51),
    V(-51.1,3.25,5.23),V(51.1,3.6,4.96),
  ]
  readonly edges:Crossing[]=[]
  private landings:Station[]=[]
  constructor(){
    const join=(a:number,b:number,lane:Lane,...points:XYZ[])=>{
      this.edges.push(new Crossing(a,b,lane,[this.nodes[a],...points.map(v=>V(...v)),this.nodes[b]]))
    }
    join(0,1,'bank',[-14.4,.68,4.13],[-13.4,.44,3.16],[-12.1,.68,3.84],[-9.77,.56,4.19],[-8.3,.36,3.57])
    join(1,2,'bank',[-4.4,.41,1.24],[-2.2,.28,.47],[.5,.39,.74],[2.1,.32,1.73],[3.85,.37,2.4])
    join(2,3,'bank',[7.7,.51,2.5],[9.8,.34,1.53],[11.4,.71,2.29],[13.4,.41,3.41],[14.45,.77,4.3])
    join(4,5,'tree',[-13.4,6.61,4.37],[-10.6,6.84,4.23],[-8.4,7.18,3.12])
    join(5,6,'tree',[-4.2,6.6,1.26],[-1.6,7.55,.94],[.7,7.47,1.48],[3.6,6.01,1.28])
    join(6,7,'tree',[7.41,5.76,2.04],[9.6,6.21,3.58],[11.6,5.95,4.26],[14.7,5.45,4.68])
    join(8,9,'sand',[-13,-8,7.17],[-10,-8,7.41],[-8,-8,7.55])
    join(9,10,'sand',[-5.2,-8,7.57],[-3.39,-8,7.55],[-1.8,-8,4.1],[1.74,-8,3.78],[4,-8,4.49])
    join(10,11,'sand',[6.79,-6.62,5.91],[7.62,-6.55,7.15],[9.04,-6.74,7.34],[10.72,-8,7.25],[12.9,-8,6.33])
    join(0,4,'root',[-15.04,1.19,3.74],[-14.7,1.73,3.72],[-14.71,3.33,4.63])
    join(1,5,'root',[-6.12,.98,2.37],[-6.65,1.74,2.18],[-6.91,3.75,2.58],[-5.57,5.34,2.71])
    join(2,6,'root',[6,.98,1.94],[6.57,1.92,1.72],[6.81,3.5,1.29],[5.37,4.6,1.84])
    join(3,7,'root',[15.34,1.47,3.86],[15.94,2.96,4.78])
    join(0,8,'root',[-14.36,-1.41,4.71],[-14.72,-4.19,5.21],[-14.02,-6.46,5.8])
    join(1,9,'root',[-6.13,-1.62,4.04],[-6.71,-3.17,4.1],[-5.82,-5.58,5.05])
    join(2,10,'root',[5.37,-1.47,3.2],[6.28,-3.8,4.1],[6.32,-5.55,4.48],[6.17,-7.85,4.93])
    join(3,11,'root',[14.48,-1.7,4.53],[14.83,-4.4,5.07],[15.78,-6.82,5.71])

    // The outer territories have two approaches to each bluff. Each
    // underwater hollow also has a walkable exit on the far side.
    for(const [bank,crown,hollow,island,bluff] of baseNodes){
      const s=bank?1:-1
      const top=this.nodes[crown].y,end=this.nodes[bluff]
      join(bank+4,crown,'tree',[17*s,6.3,5.28],[19*s,8.9,5.39],[21*s,top-.37,4.83],[22.5*s,top,4.59])
      join(bank,island,'bank',[16.75*s,.44,4.98],[19*s,.59,5.33],[22*s,.41,4.92],
        [24*s,.7,5.1],[27*s,.35,5.95],[29.1*s,.52,5.51])
      join(bank+8,hollow,'sand',[17.5*s,-8,7.45],[20.9*s,-8,7.37])
      join(island,hollow,'root',[30.5*s,.8,6.41],[30.2*s,-.22,6.82],[29.83*s,-2,6.35],
        [30.53*s,-4.8,6.34],[30.28*s,-6.13,5.01],[29.43*s,-6.84,4.83],
        [27.33*s,-7.19,s>0?4.75:6.65],[25.33*s,-7.53,s>0?5.11:7.15],[24.12*s,-7.9,6.7])
      join(crown,bluff,'tree',[25*s,10.42,4.18],[28*s,9.11,4.37],[30.6*s,8.98,4.7],
        [33*s,10.4,4.37],[36*s,11.12,4.04],[39.4*s,10.1,4.21],[41.3*s,8.44,4.15],
        [44.8*s,8.28,4.83],[47.11*s,7.75,4.96],[49.5*s,5.02,4.92],
        [50.32*s,end.y+.16,end.z],[50.78*s,end.y,end.z])
      // Leave a level shelf for the basket before the branch slopes up.
      join(island,bluff,'tree',[this.nodes[island].x+.9*s,this.nodes[island].y,5.52],
        [33.7*s,1.24,5.84],[36*s,2.91,5.99],[38.35*s,3.22,5.21],
        [40.8*s,2.38,4.91],[42.19*s,2.47,5.28],[45.8*s,3.86,5.74],[48*s,3.25,5.54],[50.5*s,end.y-.05,end.z])
      join(island,crown,'tree',[30*s,2.5,4.85],[28.55*s,5.96,5.64],[26.7*s,7.51,5.04],[25*s,9.56,4.53])
    }
    if(this.edges.length!==edgeCount)throw new Error('Crab route schema is out of sync')
    // Extend the sand only. These two dead ends need no new fort, rock
    // platform or spy route. Existing saved edge and node IDs stay put.
    for(const side of [-1,1]){
      const x=side*54
      const end=this.nodes.push(V(x,bed(x,7.46)+.044,7.46))-1
      join(side<0?14:15,end,'sand',[25*side,-8,7.55],[30*side,-8,7.46],
        [36*side,-8,7.55],[40*side,-8,7.42],[46*side,-8,7.54],[51*side,-8,7.32])
    }
    for(const [edge,e] of this.edges.entries()){
      this.landings[e.a]??={edge,t:0}
      this.landings[e.b]??={edge,t:1}
    }
  }

  station(node:number):Station{
    // Preserve the forward-facing frame at the original junctions.
    if(node<12)return {edge:3*Math.floor(node/4)+Math.min(node%4,2),t:node%4===3?1:0}
    return {...this.landings[node]}
  }
  node({edge,t}:Station){
    const path=this.edges[edge]
    return t===0?path.a:t===1?path.b:-1
  }
  point(p:Station,out=new Vector3(),q?:Quaternion){
    return this.edges[p.edge].sample(p.t,out,q)
  }
  dock(node:number,out:Vector3){
    out.copy(this.nodes[node])
    out.x+=Math.sign(out.x)*.55
    out.y+=.009
    return out
  }
  // Dijkstra from any point along a support, including a dropped shell.
  // A plan specifies the preferred crossing of the territorial boundary.
  route(from:Station,to:Station,prefer?:Lane,avoid=-1,groundOnly=false,risk?:ReadonlyMap<number,number>){
    type Option={id:number,cost:number,legs:Leg[]}
    const open:Option[]=[],seen=new Set<number>()
    const add=(state:Option,id:number,edge:number,start:number,t:number)=>{
      const p=this.edges[edge]
      const length=p.length*Math.abs(start-t)
      const toll=prefer && this.nodes[p.a].x*this.nodes[p.b].x<0 && p.lane!==prefer?70:0
      const cost=state.cost+(length?length+toll+(edge===avoid?95:0)+(risk?.get(edge)??0):0)
      open.push({id,cost,legs:length?[...state.legs,{edge,from:start,t}]:state.legs})
    }
    const entry={id:-1,cost:0,legs:[]},start=this.edges[from.edge]
    if(from.edge===to.edge)add(entry,-2,to.edge,from.t,to.t)
    add(entry,start.a,from.edge,from.t,0)
    add(entry,start.b,from.edge,from.t,1)
    while(open.length){
      open.sort((a,b)=>b.cost-a.cost)
      const best=open.pop()!,n=best.id
      if(n===-2)return best.legs
      if(seen.has(n))continue
      seen.add(n)
      for(const [i,e] of this.edges.entries()){
        if(groundOnly && !ground.includes(i))continue
        if(e.a!==n && e.b!==n)continue
        const at=e.a===n?0:1
        if(i===to.edge)add(best,-2,i,at,to.t)
        add(best,at?e.a:e.b,i,at,1-at)
      }
    }
    throw new Error('Disconnected crab habitat')
  }
}

// Narrow ledges, knotted limbs and exit roots. The centre strip of every
// upper face stays flush with the path while the mossy edges break up.
export function crabTerrain(paths:CrabPaths){
  const rng=randomSource(927),roots:Limb[]=[],rocks:Stone[]=[],sections=[]
  const leaves=new MeshData(),sprout=randomSource(879)
  let g=new MeshData()
  const rock=(p:Vector3,w:number,h:number,d:number)=>{
    const start=g.info.length
    const slate={center:p,radii:V(w,h,d),seed:Math.floor(rng()*1e6),moss:.96}
    rocks.push(slate)
    boulder(g,slate)
    // Even the smallest pieces here are mossy slate, not pale gravel.
    for(let i=start;i<g.info.length;i+=4)g.info[i]=ROCK
  }
  for(const [index,e] of paths.edges.entries()){
    if(e.lane==='sand' && e.a!==10)continue
    const stone=e.lane==='bank' || e.lane==='sand',n=stone?10:14
    const points:Vector3[]=[],radii:number[]=[]
    for(let i=0;i<e.points.length;i++){
      const t=i/(e.points.length-1),p=e.points[i],q=e.frames[i]
      const r=stone?.34+.085*Math.sin(i*.098):.175+.07*Math.sin(t*6+index)+.05*(1-t)
      const w=stone?.64+.14*Math.cos(i*.14)+.095*Math.sin(i*.31):r
      const top=V(0,r,0).applyQuaternion(q)
      points.push(p.clone().sub(top));radii.push(r)
      for(let j=0;j<=n;j++){
        const a=j*Math.PI*2/n
        const scale=1+.056*Math.sin(i*.16+j*1.3)+.028*Math.sin(i*.41-j*1.8)
        const y=stone && Math.cos(a)>0?Math.pow(Math.cos(a),.24):Math.cos(a)
        const local=V(0,r*(y*(j===0||j===n?1:scale)-1),w*Math.sin(a)*scale)
        const id=g.point(local.applyQuaternion(q).add(p),0xffffff,stone?ROCK:BARK,
          stone?.92:j/n,stone?y:t*e.length/5)
        if(i && j)g.quad(id-n-2,id-n-1,id,id-1)
      }
      if(stone && i%13===4){
        const side=rng()>.5?1:-1
        rock(V(0,-.37,w*side*.99).applyQuaternion(q).add(p),.46+rng()*.45,.17+rng()*.16,.31+rng()*.45)
      }
    }
    if(e.lane==='tree'){
      // Forks and hanging plants grow from the back of the crossing.
      for(const t of [.14,.48,.82]){
        const p=e.sample(t,V(0,0,0)).add(V(0,-.15,-.08))
        const s=sprout()>.5?1:-1
        const fork=p.clone().add(V(.57*s,.14+sprout()*.3,-.68))
        const tip=fork.clone().add(V(s*(.64+sprout()),.3+sprout()*.86,-.56))
        sweep(g,[p,fork,tip.clone().lerp(fork,.54).add(V(0,-.25,0)),tip],[.15,.12,.082,.008],10,0xffffff,BARK,t)
        for(let k=0;k<3;k++)frond(leaves,fork,3.18+sprout()*3,1+sprout(),sprout)
        if(sprout()>.3)vine(leaves,p,1.2+sprout()*1.2,sprout)
        for(let k=0;k<6;k++){
          const v=V(sprout()-.5,.38+sprout()*.54,-sprout()*.42)
          blade(leaves,fork,v,V(0,.28,0),V(1,0,.2),.18,k%2?0x32954c:0x8eb448,7,.8,.024,.5)
        }
      }
    }
    if(e.lane==='bank' || (e.lane==='root' && paths.nodes[e.b].y<0) || e.lane==='sand')roots.push({points,radii,seed:index})
    sections.push(g.build())
    g=new MeshData()
  }
  for(const [i,p] of paths.nodes.entries()){
    if(i>=20)continue // bare sand beyond the two outer hollows
    if(i>=12){
      const side=Math.sign(p.x)
      const below=p.clone().add(V(.24*side,-.32,0))
      if(p.y>2){
        // A broad bark fork supports the little shell basket alongside
        // the crab. Grow back into the island trees behind the landing.
        const perch=p.clone().add(V(side*.55,-.25,0))
        sweep(g,[p.clone().add(V(-side*.48,-.28,.04)),p.clone().add(V(0,-.32,0)),
          below,perch,perch.clone().add(V(side*.21,-.034,0)),perch.clone().add(V(side*.53,-.25,-.07))],
          [.18,.32,.317,.26,.22,.025],14,0xffffff,BARK,i)
        const anchor=below.clone().add(V(side*1.2,-1.35,-.14))
        sweep(g,[below,anchor,anchor.clone().add(V(side*1.86,-.47,-2.52))],[.21,.29,.2],11,0xffffff,BARK,i)
        vine(leaves,below,1.86,sprout)
      }else{
        rock(below,1.14,.36,.73)
        if(p.y>0)rock(below.clone().add(V(0,-.69,0)),1.85,.95,1.1)
      }
      for(let k=0;k<5;k++)frond(leaves,below.clone().add(V(0,.08,-.22)),3.3+sprout()*2.8,.57+sprout(),sprout)
      sections.push(g.build())
      g=new MeshData()
      continue
    }
    const fort=i===0 || i===3,water=i>=8
    if(fort)rock(p.clone().add(V(0,-.92,0)),1.56,1,1.08)
    // A pocket behind a mossy lip. Its low centre lets the eye stalks
    // clear the rim while the body is tucked down.
    if(!water && i<4)rock(p.clone().add(V(0,-.34,0)),fort?1.21:.85,.35,.76)
    if(i%4===1 || i%4===2){
      const z=water?.36:.32
      rock(p.clone().add(V(0,-.012,z)),.4,.181,.146)
      rock(p.clone().add(V(-.31,-.032,z)),.159,.24,.173)
      rock(p.clone().add(V(.32,-.02,z)),.19,.19,.177)
      for(let k=0;k<15;k++){
        const root=p.clone().add(V((rng()-.5)*.73,.036,z+.09))
        blade(leaves,root,V(.16*(rng()-.5),.055+rng()*.096,.07),V(0,.04,0),V(1,0,0),
          .035,k%2?0x6aaf37:0x47872b,4,.76,.006,.5)
      }
    }
    if(!water){
      const base=p.clone().add(V(0,-.13,i<4?-.52:-.14))
      for(let k=0;k<4;k++)frond(leaves,base,3.17+sprout()*3,.6+sprout()*(fort?1.8:.72),sprout)
    }
    sections.push(g.build())
    g=new MeshData()
  }
  return {sections,roots,rocks,leaves:leaves.build()}
}
