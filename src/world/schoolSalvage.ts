import { BoxGeometry, Group, Mesh, SphereGeometry, Vector3 } from 'three'
import { MeshData, V, sweep } from './mesh.ts'
import { bead } from './crabModel.ts'
import { keepsake, metal, rubber, salvage } from './keepsakes.ts'
import type { Uniforms } from './space.ts'
import { randomSource } from './habitat.ts'
import { cabin, cage, monitor, office } from './campus.ts'
import { openJar } from './jarModel.ts'

const {cos,sin,PI}=Math
const ink=0x182032,steel=0x516269,brass=0xd89b49,crust=0x914329,cream=0xe6d7aa,red=0xc14b30
const unit=new BoxGeometry(),round=new SphereGeometry(1,10,7)
const rod=(g:MeshData,c:number,r:number,...p:Vector3[])=>sweep(g,p,p.map(()=>r),7,c,salvage,0)
function block(g:MeshData,c:number,x:number,y:number,z:number,w:number,h:number,d:number,kind=salvage,angle=0){
  const start=g.xyz.length/3
  for(let i=0;i<24;i++){
    const p=V(0,0,0).fromBufferAttribute(unit.attributes.position,i)
    g.point(V(x+p.x*w*cos(angle)-p.y*h*sin(angle),y+p.y*h*cos(angle)+p.x*w*sin(angle),z+p.z*d),c,kind)
  }
  for(const i of unit.index!.array)g.indices.push(start+i)
}
function stud(g:MeshData,p:Vector3,r=.046,c=brass){
  bead(g,p,V(r,r,r),c,metal,0,round)
}
function panel(g:MeshData,c:number,p:Vector3[],kind=salvage){
  const base=g.xyz.length/3
  for(const v of p)g.point(v,c,kind)
  for(let i=2;i<p.length;i++)g.indices.push(base,base+i-1,base+i)
}
function loop(g:MeshData,p:Vector3,r:number,t:number,c:number){
  rod(g,c,t,...Array.from({length:33},(_,j)=>V(r*cos(j*PI/16),r*sin(j*PI/16),0).add(p)))
}

