import { Group, MathUtils, Mesh, Vector3, type Frustum, type Raycaster, type ShaderMaterial } from 'three'
import { bead, enamel } from './crabModel.ts'
import { MeshData, sweep, V } from './mesh.ts'
import { pipe, type Lagoon, type Shrimp } from './shrimp.ts'
import { inView, ResidentRig, type Uniforms } from './space.ts'

const {sin,cos,PI}=Math
const ink=0x190e27,cream=0xffefac,pearl=0xfff6dd
const tube=(g:MeshData,points:Vector3[],r:number[],tint:number)=>sweep(g,points,r,7,tint,15,0)
const mesh=(parent:Group,g:MeshData,material:ShaderMaterial)=>{
  const m=new Mesh(g.build(),material)
  parent.add(m)
  return m
}

// A flanged, verdigris-coated elbow. The open bore is wider than a new arrival.
export function pipeGeometry(){
  const g=new MeshData()
  sweep(g,pipe.points,pipe.radii,24,0x357667,12,0)
  const end=pipe.points.at(-1)!
  const rim=(z:number,r:number,w:number,color:number)=>{
    const loop=[]
    for(let i=0;i<=40;i++)loop.push(end.clone().add(V(r*cos(i*PI/20),r*sin(i*PI/20),z)))
    tube(g,loop,loop.map(()=>w),color)
  }
  bead(g,end.clone().add(V(0,0,-.037)),V(.302,.302,.041),0x081820,15)
  rim(-.16,.271,.041,0x163e3f)
  rim(-.126,.273,.017,0xcb8346)
  rim(.014,.269,.062,0xb07447)
  rim(.068,.265,.022,0xf0b35a)
  rim(.017,.211,.014,0x152e30)
  for(let i=0;i<8;i++){
    const a=i*PI/4
    bead(g,end.clone().add(V(.268*cos(a),.268*sin(a),.075)),V(.029,.029,.02),0x487876,12)
  }
  for(let i=0;i<17;i++){
    const a=i*.87
    bead(g,end.clone().add(V(.19*sin(a),.235+.057*cos(3*a),-.38+.17*cos(a))),
      V(.06,.044,.067),i%3?0x729b31:0x9fb738)
  }
  return g.build()
}

