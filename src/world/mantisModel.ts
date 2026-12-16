import { Group, MathUtils, Mesh, Quaternion, SphereGeometry, Vector3, type Camera } from 'three'
import { bead, enamel } from './crabModel.ts'
import { MeshData, sweep, V } from './mesh.ts'
import { perch, stages, type Mantis } from './mantis.ts'
import type { Theatre } from './theatre.ts'
import type { Uniforms } from './space.ts'

const {sin,cos,PI}=Math
const {clamp,damp}=MathUtils
const shell=new SphereGeometry(1,10,7)
const ink=0x260e25,wine=0x9e234d,silk=0xfff7ed,blush=0xff8aaa
const origin=V(0,0,0),y=V(0,1,0)
function oval(g:MeshData,p:Vector3,x:number,b:number,z:number,col:number,angle=0,kind=15){
  bead(g,p,V(x,b,z),col,kind,angle,shell)
}
function stem(g:MeshData,path:Vector3[],radii:number[],tint:number){
  sweep(g,path,radii,6,tint,15,0)
}
// A curled blade with a centre crease, ragged margins and a contrasting
// painted rim. The same silhouette recurs on the plants and the insects.
function blade(g:MeshData,root:Vector3,tip:Vector3,side:Vector3,arch:Vector3,c:number,rim:number,dry=false){
  const axis=tip.clone().sub(root),p=V(0,0,0)
  for(let i=0;i<=10;i++){
    const t=i/10,bulge=sin(t*PI)
    const width=Math.max(.018,bulge**(dry?.79:.56)*(.54+.88*t))
    for(let j=0;j<5;j++){
      const u=[-1,-.89,0,.89,1][j]
      const tear=dry && (i+(u>0?2:0))%3===0?.56:1
      p.copy(root).addScaledVector(axis,t)
        .addScaledVector(side,width*u*tear)
        .addScaledVector(arch,bulge*(1-.47*Math.abs(u))+.32*t*t)
      const k=g.point(p,j===0||j===4?rim:c,15,0,0,0,j===2?1.16:.88+.09*u)
      if(i&&j)g.quad(k-6,k-5,k,k-1)
    }
  }
}
function scenery(show:Theatre,uniforms:Uniforms){
  const g=new MeshData(),map=show.orchid.branch.map
  function cluster(p:Vector3,q:Quaternion,dry:boolean){
    const local=(x:number,h:number,z:number)=>V(x,h,z).applyQuaternion(q).add(p)
    const axis=(x:number,h:number,z:number)=>V(x,h,z).applyQuaternion(q)
    if(dry){
      for(let i=0;i<4;i++){
        const start=local(-.3+.18*i,-.04,-.065)
        const end=local(-.62+.37*i,.03+.09*(i%2),i===1?.18:-.32)
        blade(g,start,end,axis(.115,0,.056),axis(.02,.126,0),[0x9a5626,0xc68637,0x754426,0xc7a251][i],0x59251b,true)
      }
      return
    }
    for(const s of [-1,1]){
      const pad=local(.13*s,-.074,-.05)
      blade(g,pad,local(.58*s,.12,-.35),axis(.02,0,.14),axis(0,.18,0),0x679038,0x244d21)
      const height=s>0?.46:.3,bloom=local(.45*s,height,-.24)
      stem(g,[pad,local(.31*s,.18,-.15),bloom],[.038,.021,.017],0x95b943)
      for(let j=0;j<5;j++){
        const t=j*2*PI/5-.27
        blade(g,bloom,local(.45*s+.23*cos(t),height+.22*sin(t),-.16),
          axis(-.11*sin(t),.11*cos(t),0),axis(0,0,-.078),j%2?silk:0xffcdd5,0xe6658a)
      }
      oval(g,bloom,.069,.06,.06,wine)
      oval(g,bloom.clone().add(axis(0,.008,.055)),.045,.041,.035,0xffc352)
    }
  }
  for(let i=0;i<stages.length;i++){
    for(const dry of [false,true]){
      const s=perch(i,dry?-.94:0),q=new Quaternion(),p=V(0,0,0)
      const r=map.limbs.get(s.trail)!.frame(s.at,p,q)
      cluster(p.addScaledVector(y.clone().applyQuaternion(q),r),q,dry)
    }
  }
  for(const s of map.perches)if(s.trail.startsWith('slate-'))cluster(map.point(s,V(0,0,0)),new Quaternion(),true)
  return new Mesh(g.build(),enamel(uniforms))
}

