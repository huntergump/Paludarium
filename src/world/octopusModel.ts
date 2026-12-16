import {
  DoubleSide, Group, InstancedMesh, MathUtils, Mesh, Object3D, Quaternion, ShaderMaterial, SphereGeometry,
  Sphere, Vector3, type Frustum, type Raycaster,
} from 'three'
import { randomSource } from './habitat.ts'
import { MeshData, sweep, V } from './mesh.ts'
import { atmosphere, type Uniforms } from './space.ts'
import { armsModel } from './octopusArms.ts'
import { colors, type Octopus } from './octopus.ts'
import { den, rimStone } from './reef.ts'
import { beetle } from './beetle.ts'
import { silt } from './silt.ts'
import { jarModel } from './jarModel.ts'

const unit=new SphereGeometry(1,28,20)
const bead=new SphereGeometry(1,10,7)
const tau=2*Math.PI
const ink=0x140f22
const up=V(0,1,0)
const rgb=(hex:number)=>V(hex>>16,hex>>8&255,hex&255).divideScalar(255)

function oval(g:MeshData,p:Vector3,r:Vector3,tint=0xffffff,kind=0,q?:Quaternion,small=false){
  const sphere=small?bead:unit, start=g.xyz.length/3
  const v=new Vector3()
  for(let i=0;i<sphere.attributes.position.count;i++){
    v.fromBufferAttribute(sphere.attributes.position,i).multiply(r)
    if(q)v.applyQuaternion(q)
    g.point(v.add(p),tint,kind)
  }
  for(const i of sphere.index!.array)g.indices.push(start+i)
}