// The far end disappears into the bank. Cut out the side of the cabin
// before building its ribs so the class can enter between the torn edges.
function airframe(){
  const g=new MeshData(),random=randomSource(82)
  const flank=(x:number,a:number,lift=0)=>{
    const t=Math.max(0,(x-3.28)/2.53)
    const r=(2.15+lift)*Math.sqrt(Math.max(.03,1-t*t))
    return V(x,r*sin(a)-.04*x-.27*t, r*cos(a)+.04*x+.41*t)
  }
  const rows=106,steps=56,tau=2*PI
  const border:number[][]=[]
  for(let i=0;i<=rows;i++){
    const x=-10.06+i*.15
    border.push([-.871+.17*random()+.1*sin(x*5),.814+.16*random()+.06*cos(x*7)])
  }
  for(let k=0;k<2;k++){
    for(let i=0;i<=rows;i++)for(let j=0;j<=steps;j++){
      const x=-10.06+i*.15,a=tau*(j/steps-.5)
      const edge=border[i]
      const ripped=x>-2.82+.2*sin(j*2) && x<3.09+.13*cos(j*4) && a>edge[0] && a<edge[1]
      const pane=x>3.17 && x<5.1 && a>.18 && a<.86
      const c=k?(a<0?0x312829:0x23303a):pane?0x143441:
        Math.abs(a)<.115?red:Math.abs(a)<.22?brass:a<-.35?0x486466:cream
      const id=g.point(flank(x,a,k?-.092:0),c,k?rubber:pane?metal:salvage)
      if(i && j && !ripped)g.quad(id-steps-2,id-1,id,id-steps-1)
    }
  }
  // Exposed stringers, lap joints, and rivet heads.
  for(const x of [-8.66,-7.23,-5.92,-4.52,-3.1,-1.53,.06,1.56,3.18,5]){
    const cut=x> -3 && x<3
    const rib=(a:number,b:number)=>rod(g,cut?0x9f6848:steel,.05,
      ...Array.from({length:29},(_,i)=>flank(x,a+(b-a)*i/28,.016)))
    if(cut){rib(.99,5.29);rib(1.08,5.18)}
    else rib(0,tau)
    for(let j=-10;j<=10;j++){
      const a=j*.166
      if(!cut||Math.abs(a)>1.02)stud(g,flank(x+.119,a,.026),.034,0xb69b7a)
    }
  }
  for(const y of [-1.03,.1,1.18])rod(g,0x866344,.058,V(-2.96,y,-1.6),V(3.04,y-.14,-1.48))
  for(const x of [-8,-6.59,-5.2,-3.8]){
    const p=flank(x,.195)
    bead(g,p,V(.4,.49,.11),ink,metal,0,round)
    bead(g,p.clone().add(V(0,.014,.088)),V(.326,.385,.061),0x286470,metal,0,round)
    loop(g,p.clone().add(V(0,0,.07)),.399,.057,steel)
    rod(g,cream,.023,p.clone().add(V(-.18,.1,.141)),p.clone().add(V(.09,.27,.13)))
  }
  for(const x of [3.13,4.07,5.15]){
    rod(g,steel,.063,...Array.from({length:8},(_,j)=>flank(x,.086+j*.109,.055)))
  }
  for(const a of [.096,.865])rod(g,steel,.07,...Array.from({length:16},(_,j)=>flank(3.16+j*.132,a,.05)))
  for(const x of [3.38,4.36])rod(g,0x84c4c3,.04,flank(x,.52,.079),flank(x+.31,.72,.08))
  for(const s of [-1,1])for(let i=0;i<12;i++){
    const x=-2.72+i*.497,t=s*(.96+random()*.18)
    const a=flank(x,t),b=flank(x+.44,t),c=flank(x+random()*.4,t*.87,.23*random()+.06)
    panel(g,i%3===0?crust:brass,[a,b,c])
  }
  // Bent propeller and its ochre tip bands.
  const hub=V(5.85,-.5,.45)
  bead(g,hub,V(.36,.48,.49),steel,salvage,0,round)
  for(let i=0;i<3;i++){
    const a=i*tau/3+.32
    const p=(r:number,w:number)=>V(.14+w+.12*r*r,r*sin(a)-w*cos(a),r*cos(a)+w*sin(a)).add(hub)
    const length=i===2?1.39:2.18
    panel(g,ink,[p(.25,-.12),p(.89,-.22),p(length,-.11),p(length,.13),p(.85,.24),p(.28,.09)],rubber)
    panel(g,brass,[p(length-.22,-.14),p(length-.22,.15),p(length+.06,.11),p(length+.06,-.12)])
  }
  bead(g,hub.clone().add(V(.31,0,0)),V(.39,.309,.309),red,salvage,0,round)
  // A buckled wing, folded toward the viewer and lodged in the gravel.
  const wing=[V(-4,-1.07,1.37),V(1.17,-1.36,1.32),V(-.48,-4.05,3.37),V(-3.5,-4.4,3.36)]
  panel(g,0x6b7f7f,wing)
  rod(g,brass,.082,...wing,wing[0])
  for(let i=1;i<5;i++){
    const p=wing[0].clone().lerp(wing[1],i/5),q=wing[3].clone().lerp(wing[2],i/5)
    rod(g,steel,.022,p,q)
    for(let j=1;j<11;j++)stud(g,p.clone().lerp(q,j/11),.035,steel)
  }
  const stripe=(t:number,w:number)=>wing[0].clone().lerp(wing[3],t).lerp(
    wing[1].clone().lerp(wing[2],t),w).add(V(0,0,.025))
  for(const [t,c] of [[.59,cream],[.7,red]])panel(g,c,[stripe(t,0),stripe(t,1),stripe(t+.11,1),stripe(t+.11,0)])
  for(let j=0;j<6;j++){
    const p=wing[3].clone().lerp(wing[2],j/6)
    rod(g,steel,.06,p,p.clone().add(V(-.18,-.68-random(),.25)))
  }
  for(let j=0;j<4;j++)rod(g,ink,.024,V(2.79,-1.76,1.34),V(2.69+j*.085,-2.36,1.6),V(2.85+j*.165,-2.89+random()*.39,1.77))
  return g
}

function ironwork(){
  const g=new MeshData()
  const rodColour=(i:number)=>i%3===0?crust:steel
  for(const s of [-1,1]){
    for(const y of [-1.9,-1.53,1.32,1.86]){
      block(g,steel,0,y,s*1.16,4.03,.137,.122)
      block(g,steel,s*1.93,y,0,.144,.14,2.35)
    }
    for(let i=0;i<=6;i++)rod(g,rodColour(i),i%6?.057:.096,
      V(s*1.94,-2.31,i*.386-1.16),V(s*1.94-.077*sin(i),.14,i*.386-1.15),V(s*1.94,1.88,i*.386-1.16))
    for(const y of [-1.52,1.33,1.85])stud(g,V(s*1.94,y,1.25),.09)
    block(g,crust,s*1.13,0,1.16,.14,3.81,.15)
    for(const x of [1.43,1.69])block(g,steel,s*x,0,1.16,.074,3.66,.095)
  }
  for(let j=-6;j<=6;j++){
    const x=j*.291
    rod(g,rodColour(j),.054,V(x,-1.89,-1.16),V(x+.055*cos(x*3),.4,-1.15),V(x,1.85,-1.16),V(x,1.85,1.16))
  }
  block(g,steel,0,-1.96,0,4.03,.33,2.44)
  block(g,crust,0,-2.2,0,3.73,.38,2.26)
  loop(g,V(0,2.13,0),.34,.086,crust)
  block(g,brass,0,1.94,0,.4,.17,.41)
  // Single surviving hinge and a twisted door, swung out toward the glass.
  const door=(u:number,y:number)=>V(-1.16-.36*u+.04*y,y-.22*u,1.22+u*.89-.066*y)
  for(const y of [-1.45,1.31])rod(g,crust,.088,door(0,y),door(2.26,y))
  for(let i=0;i<=7;i++)rod(g,i%7?steel:crust,i%7?.057:.08,door(.32*i,-1.45),door(.32*i,1.31))
  for(const y of [-1.14,1.12])block(g,brass,-1.16,y,1.21,.29,.27,.25)
  loop(g,door(2.26,-.02),.146,.047,brass)
  for(let i=0;i<5;i++)loop(g,door(2.26,-.24-i*.181),.122,.034,steel)
  return g
}