function rig(a:Mantis,uniforms:Uniforms){
  const root=new Group(),material=enamel(uniforms),ghost=!!a.id
  const coat=ghost?0xab6637:silk,trim=ghost?0x66351d:wine,fan=ghost?0xc7843a:blush
  const accent=ghost?0xe1b454:0xffb3ca
  const tone={value:0}
  if(!ghost){
    material.uniforms={...material.uniforms,tone}
    material.fragmentShader=material.fragmentShader.replace('uniform vec3 sun;','uniform float tone; uniform vec3 sun;')
      .replace('vec3 c=base;',`vec3 c=base;
        if(kind>14.5 && base.r>.9){
          c.g+=.18*max(0.,1.-tone)*(.98-c.g);
          c.gb*=mix(vec2(1.),vec2(.95,.56),max(0.,tone-1.));
          c.g*=1.-.19*(1.-abs(tone-1.));
        }`)
  }
  const part=(parent:Group|Mesh,p:Vector3,g:MeshData)=>{
    const mesh=new Mesh(g.build(),material)
    parent.add(mesh);mesh.position.copy(p)
    return mesh
  }
  root.scale.setScalar(ghost?.76:1)
  const body=new MeshData()
  // Hinged abdomen with overlapping plates, slim prothorax and a high collar.
  stem(body,[V(-.4,.14,0),V(-.31,.067,0),V(-.2,.017,0),V(-.055,0,0),V(.08,.025,0),V(.17,.147,0),V(.21,.168,0)],
    [.009,.092,.124,.066,.042,.045,.035],coat)
  for(let i=0;i<5;i++){
    oval(body,V(-.095-.056*i,.008+.006*i*i,0),.075,.078+.03*sin(i*.86),.093+.039*sin(i*.85),i%2?fan:accent,-.14*i)
  }
  oval(body,V(.156,.132,0),.054,.039,.061,trim,.95)
  for(const s of [-1,1]){
    blade(body,V(.025,.05,.034*s),V(-.423,.168,.084*s),V(0,.08,.057*s),V(0,.042,.099*s),coat,trim,ghost)
    stem(body,[V(-.03,.05,.088*s),V(-.17,.135,.17*s),V(-.36,.167,.121*s)],[.003,.006,.002],trim)
    for(let i=0;i<3;i++)oval(body,V(-.13-.057*i,.105+.017*i,.156*s),.014,.009,.006,trim)
  }
  const chest=part(root,V(0,.185,0),body)
  const face=new MeshData()
  stem(face,[V(.038,-.067,0),V(.01,-.022,0),V(0,.026,0),V(-.008,.055,0)],[.022,.061,.085,.024],coat)
  if(ghost){
    blade(face,V(-.016,.022,0),V(-.17,.243,.01),V(.058,.038,0),V(.043,0,.02),fan,trim,true)
    stem(face,[V(0,.046,0),V(-.05,.158,.018),V(-.16,.235,.017)],[.009,.006,.001],0x502910)
  }
  for(const s of [-1,1]){
    oval(face,V(.009,.023,.077*s),.071,.07,.06,trim)
    oval(face,V(.013,.026,.082*s),.066,.066,.057,ghost?0xffc440:0x99ef8c,0,13)
    oval(face,V(.05,.031,.12*s),.024,.036,.019,ink,0,14)
    oval(face,V(.063,.05,.128*s),.011,.011,.009,0xfffcff,0,14)
    stem(face,[V(.053,-.038,.042*s),V(.068,-.061,.024*s),V(.067,-.053,0)],[.009,.009,.002],trim)
  }
  const head=part(chest,V(.205,.16,0),face)
  const limbs=[-1,1].map(s=>{
    const feeler=new MeshData()
    stem(feeler,[origin,V(.024,.077,.011*s),V(.055,.164,.08*s),V(.091,.187,.14*s)],[.008,.006,.004,.001],trim)
    const antenna=part(head,V(.025,.05,.045*s),feeler)
    const feet=[-1,1].map((side,i)=>{
      const leg=new MeshData()
      const knee=V(side*.118,.072,s*.178),ankle=V(side*.183,-.165,s*.26)
      stem(leg,[origin,knee,ankle,V(side*.245,-.187,s*.286)],[.021,.018,.007,.003],coat)
      blade(leg,origin,knee,V(.083,.01,0),V(0,.05,0),fan,trim,ghost)
      oval(leg,knee,.024,.024,.024,trim)
      return part(root,V(i?.026:-.109,.186,s*.04),leg)
    })
    const arm=new MeshData()
    stem(arm,[origin,V(.061,-.141,s*.056),V(.182,.04,s*.071)],[.019,.022,.022],coat)
    blade(arm,V(.058,-.14,s*.056),V(.179,.048,s*.07),V(.042,-.036,0),V(.01,0,.045*s),fan,trim,ghost)
    stem(arm,[V(.066,-.112,s*.072),V(.116,-.04,s*.107),V(.178,.041,s*.075)],[.002,.004,.001],trim)
    oval(arm,V(.18,.04,.071*s),.025,.026,.025,trim)
    const upper=part(chest,V(.137,.105,.052*s),arm)
    const claw=new MeshData()
    stem(claw,[origin,V(-.011,-.114,0),V(-.04,-.173,0),V(-.067,-.197,0)],[.02,.014,.01,.001],coat)
    for(let i=1;i<5;i++){
      const p=V(-.004*i,-.03*i,0)
      stem(claw,[p,p.clone().add(V(-.034,.018,0))],[.009,.001],trim)
    }
    const hook=part(upper,V(.182,.04,.071*s),claw)
    return {s,antenna,feet,upper,hook}
  })
  const local=new Vector3(),inverse=new Quaternion()
  let yaw=0,pitch=0,cant=0
  function update(dt:number,camera:Camera,pointer:Vector3,age:number){
    root.position.copy(a.position)
    root.quaternion.copy(a.rotation)
    tone.value=a.shade
    const t=a.time,dead=a.tuck,live=1-dead
    const sway=sin(t*(ghost?5.6:2.65))*(ghost?.15+a.meter*.0012:.045)
    const tremble=ghost?sin(23*t)*Math.max(0,a.meter-78)*.004:0
    const strike=clamp(Math.min((.52-a.strike)*7,a.strike*4),0,1)
    const bow=clamp(Math.min(a.bow*3,(3.35-a.bow)*3.2),0,1)
    const pose=live*(1-strike)
    chest.rotation.set(sway*pose*.45,0,(sway+tremble-.64*bow)*pose-.32*dead)
    chest.position.y=.185-.107*dead+.015*pose*sin(t*3)
    let tracking=a.looking>0
    if(tracking)local.copy(a.gaze)
    else if(!ghost && age<1.7 && a.still){
      local.copy(a.eye).project(camera)
      if(Math.abs(local.x-pointer.x)<.4 && Math.abs(local.y-pointer.y)<.46){
        local.set(pointer.x,pointer.y,local.z-.0001).unproject(camera)
        tracking=true
      }
    }
    if(tracking || strike){
      if(strike)local.copy(a.target)
      local.sub(a.eye).applyQuaternion(inverse.copy(a.rotation).invert())
    }
    const turn=tracking||strike?clamp(Math.atan2(-local.z,local.x),-1.38,1.38):.45*sin(t*.73)
    yaw=damp(yaw,turn,ghost?4:17,dt)
    pitch=damp(pitch,tracking?clamp(Math.atan2(local.y,Math.hypot(local.x,local.z)),-.53,.48):.057*cos(t*2),10,dt)
    cant=damp(cant,tracking?.34*Math.sign(yaw):.054*sin(3*t),3,dt)
    head.rotation.set(live*cant,live*yaw,live*pitch-.47*dead,'YZX')
    // The walking legs straddle the branch. Bring the feet closer
    // together on narrow stems and reach down around the curved bark.
    const scale=root.scale.x,r=a.support
    const width=a.branch.onTraverse?.326:clamp(r*.83/scale,.092,.326)
    const wrap=a.branch.onTraverse?0:r-Math.sqrt(Math.max(0,r*r-(width*scale)**2))
    for(const {s,antenna,feet,upper,hook} of limbs){
      antenna.rotation.z=(.18*sin(5*t+s)+.17)*live+dead*1.86-(s===1?a.peek*1.56:0)
      for(let i=0;i<2;i++){
        const tuck=clamp(dead*1.6-.14*(i*2+s+1),0,1)
        const step=a.stride*18+(s<0?PI:0)+i*PI
        const lift=Math.max(0,sin(step))*a.step*live
        feet[i].rotation.set(-s*(lift*.24+tuck*1.2),cos(step)*a.step*.24*live+s*(i?1:-1)*tuck*.6,0)
        feet[i].scale.set(1,1+(.018+wrap)*live/(.187*scale),(width-.04)/.286)
        feet[i].position.y=.186-.1*tuck
      }
      const clap=a.applause>0?.27*(1+sin(t*15)):0
      const point=s===1 && a.point?1:0
      upper.rotation.set(s*(clap+.8*dead),s*(clap-.67*bow-.04)+strike*yaw,
        strike*(.38+pitch)+.18*bow+tremble*.5*live+.27*point-.18*dead)
      hook.rotation.z=.18+strike*1.35+point*1.6+bow*.67+clap*.32
    }
  }
  return {root,update}
}

export function mantisModel(show:Theatre,u:Uniforms){
  const group=new Group(),actors=show.pair.map(a=>rig(a,u))
  group.add(scenery(show,u),...actors.map(m=>m.root))
  const pointer=new Vector3()
  let age=10,attached=false
  function update(dt:number,camera:Camera,canvas:HTMLCanvasElement){
    if(!attached){
      canvas.addEventListener('pointermove',event=>{
        pointer.set(2*event.clientX/canvas.clientWidth-1,1-2*event.clientY/canvas.clientHeight,0)
        age=0
      },{passive:true})
      attached=true
    }
    age+=dt
    for(const actor of actors)actor.update(dt,camera,pointer,age)
  }
  return {group,update}
}
