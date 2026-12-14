import {
  CatmullRomCurve3, DoubleSide, Group, Mesh, PlaneGeometry,
  Quaternion, Raycaster, ShaderMaterial, SphereGeometry, Vector3,
} from 'three'
import { MeshData, sweep, V } from './mesh.ts'
import { atmosphere, type Uniforms } from './space.ts'
import { bed } from './habitat.ts'
import type { Bullfrog } from './bullfrog.ts'

// All dimensions in decimetres, +Z towards the nose, origin at the ribs.
const skin=7, solid=8, ink=9, glass=10, gold=11, lining=12
const olive=0x799348, moss=0xa2b94d, pine=0x456538, dark=0x142322
const cream=0xffe3a2, yellow=0xffc132, coral=0xf57979
const up=V(0,1,0)
const across=V(1,0,0)
const unit=new SphereGeometry(1,24,16)

function oval(g:MeshData,center:Vector3,radii:Vector3,color:number,kind=skin,rotation?:Quaternion){
  const start=g.xyz.length/3, p=new Vector3()
  for(let i=0;i<unit.attributes.position.count;i++){
    p.fromBufferAttribute(unit.attributes.position,i).multiply(radii)
    if(rotation)p.applyQuaternion(rotation)
    g.point(p.add(center),color,kind)
  }
  for(const i of unit.index!.array)g.indices.push(start+i)
}

function cord(g:MeshData,controls:Vector3[],size:number[],color:number,kind=ink,sides=9){
  const pts=new CatmullRomCurve3(controls).getPoints((controls.length-1)*4)
  const radii=pts.map((_,i)=>{
    const j=Math.floor(i/4)
    return size[j]+((size[j+1]??size[j])-size[j])*(i%4)/4
  })
  sweep(g,pts,radii,sides,color,kind,0)
}