function computer(){
  const g=new MeshData(),plastic=0xcbbd8c,pale=0xe3dcba
  block(g,plastic,0,0,-.98,3.17,2.64,.29)
  for(const s of [-1,1])block(g,plastic,1.49*s,0,0,.4,2.98,2.06)
  block(g,plastic,0,1.21,0,3.43,.58,2.09)
  block(g,plastic,0,-1.27,0,3.43,.92,2.09)
  block(g,steel,0,-1.84,0,2.34,.22,1.72)
  block(g,plastic,0,-2,0,3.16,.22,2.07)
  block(g,0x223136,0,0,-.822,2.63,1.91,.08,rubber)
  // CRT bezel with fractured tinted glass left in the rebate.
  for(const s of [-1,1]){
    block(g,pale,0,.075+s*.999,1.08,2.96,.226,.15)
    block(g,pale,s*1.456,.055,1.08,.19,2.09,.15)
    for(const y of [-.79,.91]){
      const p=V(s*1.33,y,1.076),a=Math.sign(y)
      for(let i=0;i<4;i++)panel(g,i%2?0x357677:0x204651,[p,V(s*(1.28-.22*i),y,1.049),V(s*(1.31-.13*i),y-a*(.46-.1*i),.99)],metal)
      rod(g,0x93cec4,.022,V(s*.59,y,1.094),V(s*1.22,y-.1*a,1.09),V(s*1.33,y-.41*a,1.09))
    }
    for(let i=0;i<10;i++)block(g,ink,s*1.701,.12,.62-i*.14,.034,1.89,.049,rubber)
  }
  for(let i=0;i<9;i++)block(g,ink,-1.26+.085*i,-1.29,1.064,.049,.23,.042,rubber)
  block(g,ink,.54,-1.23,1.065,1.44,.105,.047,rubber)
  block(g,red,1.24,-1.45,1.085,.22,.084,.062,metal)
  stud(g,V(-.31,-1.31,1.08),.069,0xa9e254)
  for(let i=0;i<3;i++)rod(g,[red,brass,steel][i],.028,V(-.81+.13*i,.948,.16),V(-.7,.33+.24*i,.12),V(-.47+.15*i,.18*i,.19))
  rod(g,ink,.063,V(1.67,-1.26,-.41),V(2.19,-1.58,-.31),V(2.46,-2.26,.66),V(2.14,-2.44,1.78),V(1.21,-2.37,2.01))
  block(g,steel,0,-2.35,1.78,3.24,.241,1.11)
  for(let j=0;j<4;j++)for(let i=0;i<14;i++){
    if((i*3+j*31)%9===1)continue
    block(g,i===13?red:plastic,i*.22-1.46,-2.21,1.46+j*.23,.201,.162,.197)
  }
  return g
}

export function classroomProps(group:Group,u:Uniforms){
  const mat=keepsake(u)
  function install(name:string,data:MeshData,p:Vector3){
    const m=new Mesh(data.build(),mat)
    m.position.copy(p)
    m.name=name
    group.add(m)
  }
  install('History · Flight 28',airframe(),cabin)
  install('Science · Broken computer',computer(),monitor)
  install('Survival · Bent cage',ironwork(),cage)
  const jar=openJar(u)
  jar.name='Stillwater’s office'
  jar.position.copy(office).y-=1.16
  jar.scale.setScalar(2.02)
  jar.rotation.z=-.038
  group.add(jar)
  const gravel=new MeshData(),rng=randomSource(161)
  bead(gravel,V(0,-1.48,-.18),V(1.36,.48,1.42),0x424447,rubber,0,round)
  for(let i=0;i<32;i++){
    const angle=rng()*PI*2,r=rng()*1.07
    bead(gravel,V(r*cos(angle),-1.09+rng()*.067,r*sin(angle)),V(.14,.11,.12),i%3?0x567358:0xe3ab77,rubber,0,round)
  }
  install('Mossy ledge',gravel,office)
}
