import {
  BoxGeometry, CylinderGeometry, DoubleSide, FrontSide, Group, LatheGeometry, Mesh,
  Quaternion, ShaderMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3, type BufferGeometry,
} from 'three'
import { MeshData, V } from './mesh.ts'
import { atmosphere, type Uniforms } from './space.ts'
import { jarRadius, lidRadius, rim } from './foodJar.ts'
import { silt } from './silt.ts'
import type { Octopus } from './octopus.ts'

const tau=Math.PI*2
const x=V(1,0,0),y=V(0,1,0),z=V(0,0,1)
const tilt=(axis:Vector3,angle:number)=>new Quaternion().setFromAxisAngle(axis,angle)
const unit=new SphereGeometry(1,18,12)
const ink=0x142335,pearl=0xffedbb

// Combine the small ridges, rings and painted marks into one draw per part.
function add(data:MeshData,geo:BufferGeometry,color:number,at=new Vector3(),q?:Quaternion,scale?:Vector3){
  const start=data.xyz.length/3,p=new Vector3()
  for(let i=0;i<geo.attributes.position.count;i++){
    p.fromBufferAttribute(geo.attributes.position,i)
    if(scale)p.multiply(scale)
    if(q)p.applyQuaternion(q)
    data.point(p.add(at),color,0)
  }
  for(const i of geo.index!.array)data.indices.push(start+i)
}
function ring(data:MeshData,h:number,r:number,t:number,color:number){
  add(data,new TorusGeometry(r,t,8,52),color,V(0,h,0),tilt(x,Math.PI/2))
}

function vessel(){
  const frame=new MeshData()
  ring(frame,.043,.448,.034,0x246079)
  ring(frame,.076,.472,.021,0xb9fff8)
  ring(frame,.119,.492,.012,0x54bcbc)
  ring(frame,.926,.502,.012,0x387f8d)
  ring(frame,1.045,.426,.023,0xa1ded6)
  ring(frame,rim-.046,.416,.025,0xdffff4)
  // A short helical thread becomes visible as the lid rises.
  for(let i=0;i<54;i++){
    const a=tau*i/48
    add(frame,new BoxGeometry(.064,.018,.024),i%7?0x61b4b6:0xddffff,
      V(.427*Math.sin(a),1.052+i*.0016,.427*Math.cos(a)),tilt(y,a))
  }
  const profile=[[.015,.022],[.438,.022],[.486,.063],[jarRadius,.142],[jarRadius,.9],
    [.501,.95],[.431,1.027],[.418,1.06],[.418,rim-.039],[.389,rim-.039],[.389,1.049],
    [.478,.913],[.478,.142],[.439,.088],[.015,.088]]
  const glass=new MeshData()
  add(glass,new LatheGeometry(profile.map(([r,h])=>new Vector2(r,h)),56),0x94f8ed)
  return {frame,glass}
}

function cap(){
  const g=new MeshData()
  add(g,new CylinderGeometry(lidRadius-.009,lidRadius,.175,48),0xc33b2c)
  ring(g,-.079,.481,.017,ink)
  ring(g,-.052,.49,.013,0xffb449)
  ring(g,.074,.476,.019,0xff8951)
  ring(g,.09,.382,.009,0x87202d)
  add(g,new CylinderGeometry(.354,.354,.012,48),0xee5131,V(0,.088,0))
  const ridge=new BoxGeometry(.027,.108,.024)
  for(let i=0;i<40;i++){
    const a=tau*i/40
    add(g,ridge,i%5===0?0xffbf4d:0xed6242,V(.487*Math.sin(a),.009,.487*Math.cos(a)),tilt(y,a))
  }
  // An asymmetric cream stripe and arrows make the turn readable edge-on.
  for(const a of [0,Math.PI]){
    add(g,new BoxGeometry(.103,.166,.024),pearl,V(.49*Math.sin(a),0,.49*Math.cos(a)),tilt(y,a))
    for(const offset of [.24,.42])for(const sign of [-1,1]){
      const angle=offset+a
      add(g,new BoxGeometry(.084,.032,.018),pearl,
        V(.502*Math.sin(angle),sign*.024,.502*Math.cos(angle)),tilt(y,angle).multiply(tilt(z,-sign*.69)))
    }
  }
  for(const side of [-1,1]){
    add(g,unit,pearl,V(-.071,.097,.099*side),tilt(y,side*.52),V(.177,.011,.067))
  }
  add(g,unit,pearl,V(.122,.099,0),undefined,V(.108,.012,.138))
  add(g,unit,ink,V(.165,.112,.034),undefined,V(.028,.007,.028))
  return g
}

