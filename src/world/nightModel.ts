import { Group, Mesh, Quaternion, SphereGeometry, Vector3, type Frustum, type Material } from 'three'
import { bead, enamel } from './crabModel.ts'
import { MeshData, sweep, V } from './mesh.ts'
import { line } from './keepsakes.ts'
import { randomSource } from './habitat.ts'
import type { NightGarden } from './nightGarden.ts'
import { inView, ResidentRig, type Uniforms } from './space.ts'
import { pumpkinPatch } from './pumpkinPatch.ts'

const {sin,cos,PI}=Math
const shell=12,ink=0x1c101d,velvet=0x30202d,ember=0xff7517,honey=0xffbb45,umber=0x71361f
const white=0xfff8d4
const small=new SphereGeometry(1,10,7)
const ellipsoid=(g:MeshData,p:Vector3,r:Vector3,col:number,roll=0)=>bead(g,p,r,col,shell,roll,small)
function attach(parent:Group,g:MeshData,m:Material){
  const mesh=new Mesh(g.build(),m)
  parent.add(mesh)
  return mesh
}
function fur(g:MeshData,at:Vector3,out:Vector3,w:number,col:number){
  const i=g.point(at,col,15)
  g.point(at.clone().add(V(w,.2*w,w)),col,15)
  g.point(at.clone().add(out),col,15)
  g.indices.push(i,i+1,i+2)
}

function spider(){
  const g=new MeshData(),rand=randomSource(63)
  // The flame-coloured abdomen carries dark branching chevrons.
  const belly=(a:number,b:number,scale=1)=>V(-.157+.19*sin(a)*scale,.04+.144*cos(a)*cos(b)*scale,.152*cos(a)*sin(b)*scale)
  for(let i=0;i<=32;i++)for(let j=0;j<=56;j++){
    const a=PI*(i/32-.5),b=PI*(j/28-1),u=Math.abs(b)
    const marking=Math.abs(sin(12*a-1.6*u))
    const dark=u<.28+.21*cos(a*12) || (u<1.73 && marking<.38+.18*cos(u*6)) || u>2.32
    const tone=dark?velvet:u<1.22?ember:0xcd4714
    const k=g.point(belly(a,b),tone,shell,0,0,0,.83+.25*rand())
    if(i && j)g.quad(k-58,k-57,k,k-1)
    if(rand()<.3)fur(g,belly(a,b),belly(a,b,1.1).sub(belly(a,b)).add(V(-.012,0,0)),.0025,dark?ink:honey)
  }
  bead(g,V(.1,0,0),V(.166,.119,.158),velvet)
  for(const s of [-1,1]){
    ellipsoid(g,V(-.319,-.006,.047*s),V(.05,.024,.023),umber,-.39)
    for(let j=0;j<6;j++){
      const x=j*.043-.04
      const points=Array.from({length:7},(_,i)=>{
        const a=i*.22+.18
        const r=Math.sqrt(1-((x-.1)/.169)**2)
        return V(x+.023*sin(a),.117*r*cos(a),s*.159*r*sin(a))
      })
      sweep(g,points,[.003,.009,.011,.01,.008,.005,.002],6,j%2?0xb35722:honey,15,0)
    }
    ellipsoid(g,V(.238,-.041,.041*s),V(.064,.059,.041),0x48252a,-.6)
    // Two forward eyes, then three small reflective lenses on each side.
    for(const [x,y,z,r] of [[.229,.058,.047,.046],[.234,.024,.091,.022],[.192,.07,.099,.018],[.15,.088,.106,.014]]){
      const at=V(x,y,z*s)
      ellipsoid(g,at,V(1,1,1).multiplyScalar(r*1.19),ink)
      bead(g,at.clone().add(V(r*.17,.002,r*.14*s)),V(r,r,r),0x4b2830)
      ellipsoid(g,at.clone().add(V(.53*r,.22*r,s*.42*r)),V(r*.7,r*.75,r*.68),0x100d23)
      bead(g,at.clone().add(V(.97*r,.57*r,.72*r*s)),V(.24*r,.25*r,.2*r),white,14,0,small)
    }
  }
  return g
}

const colors=[0x7a923b,0xd27432,0x97562c,0xb49941,0x527856,0x805338]
function cricket(id:number){
  const g=new MeshData(),c=colors[(id-1)%colors.length]
  for(let i=0;i<7;i++){
    const r=.043+.017*sin(i*.54)
    ellipsoid(g,V(-.025*i,-.009+.004*i,0),V(.035,r*.82,r),i%2?c:0x6a3b26)
  }
  bead(g,V(.038,.015,0),V(.073,.067,.07),c)
  bead(g,V(.116,.033,0),V(.065,.072,.067),0x603626)
  for(const s of [-1,1]){
    line(g,[V(-.125,0,.026*s),V(-.197,.012,.043*s),V(-.242,.033,.061*s)],.0034,ink)
    line(g,[V(.017,.047,.049*s),V(.057,.031,.067*s),V(.082,.001,.052*s)],.0046,honey)
    const at=V(.138,.055,.045*s)
    bead(g,at,V(.042,.046,.033),ink)
    bead(g,at.clone().add(V(.01,.001,.007*s)),V(.035,.04,.03),0x20152c)
    bead(g,at.clone().add(V(.026,.019,.028*s)),V(.009,.011,.008),white,14,0,small)
    ellipsoid(g,V(.157,-.003,.018*s),V(.03,.019,.013),0xd69749)
    line(g,[V(.16,0,.032*s),V(.199,-.014,.06*s),V(.225,.001,.057*s)],.0038,umber)
  }
  return g
}

