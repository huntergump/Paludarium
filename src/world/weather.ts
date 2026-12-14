import {
  BufferAttribute, BufferGeometry, Group, LineSegments, Mesh, Points, ShaderMaterial, Vector3,
} from 'three'
import { bed, randomSource, type Habitat } from './habitat.ts'
import { atmosphere, type Uniforms } from './space.ts'
import { MeshData, V } from './mesh.ts'
import { blade } from './plants.ts'
import type { SwimSpace } from './swim.ts'

function shower(u:Uniforms){
  const rng=randomSource(5082)
  const pos:number[]=[]
  for(let i=0;i<3400;i++){
    const x=(rng()-.5)*123, z=rng()*21-13, phase=rng()
    pos.push(x,phase,z,x,phase+2,z)
  }
  const geometry=new BufferGeometry().setAttribute('position',new BufferAttribute(new Float32Array(pos),3))
  const material=new ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time;
      varying float intensity;
      void main(){
        float tail=step(2.,position.y);
        float seed=fract(position.y);
        float age=fract(seed+time*(1.13+.3*fract(position.x)));
        float height=(1.-age)*29.;
        float y=height+tail*(.24+.51*fract(position.z));
        vec3 p=vec3(position.x+y*.083,y,position.z);
        intensity=(1.-.94*tail)*(.22+.42*seed)*smoothstep(0.,.15,y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:atmosphere+`
      varying float intensity;
      void main(){
        gl_FragColor=vec4(light(vec3(.81,.93,1.),0.,.1),rain*intensity);
      }
    `,
  })
  const mesh=new LineSegments(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=7
  return mesh
}

// A bead grows at the end of a trailing vine, falls under gravity, and
// shares its impact position and time with the surface wave mesh.
function droplets(layout:Habitat,u:Uniforms,space:SwimSpace,ripple:(p:Vector3)=>void,rng:()=>number){
  const sources=layout.plants.filter(p=>p.kind==='vine' && p.p.y-p.size>1 && p.p.z>-.8)
    .map(({p,size,seed})=>{
      const tip=p.clone().add(V((randomSource(seed)()-.5)*.78+.05*Math.sin(12),-size,.18*Math.sin(3)))
      return {tip,next:rng()*8,length:Math.sqrt(2*tip.y/98.1),active:false}
    })
  const position=new BufferAttribute(new Float32Array(sources.length*3),3)
  const size=new BufferAttribute(new Float32Array(sources.length),1)
  const geo=new BufferGeometry().setAttribute('position',position).setAttribute('diameter',size)
  const mat=new ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float pixels;
      attribute float diameter;
      void main(){
        vec4 p=viewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=max(1.,diameter*pixels/(-p.z));
      }
    `,
    fragmentShader:atmosphere+`
      void main(){
        vec2 p=(gl_PointCoord*2.-1.)*vec2(1.58,1.);
        if(length(p)>1.)discard;
        gl_FragColor=vec4(light(vec3(.62,.9,1.)+.6*step(.6,p.y),.3,.24),.82);
      }
    `,
  })
  const mesh=new Points(geo,mat)
  mesh.frustumCulled=false
  mesh.renderOrder=8
  const point=new Vector3()
  function update(t:number){
    let n=0
    for(const s of sources){
      const age=t-s.next
      if(age<-.85)continue
      point.copy(s.tip)
      point.y-=49.05*Math.max(age,0)**2
      if(age>=s.length || space.solid(point,.025)){
        if(age>=s.length && s.active)ripple(point.setY(0))
        s.active=false
        const wet=Math.max(u.rain.value,u.mistLevel.value*.28)
        s.next=t+(6+45*rng()**1.6)/(1+wet*6)
        continue
      }
      s.active=true
      position.setXYZ(n,point.x,point.y,point.z)
      size.setX(n++,.153*Math.min(1,age+.85))
    }
    geo.setDrawRange(0,n)
    position.needsUpdate=size.needsUpdate=true
  }
  return {mesh,update}
}

export function weather(layout:Habitat,u:Uniforms,material:ShaderMaterial,space:SwimSpace,
    ripple:(p:Vector3)=>void,random=Math.random){
  const group=new Group()
  const rain=shower(u), drops=droplets(layout,u,space,ripple,random)
  group.add(rain,drops.mesh)
  const leaves=layout.plants.filter(p=>p.kind==='vine' && p.p.y>3 && p.p.z>-.6)
    .map(({p},i)=>{
      const data=new MeshData()
      const tint=[0xe6ab39,0xba6233,0x97bf34,0xd98737][i%4]
      blade(data,V(0,0,.43),V(0,0,-.86),V(0,.093,0),V(1,0,0),.19,tint,10,.74,0,.53)
      const mesh=new Mesh(data.build(),material)
      group.add(mesh)
      mesh.visible=false
      const origin=p.clone()
      const fall=origin.y*.41+1.1
      return {mesh,origin,fall,start:0,side:i%2?-1:1,phase:0,state:'waiting',settled:0}
    })
  // One timer for the whole canopy keeps the pace independent of plant
  // density. Measure from the actual release so missed frames never queue drops.
  const interval=()=>45+60*random()
  let nextFall=interval()
  let previous:typeof leaves[number]|undefined
  function update(t:number){
    rain.visible=u.rain.value>.002
    drops.update(t)
    if(t>=nextFall){
      const candidates=leaves.filter(l=>l.state==='waiting' && (l!==previous || leaves.length===1))
      const leaf=candidates[Math.floor(random()*candidates.length)]
      if(leaf){
        leaf.start=t
        leaf.phase=random()*Math.PI*2
        leaf.state='falling'
        previous=leaf
      }
      nextFall=t+interval()
    }
    for(const leaf of leaves){
      if(leaf.state==='waiting')continue
      const {mesh,origin,side,phase,fall}=leaf
      const age=t-leaf.start
      const p=mesh.position
      mesh.visible=true
      if(age<fall){
        const f=age/fall
        p.set(origin.x+side*(1.58*f+.44*Math.sin(7*f)),origin.y*(1-f),origin.z+f*3.41)
        mesh.rotation.set(.57*Math.sin(age*4+phase),phase+age*1.85,.37*Math.cos(age*3))
      }else if(leaf.state!=='settled'){
        const afloat=age-fall
        if(leaf.state==='falling')ripple(p.clone().setY(0))
        const wet=Math.max(0,afloat-6)
        leaf.state=wet?'sinking':'floating'
        p.x=origin.x+side*(1.58+.44*Math.sin(7)+Math.min(6,afloat)*.17)+.09*Math.sin(afloat*1.4)
        p.z=origin.z+3.41+.11*Math.sin(afloat)
        p.y=.036+.026*Math.sin(t*3.8+phase)-wet*.64
        mesh.rotation.set(.11*Math.sin(t*2.76)+Math.min(1,wet)*.47,phase+fall*1.85+afloat*.44,.14*Math.cos(afloat*3))
        const floor=bed(p.x,p.z)+.11
        if(p.y<=floor || space.solid(p,.16)){
          p.y=Math.max(p.y,floor)
          mesh.rotation.x=0
          mesh.rotation.z=0
          leaf.settled=t
          leaf.state='settled'
        }
      }else{
        mesh.scale.setScalar(Math.max(.001,1-Math.max(0,t-leaf.settled-6)/3))
        if(t-leaf.settled>9){
          leaf.state='waiting'
          mesh.scale.setScalar(1)
          mesh.visible=false
        }
      }
    }
  }
  return {group,update,leaves}
}