function animal(s:Shrimp,root:Group,material:ShaderMaterial,octa:Vector3){
  const body=new Group(),shell=new MeshData()
  root.add(body)
  const [,paint,shade]=s.paint
  const mark=s.pattern
  const feelers:Group[]=[],feet:Group[]=[],tail:Group[]=[]
  // Local +X is the rostrum. The overlapping tergites curl progressively
  // towards the swimmerets, with a broad, five-lobed fan behind them.
  bead(shell,V(.005,0,0),V(.064,.042,.036),paint)
  bead(shell,V(.044,-.012,0),V(.035,.026,.028),shade)
  tube(shell,[V(.012,.025,0),V(.056,.027,0),V(.109,.04,0)],[.018,.011,.0004],paint)
  for(let i=0;i<4;i++){
    const x=.048+i*.012
    tube(shell,[V(x,.027+.002*i,0),V(x+.008,.046,0)],[.005,.0001],cream)
  }
  for(const side of [-1,1]){
    const z=side*.032
    tube(shell,[V(.042,.005,z*.6),V(.059,.02,z)],[.012,.007],shade)
    bead(shell,V(.06,.022,z),V(.017,.018,.015),ink,15)
    bead(shell,V(.061,.026,z*1.37),V(.007,.007,.004),pearl,14)
    bead(shell,V(.039,-.002,z),V(.009,.004,.0026),cream,15)
    if(mark==='bands')bead(shell,V(-.016,.004,z),V(.012,.032,.005),cream,15,-.31)
    if(mark==='freckles')for(let i=0;i<7;i++){
      const x=-.029+i*.009
      bead(shell,V(x,.006+.014*sin(i*4),z*(1+.09*cos(i))),V(.004,.005,.004),cream,15)
    }
    if(mark==='pinstripes')tube(shell,[V(-.041,.011,z*.71),V(.004,.009,z*1.14),V(.04,.003,z*.98)],[.002,.004,.001],cream)
    const feeler=new Group(),whip=new MeshData()
    body.add(feeler)
    feeler.position.set(.063,-.002,.017*side)
    tube(whip,[V(0,0,0),V(.041,.002,.012*side),V(.091,.035,.016*side),V(.148,.062,.045*side),
      V(.188,.059,.082*side)],[.0037,.003,.002,.0012,.00028],cream)
    tube(whip,[V(0,0,0),V(.048,.004,.03*side),V(.105,-.019,.046*side)],[.0034,.0021,.0003],paint)
    mesh(feeler,whip,material)
    feelers.push(feeler)
    for(let i=0;i<5;i++){
      const leg=new Group(),data=new MeshData()
      body.add(leg)
      leg.position.set(.048-i*.016,-.023,side*.014)
      const tip=.055-.017*i
      tube(data,[V(0,0,0),V(.013,-.013,.018*side),V(tip*.77,-.032,side*.034),
        V(tip,-.049,.03*side)],[.0054,.004,.0028,.001],i<2?cream:shade)
      if(!i)tube(data,[V(tip*.77,-.032,side*.034),V(tip,-.037,side*.027)],[.003,.0002],cream)
      mesh(leg,data,material)
      feet.push(leg)
    }
  }
  if(mark==='saddle')bead(shell,V(-.021,.016,0),V(.022,.029,.035),cream,15,.3)
  mesh(body,shell,material)
  let parent=body
  const paddles:Group[]=[]
  for(let i=0;i<6;i++){
    const joint=new Group(),data=new MeshData()
    parent.add(joint)
    joint.position.x=i?-.021:-.036
    const w=.036-.0029*i
    const banded=mark==='bands' && i%2===1
    bead(data,V(-.009,0,0),V(.021,w,w*.88),banded?cream:i%2?shade:paint)
    for(const side of [-1,1]){
      const spot=mark==='freckles'?.005:mark==='pinstripes'?.004:.0027
      bead(data,V(-.009,.005,w*.85*side),V(mark==='pinstripes'?.014:spot,spot,.0028),banded?shade:cream,15)
    }
    const fin=new Group(),finData=new MeshData()
    fin.position.y=-w*.7
    joint.add(fin)
    for(const side of [-1,1])bead(finData,V(-.008,-.012,.008*side),V(.005,.019,.004),i%2?cream:paint,15,-.47)
    mesh(fin,finData,material)
    paddles.push(fin)
    mesh(joint,data,material)
    parent=joint
    tail.push(joint)
  }
  const fan=new MeshData()
  for(let i=-2;i<=2;i++){
    const end=V(-.067+.006*Math.abs(i),.003+.003*i*i,.023*i)
    tube(fan,[V(-.007,0,0),end.clone().multiplyScalar(.69),end],[.004,.012,.002],i%2?shade:paint)
    bead(fan,end.clone().multiplyScalar(.89),V(.005,.007,.006),cream,15)
  }
  mesh(parent,fan,material)
  let yaw=s.index%2?PI:0,lastAge=s.age
  const glance=new Vector3()
  return ()=>{
    const t=s.age,swim=Math.min(1,s.velocity.length()),flip=Math.min(1,s.flip*3)
    const vel=s.velocity
    const backwards=s.flip && !s.jab
    const listener=s.order==='bargain'?octa:s.greeting?s.colleague?.position:undefined
    if((swim>.16 || listener) && !s.shot){
      const facing=listener?glance.subVectors(listener,s.position):vel
      const angle=Math.atan2(-facing.z,facing.x)+(backwards?PI:0)-yaw
      yaw+=Math.atan2(sin(angle),cos(angle))*(1-Math.exp(-(t-lastAge)*15))
    }
    lastAge=t
    const roll=MathUtils.clamp(Math.atan2(vel.y,Math.hypot(vel.x,vel.z)+.02),-.89,.89)
    body.rotation.set(.13*sin(t*3),yaw,s.shot?-.7:swim*roll*(backwards?-1:1)-.19*s.hiding,'YXZ')
    body.position.y=.009*sin(4*t)*(1-swim)-s.hiding*.025
    for(const [i,joint] of tail.entries()){
      joint.rotation.z=(i<2?-.04:.147)+.042*sin(t*6-i)+flip*(.24+.17*sin(t*25-i*.35))+.095*s.hiding
      joint.rotation.y=.071*sin(6*t-i*.63)
      paddles[i].rotation.z=(.33+.58*swim)*sin(t*(17+8*swim)-i*1.43)
    }
    const tap=MathUtils.smoothstep(s.jab,.49,.7)-MathUtils.smoothstep(s.jab,.74,.98)
    feelers.forEach((f,i)=>{
      f.rotation.z=.19*sin(t*2.9+i*2)-s.hiding*.36+.33*tap
      f.rotation.y=.16*sin(t*4.3+i*1.65)
    })
    feet.forEach((leg,i)=>leg.rotation.z=.27*sin(t*13-i*1.7)-.53*swim+(s.nibble?.62*sin(t*28):0)
      +(i%5===0?1.52*tap:0))
  }
}

export function shrimpModels(lagoon:Lagoon,uniforms:Uniforms){
  const group=new Group(),material=enamel(uniforms)
  const food=new MeshData()
  for(let j=0;j<9;j++){
    const a=j*2.4
    const end=V(.092*cos(a),.08*sin(a*.34),.075*sin(a))
    tube(food,[V(0,0,0),end.clone().multiplyScalar(.51).add(V(0,.026,0)),end],
      [.006,.014,.0003],j%2?0xb4de44:0x63ae2b)
    if(j%2)bead(food,end,V(.014,.011,.013),0xd9ec71,15)
  }
  const flake=food.build()
  const algae=lagoon.algae.map(()=>{
    const item=new Mesh(flake,material)
    group.add(item)
    return item
  })
  const animals=lagoon.shrimp.map(s=>{
    const root=new ResidentRig()
    group.add(root)
    let last=-1,pose:()=>void
    return (lens?:Frustum)=>{
      root.visible=(s.alive || s.retired>0) && inView(lens,s.position,1)
      if(!root.visible)return
      if(last!==s.seed){
        root.traverse(child=>{if(child instanceof Mesh)child.geometry.dispose()})
        root.clear()
        root.name=s.name
        last=s.seed
        pose=animal(s,root,material,lagoon.octa.position)
      }
      root.position.copy(s.position)
      root.scale.setScalar(s.alive?1:Math.min(1,s.retired*3))
      pose()
    }
  })
  function update(lens?:Frustum){
    animals.forEach(fn=>fn(lens))
    algae.forEach((item,i)=>{
      const a=lagoon.algae[i]
      item.visible=a.regrow<=0
      item.position.copy(a.position)
      item.rotation.set(.4*sin(lagoon.time+i),i+lagoon.time*.48,i+.32*cos(lagoon.time+i))
    })
  }
  update()
  return {group,update,material}
}

export function smallHit(ray:Raycaster,position:Vector3,radius:number){
  const point=ray.ray.closestPointToPoint(position,new Vector3())
  if(point.distanceToSquared(position)>radius*radius)return
  return {point,distance:ray.ray.origin.distanceTo(point)}
}
