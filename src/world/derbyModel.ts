import { Group, Mesh, SphereGeometry, Vector3 } from 'three'
import { MeshData, sweep, V } from './mesh.ts'
import { bead, enamel } from './crabModel.ts'
import { bed } from './habitat.ts'
import { line, prop, rubber, salvage } from './keepsakes.ts'
import { tire, tread, iron, shank, stock, flukes, eye, porcelain } from './raceSalvage.ts'
import { podium, type Seahorse } from './seahorse.ts'
import type { Derby } from './derby.ts'
import type { Uniforms } from './space.ts'

const {sin,cos,PI}=Math
const ink=0x1a0b32,ivory=0xfff3bc
const colours=[
  [0xff4691,0x9a125b,0xffbec5,0x70ffce],
  [0xff8722,0x6b1843,0xffde42,0xff4927],
  [0x8344ea,0x2a175b,0x47f5f4,0xbdff46],
]
const small=new SphereGeometry(1,9,6)
function dot(g:MeshData,p:Vector3,size:number,color:number,kind=15){
  bead(g,p,V(size,size,size),color,kind,0,small)
}
function thread(g:MeshData,path:Vector3[],r:number,color:number){
  sweep(g,path,path.map(()=>r),6,color,15,0)
}

function rider(r:Seahorse,u:Uniforms){
  const root=new Group(),material=enamel(u)
  const disguise={value:0},flutter={value:0}
  material.uniforms={...material.uniforms,disguise,flutter}
  // Leave eyes and specular flecks bright in the dappled ambush pattern.
  material.fragmentShader=material.fragmentShader.replace('uniform vec3 sun;', 'uniform float disguise; uniform vec3 sun;')
    .replace('vec3 c=base;',`vec3 c=base;
      vec3 moss=mix(vec3(.036,.13,.16),vec3(.44,.59,.15),smoothstep(.31,.7,noise(uv*23.)));
      if(kind<12.5 || kind>14.5)c=mix(base,moss,.91*disguise);`)
    .replace('if(kind>12.5 && kind<14.5)',`
      // Pigment stays legible in moonlight. No lighting change during a lap.
      lit=mix(lit,c,(.25*sky.z+.57*sky.w)*(1.-disguise));
      if(kind>12.5 && kind<14.5)`)
  // The membrane undulates along its outer edge. Its base is anchored.
  material.vertexShader=material.vertexShader.replace('attribute vec3 tint;', 'uniform float flutter; attribute vec3 tint;')
    .replace('p=(modelMatrix*vec4(position,1.)',`vec3 v=position;
      v.z+=detail.y*.04*sin(flutter+position.y*39.);
      p=(modelMatrix*vec4(v,1.)`)
  const id=r.id,[base,shadow,light,accent]=colours[id]
  const g=new MeshData(),head=new MeshData(),coil=new MeshData()
  // A ridged barrel, pinched nape and forward-bent horse head.
  const profile=[
    [-.047,-.254,.045],[-.034,-.207,.072],[-.018,-.163,.098],
    [0,-.113,.121],[.009,-.06,.142],[.007,-.008,.148],[0,.05,.138],
    [-.022,.103,.109],[-.057,.15,.079],[-.074,.197,.07],
    [-.068,.235,.071],[-.043,.273,.079],[.003,.31,.082],[.044,.32,.053],
  ]
  const sides=20
  let prior=0
  for(const [i,[x,y,radius]] of profile.entries()){
    const start=g.xyz.length/3
    for(let j=0;j<=sides;j++){
      const a=j*2*PI/sides,flute=j%4===0?1.08:1
      const tint=cos(a)>.52?light:cos(a)<-.51?shadow:base
      const k=g.point(V(x+cos(a)*radius*flute,y,sin(a)*radius*flute*.7),tint,12)
      if(i&&j)g.quad(prior+j-1,prior+j,k,k-1)
    }
    prior=start
    if(i>0&&i<12){
      const rim=Array.from({length:17},(_,j)=>V(x+cos(j*PI/8)*radius*1.02,y+.008*cos(j*PI/4),sin(j*PI/8)*radius*.74))
      thread(g,rim,i%2?.005:.007,id===1?base:i%2?base:light)
      for(const s of [-1,1]){
        const p=V(x-.013,y,s*radius*.745)
        if(!id){
          dot(g,p,.021,shadow)
          dot(g,p.clone().setZ(p.z+s*.01),.016,i%2?accent:ivory,14)
        }else if(id===1){
          sweep(g,[V(x-radius*.91,y+.012,p.z*.5),p,V(x+radius*.7,y-.017,p.z*.65)],[.01,.012,.002],6,shadow,15,0)
        }else{
          thread(g,[V(x-.06,y+.014,p.z*.79),p,V(x+.038,y+.018,p.z*.96)],.006,light)
          dot(g,p,.012,accent,14)
        }
      }
    }
    if(i>=3&&i<=11){
      const p=V(x-radius,y,0)
      const tip=p.clone().add(V(id===2?-.089:-.039,.035,0))
      sweep(g,[p,tip],[.027,.002],7,id===2?light:base,15,0)
      if(id===0)dot(g,tip,.018,light)
    }
  }
  // Inner fin rays and scalloped outer margin.
  function fan(m:MeshData,x:number,y:number,size:number,flare:number){
    let prev=0
    for(let j=0;j<=14;j++){
      const v=j/14,a=(v-.5)*flare,len=size*(j%2?.89:1)
      const p=V(x-.025,y+(v-.5)*size*.57,0)
      const q=V(x-len*cos(a),y+len*sin(a),0)
      const k=m.point(p,shadow,15)
      m.point(q,j%2?accent:light,15,0,0,1)
      if(j)m.quad(prev,prev+1,k+1,k)
      prev=k
    }
  }
  fan(g,-.094,-.035,id===1?.192:.146,1.43)
  // Coiled tail with alternating plates and a fine taper.
  const spine=[V(0,0,0),V(-.031,-.054,0),V(-.082,-.101,0)]
  for(let i=0;i<=50;i++){
    const a=2.63+i*.159,rad=.146-i*.0025
    spine.push(V(.032+rad*cos(a),-.19+rad*sin(a),0))
  }
  sweep(coil,spine,spine.map((_,i)=>.05*Math.pow(1-i/spine.length,.77)+.002),9,base,15,0)
  for(let i=0;i<spine.length;i++){
    const c=i%4===0?(id===1?shadow:light):i%4===1?base:id===1?light:base
    for(let j=0;j<10;j++){
      const k=(10*i+j)*3
      coil.rgb[k]=(c>>16)/255
      coil.rgb[k+1]=(c>>8&255)/255
      coil.rgb[k+2]=(c&255)/255
    }
  }
  // Brow, cheek, trumpet snout and a dark recessed mouth.
  bead(head,V(.041,.018,0),V(.136,.107,.099),base,12,-.16)
  bead(head,V(.079,-.023,0),V(.088,.065,.079),light)
  sweep(head,[V(.114,.007,0),V(.176,-.015,0),V(.265,-.048,0),V(.29,-.056,0)],
    [.068,.041,.032,.044],13,base,12,0)
  bead(head,V(.294,-.057,0),V(.014,.046,.044),light,15,-.29)
  bead(head,V(.303,-.061,0),V(.012,.029,.028),ink,15,-.29)
  if(id===1)fan(head,.034,.089,.174,1.26)
  for(let j=0;j<5;j++){
    const p=V(.06-j*.027,.088,0)
    const q=V(p.x-.012*j,.135+.046*sin(j*.79),.02*sin(j*3))
    if(id===2)q.x-=.089
    sweep(head,[p,q],[.033,.008],8,j%2?accent:base,15,0)
    if(!id)dot(head,q,.024,j%2?light:accent)
  }
  for(const s of [-1,1]){
    const z=s*.094
    bead(head,V(.086,.03,z),V(.058,.059,.028),ink,15)
    dot(head,V(.087,.03,z*1.12),.045,id===1?light:accent,13)
    dot(head,V(.098,.029,z*1.37),.033,ink)
    dot(head,V(.107,.043,z*1.65),.011,0xffffff,14)
    thread(head,[V(.031,.063,z),V(.076,id===2?.068:.089,z*1.23),V(.14,id===2?.053:.073,z*.82)],.011,shadow)
    for(let i=0;i<4;i++)dot(head,V(.018+i*.017,-.022-.011*sin(i),z),.008,ivory,14)
  }
  const body=new Mesh(g.build(),material),face=new Mesh(head.build(),material),tail=new Mesh(coil.build(),material)
  face.position.set(-.012,.304,0)
  tail.position.set(-.047,-.24,0)
  root.add(body,face,tail)
  root.scale.setScalar([.94,1.045,1][id])
  function update(){
    const t=r.time+id*1.97
    disguise.value=r.camo
    flutter.value=t*(24+Math.min(1,r.speed)*19)
    root.position.copy(r.position)
    root.position.y+=.026*sin(t*2.23)
    root.rotation.set(.065*sin(t*2),r.yaw,-r.lean+.062*sin(t*2.1),'YXZ')
    tail.rotation.z=.13+.24*sin(t*2.84)+.32*r.lean
    face.rotation.z=.085*cos(t*2.5)+(id===1?.17*r.meter/100:id===0?-.045*r.meter/100:0)
    face.rotation.y=.133*sin(t*1.86)
    face.position.x=-.012+.099*sin(PI*r.strike)
    if(!id)face.position.y=.304+.006*sin(t*28)*r.meter/100
    if(r.gesture>0){
      const phase=1-r.gesture/2.35,wave=sin(PI*phase)
      if(r.routine==='flourish'){
        root.rotation.y+=PI*2*phase*phase*(3-2*phase)
        root.rotation.z+=.21*wave
        face.rotation.z+=.28*wave
        tail.rotation.z-=.54*wave
      }else if(r.routine==='drill'){
        face.rotation.z-=.24*wave
        tail.rotation.z+=.27*wave
      }else{
        const nod=sin(PI*phase*(r.routine==='count'?4:r.routine==='fluster'?10:2))*wave
        face.rotation.z+=.21*nod
        tail.rotation.z-=.18*nod
        if(r.routine==='fluster')face.rotation.y+=.32*nod
      }
    }
  }
  return {root,update}
}

