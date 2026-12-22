import { DoubleSide, Group, MathUtils, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3, type Frustum } from 'three'
import { bead, enamel } from './crabModel.ts'
import { MeshData, sweep, V } from './mesh.ts'
import { palette, type Shell } from './fashionData.ts'
import { fitTime, type Hermit } from './hermit.ts'
import type { Snail } from './tideline.ts'
import type { Fashion } from './fashion.ts'
import { inView, ResidentRig, type Uniforms } from './space.ts'

const {PI,sin,cos}=Math, smooth=MathUtils.smoothstep
const ink=0x1b1121,cream=0xffe8af,pearl=0xfffde4,umber=0x733527
const pinhead=new SphereGeometry(1,6,4)
const tube=(g:MeshData,points:Vector3[],r:number[],tint:number)=>sweep(g,points,r,8,tint,15,0)
const part=(parent:Group,g:MeshData,material:ShaderMaterial)=>{
  const m=new Mesh(g.build(),material)
  parent.add(m)
  return m
}

// Sweep an expanding, ribbed whorl all the way round to an open mouth.
// The rear and front faces share a spiral and the lip has an inner lining.
export function whorl(s:Shell){
  const g=new MeshData(),n=22,rings=144
  const a=palette[s.main][1],b=palette[s.accent][1]
  const mono=s.main===s.accent
  const rim:Vector3[]=[]
  for(let i=0;i<=rings;i++){
    const t=i/rings,theta=(t-1)*4.65*PI+.10
    const radius=.145*Math.exp(2.62*(t-1)),lip=smooth(t,.96,1)
    const rib=.026*cos(theta*26)+.019*cos(theta*11)
    for(let j=0;j<=n;j++){
      const v=j/n*PI*2,outer=cos(v),front=sin(v)
      const w=1+rib+.09*lip
      const r=radius*(1+outer*.54*w)
      const p=V(r*sin(theta),-r*cos(theta),front*.147*(radius/.145)**.67*w)
      const band=s.pattern===0?cos(3*v+.57*sin(4*theta)):
        s.pattern===1?cos(theta*9+.8*sin(4*v))+.74*cos(v*5):cos(6*theta+2.9*sin(2*v))
      const stripe=band<(mono?-.62:.05)
      let colour:number=stripe?b:a
      let shade=.84+.16*outer+.098*sin(theta*26)+.086*cos(7*v)
      if(mono && stripe)shade*=.48
      if(outer<-.7){colour=ink;shade=.88}
      else if(i>rings-3)colour=i===rings-2?umber:cream
      else if(band>.83 && s.pattern===1)colour=cream
      else if(j===5 || j===n-5)shade*=1.18
      const id=g.point(p,colour,15,0,0,0,shade)
      if(i && j)g.quad(id-n-2,id-n-1,id,id-1)
      if(i===rings)rim.push(p)
    }
  }
  tube(g,rim,rim.map(()=>.009),cream)
  bead(g,V(.009,-.145,0),V(.019,.073,.143),0x492038,15)
  // A broken ivory line along the growing shoulder catches the light.
  for(const sign of [-1,1])for(let j=0;j<15;j++){
    const theta=-.27-j*.364,r=.145*Math.exp(2.62*(theta-.10)/(4.65*PI))
    const d=.007*(r/.145)**.78
    bead(g,V(1.24*r*sin(theta),-1.24*r*cos(theta),sign*.134*(r/.145)**.67),V(d,d,d),j%3?cream:pearl,15,0,pinhead)
  }
  return g
}

