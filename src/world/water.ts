import {
  BackSide, DoubleSide, Frustum, Mesh, PerspectiveCamera, PlaneGeometry, ShaderMaterial,
  SphereGeometry, Vector3, WebGLRenderTarget, type WebGLRenderer,
} from 'three'
import { atmosphere, type Uniforms } from './space'
import { fall, lips } from './habitat'
import type { Scenery } from './scenery'

// Mirror the camera about the actual water plane. The reflection pass clips
// the opposite half of the habitat, including when the viewer looks up from below.
export function reflections(renderer:WebGLRenderer, land:Scenery, u:Uniforms){
  const target=new WebGLRenderTarget(1024,512)
  const mirror=new PerspectiveCamera()
  const frustum=new Frustum()
  const look=new Vector3()
  u.reflection.value=target.texture
  function prepare(camera:PerspectiveCamera){
    camera.getWorldDirection(look)
    mirror.position.copy(camera.position)
    mirror.position.y*=-1
    look.y*=-1
    mirror.lookAt(look.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.projectionMatrix.elements[9]*=-1 // reflect the vertical lens shift too
    mirror.updateMatrixWorld()
    u.reflectionView.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    return frustum.setFromProjectionMatrix(u.reflectionView.value)
  }
  function render(){
    u.mirrorSide.value=mirror.position.y<0?1:-1
    land.clip(u.reflectionView.value,u.mirrorSide.value)
    renderer.setRenderTarget(target)
    renderer.render(land,mirror)
    renderer.setRenderTarget(null)
    u.mirrorSide.value=0
  }
  return {prepare,render}
}

export function distantSky(uniforms:Uniforms) {
  const mat=new ShaderMaterial({
    uniforms,side:BackSide, depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      }
    `,
    fragmentShader:atmosphere+`
      varying vec3 ray;
      void main() {
        vec3 look=normalize(ray);
        float sun=pow(max(dot(look,normalize(vec3(.25,.29,-1.))),0.),29.);
        // Match the haze on the most distant branches across gaps in the canopy.
        vec3 gap=cameraPosition+look*56.;
        gap.y=max(gap.y,.1);
        vec3 haze=mist(vec3(1.),gap,56.);
        vec3 water=mix(vec3(.02,.18,.29),vec3(.03,.68,.75),smoothstep(-.47,0.,look.y));
        float wet=1.-smoothstep(-1.,.3,cameraPosition.y+look.y*38.);
        gl_FragColor=vec4(mix(haze,light(water,1.,sun),wet),1.);
      }
    `,
  })
  const sky=new Mesh(new SphereGeometry(88,36,24),mat)
  sky.frustumCulled=false
  sky.renderOrder=-9
  return sky
}

export function surface(uniforms: Uniforms) {
  const plane = new PlaneGeometry(146, 30, 730, 96)
  plane.rotateX(-Math.PI / 2)
  plane.translate(0, 0, -7)
  plane.computeBoundingBox()
  // Include the falls and eight simultaneous ripples in the visible surface.
  plane.boundingBox!.expandByVector(new Vector3(0,1.25,0))
  const mat = new ShaderMaterial({
    uniforms,transparent:true,side:DoubleSide,forceSinglePass:true,depthWrite:false,
    vertexShader:`
      uniform float time;
      uniform vec4 ripples[8];
      varying vec3 point;
      float wave(vec2 p){
        float t=time;
        float r=length((p-vec2(${fall.x},${fall.z}))*vec2(.68,1.));
        float swell=.023*sin(3.6*p.x+4.7*p.y-t*2.2)
                   +.015*sin(p.x*5.1-3.2*p.y+t*1.7)
                   +.062*sin(r*9.7-t*7.)/(1.+1.62*r);
        for (int i=0;i<8;i++) {
          float age=time-ripples[i].z;
          if(age<3.5 && age>=0.){
            float d=distance(p,ripples[i].xy)-age*3.1;
              swell+=ripples[i].w*cos(9.*d)*exp(-1.85*d*d-age*.83);
          }
        }
        return swell;
      }
      void main(){
        point=position;
        point.y=wave(point.xz);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }
    `,
    fragmentShader:atmosphere+`
      varying vec3 point;
      uniform sampler2D reflection;
      uniform mat4 reflectionView;
      void main(){
        vec2 p=point.xz;
        float chop=noise(p*vec2(3.5,4.2)+vec2(time,-time*1.71))-.5;
        vec3 n=normalize(cross(dFdx(point),dFdy(point)));
        vec3 look=normalize(point-cameraPosition);
        vec3 r=reflect(look,n);
        float sun=pow(max(dot(r,normalize(vec3(.17,.32,-1.))),0.),29.);
        float edge=smoothstep(7.73,7.99,p.y);
        float white=smoothstep(.8,1.02,noise(p*vec2(1.32,5.1)-vec2(time*.28,time))+n.z+chop*.49);
        if(rain>.001){
          vec2 cell=p*.84;
          float age=fract(time*1.9+noise(floor(cell)));
          float ring=abs(length(fract(cell)-.5)-age*.46);
          white+=rain*(1.-smoothstep(.008,.046,ring))*(1.-age);
        }
        float foam=1.-smoothstep(.26,1.,length((p-vec2(${fall.x},${fall.z}))*vec2(.49,1.))+chop*.47);
        vec3 c=mix(vec3(.013,.17,.31),vec3(.23,.71,.59),clamp(.46+chop*.68+r.y,0.,1.));
        c=mix(c,vec3(1.,.97,.68),sun*.77);
        vec4 proj=reflectionView*vec4(point,1.);
        vec2 offset=vec2(n.x*.08,n.z*.16+chop*.063);
        vec4 mirror=texture2D(reflection,proj.xy/proj.w*.5+.5+offset);
        vec3 water=mix(light(c,.29,.31),mirror.rgb,mirror.a*.63);
        water+=light(white*vec3(.57,.77,.73)+foam*.83+edge*.39,.29,.1);
        gl_FragColor=vec4(water,min(.95,.74+edge*.12+white*.18+foam*.26));
      }
    `,
  })
  const mesh = new Mesh(plane, mat)
  mesh.renderOrder = lips.length+1
  return mesh
}

export function waterfalls(uniforms:Uniforms) {
  const material=new ShaderMaterial({
    uniforms,side:DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:atmosphere+`
      varying vec2 coord;
      void main(){
        vec2 p=coord;
        float f=p.y-time*1.6;
        float x=p.x+.037*(noise(vec2(p.x*6.,f*2.))-.5);
        float strand=noise(vec2(x*18.,f*.63));
        float rain=noise(vec2(x*47.,f*4.5));
        float fine=noise(vec2(x*153.,f*9.8));
        float c=strand*.45+rain*.31+fine*.24;
        float foam=smoothstep(.75,1.,p.y+rain*.14);
        float border=smoothstep(0.,.11,min(x,1.-x));
        float a=smoothstep(.21,.55,c+.1*foam)*border;
        vec3 color=mix(vec3(.13,.61,.68),vec3(.76,.97,.98),smoothstep(.28,.52,c));
        color+=.24*smoothstep(.55,.61,c)+.42*foam;
        gl_FragColor=vec4(light(color,.12,.26),a*.95);
      }
    `,
  })
  return lips.map(([x,y,z,w],i)=>{
    const [end,bottom,front]=lips[i+1] ?? [fall.x,-.1,fall.z]
    const geo=new PlaneGeometry(1,1,52,32)
    const {uv,position}=geo.attributes
    for(let j=0;j<position.count;j++) {
      const u=uv.getX(j), t=1-uv.getY(j)
      const drop=Math.max(0,(t-.26)/.74)
      const turn=1-(1-t)**2
      position.setXYZ(j,x+turn*(end-x)+(u-.5)*w*(1-.12*drop),y+drop*drop*(bottom-y-.04),
        z+(front-z)*turn+.064*Math.sin(32*u+t*4)+.051*Math.sin(20*u))
      uv.setXY(j,u,t)
    }
    const mesh=new Mesh(geo,material)
    mesh.renderOrder=i+1
    return mesh
  })
}