function limb(parent:Group,m:Material,s:number,j:number,large:boolean){
  const pivot=new Group()
  parent.add(pivot)
  const g=new MeshData(),lower=new MeshData()
  const hip=large?V(.198-.072*j,-.033,s*.081):V(.08-.057*j,-.019,s*.04)
  pivot.position.copy(hip)
  const rear=!large && j===2
  const spread=large?[.21,.088,-.081,-.218][j]:[.072,.007,-.1][j]
  const knee=large?V(spread,.13+.038*sin(j*1.7),(.13+.022*j)*s):
    rear?V(-.085,.128,.055*s):V(spread,.038,.048*s)
  const foot=large?V(spread*1.44,-.125,s*(.165+.051*j)):
    rear?V(-.185,-.054,.084*s):V(spread*1.22,-.054,.082*s)
  const ankle=foot.clone().lerp(knee,.19)
  const toe=foot.clone().add(V(spread*.25,0,s*(large?.033:.023)))
  const base=V(0,0,0)
  if(large){
    const joint=knee.clone().multiplyScalar(.33)
    sweep(g,[base,joint,knee.clone().multiplyScalar(.83),knee],[.035,.044,.041,.037],10,velvet,shell,0)
    ellipsoid(g,knee,V(.04,.04,.04),0x462328)
    for(const f of [.3,.87]){
      const start=knee.clone().multiplyScalar(f)
      sweep(g,[start,knee.clone().multiplyScalar(f+.068)],[.045,.043],10,f<.5?0xb75220:honey,shell,0)
    }
    const bend=knee.clone().lerp(ankle,.38).add(V(.01,.021,.026*s))
    sweep(lower,[knee,bend,ankle,foot,toe],[.034,.035,.024,.019,.011],10,velvet,shell,0)
    sweep(lower,[knee,knee.clone().lerp(bend,.59),bend],[.036,.039,.034],10,ember,shell,0)
    sweep(lower,[ankle,ankle.clone().lerp(foot,.36)],[.025,.023],9,honey,15,0)
    for(let i=0;i<18;i++){
      const a=i/18
      fur(g,knee.clone().multiplyScalar(a).add(V(0,.034,0)),V(-.012,.016+.008*sin(i*49),s*.013),.004,i%4?ink:honey)
      fur(lower,bend.clone().lerp(foot,a).add(V(0,.01,s*.021)),V(-.015,.02,s*.008),.0036,i%6?ink:ember)
    }
  }else{
    sweep(g,[base,knee.clone().multiplyScalar(.37),knee.clone().multiplyScalar(.85),knee],rear?[.022,.031,.019,.01]:[.008,.011,.008,.006],9,rear?0xad6129:umber,shell,0)
    if(rear){
      line(g,[V(.007,.008,s*.02),knee.clone().multiplyScalar(.44).add(V(0,0,s*.03)),knee.clone().add(V(0,0,s*.009))],.0045,0xfbd361)
      for(let i=1;i<8;i++)fur(lower,knee.clone().lerp(foot,i/9),V(-.019,.007,.004*s),.004,ink)
    }
    sweep(lower,[knee,ankle,foot,toe],[rear?.009:.005,.004,.004,.002],7,ink,15,0)
  }
  attach(pivot,g,m)
  const shin=attach(pivot,lower,m)
  shin.geometry.translate(-knee.x,-knee.y,-knee.z)
  shin.position.copy(knee)
  return (phase:number,walking:number,low:number)=>{
    // Opposite tripods on a cricket and alternating sets of four on Pumpkin.
    const a=phase+(j+(s===1?1:0))*PI
    const rise=Math.max(0,sin(a))*walking
    pivot.rotation.y=s*.21*cos(a)*walking
    pivot.rotation.x=-s*(.23*low+.28*rise)
    shin.rotation.x=-s*(.19*low+.12*rise)
    shin.rotation.z=-.12*cos(a)*walking
  }
}