const tones=[
  [0xff7442,0xbe3828,0xffbc5e],[0xdc4658,0x7b203f,0xff9c66],
  [0xfa9936,0xb13324,0xffdc78],[0xbb4775,0x6e275b,0xff986b],
  [0xf16b32,0x893c36,0xffd077],
]
function hermitRig(h:Hermit,parent:Group,material:ShaderMaterial){
  const [red,shade,apricot]=tones[h.index]
  const chest=new Group(),head=new MeshData()
  parent.add(chest)
  // The flexible abdomen curls into the aperture and shows briefly
  // while the crab backs out of its previous shell.
  tube(head,[V(.05,.015,0),V(-.049,.008,0),V(-.123,.026,0),V(-.153,.071,.008),V(-.134,.122,.016)],
    [.061,.056,.049,.036,.014],0xc67f57)
  bead(head,V(.073,.016,0),V(.128,.071,.104),shade)
  bead(head,V(.109,.051,0),V(.102,.055,.102),red)
  bead(head,V(.168,.018,0),V(.056,.046,.067),apricot)
  for(let i=0;i<7;i++)bead(head,V(.168+.016*cos(i),.066,.021*(i-3)),V(.014,.012,.01),i%2?shade:apricot)
  const eyes:Mesh[]=[],hands:Mesh[]=[],legs:Mesh[]=[],feelers:Mesh[]=[]
  for(const side of [-1,1]){
    const eye=new MeshData()
    tube(eye,[V(0,0,0),V(.022,.047,side*.006),V(.031,.107,side*.022)],[.027,.018,.023],apricot)
    bead(eye,V(.031,.099,side*.02),V(.03,.029,.028),cream,15)
    bead(eye,V(.04,.11,side*.021),V(.027,.03,.029),ink,15)
    bead(eye,V(.055,.127,side*.038),V(.009,.008,.009),pearl,14)
    bead(eye,V(.063,.102,side*.034),V(.003,.004,.003),cream,14)
    const stalk=part(chest,eye,material)
    stalk.position.set(.161,.055,side*.047)
    eyes.push(stalk)
    const whisker=new MeshData()
    tube(whisker,[V(0,0,0),V(.061,.048,side*.022),V(.178,.131,side*.123),
      V(.27,.143,side*.219)],[.009,.006,.003,.0005],apricot)
    tube(whisker,[V(0,0,0),V(.07,.034,side*.027),V(.139,.017,side*.045)],[.008,.004,.0005],cream)
    const feeler=part(chest,whisker,material)
    feeler.position.set(.181,.035,side*.025)
    feelers.push(feeler)
    bead(head,V(.206,.013,side*.017),V(.019,.018,.019),shade)
    for(let k=0;k<2;k++){
      const g=new MeshData(),x=k?-.114:.014
      const p=V(x,.041,side*.11),q=V(x+.068,-.021,side*.168),tip=V(x+.1,-.129,side*.185)
      tube(g,[V(0,0,0),p.clone().multiplyScalar(.69),p],[.023,.033,.026],shade)
      bead(g,p,V(.03,.029,.029),apricot)
      tube(g,[p,p.clone().lerp(q,.37),q],[.026,.032,.019],red)
      tube(g,[q,q.clone().lerp(tip,.31),q.clone().lerp(tip,.82),tip],[.022,.019,.009,.002],apricot)
      for(const r of [.19,.6]){
        const mark=q.clone().lerp(tip,r)
        bead(g,mark,V(.024-r*.015,.009,.024-r*.015),r<.5?cream:shade,15,.22)
      }
      tube(g,[tip.clone().lerp(q,.21),tip],[.01,.002],ink)
      const leg=part(chest,g,material)
      leg.position.set(.081-k*.092,0,side*.065)
      legs.push(leg)
    }
    const claw=new MeshData()
    tube(claw,[V(0,0,0),V(.025,.009,side*.075),V(.092,-.026,side*.093)],[.022,.031,.032],shade)
    const palm=V(.117,-.021,side*.086)
    bead(claw,palm,V(.075,.056,.049),red)
    bead(claw,V(.129,.005,side*.095),V(.049,.035,.041),apricot)
    tube(claw,[V(.147,.001,side*.083),V(.185,.019,side*.081),V(.226,.022,side*.066),
      V(.242,.007,side*.058)],[.029,.024,.011,.001],cream)
    tube(claw,[V(.14,-.047,side*.084),V(.187,-.052,side*.076),V(.216,-.039,side*.063),
      V(.231,-.02,side*.059)],[.027,.023,.013,.001],apricot)
    for(let j=0;j<7;j++){
      const u=.011*j
      bead(claw,V(.084+u,-.016+.018*sin(j*3),side*.133),V(.006,.006,.006),j%2?shade:cream)
    }
    const hand=part(chest,claw,material)
    hand.position.set(.113,.005,side*.063)
    hand.scale.setScalar(side===1?1.08:.77)
    hands.push(hand)
  }
  part(chest,head,material)
  return ()=>{
    const t=h.time,step=h.stride*22,walk=h.speed?1:0
    const swap=h.fitting/fitTime,duck=sin(swap*PI)**2
    const boast=Math.min(1,h.flourish*2),pride=h.confidence/100
    chest.position.set(.009*sin(step)*walk+.074*duck,.13+.006*sin(t*3)+.009*walk*sin(step*2)-.026*duck,.056*duck)
    chest.rotation.z=.08*pride-.058+.12*boast
    eyes.forEach((eye,i)=>eye.rotation.z=.22*sin(t*2+i*2.4)+.32*pride-.27-.7*duck)
    feelers.forEach((f,i)=>{f.rotation.z=.18*sin(6*t+i)+.14*boast;f.rotation.y=.19*sin(4*t+i*2)})
    hands.forEach((claw,i)=>{
      claw.rotation.z=.073*sin(step+i*PI)+.46*boast*(i?.88+.39*sin(t*9):.53)+.26*duck+
        (h.eating?.34*sin(t*14+i*PI):0)
      claw.rotation.y=.12*sin(t*3+i)+duck*(i?-.5:.5)
    })
    legs.forEach((leg,i)=>{
      const beat=step+(i===1 || i===2?PI:0)
      leg.rotation.y=walk*.26*cos(beat)*(i<2?-1:1)
      leg.position.y=walk*.045*Math.max(0,sin(beat))+.13-chest.position.y-
        leg.position.x*chest.rotation.z-.008
    })
  }
}

