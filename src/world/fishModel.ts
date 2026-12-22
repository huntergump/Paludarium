import { DoubleSide, Group, Mesh, ShaderMaterial, SphereGeometry, Vector3, Vector4, type Frustum } from 'three'
import { MeshData, V, sweep } from './mesh.ts'
import { atmosphere, inView, type Uniforms } from './space.ts'
import type { Fish, FishSchool } from './fish.ts'
import { fishTypes } from './fishData.ts'
import { bead } from './crabModel.ts'
import { markings } from './fishPaint.ts'

const {abs,sin,cos,PI,pow,max}=Math
const body=1,caudal=2,rays=3,paddle=4,thread=5,trim=6,pupil=7,glint=8,chin=9
const ink=0x10152b,pearl=0xfff5d6
const beadShape=new SphereGeometry(1,12,8)
const decorative=(g:MeshData,p:Vector3,size:Vector3,c:number,kind=trim)=>
  bead(g,p,size,c,kind,0,beadShape)

// Length fractions. Dorsal and anal sails are independent of body height.
// A negative notch makes a convex, rounded caudal fan.
const forms=[
  // trunk, height, width, tail, notch, dorsal, anal, eye, skin, fin, iris
  [.78,.317,.124,.26,.06,.079,.047,.045,0xffefc6,0xe4a365,0xffc751], // Skiff
  [.77,.168,.113,.22,-.07,.063,.074,.047,0xffdd89,0xfa542c,0x49f3ff],
  [.78,.213,.205,.232,-.031,.072,.081,.047,0xca995e,0xb37337,0xffc655],
  [.785,.154,.10,.268,.095,.072,.069,.038,0xffe8a2,0xf3b34e,0xf3da6a],
  [.793,.193,.098,.223,.07,.11,.074,.045,0x7497b0,0x5fdde7,0x94f9fe],
  [.78,.30,.127,.263,.095,.12,.086,.045,0xffac62,0xff5c4b,0xffc674],
  [.76,.253,.183,.25,.046,.153,.067,.039,0xffefe1,0xd99872,0x90d5d9],
  [.907,.104,.095,.123,-.013,.049,.034,.025,0xffb45d,0xe48942,0xeaa43b],
  [.78,.122,.304,.18,-.022,.069,.025,.029,0xe4bc51,0xb58e3b,0xffca64],
  [.819,.165,.081,.21,.064,.025,.096,.038,0xc5f8ff,0xb2edff,0xeee8a5],
  [.733,.377,.326,.228,-.084,.085,.068,.079,0xcadf5a,0xf4cf5b,0x54ead5],
  [.768,.224,.145,.239,-.044,.112,.107,.045,0x53ddd8,0xffaf3a,0xf99159],
  [.766,.337,.163,.282,.088,.133,.108,.046,0xffb541,0xff5828,0xff8349],
  [.751,.346,.138,.27,.06,.128,.22,.044,0xd8d0ea,0x443655,0xbadefc],
  [.748,.255,.205,.258,.061,.139,.082,.037,0xc89e77,0x926043,0xffcf5f],
  [.8,.219,.25,.225,.071,.19,.058,.037,0x283451,0x46587e,0xb0cbfa],
  [.762,.202,.136,.32,.101,.196,.093,.036,0x303447,0xff4227,0xff9644],
  [.81,.184,.132,.209,.05,.091,.061,.033,0xffdc82,0xe69b35,0xf6bb5f],
  [.84,.677,.185,.25,-.045,.087,.089,.052,0xff8759,0x36cbb7,0xf77947],
  [.78,.33,.166,.314,.055,.129,.11,.045,0xffdf8d,0xff654c,0xff7c49],
  [.79,.266,.133,.246,-.055,.127,.111,.049,0xc89652,0x69bdae,0x5cddff],
  [.824,.121,.083,.146,.047,.064,.049,.034,0xffdc81,0xe6af5b,0xe19e4a],
  [.825,.254,.132,.222,.054,.129,.098,.032,0x514058,0x806380,0xedc56b],
  [.778,.227,.127,.253,.062,.105,.099,.051,0x365981,0xff5b37,0xffc954],
  [.798,.331,.154,.29,.049,.116,.129,.043,0xe0bb74,0xf48841,0xffac4c],
  [.786,.292,.155,.313,.091,.14,.117,.047,0xeee8c4,0xdcb149,0xffcf64],
  [.754,.468,.146,.365,.041,.366,.355,.046,0xe6f3da,0xb7dbbe,0xff7040],
  [.70,.267,.145,.395,-.12,.157,.17,.048,0x4ac5ad,0xcd3964,0xfee681],
] as const

