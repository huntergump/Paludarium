import {
  DepthTexture, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry,
  Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer,
} from 'three'
import { atmosphere, type Uniforms } from './space.ts'
import type { Scenery } from './scenery'
import { cropCamera, obstruction } from './cutaway.ts'

// Cache the solar depth pass. The leaves sway only a few centimetres,
// so the shadows can be baked at their neutral pose.
export function sunlight(scene:Scenery, u:Uniforms, renderer:WebGLRenderer) {
  const width=4096,height=1536
  const map=new WebGLRenderTarget(width,height,{depthTexture:new DepthTexture(width,height)})
  const sun=new OrthographicCamera(-76,76,28,-28,1,200)
  const material = new MeshBasicMaterial({side:DoubleSide,colorWrite:false})
  const lastDirection=u.sun.value.clone()
  function bake() {
    lastDirection.copy(u.sun.value)
    sun.position.copy(lastDirection).multiplyScalar(98)
    sun.lookAt(0,0,0)
    sun.updateMatrixWorld()
    u.shadowView.value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)
    scene.clip(u.shadowView.value)
    scene.overrideMaterial=material
    renderer.setRenderTarget(map)
    renderer.render(scene,sun)
    renderer.setRenderTarget(null)
    scene.overrideMaterial=null
    u.sunDepth.value=map.depthTexture
  }
  bake()
  return (force=false)=>{
    if(force || lastDirection.distanceToSquared(u.sun.value)>.000025)bake()
  }
}