function paint(uniforms:Uniforms){
  return new ShaderMaterial({
    uniforms,side:DoubleSide,
    vertexShader:`
      attribute vec3 tint;
      attribute vec4 detail;
      varying vec3 pigment,point,n,local;
      varying float kind;
      void main(){
        kind=detail.x;
        pigment=tint;
        local=position;
        point=(modelMatrix*vec4(position,1.)).xyz;
        n=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:atmosphere+`
      uniform vec3 sun;
      uniform float mirrorSide;
      varying vec3 pigment,point,n,local;
      varying float kind;
      void main(){
        if(mirrorSide*point.y<0.)discard;
        vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
        vec3 V=normalize(cameraPosition-point);
        float edge=clamp(dot(N,V),0.,1.);
        float direct=dot(N,sun);
        float band=.60+.18*smoothstep(-.17,-.11,direct)+.22*smoothstep(.33,.39,direct)
                       +.12*smoothstep(.76,.8,direct);
        vec3 c=pigment;
        vec2 p=local.xy+local.z*vec2(.53,.85);
        if(kind<7.5){
          // Olive islands, broken dark rims, and scattered gold flecks.
          float grain=noise(p*140.);
          float spots=.64*noise(p*10.5)+.24*noise(p*27.)+.12*grain;
          c=mix(c,c*vec3(.41,.48,.56),smoothstep(.636,.675,spots));
          c=mix(c,vec3(.98,.85,.36),smoothstep(.762,.805,noise(p*48.))*.54);
          c*=.92+.15*grain;
        }
        if(abs(kind-11.)<.5){
          float crease=sin(53.*local.x+7.*local.z+sin(local.y*31.));
          c=mix(c,vec3(1.,.96,.58),smoothstep(-.04,.17,local.y)*.74);
          c*=.94+.06*smoothstep(-1.,-.6,crease);
        }
        if(kind>11.5)c*=.84+.16*smoothstep(.28,.45,local.z);
        float shine=pow(max(dot(normalize(V+sun),N),0.),36.);
        if(abs(kind-10.)>.5 && abs(kind-9.)>.5){
          c=c*band+vec3(.07,.113,.16)*max(0.,-direct);
          c+=vec3(.37,.44,.32)*smoothstep(.39,.71,shine);
          c=mix(c,vec3(.034,.073,.066),.88*(1.-smoothstep(.055,.16,edge)));
          c+=vec3(.21,.235,.13)*step(.78,direct)*(1.-edge);
        }
        if(point.y<0.)c=mix(c,c*vec3(.38,.87,.88)+vec3(.025,.11,.16),smoothstep(0.,.85,-point.y));
        gl_FragColor=vec4(mist(c,point,-(viewMatrix*vec4(point,1.)).z),1.);
      }`,
  })
}

// Two continuous shells share a downturned lip. Their interior disks
// become the roof and floor of the open mouth when the jaw hinges apart.
function lip(a:number,r=1){
  const x=Math.sin(a)*r,z=Math.cos(a)*r
  return V(.593*x*(1+.042*z),.052*z-.06*x*x,.324+.51*z)
}

function muzzle(g:MeshData,upper:boolean){
  const count=52,sign=upper?1:-1
  for(let i=0;i<=13;i++){
    const a=i*Math.PI/26
    for(let j=0;j<=count;j++){
      const v=lip(j*Math.PI*2/count,Math.cos(a))
      v.y+=sign*Math.sin(a)*(upper?.281:.154)
      const id=g.point(v,upper?moss:cream,upper?skin:solid)
      if(j && i){
        if(upper)g.quad(id-count-2,id-count-1,id,id-1)
        else g.quad(id-1,id,id-count-1,id-count-2)
      }
    }
  }
  const center=g.point(V(0,sign*.016,.32),0x491c2b,lining)
  for(let j=0;j<count;j++){
    const a=j*2*Math.PI/count
    const id=g.point(lip(a),0x8a3040,lining)
    const last=g.point(lip(a+2*Math.PI/count),0x8a3040,lining)
    g.indices.push(center,id,last)
  }
  const rim=Array.from({length:33},(_,j)=>lip((j-16)*Math.PI/20))
  const widths=rim.map((_,j)=>.003+.015*Math.sin(Math.PI*j/32)**.36)
  if(upper){
    cord(g,rim,widths,dark,ink)
    cord(g,rim.map(p=>p.add(V(0,.024,0))),widths.map(x=>x*.68),0xe6db76,solid)
  }else{
    cord(g,rim.map(p=>p.add(V(0,-.014,0))),widths,0xfbe4a2,solid)
    oval(g,V(0,.005,.49),V(.298,.065,.317),0xca5457,lining)
  }
}

function skull(){
  const g=new MeshData()
  muzzle(g,true)
  for(const s of [-1,1]){
    // Paired nostrils with a raised rim on the blunt nose.
    oval(g,V(s*.139,.175,.759),V(.057,.044,.052),0xc0cc69,solid)
    oval(g,V(s*.139,.194,.789),V(.029,.024,.025),dark,ink)
    const q=new Quaternion().setFromAxisAngle(up,1.22*s)
    const disc=(offset:number,r:number,color:number,kind=solid)=>{
      const center=V(.531*s,.137,.078).addScaledVector(V(s*.94,0,.343),offset)
      oval(g,center,V(r,r*1.03,.035),color,kind,q)
    }
    disc(0,.205,0x182621,ink)
    disc(.018,.184,0xb79244)
    disc(.033,.155,0x453729)
    disc(.047,.135,0x826036)
    disc(.064,.073,0x99794c)
    // The fold hooks around the tympanum and ends at the shoulder.
    const fold=[V(.393*s,.377,.343),V(.498*s,.352,.19),V(.537*s,.341,.043),
      V(.526*s,.268,-.095),V(.488*s,.13,-.145),V(.476*s,.051,-.18)]
    cord(g,fold,[.023,.036,.044,.047,.032,.005],0xabc052,skin,12)
    cord(g,fold.map(p=>p.add(V(s*.007,-.034,0))),[.005,.014,.018,.019,.012,.001],pine,ink)
    cord(g,[V(s*.571,.013,.355),V(s*.583,-.038,.266),V(s*.55,-.049,.16)],
      [.004,.017,.002],0x26301b)
  }
  return g
}

function eye(){
  const g=new MeshData()
  oval(g,V(0,0,0),V(.157,.15,.154),dark,ink)
  oval(g,V(0,-.004,.03),V(.145,.136,.135),0xca7621,glass)
  oval(g,V(0,-.012,.054),V(.134,.114,.121),0xf4b538,glass)
  // Amber iris with short radial striations, a horizontal pupil and glints.
  for(let i=0;i<26;i++){
    const a=i*Math.PI/13, x=Math.cos(a), y=Math.sin(a)
    cord(g,[V(.125*x,.095*y-.012,.113),V(.104*x,.079*y-.012,.141),V(.081*x,.065*y-.012,.153)],
      [.002,.006,.001],i%3?0x753806:0xffea86,glass,4)
  }
  oval(g,V(0,-.016,.136),V(.113,.056,.052),0x100f0e,ink)
  oval(g,V(-.044,.012,.182),V(.024,.018,.009),0xfffee8,glass)
  oval(g,V(.061,-.037,.177),V(.01,.008,.006),0xffda77,glass)
  return g
}

function lid(){
  const g=new MeshData()
  for(let i=0;i<=9;i++){
    const a=i*Math.PI/18
    for(let j=0;j<=28;j++){
      const b=(j/28-.5)*Math.PI*1.23
      const id=g.point(V(.182*Math.sin(b)*Math.cos(a),.179*Math.sin(a),.204*Math.cos(b)*Math.cos(a)),
        i===0?dark:0x81983e,i===0?ink:skin)
      if(i && j)g.quad(id-30,id-29,id,id-1)
    }
  }
  const arch=Array.from({length:13},(_,j)=>{
    const a=(j-6)*.248
    return V(.18*Math.sin(a),.018,.202*Math.cos(a))
  })
  cord(g,arch,arch.map((_,i)=>.014+.014*Math.sin(Math.PI*i/12)),0xacc452,solid)
  cord(g,arch.map(p=>p.add(V(0,-.022,0))),arch.map(()=>.012),dark)
  return g
}

function foot(hind:boolean,s:number){
  const g=new MeshData()
  const toes=hind?5:4
  const roots=[],tips=[]
  for(let i=0;i<toes;i++){
    const a=i/(toes-1)-.5
    const root=V(a*.132*s,.002,0)
    const toe=V(a*(hind?.43:.343)*s,-.021,(hind?.406:.245)*(1-a*a*1.42))
    const bend=toe.clone().lerp(root,.46).add(V(.018*s,.012,0))
    roots.push(root)
    tips.push(toe)
    cord(g,[root,bend,toe],[.027,.017,.008],0xa1a856,skin,7)
    oval(g,toe,V(.016,.012,.022),0xcbb466,solid)
    if(!hind || !i)continue
    for(let j=0;j<=5;j++){
      const u=j/5
      const tip=tips[i-1].clone().lerp(toe,u)
      tip.z*=1-.245*Math.sin(Math.PI*u)
      const id=g.point(tip,0xa7a04c,solid)
      g.point(roots[i-1].clone().lerp(root,u),0x62682b,solid)
      if(j)g.quad(id-2,id,id+1,id-1)
    }
  }
  oval(g,V(0,0,0),V(.103,.049,.096),olive)
  return g
}

function ellipsoid(color:number,kind=skin){
  const data=new MeshData()
  oval(data,V(0,0,0),V(1,1,1),color,kind)
  return data
}

function leg(parent:Group,material:ShaderMaterial,s:number,hind:boolean){
  const limb=(color:number)=>{
    const mesh=new Mesh(ellipsoid(color).build(),material)
    parent.add(mesh)
    return (a:Vector3,b:Vector3,r:number)=>{
      mesh.position.lerpVectors(a,b,.5)
      mesh.scale.set(r,a.distanceTo(b)*.5+r*.65,r*.9)
      mesh.quaternion.setFromUnitVectors(up,axis.subVectors(b,a).normalize())
    }
  }
  const axis=new Vector3(),start=new Vector3(),bend=new Vector3(),end=new Vector3()
  const upper=limb(hind?olive:0x8a9f47),lower=limb(hind?0x667b39:moss)
  const hand=new Mesh(foot(hind,s).build(),material)
  parent.add(hand)
  return (k:number,crouch:number,swimming:boolean)=>{
    if(hind){
      start.set(s*.31,-.049,-.48)
      bend.set(s*(.592+.158*k),-.185-.027*k+crouch*.06,.026-1.02*k)
      end.set(s*(.52+.075*k),-.344-.028*k+.072*crouch,-.73-.855*k)
      upper(start,bend,.247-.074*k)
      lower(bend,end,.131-.04*k)
      hand.rotation.y=s*(1.02+1.94*k)
    }else{
      const reach=swimming?.76:0
      start.set(s*.364,.009,.226)
      bend.set(s*.605,-.228+crouch*.068,.141-reach*.39)
      end.set(s*.472,-.384+crouch*.075-k*.092,.538-reach*.71)
      upper(start,bend,.133)
      lower(bend,end,.107)
      hand.rotation.y=s*(.127+reach*1.45)
    }
    hand.rotation.x=.068+k*.42
    hand.position.copy(end)
  }
}

function tongueMesh(parent:Group,mat:ShaderMaterial){
  const data=new MeshData()
  const rings=14, sides=10
  for(let i=0;i<=rings;i++)for(let j=0;j<sides;j++){
    const id=data.point(V(0,0,0),j<3?0xffb399:coral,solid)
    const next=j===sides-1?id+1-sides:id+1
    if(i)data.quad(id-sides,next-sides,next,id)
  }
  const tongue=new Mesh(data.build(),mat)
  const pad=new Mesh(ellipsoid(0xff837c,solid).build(),mat)
  const mouth=new Group()
  mouth.add(tongue,pad)
  parent.add(mouth)
  const heading=new Vector3(),side=new Vector3(),perp=new Vector3(),base=new Vector3()
  const pos=tongue.geometry.attributes.position
  tongue.frustumCulled=false
  return (frog:Bullfrog)=>{
    mouth.visible=frog.extension>.004
    if(!mouth.visible)return
    mouth.position.copy(frog.mouth)
    heading.subVectors(frog.tongue,frog.mouth)
    // The base stays inside the moving lower jaw as the tip unrolls.
    base.set(0,-.206,-.298).applyAxisAngle(up,frog.turn)
      .applyAxisAngle(across,frog.pitch).applyAxisAngle(up,frog.yaw)
    pad.position.copy(heading)
    pad.scale.set(.071,.092,.063)
    pad.quaternion.setFromUnitVectors(up,heading.clone().normalize())
    side.crossVectors(up,heading).normalize()
    perp.crossVectors(heading,side).normalize()
    for(let i=0;i<=rings;i++){
      const t=i/rings,u=(1-t)**3,r=.061-.025*Math.sin(Math.PI*t)+.053*u
      const bow=-.104*Math.sin(Math.PI*t)*(1.32-frog.extension)
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides,x=r*Math.cos(a),y=r*Math.sin(a)
        pos.setXYZ(i*sides+j,heading.x*t+x*side.x+y*perp.x+base.x*u,
          heading.y*t+bow+x*side.y+y*perp.y+base.y*u,heading.z*t+x*side.z+y*perp.z+base.z*u)
      }
    }
    pos.needsUpdate=true
    tongue.geometry.computeVertexNormals()
  }
}

function silt(parent:Group,uniforms:Uniforms){
  const geometry=new PlaneGeometry(1,1)
  const strength={value:0}
  const haze=new ShaderMaterial({
    uniforms:{...uniforms,strength},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 offset;
      void main(){
        offset=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:atmosphere+`
      varying vec2 offset;
      uniform float strength;
      void main(){
        float ash=noise(offset*4.+vec2(time*.7,-time*1.3));
        float fade=1.-smoothstep(.18,1.,length(offset)+ash*.14);
        gl_FragColor=vec4(light(vec3(.51,.37,.21)*(.77+.44*ash),1.,0.),fade*strength*.56);
      }`,
  })
  const cloud=new Mesh(geometry,haze)
  cloud.scale.set(3.9,2.45,1)
  cloud.renderOrder=8
  parent.add(cloud)
  return (dust:number,p:Vector3)=>{
    cloud.visible=dust>0
    if(cloud.visible)cloud.position.set(p.x,bed(p.x,p.z)+.41,p.z+.93)
    strength.value=dust
  }
}

export function frogModel(frog:Bullfrog,uniforms:Uniforms){
  const group=new Group(),root=new Group(),head=new Group(),upper=new Group()
  group.name='Grandpa Gus'
  group.add(root)
  root.add(head)
  head.position.set(0,.11,.02)
  head.add(upper)
  const material=paint(uniforms)
  function add(parent:Group,g:MeshData){
    const mesh=new Mesh(g.build(),material)
    parent.add(mesh)
    return mesh
  }
  const body=new MeshData()
  oval(body,V(0,.01,-.225),V(.554,.387,.691),olive)
  oval(body,V(0,-.137,-.167),V(.534,.254,.603),0xeed799,solid)
  const ribs=add(root,body)
  add(upper,skull())
  const jawData=new MeshData()
  muzzle(jawData,false)
  const jaw=new Group()
  head.add(jaw)
  add(jaw,jawData)
  const throat=add(jaw,ellipsoid(yellow,gold))
  const cavity=add(head,ellipsoid(0x582238,lining))
  cavity.position.set(0,.018,.248)
  const legs:ReturnType<typeof leg>[]=[]
  const eyes:{socket:Group,pupil:Mesh,hood:Mesh,brow:Mesh,s:number}[]=[]
  for(const s of [-1,1]){
    legs.push(leg(root,material,s,true),leg(root,material,s,false))
    const socket=new Group()
    socket.rotation.order='YXZ'
    socket.rotation.y=s*.53
    socket.rotation.z=s*.22
    upper.add(socket)
    const pupil=add(socket,eye()),hood=add(socket,lid())
    const brow=add(upper,ellipsoid(olive))
    brow.scale.set(.216,.219,.233)
    eyes.push({socket,pupil,hood,brow,s})
  }
  const stretch=tongueMesh(group,material)
  const cloud=silt(group,uniforms)
  const hit=(ray:Raycaster)=>ray.intersectObject(root,true)[0]
  function update(){
    const b=frog.breath,call=frog.throat
    root.position.copy(frog.position)
    root.rotation.set(frog.pitch,frog.yaw,0,'YXZ')
    ribs.scale.set(1+b*.017,1+b*.042-frog.squat*.086,1)
    head.position.y=.11+.012*b+.038*call
    head.rotation.y=frog.turn
    upper.rotation.x=-.46*frog.jaw-.026*call
    jaw.rotation.x=.34*frog.jaw
    cavity.scale.set(.48,.085+.161*frog.jaw,.287)
    throat.position.set(0,-.223-.036*call,.368+.148*call)
    throat.scale.set(.423+.089*call,.236+.11*call+.022*b-.121*frog.jaw,.373+.177*call+.018*b-.091*frog.jaw)
    for(const {socket,pupil,hood,brow,s} of eyes){
      const closed=Math.max(frog.blink,frog.eyes)
      brow.position.set(s*.325,.275-.092*frog.eyes,.377)
      socket.position.set(s*.34,.321-.11*frog.eyes,.471-.029*frog.eyes)
      pupil.rotation.y=frog.turn*.56
      pupil.position.y=-frog.eyes*.056
      pupil.position.z=-.094*closed
      pupil.scale.y=1-.66*closed
      pupil.visible=closed<.95
      hood.rotation.x=-.258+.00123*frog.crankiness+1.02*closed
    }
    for(const leg of legs)leg(frog.kick,frog.squat,frog.site==='pool'||!!frog.motion)
    stretch(frog)
    cloud(frog.dust,frog.position)
    uniforms.frog.value.set(frog.position.x,frog.position.y,frog.position.z,frog.yaw)
  }
  update()
  return {group,hit,update}
}