export function fishGeometry(index:number){
  const t=fishTypes[index],s=t.style
  const [trunk,height,width,tail,notch,dorsal,anal,eye,skin,fin,iris]=forms[index]
  const g=new MeshData()
  const flat=s==='cling'||s==='graze',long=s==='ribbon'
  const high=t.zone==='Surface'||s==='aim',low=t.zone==='Bed'||flat
  const disc=s==='bow'||s==='drill'
  const profile=(u:number)=>{
    const bell=pow(max(0,sin(PI*pow(u,long?.88:disc?.94:.77))),long?.31:disc?.67:.76)
    const side=width*.5*(.115+.885*bell)*(flat?1.25-.63*u:1)
    const h=height*.5*bell+.029*pow(u,3)+.012*(1-u)
    const mid=(high?.075:low?-.067:0)*(1-u) - (s==='launch'?.108:high?.042:low?-.049:0)*bell
    return {x:.5-u*trunk,mid,h,side}
  }
  const cols=long?42:30,rows=20
  // Cross sections taper to a narrow wrist, with a high mouth for surface
  // feeders and a flattened underside for bottom foragers.
  for(let i=0;i<=cols;i++){
    const u=i/cols,{x,mid,h,side}=profile(u)
    for(let j=0;j<rows;j++){
      const theta=j*PI*2/rows,ny=cos(theta),nz=sin(theta)
      const id=g.point(V(x,mid+h*ny,side*nz*(1+(flat?-.26:.085)*ny)),skin,body,u,ny)
      if(i){
        const right=j===rows-1?id-rows+1:id+1
        g.quad(id-rows,id,right,right-rows)
      }
    }
  }
  for(const end of [0,cols]){
    const {x,mid}=profile(end/cols)
    const center=g.point(V(x,mid,0),skin,body,end/cols,0)
    for(let j=0;j<rows;j++){
      const a=end*rows+j,b=end*rows+(j+1)%rows
      if(end)g.indices.push(center,b,a)
      else g.indices.push(center,a,b)
    }
  }

  // Curved fin membranes. UV along the edge, then out from the root,
  // gives the shader a hinge weight and aligned rays for each fin.
  function fan(kind:number,color:number,shape:(u:number,v:number)=>Vector3){
    const steps=16
    for(let j=0;j<=5;j++)for(let i=0;i<=steps;i++){
      const u=i/steps,v=j/5
      const id=g.point(shape(u,v),color,kind,u,v)
      if(i && j)g.quad(id-steps-2,id-steps-1,id,id-1)
    }
  }
  const wrist=.5-trunk
  fan(caudal,fin,(u,v)=>{
    const a=2*u-1
    const edge=notch<0?-notch*a*a:notch*(1-pow(abs(a),.85))
    return V(wrist+.029*(1-v)+v*(-.5-wrist+edge),a*(.026+(tail*.5-.026)*v),.018*v*(1-a*a))
  })
  for(const sign of [-1,1]){
    const top=sign>0
    const sail=(top?dorsal:anal)
    const start=long?.62:disc?.21:flat?.31:top?(high?.58:.39):.48
    const end=long?.85:disc?.88:top?(high?.93:.76):.89
    const colour=s==='patrol'||(s==='sift'&&top)?ink:fin
    fan(rays,colour,(u,v)=>{
      const q=profile(start+(end-start)*u)
      const spike=disc||s==='patrol'||s==='sift'||s==='dig'
      const shape=spike?max(.12,1-abs(u-.32)*(u<.32?2.9:1.35)):pow(sin(PI*u),.55)*.68+.32
      const lift=shape*sail*(s==='dig'&&top&&u<.4?1.16:1)
      return V(q.x-v*(disc?.17:.073)*(1-u*.43),q.mid+sign*(q.h*.77+v*(q.h*.23+lift)),sin(u*PI)*v*.012)
    })
    const wing=s==='wing'||s==='launch'
    const wide=wing||flat
    for(const rear of [false,true]){
      if(rear && (long||disc||s==='hover'||high||s==='ghost'||s==='inspect'))continue
      const base=profile(rear?.56:flat?.19:.31)
      const reach=wide?(rear?.17:.32):rear?.052:.14
      fan(paddle,wing?0xe2ac67:fin,(u,v)=>{
        const spread=.66+.34*sin(PI*u)
        const dx=wide?.02+u*.28:.07+u*.107
        const dy=(wing?.42:flat?-.09:rear?-.51:-.16)+(.5-u)*(wide?.39:.58)
        return V(base.x-dx*v*spread,base.mid-base.h*(rear?.56:.21)+v*reach*dy,
          sign*(base.side*.67+reach*v*spread*(rear?.69:1)))
      })
    }
  }

  // Pell's translucent mesh is drawn in one pass. Keep the eyes in front
  // of the spine even with depth writes disabled.
  if(s==='ghost'){
    sweep(g,[V(.29,0,0),V(.19,0,0),V(-.31,0,0)],[.009,.008,.004],6,pearl,trim,0)
    for(let i=0;i<15;i++){
      const a=profile(.27+i*.042)
      sweep(g,[V(a.x,0,0),V(a.x-.024,-a.h*.64,0)],[.004,.0012],4,pearl,trim,0)
    }
  }
  const face=profile(flat?.155:disc?.215:.162)
  const eyeY=face.mid+face.h*(flat?.69:.255)
  const barbels=s==='sift'||s==='invert'||s==='ghost'||long||s==='relay'
  for(const sign of [-1,1]){
    const p=V(face.x,eyeY,sign*face.side*(flat?.63:.94))
    const ball=(radius:number,offset:number,color:number,kind:number,x=0,y=0)=>{
      decorative(g,p.clone().add(V(x*eye,y*eye,sign*eye*offset)),
        V(radius*eye,radius*eye,.44*radius*eye),color,kind)
    }
    ball(1.21,.07,ink,trim)
    ball(1,.29,iris,trim)
    ball(.73,.54,0x111429,pupil,.08,.01)
    ball(.23,.83,0xfffff5,glint,.31,.35)
    ball(.105,.84,0xb7f8fc,glint,-.24,-.27)
    // An inset crescent follows the operculum.
    const crease=[]
    for(let j=0;j<=6;j++){
      const a=j/6,q=profile(.27+.033*sin(a*PI)),ny=.45-a*1.01
      crease.push(V(q.x,q.mid+q.h*ny,sign*q.side*Math.sqrt(1-ny*ny)*(1+(flat?-.26:.085)*ny)*1.004))
    }
    sweep(g,crease,[.0005,.0018,.0023,.003,.0024,.0019,.0005],5,ink,trim,0)
    const nose=profile(0)
    const lip=profile(.065)
    sweep(g,[V(.501,nose.mid,0),V(.489,nose.mid-.004,sign*lip.side*.49),V(lip.x,lip.mid-.013,sign*lip.side)],
      [.0045,.004,.001],6,ink,trim,0)
    if(barbels){
      const len=s==='ghost'?.28:long?.064:.137
      for(const j of [0,1])sweep(g,[V(.479,nose.mid-.005,sign*.011),
        V(.49+len*.34,nose.mid-.034,sign*len*.39),
        V(.47+len*(j?.3:.86),nose.mid-len*(j?.71:.23),sign*len*.82)],
        [.005,.0032,.00065],5,j?ink:pearl,thread,0,1)
    }
    if(s==='lecture'||s==='hum'||s==='drill'||s==='wing'||s==='inspect'){
      const a=profile(.28)
      const sail=s==='drill',tall=s==='wing'
      const fall=sail?.33:tall?.166:.082
      for(let j=0;j<(tall?3:1);j++){
        const len=sail?.09:tall?.12+.11*j:s==='inspect'?.21:.52
        sweep(g,[V(a.x,a.mid-a.h*.81,sign*.024),V(a.x-.04,a.mid-a.h-fall*.5,sign*.04),
          V(a.x-.6*len,a.mid-a.h-fall*.92,sign*.045),V(a.x-len,a.mid-a.h-fall,sign*.077)],
          [.009,.006,.004,.0015],6,s==='inspect'?fin:pearl,thread,0,1)
      }
    }
  }
  if(s==='probe')sweep(g,[V(.478,-.071,0),V(.49,-.125,0),V(.508,-.177,0),V(.567,-.186,0)],
    [.024,.021,.012,.007],8,skin,chin,0)
  if(flat)decorative(g,V(.46,-.088,0),V(.041,.014,.05),0xd6a277)
  const geometry=g.build()
  geometry.computeBoundingSphere()
  geometry.boundingSphere!.radius+=.22
  return geometry
}