export function painted(uniforms:Uniforms) {
  return new ShaderMaterial({
    uniforms,side:DoubleSide,
    vertexShader:`
      attribute vec3 tint;
      attribute vec4 detail;
      uniform float time;
      varying vec4 info;
      varying vec3 point, n, base;
      void main(){
        point=(modelMatrix*vec4(position,1.)).xyz;
        if(detail.y>0.) {
          float phase=time*(point.y>0.?1.26:.84)+point.x*.91+point.y*.77;
          point.xz+=detail.y*vec2(sin(phase)+.44*sin(time+point.z*2.),.76*cos(phase*.85));
        }
        base=tint;
        info=detail;
        n=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }
    `,
    fragmentShader:atmosphere+`
      uniform sampler2D stone,bark,sunDepth;
      uniform vec3 sun;
      uniform mat4 shadowView;
      uniform float mirrorSide;
      uniform vec4 frog;
      uniform vec4 climber;
      uniform vec3 sentries[2];
      uniform vec3 baskets[2];
      uniform vec4 octa;
      uniform vec4 jar;
      uniform vec2 mudHoles[${uniforms.mudHoles.value.length}];
      varying vec4 info;
      varying vec3 point,n,base;
      float visibility(vec3 norm) {
        vec3 s=(shadowView*vec4(point+.043*norm,1.)).xyz*.5+.5;
        if(max(abs(s.x-.5),abs(s.y-.5))>.498)return 1.;
        float vis=0.;
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) {
          float z=textureLod(sunDepth,s.xy+vec2(float(i)/4096.,float(j)/1536.),0.).r;
          vis+=step(s.z-.00031,z);
        }
        return vis/9.;
      }

      float sunPool(vec2 p) {
        p*=.89;
        vec2 k=p+vec2(sin(p.y*2.-time*.52)+sin(p.x+p.y+time*.75),
                     cos(p.x*1.75+time*.37)+sin(p.y-p.x-time*.58))*.29;
        float filaments=abs(cos(2.91*k.y+.4*time)+sin(3.13*k.x+time*.46)+.29*sin(6.9*k.x+3.44*k.y));
        return 1.-smoothstep(.011,.132,filaments);
      }

      void main() {
        vec3 p=point;
        if(mirrorSide*p.y<0.)discard;
        float kind=info.x;
        bool leaf=kind>2.5 && kind<3.5;
        bool rock=kind>.5 && kind<1.5;
        // Only the second inspection pass sees past foreground growth.
        if(climber.w>0. && mirrorSide==0.){
          vec3 line=climber.xyz-cameraPosition;
          float t=dot(p-cameraPosition,line)/dot(line,line);
          float ahead=(1.-t)*length(line);
          // Small shells sit down among the pebbles. Leave the sand in
          // place and allow a closer cut through the nearby slate and bark.
          // Swimmers can pass directly behind a rock face. Keep the
          // scenery behind the fish and fade only what blocks this view.
          float clearance=climber.w>3.5?(leaf?-.12:.065):climber.w>2.5?(leaf?-.16:kind>4.5?-.06:kind>.5?.26:.72):
            climber.w>1.5?(leaf?-.16:rock?1.3:kind>4.5?.08:.72):leaf?.12:(rock?1.65:.87);
          if(ahead>clearance)discard;
        }
        vec3 face=normalize(cross(dFdx(p),dFdy(p)));
        vec3 sm=normalize(n);
        if(dot(sm,face)<0.) sm=-sm;
        vec3 normal=normalize(mix(sm,face,rock?.83:(leaf?.4:.22)));
        vec3 view=normalize(cameraPosition-p);
        vec2 uv=info.zw;
        float wet=1.-smoothstep(-.035,.031,p.y);
        float vis=visibility(normal);
        float d=dot(normal,sun);
        if(leaf)d=.17+.82*abs(d);
        float bands=.39+.21*smoothstep(-.03,.012,d)+.2*smoothstep(.32,.36,d)+.28*smoothstep(.69,.723,d);
        float lit=bands*(.67+.33*vis);
        vec2 stoneUV=p.xz+vec2(.32,.81)*p.y;
        float mottling=noise(stoneUV*1.96);
        vec3 c=base;
        if(kind<.5){
          float grain=noise(p.xz*121.);
          float loam=10.;
          for(int i=0;i<${uniforms.mudHoles.value.length};i++){
            loam=min(loam,length((p.xz-mudHoles[i])*vec2(.54,.72)));
          }
          loam+=.24*noise(p.xz*5.)+.14*grain;
          float mud=1.-smoothstep(.94,1.18,loam);
          c=mix(c,vec3(.29,.195,.111)*(.62+.57*noise(p.xz*15.)+.4*grain),mud);
          c*=.87+.15*mottling+.23*noise(p.xz*8.)+.17*(grain-.5);
          c*=1.-.49*smoothstep(.85,.92,grain);
          lit+=.24;
          c*=1.-.09*smoothstep(.55,.63,noise(p.xz*vec2(1.,5.)));
        } else if(rock) {
          vec3 blend=pow(abs(sm),vec3(4.));
          blend/=dot(blend,vec3(1.));
          vec3 q=p*vec3(.259,.351,.259);
          vec3 stonePaint=texture2D(stone,q.zy).rgb*blend.x+texture2D(stone,q.xz).rgb*blend.y+
            texture2D(stone,q.xy).rgb*blend.z;
          c*=max(vec3(.046),stonePaint*1.69-.34)*vec3(.91,.95,1.04);
          vec2 clump=p.xy+p.z*vec2(.59,.81);
          float grit=noise(clump*36.);
          float moss=uv.x*(.43+.58*mottling+.34*noise(clump*11.)+.16*grit)+.53*sm.y+.23*uv.y;
          float carpet=smoothstep(1.01,1.052,moss);
          vec3 green=mix(vec3(.055,.21,.081),vec3(.74,.94,.129),.22*mottling+.5*grit+.24*vis);
          green*=.71+.35*step(.49,grit);
          c=mix(c,green,carpet);
          c*=1.-.49*(1.-smoothstep(.016,.062,abs(moss-1.01)));
          float crack=noise(vec2(stoneUV.x*2.7,stoneUV.y*1.3+p.y*16.+mottling*1.4));
          c*=1.-.54*smoothstep(.86,.9,crack)*(1.-carpet);
        } else if(kind<2.5){
          vec3 wood=texture2D(bark,uv).rgb;
          c*=wood*vec3(1.06,.99,.90)+vec3(.015,.034,.057);
          c*=.76+.33*noise(uv*vec2(20.,2.));
        } else if(leaf) {
          float w=abs(uv.x);
          float veins=abs(fract(uv.y*8.5-w*1.17-w*w*.4)-.5);
          float line=1.-smoothstep(.008,.078+fwidth(veins)*.48,veins);
          float spine=1.-smoothstep(.017,.048+fwidth(w)*.5,w);
          float edge=smoothstep(.88,.976,w);
          lit=max(lit,.68)+.081;
          c*=.83+.2*step(0.,uv.x)+.16*mottling;
          c+=vec3(.28,.23,.046)*spine + vec3(.102,.138,.031)*line;
          c*=1.-.14*step(.87,noise(uv*vec2(7.,28.)));
          c*=1.-edge*.43;
          c+=vec3(.13,.14,.07)*step(.79,d)*vis;
        } else if(kind<4.5) {
          float r=length(uv);
          c*=.7+.3*smoothstep(.033,.095,abs(fract(8.*r+noise(uv*3.)*.5)-.5));
        }
        vec3 shade=mix(vec3(.47,.59,.83),vec3(1.09,1.01,.89),smoothstep(.25,1.,lit));
        c=c*shade*lit+vec3(.016,.026,.045)*(1.-lit);
        float rim=pow(1.-abs(dot(normal,view)),3.);
        c+=vis*rim*max(d,0.)*vec3(.52,.46,.23);
        float ink=sin((p.x+p.y*.64+p.z*.33)*116.+mottling*7.);
        float mark=smoothstep(.64,.94,ink)*(1.-smoothstep(.38,.7,lit))*(1.-smoothstep(.29,.73,fwidth(p.x)*22.));
        c*=1.-.32*mark;
        if(kind<2.5){
          float nearCrab=min(distance(p,sentries[0]),distance(p,sentries[1]));
          c*=.39+.61*smoothstep(.12,.34,nearCrab);
          vec3 scale=vec3(.7,1.45,1.1);
          float basket=min(length((p-baskets[0])*scale),length((p-baskets[1])*scale));
          c*=.35+.65*smoothstep(.072,.208,basket);
        }
        if(rock || (kind>1.5 && kind<2.5)){
          if(climber.w<1.5)c*=1.-.53*(1.-smoothstep(.38,.87,length(climber.xyz-p)));
        }
        if(rock || kind<.5){
          vec3 delta=frog.xyz-p;
          vec2 d=delta.xz-(delta.y-.36)*sun.xz;
          vec2 along=vec2(sin(frog.w),cos(frog.w));
          float contact=length(vec2(dot(d,along)*.86,dot(d,vec2(along.y,-along.x))));
          c*=1.-.76*(1.-smoothstep(.48,.94,contact))*(1.-smoothstep(.52,1.37,abs(delta.y)));
          delta=octa.xyz-p;
          c*=1.-.66*(1.-smoothstep(.28,.84,length(delta.xz)))*(1.-smoothstep(.48,1.21,abs(delta.y)));
          delta=jar.xyz-p;
          c*=1.-jar.w*.68*(1.-smoothstep(.38,.72,length(delta.xz)))*(1.-smoothstep(.14,1.15,abs(delta.y)));
        }
        vec3 aqua=c*vec3(.88,.99,1.02)+vec3(.005,.034,.057);
        if(kind<.5) aqua=mix(aqua,c*vec3(1.02,1.,.9),.79);
        float caustic=sunPool(p.xz+p.y*.45);
        float windowLight=.54+.46*smoothstep(-.63,.76,sin(p.x*.58-p.z*.39+.9)+.29*sin(p.z+time*.19));
        float splash=1.-smoothstep(.5,4.,distance(p.xz,vec2(-6.25,-.4)));
        float patchLight=(windowLight+.54*splash)*(1.-.65*rain);
        aqua+=(.34+vis*.66)*max(0.,normal.y)*vec3(.41,.465,.355)*caustic*patchLight;
        float shelter=length((p-vec3(-7.,-5.45,0.))*vec3(.42,.47,.31));
        aqua*=.48+.52*smoothstep(.35,1.31,shelter);
        c=mix(c,aqua,wet);
        c+=vec3(.27,.49,.53)*(1.-smoothstep(.025,.096,abs(p.y)))*(.5+.5*vis);
        float distanceToEye=-(viewMatrix*vec4(p,1.)).z;
        gl_FragColor=vec4(mist(c,p,distanceToEye),1.);
      }
    `,
  })
}