function paint(uniforms:Uniforms){
  return new ShaderMaterial({
    uniforms:{...uniforms,skin:{value:rgb(colors.Curious)},camo:{value:0},cover:{value:0}},
    side:DoubleSide,
    vertexShader:`
      attribute vec4 detail;
      attribute vec3 tint;
      varying vec3 pigment,n,p,local;
      varying vec4 info;
      uniform float camo;
      void main(){
        info=detail;
        pigment=tint;
        local=position;
        vec4 v=vec4(position,1.);
        vec3 N=normal;
        #ifdef USE_INSTANCING
          v=instanceMatrix*v;
          N=mat3(instanceMatrix)*N;
        #endif
        p=(modelMatrix*v).xyz;
        n=normalize(mat3(modelMatrix)*N);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:atmosphere+`
      varying vec3 pigment,n,p,local;
      varying vec4 info;
      uniform sampler2D stone,bark;
      uniform float mirrorSide,camo,cover;
      uniform vec3 sun,skin;
      void main(){
        if(mirrorSide*p.y<0.)discard;
        vec3 N=normalize(n);
        vec3 V=normalize(cameraPosition-p);
        float d=dot(N,sun), edge=abs(dot(N,V));
        float direct=.54+.23*smoothstep(-.28,-.22,d)+.23*smoothstep(.23,.3,d)+.12*step(.78,d);
        float kind=info.x;
        vec3 c=pigment;
        vec2 uv=local.xy+local.z*vec2(.56,.76);
        if(kind<1.5){
          bool arm=kind>.5;
          if(arm)uv=vec2(info.z*2.45,info.w*.146+info.y*1.6);
          float grain=noise(uv*112.);
          float marks=.64*noise(uv*9.8)+.25*noise(uv*25.)+.11*grain;
          float mottled=smoothstep(.55,.61,marks);
          c=mix(skin*vec3(.97,.83,.91),mix(skin,vec3(1.,.73,.29),.26),smoothstep(.38,.54,marks));
          c=mix(c,c*vec3(.57,.31,.58),mottled);
          c=mix(c,vec3(1.,.84,.51),smoothstep(.71,.75,marks));
          c=mix(c,vec3(1.,.93,.71),.85*smoothstep(.81,.89,noise(uv*42.)));
          if(arm)c=mix(c,vec3(1.,.62,.43),smoothstep(.38,.57,info.w)*.91);
          c*=.94+.13*grain;
        }
        if(kind<1.5 || abs(kind-3.)<.5){
          vec2 q=p.xy+p.z*vec2(.59,.81);
          vec3 shale=texture2D(stone,p.xy*vec2(.259,.351)).rgb;
          float spots=noise(q*6.)*.57+noise(q*21.)*.31+noise(q*46.)*.12;
          vec3 disguise=mix(vec3(.14,.23,.28),vec3(.43,.47,.37),smoothstep(.39,.53,spots));
          disguise*=max(vec3(.35),1.69*shale-.26);
          float moss=smoothstep(.62,.7,spots+.1*N.y+.23*max(cover,0.));
          vec3 wood=vec3(.47,.31,.21)*(.56+texture2D(bark,p.xy*vec2(.3,.56)).rgb);
          disguise=mix(disguise,wood,max(-cover,0.));
          disguise=mix(disguise,vec3(.42,.59,.14)*(.61+.63*noise(q*35.)),moss);
          c=mix(c,disguise,.975*camo);
        }
        if(abs(kind-2.)>.45){
          c=c*direct+vec3(.044,.068,.117)*max(0.,-d);
          float shine=pow(max(dot(N,normalize(V+sun)),0.),31.);
          c+=vec3(.34,.33,.23)*smoothstep(.46,.67,shine)*(1.-.65*camo);
          c=mix(vec3(.047,.03,.085),c,.13+.87*smoothstep(.055,.19,edge));
          c+=vec3(.2,.19,.12)*step(.79,d)*(1.-edge);
        }
        c=mix(c,c*vec3(.83,.94,.98)+vec3(.008,.045,.07),smoothstep(0.,.65,-p.y));
        gl_FragColor=vec4(mist(c,p,-(viewMatrix*vec4(p,1.)).z),1.);
      }`,
  })
}

function face(head:Group,material:ShaderMaterial){
  const mask=new MeshData()
  oval(mask,V(0,.083,.054),V(.365,.235,.306))
  oval(mask,V(0,.008,.18),V(.278,.132,.203))
  // Paired raised orbital folds and a little offset siphon.
  oval(mask,V(-.28,.014,.251),V(.074,.079,.122))
  oval(mask,V(-.28,.014,.354),V(.049,.054,.028),0x57253c,3)
  const eyes=[-1,1].map(side=>{
    const pivot=new Group(),glance=new Group()
    const socket=new MeshData(),lens=new MeshData()
    oval(socket,V(0,0,0),V(.177,.193,.155))
    oval(lens,V(0,0,.066),V(.149,.151,.115),ink,2)
    oval(lens,V(0,.001,.088),V(.133,.132,.104),0xffb735,2)
    oval(lens,V(0,-.018,.097),V(.122,.104,.099),0xffe26c,2)
    oval(lens,V(0,.013,.144),V(.123,.055,.068),ink,2)
    oval(lens,V(-.045,.052,.205),V(.026,.026,.012),0xfffbe5,2)
    oval(lens,V(.063,-.017,.209),V(.011,.011,.006),0xfff6cb,2)
    // A thin upper crease gives one eye a conspiratorial raised brow.
    const brow=[-1,-.66,-.33,0,.33,.66,1].map(x=>V(x*.15,.129-.078*x*x,.106+.023*(1-x*x)))
    sweep(lens,brow,[.003,.012,.016,.018,.018,.012,.003],7,ink,2,0)
    pivot.position.set(side*.239,.163,.226)
    pivot.rotation.y=side*.42
    pivot.add(new Mesh(socket.build(),material),glance)
    glance.add(new Mesh(lens.build(),material))
    head.add(pivot)
    return {pivot,glance,side}
  })
  head.add(new Mesh(mask.build(),material))
  return eyes
}

// Tufts grow out from fixed mantle points as the skin changes texture.
// Scale about each root in the vertex data so the bases never detach.
function mantle(head:Group,material:ShaderMaterial){
  const pump=new Group(),body=new MeshData(),tufts=new MeshData(),random=randomSource(891)
  const radii=V(.368,.438,.382)
  oval(body,new Vector3(),radii)
  const roots:Vector3[]=[]
  for(let i=0;i<67;i++){
    const az=i*2.39996, y=1-1.51*i/67, r=Math.sqrt(1-y*y)
    const n=V(Math.sin(az)*r,y,Math.cos(az)*r)
    const base=n.clone().multiply(radii).multiplyScalar(.98)
    const side=V(Math.cos(az),0,-Math.sin(az))
    const size=.042+.076*random()
    const fork=base.clone().addScaledVector(n,size*.57)
    const tip=fork.clone().addScaledVector(n,size*.45).addScaledVector(side,.04)
    const start=tufts.xyz.length/3
    sweep(tufts,[base,fork,tip],[.032,.019,.002],7,0xffffff,0,0)
    if(i%3!==1){
      sweep(tufts,[fork,tip.clone().addScaledVector(side,-.062).addScaledVector(n,-.032)],[.016,.002],6,0xffffff,0,0)
    }
    for(let j=start;j<tufts.xyz.length/3;j++)roots.push(base)
  }
  const sprouts=tufts.build(),pos=sprouts.attributes.position
  pump.add(new Mesh(body.build(),material),new Mesh(sprouts,material))
  head.add(pump)
  return (breath:number,move:number,camo:number)=>{
    pump.position.set(0,.398+.026*breath,-.145-.095*move)
    pump.rotation.x=-.26-.46*move
    pump.scale.set(1-.067*breath,1+.075*breath,1-.048*breath)
    const growth=.18+camo*.77
    for(let i=0;i<roots.length;i++){
      const p=roots[i]
      pos.setXYZ(i,p.x+(tufts.xyz[3*i]-p.x)*growth,p.y+(tufts.xyz[3*i+1]-p.y)*growth,
        p.z+(tufts.xyz[3*i+2]-p.z)*growth)
    }
    pos.needsUpdate=true
  }
}

export function octopusModel(o:Octopus,uniforms:Uniforms){
  const group=new Group(),root=new Group(),head=new Group()
  group.add(root)
  root.add(head)
  const material=paint(uniforms)
  const yellow=rgb(colors.Sleepy)
  const pump=mantle(head,material),eyes=face(head,material)
  const arms=armsModel(root,material,o)
  const tip=arms.paths[0].at(-1)!
  const bounds=new Sphere(o.position,arms.radius)
  const jar=jarModel(group,o,uniforms)
  const dust=silt(group,uniforms)
  const food=reefModel(group,material,o)
  group.add(beetle(uniforms))
  let last=o.time
  const hit=(ray:Raycaster)=>ray.intersectObject(root,true)[0]
  const speechAnchor=(p:Vector3)=>head.localToWorld(p.set(0,.91,-.13))
  function update(view?:Frustum,reflection?:Frustum){
    const t=o.time,dt=Math.max(0,t-last)
    last=t
    const move=MathUtils.smoothstep(o.velocity.length(),.05,2.1)
    const breath=MathUtils.lerp(Math.sin(t*2.5),Math.sin(t*5),move)
    const bob=.033*breath+.07*o.wave
    const handling=o.jar?MathUtils.smoothstep(o.jar.time,0,.48)*o.jar.opacity:0
    const gulp=o.jar?.gulp??0
    root.position.copy(o.position)
    root.quaternion.copy(o.tilt)
    head.position.y=bob
    head.rotation.set(-.14*move,o.yaw,.07*Math.sin(t*2.1)+.17*o.wave,'YXZ')
    head.rotation.x+=handling*.19-.35*gulp
    head.rotation.z+=handling*(o.jar?.lean??0)*2.25
    head.scale.set(1+.14*o.camo,1-.34*o.camo,1+.09*o.camo)
    // Match the paint as she slips through the sunroof. Sleeping still
    // flattens her silhouette, but the rock texture would bury the yellow.
    const inside=o.act==='hide'?0:1-MathUtils.smoothstep(o.position.distanceTo(den),.48,1.12)
    material.uniforms.skin.value.lerp(rgb(colors[o.mood]),1-Math.exp(-dt*4)).lerp(yellow,inside)
    material.uniforms.camo.value=o.camo*(1-inside)
    const cover=material.uniforms.cover
    cover.value=MathUtils.damp(cover.value,o.cover==='wood'?-1:o.cover==='moss'?1:0,6,dt)
    uniforms.octa.value.set(o.position.x,o.position.y,o.position.z,o.camo)
    pump(breath,move,o.camo)
    for(const {pivot,glance,side} of eyes){
      const wink=o.wave*Number(side===1)*Math.max(0,Math.sin(t*6))
      const narrow=o.preview?1:Math.max(wink,o.blink,.2*o.camo,.91*gulp)
      pivot.rotation.z=side*(.12-.15*o.camo)+.16*o.wave
      pivot.position.y=.163+.026*side*Math.sin(t*1.2)+.023*o.wave
      glance.rotation.y=.17*Math.sin(t*1.9)-side*(.16+.15*o.reach)
      glance.rotation.x=.09*Math.sin(t*1.4)+.21*o.reach
      glance.rotation.x+=.26*handling
      glance.rotation.y+=handling*(.16-side*.19)
      glance.scale.y=1-.94*narrow
      glance.position.z=-.045*narrow
    }
    // Only skip the procedural rig. The reef, car, eyes and behaviour stay live.
    // ArmContacts resets its grip history on re-entry after a long gap.
    if(!view || view.intersectsSphere(bounds) || reflection?.intersectsSphere(bounds) ||
      o.carrying || o.holdingShell || o.reach || o.wave || o.digging || o.jar)arms.update(bob)
    if(o.tidy)dust(o.sweeping*.83,o.tidy.pocket.position,.52)
    else dust(MathUtils.smoothstep(o.digging,.54,1.34)*(1-MathUtils.smoothstep(o.digging,1.6,2.9)),o.position)
    food(tip,dt)
    jar()
  }
  update()
  return {group,update,hit,speechAnchor,arms,tip}
}

function reefModel(group:Group,material:ShaderMaterial,o:Octopus){
  const shells=new MeshData(),random=randomSource(774)
  // A cluster of ridged, blue-black mussels with a pale growing edge.
  for(let i=0;i<3;i++){
    const p=V((i-1)*.131,.012,Math.sin(i*2.4)*.105)
    const q=new Quaternion().setFromAxisAngle(up,i*.82-.82)
    oval(shells,p,V(.092,.088,.211),0x151832,4,q,true)
    oval(shells,p.clone().add(V(0,.014,0)),V(.089,.082,.205),0x385577,4,q,true)
    for(let j=0;j<3;j++){
      const z=-.11+.09*j
      const hoop=[-1,-.7,-.35,0,.35,.7,1].map(v=>
        V(.085*v,.017+.084*Math.sqrt(1-v*v),z+.04*v*v).applyQuaternion(q).add(p))
      sweep(shells,hoop,[.002,.003,.005,.006,.005,.003,.002],5,j===0?0xb18b81:0x7aa1b5,4,0)
    }
  }
  const geometry=shells.build()
  const colony=new InstancedMesh(geometry,material,o.reef.beds.length)
  group.add(colony)
  const patches=o.reef.beds.map(b=>{
    const mesh=new Object3D()
    mesh.position.copy(b.point)
    mesh.quaternion.setFromUnitVectors(up,b.normal)
    mesh.rotateY(random()*tau)
    mesh.scale.setScalar(.59+.39*random())
    mesh.updateMatrix()
    return {matrix:mesh.matrix,visible:false}
  })
  const gate=[-1,1].map(side=>{
    const g=new MeshData()
    oval(g,V(0,0,0),V(.136,.117,.162),side>0?0xac9266:0x7a7773,4,undefined,true)
    const stone=new Mesh(g.build(),material)
    group.add(stone)
    return {stone,side}
  })
  const loose=Array.from({length:7},()=>{
    const m=new Mesh(geometry,material)
    m.scale.setScalar(.58)
    group.add(m)
    return m
  })
  const fallen=new Map<Vector3,number>()
  return (tip:Vector3,dt:number)=>{
    for(const {stone,side} of gate){
      rimStone(side,o.rubble,stone.position)
      stone.rotation.z=-side*o.rubble*4.5
    }
    let dirty=false
    for(let i=0;i<patches.length;i++){
      const visible=o.reef.beds[i].regrow===0
      if(patches[i].visible===visible)continue
      patches[i].visible=visible
      dirty=true
    }
    if(dirty || !colony.boundingSphere){
      colony.count=0
      for(const patch of patches)if(patch.visible)colony.setMatrixAt(colony.count++,patch.matrix)
      colony.instanceMatrix.needsUpdate=true
      colony.computeBoundingSphere()
    }
    const carried=loose[6]
    carried.visible=o.carrying
    if(o.carrying){
      carried.position.copy(tip).applyQuaternion(o.tilt).add(o.position)
    }
    for(const p of fallen.keys())if(!o.discarded.includes(p))fallen.delete(p)
    for(let i=0;i<6;i++){
      const shell=loose[i],p=o.discarded[i]
      shell.visible=!!p
      if(!p)continue
      // A discarded mussel tumbles to the bottom, then settles slowly
      // into the silt so repeated meals don't leave a pile in the cove.
      const last=fallen.get(p)??o.position.y
      const y=last>p.y?Math.max(p.y,last-dt*1.65):Math.max(p.y-.36,last-dt*.016)
      fallen.set(p,y)
      shell.visible=y>p.y-.36
      shell.position.copy(p).setY(y)
      shell.rotation.z=(y-p.y)*2.5
    }
  }
}