function shrimp(){
  const g=new MeshData()
  // A curled, segmented prawn with a three-lobed tail and a pale belly.
  for(let i=0;i<8;i++){
    const a=.56+i*.485,r=.112-.0064*i
    const p=V(Math.cos(a)*.174,Math.sin(a)*.173,0)
    add(g,unit,0xe44722,p,tilt(z,a),V(r,.09-i*.004,r))
    add(g,unit,i%2?0xff8544:0xffb66a,p.clone().add(V(0,.009,.014)),tilt(z,a),V(r*.88,.066-i*.003,r*.98))
    add(g,unit,pearl,p.clone().multiplyScalar(.72).add(V(0,0,.044)),tilt(z,a),V(r*.56,.065,r*.65))
  }
  for(const sign of [-1,0,1]){
    add(g,unit,sign?0xff7533:0xf94b29,V(-.023,-.197+.048*sign,0),tilt(z,sign*.55),V(.116,.042,.048))
  }
  return g
}

function paint(uniforms:Uniforms,opacity:{value:number},glass=false){
  return new ShaderMaterial({
    uniforms:{...uniforms,opacity},transparent:true,depthWrite:!glass,side:glass?FrontSide:DoubleSide,
    vertexShader:`
      attribute vec3 tint;
      varying vec3 pigment,n,p;
      void main(){
        pigment=tint;
        p=(modelMatrix*vec4(position,1.)).xyz;
        n=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:atmosphere+`
      uniform vec3 sun;
      uniform float mirrorSide,opacity;
      varying vec3 pigment,n,p;
      void main(){
        if(mirrorSide*p.y<0.)discard;
        vec3 N=normalize(n),V=normalize(cameraPosition-p);
        float facing=abs(dot(N,V));
        float d=dot(N,sun);
        vec3 c=pigment;
        float alpha=opacity;
        ${glass?`
          float fresnel=pow(1.-facing,2.);
          float angle=dot(N,normalize(vec3(-.61,.07,.79)));
          float flare=step(.994,angle)+.7*step(.999,dot(N,normalize(vec3(.76,.02,.65))));
          c=mix(vec3(.16,.67,.73),vec3(.92,1.,.98),min(1.,flare+fresnel));
          if(facing<.14)c=vec3(.05,.18,.22);
          alpha*=min(1.,.092+.79*fresnel+.6*flare);
        `:`
          c*=.59+.26*smoothstep(-.16,-.1,d)+.24*smoothstep(.29,.34,d);
          c+=vec3(.24,.24,.19)*step(.94,dot(N,normalize(V+sun)));
          c=mix(vec3(.055,.05,.095),c,smoothstep(.045,.158,facing));
          c=mix(c,c*vec3(.89,.98,1.)+vec3(.005,.035,.058),smoothstep(0.,.52,-p.y));
        `}
        gl_FragColor=vec4(mist(c,p,-(viewMatrix*vec4(p,1.)).z),alpha);
      }`,
  })
}

export function openJar(u:Uniforms){
  const group=new Group(),{frame,glass}=vessel(),opacity={value:1}
  const wall=new Mesh(glass.build(),paint(u,opacity,true))
  wall.renderOrder=1
  group.add(new Mesh(frame.build(),paint(u,opacity)),wall)
  return group
}

export function jarModel(parent:Group,o:Octopus,uniforms:Uniforms){
  const group=new Group(),opacity={value:1}
  const solid=paint(uniforms,opacity)
  const {frame,glass}=vessel()
  const body=new Mesh(frame.build(),solid),wall=new Mesh(glass.build(),paint(uniforms,opacity,true))
  const lid=new Mesh(cap().build(),solid),meal=new Mesh(shrimp().build(),solid)
  const dust=silt(group,uniforms)
  group.name='Food jar'
  body.name='Glass base'
  lid.name='Threaded lid'
  meal.name='Shrimp'
  wall.renderOrder=1
  group.add(body,wall,lid,meal)
  parent.add(group)
  return ()=>{
    const jar=o.preview??o.vessel
    group.visible=!!jar
    const shadow=uniforms.jar.value
    if(!jar){shadow.w=0;return}
    opacity.value=jar.opacity
    shadow.set(jar.position.x,jar.position.y,jar.position.z,jar.opacity)
    body.position.copy(jar.position)
    wall.position.copy(body.position)
    lid.position.copy(jar.lid)
    lid.rotation.set(0,jar.rotation,jar.lidTilt,'ZXY')
    meal.position.copy(jar.food)
    meal.rotation.z=.14+Math.min(1,Math.max(0,jar.food.y-jar.position.y-.5))
    meal.visible=jar.foodSize>0
    meal.scale.setScalar(jar.foodSize)
    dust(jar.dust,jar.position)
  }
}