const vertexShader=`
  uniform vec4 beat, motion;
  uniform int species;
  attribute vec3 tint;
  attribute vec4 detail;
  varying vec3 base,p,n,local;
  varying vec3 surface;
  void main(){
    local=position;
    surface=detail.xzw;
    base=tint;
    vec3 v=position,N=normal;
    float kind=detail.x;
    float spine=clamp(.5-position.x,0.,1.);
    float phase=beat.x, fin=beat.y, drive=beat.z, turn=beat.w;
    float bend=motion.x, flare=motion.y, sleepiness=motion.z;
    float flex=detail.w*(1.-sleepiness*.78);
    if(kind==4.){
      float wing=species==0||species==2?1.:0.;
      float beatSide=sin(fin+sign(v.z)*turn);
      float flap=species==10?.086:.054;
      v.x+=flex*flap*(beatSide+turn*sign(v.z));
      v.y+=flex*(flap*cos(fin)+wing*(flare-.55)*.14);
      v.z*=1.+flex*(.18*beatSide+(flare-.65)*(.27+wing*.56));
    }else if(kind==3.||kind==2.){
      float wave=sin(fin-spine*9.);
      v.y*=1.+flex*(flare-.5)*(species==27||species==11?.39:.18);
      v.z+=flex*wave*(species==27?.064:.021);
    }else if(kind==5.){
      v.z+=.03*sin(fin-spine*11.)*detail.y;
    }else if(kind==9.){
      v.x+=.024*sin(fin)*smoothstep(.08,.18,-v.y);
    }else if(kind==7.||kind==8.){
      v.x+=(species==10?.013:.004)*sin(fin*.21+sign(v.z))+.006*turn*sign(v.z);
    }

    // Follow a travelling wave down the spine, curving through the turn.
    // Foreshorten the tail on a strong stroke to keep it from stretching.
    float eel=species==7?1.:0.;
    float amp=bend*(.2+.78*min(drive,1.27))*(1.-sleepiness*.8);
    float rate=mix(5.1,10.,eel);
    float a=phase-rate*spine;
    float env=mix(spine*spine*spine,.18+.82*spine,eel);
    float slope=mix(3.*spine*spine,.82,eel);
    float offset=amp*env*sin(a)+.155*turn*spine*spine;
    float angle=atan(amp*(slope*sin(a)-rate*env*cos(a))+.31*turn*spine);
    v.x+=v.z*sin(angle)+.43*offset*offset;
    v.z=v.z*cos(angle)+offset;
    N.xz=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*N.xz;
    p=(modelMatrix*vec4(v,1.)).xyz;
    n=mat3(modelMatrix)*N;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`