// Perspective-correct depth differences outline overlapping surfaces. Sampling
// both sides of a pixel avoids outlining a continuous sloped surface.
export function printing(renderer:WebGLRenderer, camera:PerspectiveCamera,uniforms:Uniforms,land:Scenery) {
  const crop=camera.clone(),projection=new Matrix4(),blocked=obstruction(renderer)
  const target=new WebGLRenderTarget(1,1,{depthTexture:new DepthTexture(1,1)})
  const pixel=new Vector2()
  const focus=new Vector4(0,0,0,0),projected=new Vector3()
  const pass=new Scene()
  const flat=new OrthographicCamera(-1,1,1,-1,0,1)
  const material=new ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,
    uniforms:{
      focus:{value:focus},
      ink:{value:target.texture}, depths:{value:target.depthTexture},
      pixel:{value:pixel}, clip:{value:new Vector2(camera.near,camera.far)},
    },
    vertexShader:`
      varying vec2 tex;
      uniform vec4 focus;
      void main(){
        // Rasterise the cutaway composite only over its feathered disc.
        tex=focus.w>0. ? focus.xy+position.xy*2.4/focus.zw : uv;
        gl_Position=vec4(tex*2.-1.,0.,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D ink,depths;
      uniform vec2 pixel,clip;
      uniform vec4 focus;
      varying vec2 tex;
      float distanceAt(vec2 uv){
        float z=textureLod(depths,uv,0.).r;
        return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
      }
      void main(){
        float opacity=1.;
        if(focus.w>0.){
          float r=length((tex-focus.xy)*focus.zw);
          if(r>=2.4)discard;
          opacity=.96*(1.-smoothstep(.85,2.4,r));
        }
        float z=distanceAt(tex);
        vec3 c=texture2D(ink,tex).rgb;
        float edge=0., contact=0.;
        for(int i=0;i<4;i++) {
          float angle=float(i)*.785398;
          vec2 stepUV=vec2(cos(angle),sin(angle))*pixel;
          float a=distanceAt(tex+stepUV)-z;
          float b=distanceAt(tex-stepUV)-z;
          edge=max(edge,abs(a+b));
          float delta=z-distanceAt(tex+stepUV*4.);
          contact+=smoothstep(.035,.32,delta)*(1.-smoothstep(.4,1.5,delta));
        }
        float line=smoothstep(.0032,.015,edge/z)*(1.-smoothstep(21.,37.,z));
        c=mix(c,vec3(.01,.025,.044),.87*line);
        c*=1.-contact*.068;
        gl_FragColor=vec4(c,opacity);
      }
    `,
  })
  pass.add(new Mesh(new PlaneGeometry(2,2),material))
  function resize(w:number,h:number){
    target.setSize(w,h)
    const stroke=Math.max(.87, h/895)
    pixel.set(stroke/w,stroke/h)
  }
  function printBase(){
    renderer.setRenderTarget(null)
    renderer.render(pass,flat)
  }
  const original=new Vector4()
  function print(scene:Scene,following=false,crab?:Vector3,grounded=false,fishRadius?:number){
    focus.w=0
    target.scissorTest=false
    target.viewport.set(0,0,target.width,target.height)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    if(!following && !crab)return printBase()

    // Blend a small unobstructed view over the normal print. Ink the two
    // passes separately so a faded branch never gains a cut edge. Reuse
    // the same depth and colour buffers, limiting work to the resident's area.
    const {width:w,height:h}=target
    const c=uniforms.climber.value
    original.copy(c)
    if(crab)c.set(crab.x,crab.y,crab.z,0)
    projected.set(c.x,c.y,c.z).applyMatrix4(camera.matrixWorldInverse)
    const depth=-projected.z,radius=fishRadius??(grounded?.52:crab?.37:1)
    if(depth<=camera.near+radius){c.copy(original);return printBase()}
    const scale=.5*h*camera.projectionMatrix.elements[5]/depth*radius
    projected.applyMatrix4(camera.projectionMatrix)
    const x=(1+projected.x)*.5,y=(1+projected.y)*.5,r=Math.ceil(scale*2.4)+10
    const l=Math.max(0,Math.floor(x*w)-r),b=Math.max(0,Math.floor(y*h)-r)
    const right=Math.min(w,Math.floor(x*w)+r),top=Math.min(h,Math.floor(y*h)+r)
    // Query the existing depth while its framebuffer is still bound.
    // The base image must reach the screen before the crop reuses it.
    const cut=right>l && top>b && ((camera.zoom>=1.1 && fishRadius===undefined) ||
      blocked(camera,x,y,depth,radius,fishRadius!==undefined))
    printBase()
    if(!cut){c.copy(original);return}
    focus.set(x,y,w/scale,h/scale)
    target.scissor.set(l,b,right-l,top-b)
    target.viewport.copy(target.scissor)
    cropCamera(camera,crop,target.viewport,w,h)
    land.clip(projection.multiplyMatrices(crop.projectionMatrix,crop.matrixWorldInverse))
    target.scissorTest=true
    c.w=fishRadius?4:grounded?3:crab?2:1
    renderer.setRenderTarget(target)
    renderer.render(scene,crop)
    c.copy(original)
    renderer.setRenderTarget(null)
    renderer.autoClear=false
    renderer.render(pass,flat)
    renderer.autoClear=true
  }
  return {resize,print}
}
