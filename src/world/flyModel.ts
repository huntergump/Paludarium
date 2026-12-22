import {
  DoubleSide, Euler, Group, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3, type Frustum,
} from 'three'
import { MeshData, STEM, sweep, V } from './mesh.ts'
import { atmosphere, inView, type Uniforms } from './space.ts'
import type { Fly } from './flies.ts'

// Local +Z is forward. A body measures 6.6 mm from head to abdomen.
function body(){
  const data=new MeshData()
  const sphere=new SphereGeometry(1,10,7)
  const position=sphere.attributes.position
  function oval(x:number,y:number,z:number,rx:number,ry:number,rz:number,color:number){
    const offset=data.xyz.length/3
    for(let i=0;i<position.count;i++){
      const p=V(x+rx*position.getX(i),y+ry*position.getY(i),z+rz*position.getZ(i))
      data.point(p,color,0)
    }
    for(const i of sphere.index!.array)data.indices.push(offset+i)
  }
  oval(0,.001,-.017,.011,.010,.018,0x303837)
  oval(0,.002,-.017,.0113,.0103,.002,0x66553a)
  oval(0,.002,-.024,.0106,.0093,.0012,0x655235)
  oval(0,.003,.006,.012,.012,.013,0x223230)
  oval(0,.003,.022,.012,.010,.009,0x1e2223)
  for(const side of [-1,1]){
    oval(side*.008,.006,.024,.006,.007,.006,0x913f26)
    oval(side*.009,.010,.027,.0018,.0018,.0018,0xefbb7c)
    for(const leg of [-1,0,1]){
      const pts=[V(side*.006,0,.004+leg*.006),V(side*.015,.001,.004+leg*.016),
        V(side*.02,-.016,.004+leg*.023),V(side*.023,-.019,.004+leg*.029)]
      sweep(data,pts,[.0016,.0013,.00085,.00055],4,0x1b1a18,STEM,0)
    }
  }
  sphere.dispose()
  return data.build()
}

function wing(){
  const data=new MeshData()
  for(let i=0;i<=10;i++){
    const f=i/10
    const width=.011*Math.sin(Math.PI*f)**.55*(.62+f*.6)
    for(let side=-1;side<=1;side++){
      const id=data.point(V(.055*f,.002*(1-Math.abs(side)),width*side),0xbdd9d7,0,side,f)
      if(i && side>-1)data.quad(id-4,id-3,id,id-1)
    }
  }
  return data.build()
}

function shell(uniforms:Uniforms,wings:boolean){
  return new ShaderMaterial({
    uniforms, side:DoubleSide, transparent:wings,depthWrite:!wings,forceSinglePass:true,
    vertexShader:`
      attribute vec3 tint;
      attribute vec4 detail;
      varying vec3 color,point,n;
      varying vec2 coord;
      void main(){
        point=(instanceMatrix*vec4(position,1.)).xyz;
        n=normalize(mat3(instanceMatrix)*normal);
        color=tint;
        coord=detail.zw;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:atmosphere+`
      uniform vec3 sun;
      varying vec3 color,point,n;
      varying vec2 coord;
      void main(){
        vec3 normal=normalize(n);
        float shade=.6+.4*step(.3,dot(sun,normal));
        vec3 c=color*shade;
        float alpha=1.;
        #ifdef WINGS
          float vein=1.-smoothstep(.02,.1,abs(coord.x-.46*coord.y));
          float edge=smoothstep(.8,.96,abs(coord.x));
          c=color*(.89-.41*edge)+.12*vein;
          alpha=.37+.26*edge+.18*vein;
        #else
          float gleam=pow(max(0.,dot(normal,normalize(sun+normalize(cameraPosition-point)))),15.);
          c+=vec3(.25,.29,.27)*gleam;
        #endif
        gl_FragColor=vec4(mist(c,point,-(viewMatrix*vec4(point,1.)).z),alpha);
      }`,
    defines:wings?{WINGS:1}:{},
  })
}

// The wings spread to either side in flight and tuck back against the
// abdomen on contact. Only perched flies cast a tiny soft contact shadow.
export function flyModel(flies:Fly[],u:Uniforms){
  const group=new Group()
  const bodies=new InstancedMesh(body(),shell(u,false),flies.length)
  const wings=new InstancedMesh(wing(),shell(u,true),2*flies.length)
  const shadows=new InstancedMesh(new PlaneGeometry(.05,.084).rotateX(-Math.PI/2).translate(0,-.017,0),
    new ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`
        varying vec2 offset;
        void main(){
          offset=uv*2.-1.;
          gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 offset;
        void main(){
          gl_FragColor=vec4(.009,.02,.017,.41*(1.-smoothstep(.08,1.,length(offset))));
        }`,
    }),flies.length)
  bodies.frustumCulled=wings.frustumCulled=shadows.frustumCulled=false
  wings.renderOrder=9
  group.add(bodies,wings,shadows)
  const frame=new Matrix4(),joint=new Matrix4(),rotation=new Matrix4()
  const scale=new Vector3(),euler=new Euler()
  function update(t:number,lens?:Frustum){
    let count=0,resting=0
    for(const f of flies){
      if((!f.alive && !f.carried) || !inView(lens,f.position,.25))continue
      frame.compose(f.position,f.rotation,scale.setScalar(f.size))
      bodies.setMatrixAt(count,frame)
      if(f.perch)shadows.setMatrixAt(resting++,frame)
      const stroke=f.flying?Math.sin(t*f.wingHz*Math.PI*2):0
      rotation.makeRotationFromEuler(euler.set(0,f.flying?.48+.17*stroke:1.34,
        f.flying?.22+.82*stroke:.14,'YXZ'))
      for(const side of [-1,1]){
        joint.makeScale(side,1,1).multiply(rotation).setPosition(side*.006,.01,.008)
        wings.setMatrixAt(2*count+(side+1)/2,joint.premultiply(frame))
      }
      count++
    }
    bodies.count=count
    wings.count=count*2
    shadows.count=resting
    bodies.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=shadows.instanceMatrix.needsUpdate=true
  }
  return {group,update}
}