function snailParts(){
  const body=new MeshData(),horns=new MeshData()
  tube(body,[V(-.258,.022,0),V(-.144,.037,0),V(0,.048,0),V(.134,.047,0),V(.215,.089,0)],
    [.001,.037,.057,.061,.038],0xb4c481)
  bead(body,V(.12,.066,0),V(.088,.059,.064),0x79a57d)
  bead(body,V(.196,.092,0),V(.062,.049,.061),0xd8d88c)
  for(const sign of [-1,1]){
    tube(horns,[V(0,0,sign*.023),V(.027,.05,sign*.046),V(.046,.106,sign*.066)],
      [.018,.01,.009],0xc4ce83)
    const p=V(.046,.106,.066*sign)
    bead(horns,p,V(.019,.02,.019),ink,15)
    bead(horns,p.clone().add(V(.011,.008,.011*sign)),V(.005,.006,.005),pearl,14)
    tube(horns,[V(.022,-.014,sign*.032),V(.082,.009,sign*.075)],[.009,.001],0xfbeaac)
    for(let j=0;j<9;j++)bead(body,V(-.14+.032*j,.048+.02*cos(j),sign*(.041+j*.0026)),
      V(.007,.007,.007),0xffeca3,15,0,pinhead)
  }
  return {body:body.build(),horns:horns.build()}
}
function snailRig(s:Snail,parent:Group,material:ShaderMaterial,parts:ReturnType<typeof snailParts>){
  const foot=new Mesh(parts.body,material),antennae=new Mesh(parts.horns,material)
  parent.add(foot,antennae)
  return ()=>{
    const t=s.time,f=1-.95*s.retreat
    foot.scale.set(f+.035*sin(t*5),f,1)
    antennae.position.set(.204*f,.096*f,0)
    antennae.scale.setScalar(f)
    antennae.rotation.z=s.grazing?-.59+.4*sin(t*7):.16*sin(t*2)
    antennae.rotation.y=.28*sin(t*2.1)
  }
}

