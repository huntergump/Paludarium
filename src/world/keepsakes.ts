import { DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three'
import { MeshData, sweep } from './mesh.ts'
import { atmosphere, type Uniforms } from './space.ts'

export const cloth=20,metal=21,paint=22,thread=23,salvage=24,card=25,rubber=26,rind=27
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
        if(kind>23.5){
          float spots=noise(uv*5.)*.52+noise(uv*16.)*.27+grain*.21;
          float stain=noise(uv*vec2(41.,6.)+.09*noise(uv*8.));
          float cut=noise(uv*vec2(9.,225.)+uv.yx*54.);
          if(kind<24.5){
            float rust=spots+.11*(stain-.5);
            float mask=smoothstep(.15,.38,max(base.x,max(base.y,base.z)));
            c=mix(c,vec3(.87,.68,.37),mask*smoothstep(.57,.586,rust));
            c=mix(c,vec3(.61,.245,.084),mask*smoothstep(.595,.606,rust));
            c=mix(c,vec3(.235,.103,.069),mask*smoothstep(.66,.683,rust));
            c+=vec3(.24,.2,.112)*step(.91,cut)*step(.44,spots);
            c*=.68+.3*grain+.21*stain;
          }else if(kind<25.5){
            c=mix(c,vec3(.79,.64,.42),smoothstep(.56,.59,spots)*.74);
            c*=.61+.29*stain+.29*grain;
            c*=.74+.26*smoothstep(.12,.47,local.y+.2*spots);
          }else if(kind<26.5){
            c*=.61+grain*.42+stain*.32;
            c=mix(c,vec3(.27,.33,.072),smoothstep(.65,.71,spots));
          }else{
            float bruises=spots+.08*stain-.045*local.y;
            c=mix(c,vec3(.47,.157,.047),smoothstep(.615,.657,bruises)*.85);
            c=mix(c,vec3(.235,.105,.048),smoothstep(.71,.728,bruises));
            c+=vec3(.24,.19,.1)*step(.93,stain)*step(.49,grain);
            c*=.73+.29*noise(uv*vec2(48.,5.))+.17*grain;
          }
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