const fragmentShader=atmosphere+markings+`
  uniform int species;
  uniform vec4 motion;
  uniform vec3 sun;
  uniform float mirrorSide;
  varying vec3 base,p,n,local;
  varying vec3 surface;
  void main(){
    if(p.y*mirrorSide<0.) discard;
    vec3 N=normalize(n),V=normalize(cameraPosition-p);
    if(dot(N,V)<0.)N=-N;
    float edge=dot(N,V),d=dot(sun,N);
    float shine=dot(normalize(sun+V),N);
    float kind=surface.x;
    vec2 uv=surface.yz;
    vec3 c=base;
    float opacity=1.;
    if(kind<1.5){
      c=paint(c,species,uv,local);
      float fleck=noise(local.xy*244.);
      float scale=dots(uv*vec2(36.,8.),.39);
      c*=.871+.12*fleck+.09*scale;
      c+=.14*step(.8,fleck)*smoothstep(.0,.6,d);
      if(species==9)opacity=.32;
    }else if(kind<4.5){
      float ray=fract(uv.x*10.);
      c*=.8+.23*smoothstep(.06,.2,ray)+.15*step(.88,ray);
      if(species==3&&kind<2.5)c=mix(c,vec3(.09,.21,.49),step(.12,cos((uv.x-.5)*24.)));
      if(species==2||species==8)c*=.43+.67*step(.48,noise(uv*12.));
      if(species==11||species==27)c=mix(c,pool,smoothstep(.84,.9,uv.y));
      if(species==23||species==1)c=mix(c,soot,dash(uv.y-.72,.06));
      c=mix(c,soot,smoothstep(.954,.99,uv.y));
      if(species==9)opacity=.57;
    }
    c*=.62+.27*step(-.16,d)+.21*smoothstep(.23,.29,d);
    c+=vec3(.37,.34,.35)*smoothstep(.931,.984,shine)*step(kind,5.);
    c=mix(soot,c,smoothstep(.048,.20,edge));
    if(kind>6.5&&kind<8.5)c=base;
    c=mix(c,vec3(luminance(c)),motion.z*.36);
    vec3 lit=mist(c,p,-(viewMatrix*vec4(p,1.)).z);
    gl_FragColor=vec4(lit,opacity);
  }
`

function model(f:Fish,uniforms:Uniforms){
  const {index,length,name}=f.type
  const beat=new Vector4(),motion=new Vector4()
  const glass=index===9
  const material=new ShaderMaterial({
    uniforms:{...uniforms,species:{value:index},beat:{value:beat},motion:{value:motion}},
    vertexShader,fragmentShader,side:DoubleSide,transparent:glass,depthWrite:!glass,
    forceSinglePass:true,
  })
  const mesh=new Mesh(fishGeometry(index),material)
  mesh.name=name
  mesh.scale.setScalar(length)
  function update(lens?:Frustum){
    mesh.visible=inView(lens,f.position,length*1.25)
    if(!mesh.visible)return
    mesh.position.copy(f.position)
    mesh.quaternion.copy(f.facing)
    beat.set(f.phase,f.finPhase,f.effort,f.turn)
    motion.set(f.type.bend,f.spread,f.sleep,0)
  }
  update()
  return {mesh,update}
}

export function fishModels(school:FishSchool,uniforms:Uniforms){
  const group=new Group()
  const models=school.fish.map(f=>model(f,uniforms))
  for(const {mesh} of models)group.add(mesh)
  return {group,update(lens?:Frustum){for(const m of models)m.update(lens)}}
}
