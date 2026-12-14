import { DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three'
import { MeshData, sweep } from './mesh.ts'
import { atmosphere, type Uniforms } from './space.ts'

export const cloth=20,metal=21,paint=22,thread=23
export function line(g:MeshData,points:Vector3[],r:number,color:number,kind=metal){
  sweep(g,points,points.map(()=>r),6,color,kind,0)
}

// Folded cloth and chipped enamel share the same ink edges, light and fog.
// The sway uses undeformed world coordinates so the embroidery stays sewn on.
export function keepsake(u:Uniforms){
  return new ShaderMaterial({
    uniforms:u,side:DoubleSide,
    vertexShader:`
      attribute vec3 tint;
      attribute vec4 detail;
      uniform float time;
      varying vec3 p,n,base,local;
      varying float kind;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        local=position;
        p.z+=detail.y*(.071*sin(time*1.53+p.x*2.+p.y)+.036*cos(p.x*4.+time*.94));
        n=vec3(vec4(normalMatrix*normal,0.)*viewMatrix);
        base=tint;
        kind=detail.x;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:atmosphere+`
      uniform float mirrorSide;
      uniform vec3 sun;
      varying vec3 p,n,base,local;
      varying float kind;
      void main(){
        if(p.y*mirrorSide<0.)discard;
        vec3 N=normalize(n),V=normalize(cameraPosition-p);
        if(dot(N,V)<0.)N=-N;
        float d=dot(N,sun),edge=dot(V,N);
        vec2 uv=local.xy+local.z*vec2(.43,.76);
        float grain=noise(uv*249.);
        vec3 c=base;
        if(abs(kind-22.)<.25){
          float blot=noise(uv*6.)*.47+noise(uv*21.)*.22+grain*.26+.22*max(0.,.49-local.y);
          c=mix(c,vec3(.81,.49,.21),smoothstep(.618,.627,blot));
          c=mix(c,vec3(.29,.078,.048),smoothstep(.653,.657,blot));
          c*=.63+.42*noise(uv*3.7)+.22*grain;
        }
        float lit=.49+.24*smoothstep(-.15,-.1,d)+.25*smoothstep(.3,.4,d)+.18*max(0.,d);
        if(kind<20.5 || kind>22.5){
          c*=.84+.21*grain+.15*noise(uv*9.);
          lit+=.13;
        }else{
          c+=.28*smoothstep(.94,.96,dot(N,normalize(sun+V)));
        }
        c*=lit;
        c=mix(vec3(.014,.013,.049),c,smoothstep(.046,.14,edge));
        gl_FragColor=vec4(mist(c,p,-(viewMatrix*vec4(p,1.)).z),1.);
      }`,
  })
}

export function prop(g:MeshData,u:Uniforms,name:string){
  const mesh=new Mesh(g.build(),keepsake(u))
  mesh.name=name
  return mesh
}