const spin=new Quaternion().setFromAxisAngle(V(0,1,0),-PI/2)
export function nightModel(n:NightGarden,u:Uniforms){
  const group=new Group(),material=enamel(u)
  const beds=pumpkinPatch(n,u)
  const rigs=[n.pumpkin,...n.crickets].map((animal,i)=>{
    const large=i===0
    const rig=new ResidentRig(),body=new Group(),p=n.pumpkin,c=n.crickets[i-1]
    group.add(rig)
    rig.add(body)
    const carapace=attach(body,large?spider():cricket(c.id),material)
    let id=c?.id
    const legs=([-1,1] as const).flatMap(s=>Array.from({length:large?4:3},(_,j)=>limb(rig,material,s,j,large)))
    const arms=[-1,1].map(s=>{
      const g=new MeshData()
      if(large){
        const a=V(.076,.026,.044*s)
        sweep(g,[V(0,0,0),a,V(.119,-.057,.054*s),V(.151,-.071,.032*s)],[.028,.03,.023,.014],9,velvet,12,0)
        ellipsoid(g,a,V(.03,.032,.03),ember)
      }else{
        const feeler=Array.from({length:16},(_,j)=>{
          const t=j/15
          return V(.32*t,.19*sin(t*2.37)+.023*t,.11*s*t)
        })
        sweep(g,feeler,feeler.map((_,j)=>.004-.00018*j),5,ink,15,0)
      }
      const arm=attach(body,g,material)
      arm.position.set(large?.182:.157,large?-.043:.077,s*(large?.082:.018))
      if(large)return {s,arm}
      const wing=new MeshData()
      ellipsoid(wing,V(-.1,.004,0),V(.123,.019,.039),s>0?0x714123:0x8a4d22,-.05)
      for(let j=0;j<5;j++){
        const z=(j-2)*.013
        line(wing,[V(-.012,.011,0),V(-.075,.022,z),V(-.201,.016,z*.32)],.0019,j===0?honey:0xbe8145)
      }
      const cover=attach(body,wing,material)
      cover.position.set(.028,.051,.028*s)
      return {s,arm,cover}
    })
    const green=new MeshData()
    ellipsoid(green,V(.042,0,0),V(.074,.024,.037),0x87d42e,.28)
    line(green,[V(-.04,-.013,.014),V(.094,.023,.014)],.003,0xf6fa8a,15)
    const bite=attach(body,green,material)
    bite.position.set(large?.286:.195,large?-.051:-.01,0)
    const heading=V(0,0,1)
    return (lens?:Frustum)=>{
      rig.visible=(large || c.alive) && inView(lens,animal.position,1.5)
      if(!rig.visible)return
      if(!large && c.id!==id){
        carapace.geometry.dispose()
        carapace.geometry=cricket(c.id).build()
        id=c.id
      }
      const t=n.time+i*2.79
      const phase=animal.stride*(large?21:38),move=Math.min(1,animal.speed*.81)
      const eating=animal.eating>0
      const chew=eating?sin(t*21):0
      // A startled pause, then a conspicuously careful inspection with the palps.
      const inspect=large?Math.min(1,p.bluff*3,Math.max(0,2.42-p.bluff)*4):0
      const crouch=animal.tucked
      rig.position.copy(animal.position)
      rig.quaternion.copy(animal.facing)
      if(large && p.porch>.001)rig.quaternion.slerp(spin,p.porch)
      if(eating){
        const pose=Math.min(1,(3.5-animal.eating)*2,animal.eating*2)
        const front=heading.set(0,0,1).applyQuaternion(rig.quaternion).z
        rig.rotateY((front<0?.53:-.53)*Math.max(0,pose))
      }
      if(large && p.glance>0)rig.rotateY(.53*sin((2.3-p.glance)*2*PI/2.3))
      if(large && p.mode==='pounce')rig.translateX(.099*Math.min(1,p.time)**4)
      if(!large && c.tucked>.001){
        rig.position.z-=.24*c.tucked
        rig.position.y+=.013*c.tucked
      }
      if(!large && c.speech.visible)rig.rotateY(-.23+.14*sin(t*6))
      body.position.y=.006*sin(t*3)+move*.011*Math.abs(sin(phase))+.004*chew
      body.rotation.z=eating?.053+.073*chew-.28*Math.max(0,animal.eating-2.5):.038*cos(phase)*move
      body.rotation.x=.072*sin(phase)*move
      body.rotation.z-=inspect*(.14+.06*cos(t*7))
      for(const leg of legs)leg(phase,move,crouch)
      for(const {arm,s,cover} of arms){
        arm.rotation.z=large?.11*sin(t*4)+.32*chew:.19*sin(t*5+s)+.065*sin(t*14)
        arm.rotation.y=s*(.14*cos(t*3+s)+.1*chew)
        arm.rotation.z+=inspect*(.51+.22*sin(t*9+s))
        if(cover)cover.rotation.z=c.chirp?-.29-.14*cos(c.chirp*89):-.012+.032*sin(t*4)
      }
      bite.visible=eating
      bite.scale.setScalar(Math.min(1,animal.eating)*(large?1.6:.82))
      bite.rotation.z=.33+.18*chew
    }
  })
  return {group,beds:beds.group,update(lens?:Frustum){beds.update();for(const animate of rigs)animate(lens)}}
}