// A weathered tin on the bottom with a crimped cap, two shorter
// spools, and a scrap of checkered cloth tied around a twig.
function dais(){
  const g=new MeshData()
  for(const [i,dx] of [0,-1.26,1.26].entries()){
    const x=podium.x+dx,y=podium.y-.61-[0,.47,.66][i],z=podium.z
    const bottom=bed(x,z)-.18,R=i?.456:.6
    const lid=[0xf3ac35,0x80a9a9,0xcd6b3e][i]
    const axis=(h:number)=>V(x,h,z)
    sweep(g,[axis(bottom),axis(y-.54),axis(y-.21),axis(y-.06)],[R*.88,R*.81,R*.85,R*.89],19,i===0?0x286467:0x763f37,12,0)
    for(let j=0;j<4;j++){
      const h=y-[.01,.16,.61,.8][j]
      const rim=Array.from({length:41},(_,k)=>{
        const a=k*PI/20,r=R*(j>1?.852:k%2?1:.91)
        return V(x+r*cos(a),h+.014*sin(a*3),z+r*sin(a))
      })
      thread(g,rim,.046,j%2?ink:lid)
    }
    bead(g,axis(y-.05),V(R,.104,R),lid)
    const numeral=V(x,y-.383,z+R*.865)
    bead(g,numeral,V(.21,.206,.034),ink)
    for(let k=0;k<=i;k++){
      const p=numeral.clone().add(V((k-i/2)*.092,-.093,.027))
      thread(g,[p,p.clone().add(V(.012,.2,.007))],.023,ivory)
    }
  }
  const p=podium.clone().add(V(.56,-.69,-.35))
  thread(g,[p,p.clone().add(V(.22,1.95,0))],.03,0x754433)
  dot(g,p.clone().add(V(.22,1.95,0)),.063,0xffbb46)
  const flag=(i:number,j:number)=>p.clone().add(V(.217+.129*i,1.87-.123*j+.056*sin(i),.09*sin(i*1.14)))
  for(let i=0;i<6;i++)for(let j=0;j<4;j++){
    const c=(i+j)%2?0xffedbd:ink
    g.quad(g.point(flag(i,j),c,15),g.point(flag(i+1,j),c,15),g.point(flag(i+1,j+1),c,15),g.point(flag(i,j+1),c,15))
  }
  return g.build()
}