export function fashionModels(f:Fashion,uniforms:Uniforms){
  const group=new Group(),material=enamel(uniforms)
  const plane=new PlaneGeometry(1,1).rotateX(-PI/2)
  const shade=new ShaderMaterial({
    side:DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 at;
      void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 at;
      void main(){gl_FragColor=vec4(.043,.018,.09,.47*(1.-smoothstep(.08,.50,length(at-.5))));}
    `,
  })
  function contact(width:number,length:number){
    const m=new Mesh(plane,shade)
    m.scale.set(width,1,length)
    group.add(m)
    return m
  }
  const costumes=new Map<number,Mesh>()
  const used=new Set<number>()
  function wear(id:number){
    let m=costumes.get(id)
    if(!m){
      m=part(group,whorl(f.shell(id)),material)
      m.name='Shell '+id
      costumes.set(id,m)
    }
    used.add(id)
    m.visible=true
    return m
  }
  const local=new Vector3()
  const slug=snailParts()
  const actors=[...f.hermits,...f.snails].map((s,i)=>{
    const body=new ResidentRig()
    group.add(body)
    const h=f.hermits[i],snail=f.snails[i-f.hermits.length]
    const shadow=contact(h?.86:.61,h?.64:.35)
    body.name=h?h.name:'Lagoon snail'
    const move=h?hermitRig(h,body,material):snailRig(snail,body,material,slug)
    return (lens?:Frustum)=>{
      shadow.visible=body.visible=!!s.shell
      if(!body.visible)return
      // A fitting animates two different shells. Keep both ends of that
      // exchange, and retain an offscreen shell for its owner's return.
      if(!h?.fitting && !inView(lens,s.position,1.15)){
        shadow.visible=body.visible=false
        wear(s.shell).visible=false
        return
      }
      body.position.copy(s.position)
      body.quaternion.copy(s.facing)
      shadow.visible=!s.lifted
      shadow.position.copy(s.position)
      shadow.quaternion.copy(s.facing)
      shadow.translateY(.009)
      move()
      const shell=wear(s.shell)
      const beat=s.stride*22
      shell.quaternion.copy(s.facing)
      const strut=h?Math.min(1,h.flourish*2):0
      shell.rotateX(.12+.08*sin(beat)+strut*.16*sin(8*s.time))
      shell.rotateZ(h?.17+.14*h.confidence/100:.15)
      const lift=h?.249+.01*sin(beat)+.016*strut:.202
      shell.position.copy(local.set(h?-.086:0,lift,0).applyQuaternion(s.facing)).add(s.position)
      shell.scale.setScalar(h?1:.91)
      if(h?.fitting){
        const item=f.loose.find(a=>a.shell===h.target)!
        const t=h.fitting/fitTime
        const back=smooth(t,.21,.74),enter=smooth(t,.28,.94)
        const next=wear(item.shell)
        next.position.copy(item.position).add(local.set(0,.214,0).applyQuaternion(item.facing))
        if(item.buried)next.position.y-=.49*(1-smooth(t,0,.28))
        next.position.lerp(shell.position,enter)
        next.position.add(local.set(-.23,.09,0).applyQuaternion(s.facing).multiplyScalar(sin(enter*PI)))
        next.quaternion.slerpQuaternions(item.facing,shell.quaternion,enter)
        next.scale.setScalar(1)
        shell.position.lerp(item.position.clone().add(local.set(0,.214,0).applyQuaternion(item.facing)),back)
        shell.position.add(local.set(.16,.01,.04).applyQuaternion(s.facing).multiplyScalar(sin(back*PI)))
        shell.quaternion.slerp(item.facing,back)
      }
    }
  })
  const tufts=new MeshData()
  for(let i=0;i<23;i++){
    const a=i*2.4,r=.046*Math.sqrt(i)
    const p=V(cos(a)*r,-.029,sin(a)*r*.68)
    tube(tufts,[p,p.clone().add(V(.019,.052,0)),p.clone().add(V(.062*cos(a),.095+.03*sin(a),.047*sin(a)))],
      [.022,.029,.001],[0x51a630,0xbfdb3e,0x226638][i%3])
  }
  const patch=tufts.build()
  const mats=f.algae.map(a=>{
    const m=new Mesh(patch,material)
    group.add(m)
    m.position.copy(a.position)
    m.quaternion.copy(a.facing)
    return m
  })
  function update(tip?:Vector3,lens?:Frustum){
    used.clear()
    for(const animate of actors)animate(lens)
    const octa=f.lagoon.octa
    for(const item of f.loose){
      if(item.buried || used.has(item.shell))continue
      const shell=wear(item.shell)
      shell.position.copy(item.position).add(local.set(0,.214,0).applyQuaternion(item.facing))
      shell.quaternion.copy(item.facing)
      if(tip && octa.tidy?.item===item && octa.holdingShell){
        // Follow the actual end of the arm after its contact solver runs.
        shell.position.copy(tip).applyQuaternion(octa.tilt).add(octa.position)
        shell.position.y-=.096+.26*octa.burying
        shell.rotateY((1-octa.reach)*.64)
        shell.rotateZ(.34*sin(octa.time*4)*(1-octa.reach)+octa.burying*1.25)
      }else if(item.meal){
        const {crab,from}=item.meal,t=1-crab.eating/1.85
        shell.position.lerp(local.copy(from).setY(from.y+.2),1-smooth(t,0,.89))
        const carry=sin(PI*t)
        shell.position.lerp(local.set(.36,.24,0).applyQuaternion(crab.facing).add(crab.position),carry)
        shell.rotateX(carry*(.73+.14*sin(t*36)))
      }
      shell.rotateZ(.15)
      shell.scale.setScalar(1)
    }
    for(const [id,m] of costumes)if(!used.has(id)){
      group.remove(m)
      m.geometry.dispose()
      costumes.delete(id)
    }
    mats.forEach((m,i)=>m.scale.setScalar(.05+.95*(1-smooth(f.algae[i].regrow,0,21))))
  }
  update()
  return {group,update}
}
