import {
  DoubleSide, Group, MathUtils, Mesh, Quaternion, ShaderMaterial, SphereGeometry,
  Vector3, type Raycaster,
} from 'three'
import { MeshData, sweep, V } from './mesh.ts'
import { bed } from './habitat.ts'
import type { Sergeant, ShellGame } from './shellGame.ts'
import { atmosphere, type Uniforms } from './space.ts'
import { trapModel } from './trapModel.ts'

const {sin,cos,PI}=Math
const up=V(0,1,0),toward=V(0,0,1)
const shell=12,eye=13,glint=14,stripe=15,seed=16
const ink=0x130e20,ivory=0xffedb7
const sphere=new SphereGeometry(1,16,11)

export function bead(g:MeshData,p:Vector3,size:Vector3,color:number,kind=shell,roll=0,shape=sphere){
  const first=g.xyz.length/3,v=new Vector3()
  for(let i=0;i<shape.attributes.position.count;i++){
    v.fromBufferAttribute(shape.attributes.position,i).multiply(size)
    if(roll)v.applyAxisAngle(toward,roll)
    g.point(v.add(p),color,kind)
  }
  for(const i of shape.index!.array)g.indices.push(first+i)
}

export function enamel(uniforms:Uniforms){
  return new ShaderMaterial({
    uniforms,side:DoubleSide,
    vertexShader:`
      attribute vec3 tint;
      attribute vec4 detail;
      varying vec3 base,p,n,local;
      varying float kind;
      void main(){
        base=tint;
        kind=detail.x;
        local=position;
        p=(modelMatrix*vec4(position,1.)).xyz;
        n=vec3(vec4(normalMatrix*normal,0.)*viewMatrix);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:atmosphere+`
      uniform vec3 sun;
      uniform float mirrorSide;
      varying vec3 base,p,n,local;
      varying float kind;
      void main(){
        if(p.y*mirrorSide<0.)discard;
        vec3 N=normalize(n),V=normalize(cameraPosition-p);
        if(dot(N,V)<0.)N=-N;
        float edge=dot(N,V),d=dot(sun,N);
        float shine=dot(normalize(sun+V),N);
        vec2 uv=local.xy+local.z*vec2(.61,.32);
        float grit=noise(uv*530.);
        vec3 c=base;
        if(kind<12.5){
          c*=.8+.23*grit+.23*noise(uv*162.);
          c+=vec3(.32,.22,.17)*smoothstep(.82,.91,grit)*smoothstep(.12,.51,d);
        }
        if(kind>16.5){
          vec2 brush=vec2(uv.x+.32*uv.y,uv.y-.23*uv.x);
          float fur=noise(brush*vec2(56.,345.)+2.*noise(uv*15.));
          c*=.74+.36*smoothstep(.36,.58,fur)+.11*grit;
        }
        c*=.58+.27*step(-.16,d)+.26*smoothstep(.23,.29,d);
        c+=vec3(.4,.37,.43)*smoothstep(.93,.99,shine);
        c+=vec3(.17,.13,.22)*smoothstep(.76,.87,shine)*step(.62,grit);
        c=mix(vec3(.027,.014,.062),c,smoothstep(.065,.205,edge));
        vec3 lit=mist(c,p,-(viewMatrix*vec4(p,1.)).z);
        if(kind>12.5 && kind<14.5){
          vec3 glow=kind>13.5?base:mix(vec3(.54,.125,.026),base,smoothstep(.04,.55,edge));
          lit=mix(lit,glow,.72);
        }
        gl_FragColor=vec4(lit,1.);
      }`,
  })
}

const violet={body:0x372050,cap:0x5c287d,joint:0x66358e,arm:0xc064da,claw:0xff7931,tip:0xffb436,eye:0xffd834}
const scarlet={body:0x241827,cap:0xe33925,joint:0x342035,arm:0x831d36,claw:0xe43025,tip:0xff6241,eye:0xffeb82}
type Palette=typeof violet

function carapace(c:Palette){
  const g=new MeshData()
  // A squarish, rolled lip around the shield, a narrow dark apron
  // and the contrasting saddle crossing the top of the carapace.
  const rings=[[-.063,.74],[-.042,.93],[.008,1],[.041,.98],[.053,1],[.061,.88],[.071,.72],[.081,.34],[.083,.004]]
  for(const [i,[h,w]] of rings.entries()){
    for(let j=0;j<=40;j++){
      const t=j*PI/20,round=(v:number)=>Math.sign(v)*Math.abs(v)**.65
      const x=round(sin(t)),z=round(cos(t))
      const red=i>=6 || (i>=4 && z<-.12)
      const p=V(.136*x*w*(1+.1*z),h+.004*cos(6*t)*w,.097*z*w)
      const id=g.point(p,red?c.cap:i===3?ink:c.body,shell)
      if(i && j)g.quad(id-42,id-41,id,id-1)
    }
  }
  for(const s of [-1,1]){
    bead(g,V(s*.039,-.018,.096),V(.043,.034,.02),ink)
    bead(g,V(s*.032,-.018,.111),V(.026,.029,.008),c.body,shell,-s*.38)
    bead(g,V(s*.084,.047,.083),V(.04,.018,.024),ink)
    sweep(g,[V(s*.012,.016,.106),V(s*.073,.016,.104),V(s*.133,.041,.073),V(s*.145,.057,.052)],
      [.004,.01,.009,.001],8,c.joint,shell,0)
    for(let i=0;i<8;i++){
      bead(g,V(s*(.116-.002*i),.057,-.053+i*.013),V(.006,.006,.006),i%3?c.cap:c.arm)
    }
    for(let j=0;j<3;j++){
      const p=V(s*(.013+j*.017),.08,.033-.019*j)
      bead(g,p,V(.011,.002,.006),c.body)
    }
  }
  return g
}

// A fluted spiral with a pearl lip, reused in the claw and the two caches.
function whelk(){
  const g=new MeshData(),p:Vector3[]=[],r:number[]=[]
  bead(g,V(0,0,0),V(.071,.063,.051),0xd98148,stripe)
  for(let i=0;i<=70;i++){
    const t=i/70,a=t*4.7*PI-.48,rho=.006+.057*t*t
    const v=V(rho*cos(a),rho*sin(a),.049-.023*t)
    p.push(v)
    r.push(.005+.024*t*t)
    if(i>37 && i%2===0){
      const w=r[i]
      bead(g,v,V(w*1.09,w*1.11,w*1.03),i%6===0?0xb85532:0xffd485,stripe)
    }
  }
  sweep(g,p,r,10,ivory,stripe,0)
  bead(g,p[70],V(.026,.022,.032),ivory,stripe)
  return g
}

// The whole reed creel, including the pennant and its visible shells,
// travels as one object. The two brass loops fit between the raised claws.
function creel(side:number){
  const g=new MeshData()
  const brass=0xffbe5e,reed=0xca7739,band=side<0?0xad53ed:0xf13726
  const hoop=(points:Vector3[],r:number,color:number)=>
    sweep(g,points,points.map(()=>r),7,color,stripe,0)
  bead(g,V(0,.045,0),V(.172,.062,.097),0x5a301e,stripe)
  for(let course=0;course<6;course++){
    const ring=[]
    for(let j=0;j<=48;j++){
      const a=j*PI/24,w=1+.026*cos(12*a+PI*course)
      ring.push(V((.144+course*.008)*w*cos(a),.012+.018*course,(.082+.005*course)*w*sin(a)))
    }
    hoop(ring,course===5?.014:.011,[0x723a23,reed,0xf8b959,band,band,brass][course])
  }
  for(const s of [-1,1]){
    hoop([V(s*.142,.04,.019),V(s*.209,.044,.02),V(s*.221,.016,.022),
      V(s*.195,-.005,.024),V(s*.148,.004,.027)],.009,brass)
    for(let j=0;j<4;j++){
      const a=PI*(j+.5)/4
      hoop([V(s*.148*cos(a),.009,s*.085*sin(a)),V(s*.188*cos(a),.098,s*.11*sin(a))],.006,0x804827)
    }
  }
  bead(g,V(0,.068,.112),V(.034,.034,.013),brass,stripe)
  bead(g,V(0,.068,.127),V(.022,.022,.008),band,stripe)
  const staff=side*.146
  hoop([V(staff,.05,-.056),V(staff,.367,-.056)],.009,0x67442c)
  bead(g,V(staff,.371,-.056),V(.018,.018,.018),brass,stripe)
  // Folded swallowtail. A cream diamond reads at low magnification.
  const flag=(x:number,y:number,z:number,color:number)=>g.point(V(staff+x*side,y,z),color,stripe)
  const a=flag(0,.347,-.056,band)
  flag(.091,.356,-.03,band)
  flag(.091,.247,-.03,band)
  flag(0,.237,-.056,band)
  g.quad(a,a+1,a+2,a+3)
  flag(.207,.332,-.057,band)
  flag(.153,.286,-.045,band)
  flag(.207,.224,-.057,band)
  g.indices.push(a+1,a+4,a+5,a+1,a+5,a+2,a+2,a+5,a+6)
  const b=flag(.062,.333,-.029,ivory)
  flag(.094,.301,-.023,ivory)
  flag(.062,.269,-.029,ivory)
  flag(.03,.301,-.036,ivory)
  g.quad(b,b+1,b+2,b+3)
  return g
}

function pincers(c:Palette,s:number){
  const palm=new MeshData(),thumb=new MeshData()
  bead(palm,V(0,0,0),V(.052,.048,.04),c.arm,shell,s*.32)
  bead(palm,V(s*.01,.014,.008),V(.049,.043,.037),c.claw)
  sweep(palm,[V(s*.031,.013,0),V(s*.049,.048,0),V(s*.05,.08,0),V(s*.035,.105,.005),V(s*.018,.116,.009)],
    [.027,.021,.014,.007,.001],10,c.tip,shell,0)
  sweep(thumb,[V(-s*.015,.026,.013),V(-s*.022,.054,.015),V(-s*.013,.081,.013),V(s*.006,.099,.012)],
    [.026,.019,.011,.001],10,c.claw,shell,0)
  for(let i=0;i<3;i++){
    bead(palm,V(s*(.029+.003*i),.052+i*.015,0),V(.009,.007,.009),c.tip)
    bead(thumb,V(-s*.006,.043+i*.012,.013),V(.007,.006,.008),c.tip)
  }
  return {palm,thumb}
}

export function crabModels(game:ShellGame,uniforms:Uniforms){
  const group=new Group(),material=enamel(uniforms)
  const across=new Vector3()
  let over=-1
  const treasure=whelk().build()
  function part(parent:Group,data?:MeshData){
    const m=new Mesh(data?.build()??treasure,material)
    parent.add(m)
    return m
  }
  function link(parent:Group,r:number,w:number,tint:number){
    const g=new MeshData()
    sweep(g,[V(0,-.04,0),V(0,.14,0),V(0,.67,0),V(0,.97,0),V(0,1.015,0)],
      [.48*r,r,(w+r)*.57,Math.max(.0005,w),.0001],8,tint,shell,0)
    const m=part(parent,g),v=new Vector3()
    return (a:Vector3,b:Vector3)=>{
      m.position.copy(a)
      m.scale.y=v.subVectors(b,a).length()
      m.quaternion.setFromUnitVectors(up,v.normalize())
    }
  }
  function resident(c:Sergeant,index:number){
    const rival=game.pair[1-index],color=index?scarlet:violet
    const rig=new Group(),body=new Group()
    group.add(rig)
    rig.add(body)
    rig.name=c.name
    part(body,carapace(color))
    const carry=part(body),drop=part(group)
    carry.scale.setScalar(.87)
    const basket=new Group(),grip=new Vector3(),rest=new Vector3()
    basket.name=c.name+' HQ'
    group.add(basket)
    part(basket,creel(c.side))
    const stash=Array.from({length:9},(_,i)=>{
      const m=part(basket)
      const col=[0,-1,1,-.5,.5,0,-1,1,0][i]
      const row=[0,0,0,1,1,2,1,1,1][i]
      m.scale.setScalar(.7)
      m.position.set(col*.105,.13+.072*row,i>5?-.058:.022)
      m.rotation.set(-.2,.24*col,1.13*i)
      return m
    })
    function moveBasket(rock:number,lift:number){
      const landing=c.moving && !c.route.length?c.destination:c.base
      game.paths.dock(c.bases[landing],rest)
      grip.set(0,.186,.092).applyQuaternion(c.facing).add(rig.position)
      basket.position.lerpVectors(rest,grip,lift)
      basket.position.y+=.13*sin(PI*lift)+.006*rock*lift
      basket.quaternion.identity().slerp(c.facing,lift)
      basket.rotateZ(.028*rock*lift)
      uniforms.baskets.value[index].copy(basket.position)
    }
    const supply=part(group)
    supply.position.copy(game.paths.nodes[c.bases[0]+8]).add(V(-c.side*.23,.058,-.06))
    const trap=new Group()
    group.add(trap)
    const leaves=[-1,1].map(s=>{
      const g=new MeshData()
      bead(g,V(.111*s,0,0),V(.144,.022,.116),0x478348,seed)
      bead(g,V(.111*s,.014,0),V(.12,.008,.015),color.claw,seed)
      for(let i=0;i<=7;i++){
        const a=i*PI/7
        const p=V(s*(.106+.125*sin(a)),0,.104*cos(a))
        sweep(g,[p,p.clone().add(V(0,.055,0))],[.014,.001],7,0xc3e388,seed,0)
      }
      return part(trap,g)
    })
    const bait=new MeshData()
    bead(bait,V(0,.047,0),V(.049,.048,.05),color.tip,eye)
    const lure=part(trap,bait)
    const effects=trapModel(c,rig,trap,material)
    let spring=0,sprung=c.sprung
    const eyes=[-1,1].map(s=>{
      const g=new MeshData(),stalk=link(body,.012,.014,color.joint)
      bead(g,V(0,0,0),V(.034,.037,.033),color.eye,eye)
      bead(g,V(0,.003,.028),V(.014,.017,.007),0x120e24,glint)
      bead(g,V(.005,.011,.034),V(.004,.005,.002),0xffffff,glint)
      const pupil=part(body,g),root=V(s*.084,.036,.067)
      return (t:number,watch:number)=>{
        pupil.position.set(s*(.09+.01*c.peek),.081+.012*sin(t*2.7+s)+.133*c.peek,.082+.012*c.peek)
        pupil.rotation.y=s*.11+watch*.39+sin(t*2.16+s)*.15
        pupil.rotation.x=-.18+.13*sin(t*2.35)
        pupil.scale.y=1-.81*smoothBlink(t+index*2.5)
        stalk(root,pupil.position)
      }
    })
    const claws=[-1,1].map(s=>{
      const {palm,thumb}=pincers(color,s)
      const hand=new Group()
      body.add(hand)
      part(hand,palm)
      const digit=part(hand,thumb)
      const upper=link(body,.026,.017,color.joint),fore=link(body,.019,.034,color.arm)
      const root=V(s*.092,-.018,.049),elbow=new Vector3()
      return (t:number,lean:number,lift:number)=>{
        const carrying=s===1 && c.loot!=='none'
        const wave=c.signal?sin(c.signal*PI/1.2):0
        const reach=s===-1?wave*(1-lift):0
        elbow.set(s*(.177+.035*lift),-.017+.042*reach+.062*lift,.082)
        hand.position.set(s*(.19+.026*reach-.021*Number(carrying)),
          .021+.014*sin(t*2+s)+.134*reach+.057*Number(carrying),.153+.028*lean*s)
        hand.position.x=MathUtils.lerp(hand.position.x,s*.193,lift)
        hand.position.y=MathUtils.lerp(hand.position.y,.131,lift)
        hand.position.z=MathUtils.lerp(hand.position.z,.11,lift)
        hand.rotation.z=-s*(.18+.33*reach-.27*lift)+.08*sin(4*t+s)
        digit.rotation.z=s*MathUtils.lerp(carrying?.4:.15+.26*sin(3*t+s)+.37*wave,.42,lift)
        upper(root,elbow)
        fore(elbow,hand.position)
        if(carrying)carry.position.copy(hand.position).add(V(.006,.081,.036))
      }
    })
    // Four jointed walking legs on each side. During stance the tip
    // stays planted in world space as the shield scuttles over it.
    let vault=0
    const legs=Array.from({length:8},(_,i)=>{
      const side=i<4?-1:1,j=i%4
      const hip=V(.081*side,-.007,.052-.036*j)
      const knee=new Vector3(),ankle=new Vector3(),foot=new Vector3(),planted=new Vector3()
      const thigh=link(rig,.018,.014,color.joint),shin=link(rig,.014,.008,color.body)
      const tip=link(rig,.009,.001,index?0x962134:color.claw)
      let plantedNow=false
      return (inverse:Quaternion,direction:number)=>{
        const phase=(c.distance/.285+(j+(side>0?1:0))*.5)%1
        const lift=Math.max(0,sin(2*PI*phase))*Math.min(1,c.speed)
        const open=1-.51*c.cover-.31*vault
        const span=(j===0 || j===3?.241:.297)*open
        const stride=-cos(2*PI*phase)*.053*direction
        const spread=(.091-j*.071)*open
        foot.set(side*span+stride,-.104+.063*lift+.054*c.cover,spread)
        if(c.site.edge===6 || c.site.edge===7){
          // Match the camber of the sand across the full leg span.
          ankle.copy(foot).applyQuaternion(c.facing).add(c.position)
          foot.y+=MathUtils.clamp(bed(ankle.x,ankle.z)-ankle.y+.063*lift,-.105,.079)
        }
        if(vault>0){
          foot.y+=.08*vault
          plantedNow=false
        }else if(c.dive){
          foot.set(side*span,-.025+.023*sin(j*1.7+c.dive*8),spread)
          plantedNow=false
        }else if(phase>=.5 && c.speed>.22){
          if(plantedNow){
            const last=ankle.copy(planted).sub(c.position).applyQuaternion(inverse)
            if(last.distanceTo(foot)<.075)foot.copy(last)
            else plantedNow=false
          }
          if(!plantedNow)planted.copy(foot).applyQuaternion(c.facing).add(c.position)
          plantedNow=true
        }else plantedNow=false
        knee.set(side*.185*open+stride*.23,.037+.04*lift,spread*.74)
        ankle.copy(knee).lerp(foot,.72)
        ankle.x+=side*.033
        ankle.y+=.018
        thigh(hip,knee)
        shin(knee,ankle)
        tip(ankle,foot)
      }
    })
    const axis=new Quaternion(),delta=new Vector3(),last=c.position.clone()
    let direction=0
    function update(dt=0,pass=0){
      const t=uniforms.time.value
      vault=over===index?pass:0
      rig.position.copy(c.position).addScaledVector(across,.33*vault)
      uniforms.sentries.value[index].copy(rig.position)
      rig.quaternion.copy(c.facing)
      axis.copy(c.facing).invert()
      delta.subVectors(c.position,last).applyQuaternion(axis)
      if(Math.abs(delta.x)>.00001)direction=Math.sign(delta.x)
      if(c.speed<.025)direction=0
      last.copy(c.position)
      const watch=Math.tanh(delta.subVectors(rival.position,c.position).applyQuaternion(axis).x)
      const rock=sin(c.distance*30)*Math.min(c.speed,1)
      body.rotation.z=rock*.057+.22*sin(c.flinch*18)*c.flinch+direction*.16*vault
      body.rotation.x=c.dive?-.3*sin(Math.min(1,c.dive/c.flight)*PI):.025*sin(t*2.4)
      const lift=c.lift
      body.rotation.y=(.19*watch+.07*rock)*(1-lift)
      body.position.y=.007*sin(t*2)+.009*Math.abs(rock)+.013*c.signal
      body.scale.set(1-.24*c.cover,1-.27*c.cover,1-.56*c.cover)
      if(c.shock>0 && c.shock<1.38){
        const kick=Math.min(1,c.shock*2)
        body.position.y+=.094*Math.abs(sin(24*t))*kick
        body.rotation.z+=.23*sin(t*48)*kick
        body.scale.y+=.17*sin(t*44)*kick
      }
      effects(t)
      for(const leg of legs)leg(axis,direction)
      for(const look of eyes)look(t,watch)
      for(const claw of claws)claw(t,rock,lift)
      moveBasket(rock,lift)
      carry.visible=c.loot!=='none'
      supply.visible=c.job==='search'
      for(const [i,m] of stash.entries())m.visible=i<c.shells
      drop.visible=!!c.drop
      if(c.drop){
        game.paths.point(c.drop,drop.position,drop.quaternion)
        drop.translateY(.071)
      }
      if(c.sprung!==sprung){spring=.89;sprung=c.sprung}
      spring=Math.max(0,spring-dt)
      trap.visible=!!c.trap || !!spring
      lure.visible=leaves[0].visible=leaves[1].visible=c.trapKind==='leaf'
      if(c.trap){
        game.paths.point(c.trap,trap.position,trap.quaternion)
        trap.translateY(.023)
      }
      trap.scale.setScalar(spring?Math.min(1,spring*4):1)
      leaves[0].rotation.z=-.17-1.21*sin(spring*PI)
      leaves[1].rotation.z=-leaves[0].rotation.z
    }
    update()
    return {update,anchor:(p:Vector3)=>p.copy(rig.position).addScaledVector(up,c.caged || c.shock?.83:.31+.32*c.lift),
      hit:(ray:Raycaster)=>{
        const t=ray.ray.closestPointToPoint(rig.position,delta)
        if(t.distanceTo(rig.position)>.36)return
        return {distance:t.distanceTo(ray.ray.origin),point:t}
      }}
  }
  const models=game.pair.map(resident)
  function update(dt:number){
    // On a narrow shared path the fugitive tucks in and clambers over
    // the other crab. Measure the arc along the pass so a pause freezes it.
    const [a,b]=game.pair
    const gap=a.position.distanceTo(b.position)
    if(gap>=.54 || a.dive || b.dive)over=-1
    else if(over===-1){
      over=b.job==='retreat' || a.job!=='retreat' && b.speed>a.speed?1:0
      across.copy(up).applyQuaternion(game.pair[over].facing)
    }
    const pass=Math.max(0,1-(gap/.54)**2)
    for(const m of models)m.update(dt,pass)
  }
  return {group,models,update}
}

function smoothBlink(t:number){
  return 1-MathUtils.smoothstep(Math.abs(t%5.9-.16),.01,.106)
}