// Three pieces of salvage, batched together. The tire's axis is along the
// first descent. The chipped enamel cup and grapnel mark the last hairpin.
function courseObjects(u:Uniforms){
  const g=new MeshData(),tau=2*PI
  const black=0x172029,ironBlue=0x445260
  const wheel=(a:number,r:number,z:number)=>tire.point(r*cos(a),r*sin(a),z)
  sweep(g,tread,tread.map(()=>.277),16,0x3c3c44,rubber,0)
  for(const s of [-1,1]){
    for(const [r,z,w,c] of [[1.08,.216,.018,black],[1.21,.265,.033,0xcac19b],[1.31,.258,.017,black]]){
      line(g,Array.from({length:53},(_,j)=>wheel(j*tau/52,r,s*z)),w,c,rubber)
    }
    for(let i=0;i<44;i++){
      const a=i*tau/44
      line(g,[wheel(a,1.476,0),wheel(a+.046,1.449,s*.128),wheel(a+.054,1.382,s*.191)],.036,black,rubber)
      if(i%3 && i>6 && i<16)line(g,[wheel(a,1.308,.244*s),wheel(a+.025,1.365,.221*s)],.021,0xb1aa8d,rubber)
    }
  }
  // A cracked mug with a hollow middle, a blue rim and a handle.
  const china=0xe2ca92,blue=0x207594
  const m=porcelain
  const rings=[[.43,0],[.488,.08],[.55,1.11],[.559,1.16],[.5,1.17],[.424,.17],[0,.17]]
  for(const [i,[r,y]] of rings.entries())for(let j=0;j<=36;j++){
    const a=j*tau/36,chipped=j===8?.17:j===7?.082:0
    const p=m(r*cos(a),y-(y>1?chipped:0),r*sin(a))
    const k=g.point(p,i===2||i===3?blue:i>4?0x655947:china,salvage)
    if(i&&j)g.quad(k-38,k-37,k,k-1)
  }
  line(g,[m(.45,.93,0),m(.805,.91,0),m(.935,.731,0),m(.886,.45,0),m(.47,.288,0)],.073,china,salvage)
  line(g,[m(.105,.98,.538),m(.064,.8,.527),m(.13,.75,.518),m(.04,.496,.515)],.013,black)
  // Rusted iron anchor. The heavy tips are nearly buried in the gravel.
  line(g,shank,.113,ironBlue,salvage)
  line(g,stock,.082,0xb99a64,salvage)
  line(g,eye,.068,0xa68354,salvage)
  line(g,flukes,.111,ironBlue,salvage)
  for(const side of [-1,1]){
    const p=iron(side*1.06,.97)
    sweep(g,[p,iron(side*1.14,1.08),iron(side*1.23,1.29)],[.12,.212,.013],7,ironBlue,salvage,0)
    bead(g,stock[side>0?1:0],V(.108,.11,.111),0x724126,salvage)
  }
  for(let j=0;j<7;j++){
    const r=.138+.013*cos(j*1.79)
    line(g,Array.from({length:15},(_,i)=>iron(r*cos(i*tau/14),2.29-j*.069+.07*sin(i*tau/14),r*sin(i*tau/14))),.046,0x997443,rubber)
  }
  return prop(g,u,'Whitewall, chipped mug and grapnel')
}

export function derbyModel(derby:Derby,u:Uniforms){
  const group=new Group(),field=derby.racers.map(r=>rider(r,u))
  group.add(...field.map(f=>f.root),new Mesh(dais(),enamel(u)),courseObjects(u))
  return {group,update(){
    for(const f of field)f.update()
    const ceremony=derby.stage==='podium'
    if(ceremony){
      // The two runners-up turn toward the winner. A quick bow on the top cap.
      const winner=field[derby.order[0]].root
      const left=field[derby.order[1]].root,right=field[derby.order[2]].root
      const settle=Math.min(1,Math.max(0,derby.age-3))
      left.rotation.y+=.22*settle
      right.rotation.y-=2.08*settle
      winner.rotation.z-=.32*Math.exp(-((derby.age-4.5)**2)*2)
    }
  }}
}
