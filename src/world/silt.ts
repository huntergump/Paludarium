import { Group, Mesh, PlaneGeometry, ShaderMaterial, type Vector3 } from 'three'
import { atmosphere, type Uniforms } from './space.ts'
import { bed } from './habitat.ts'

export function silt(parent:Group,uniforms:Uniforms){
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
  cloud.renderOrder=8
  parent.add(cloud)
  return (dust:number,p:Vector3,size=1)=>{
    cloud.visible=dust>0
    if(cloud.visible){
      cloud.scale.set(3.9*size,2.45*size,1)
      cloud.position.set(p.x,bed(p.x,p.z)+.41*size,p.z+.93*size)
    }
    strength.value=dust
  }
}
