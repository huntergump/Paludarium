import { blanket, hat, onBlanket } from './wizard.ts'
import {
  CatmullRomCurve3, DoubleSide, Group, MathUtils, Mesh, Quaternion, ShaderMaterial, SphereGeometry,
  Vector3, type Raycaster,
} from 'three'
import { MeshData, sweep, V } from './mesh.ts'
import { atmosphere, type Uniforms } from './space.ts'
import type { Chameleon } from './chameleon.ts'

const skin=7,pattern=8,detail=9,gloss=10,tongue=11
const lime=0xc3df51,green=0x68be55,teal=0x279478,pine=0x15625d
const ivory=0xffefb6,ink=0x132432,gold=0xffb53d,rose=0xf67274
const unit=new SphereGeometry(1,22,15)
const x=V(1,0,0),y=V(0,1,0),z=V(0,0,1)
const tau=2*Math.PI
const {sin,cos}=Math

function oval(g:MeshData,center:Vector3,size:Vector3,color:number,kind=skin,tilt=0){
  const first=g.xyz.length/3,p=new Vector3()
  for(let i=0;i<unit.attributes.position.count;i++){
    p.fromBufferAttribute(unit.attributes.position,i).multiply(size)
    if(tilt)p.applyAxisAngle(z,tilt)
    g.point(p.add(center),color,kind)
  }
  for(const i of unit.index!.array)g.indices.push(first+i)
}

function ridge(g:MeshData,points:Vector3[],r:number,color:number,kind=skin){
  const path=new CatmullRomCurve3(points).getPoints(4*(points.length-1))
  sweep(g,path,path.map((_,i)=>r*(.17+.83*sin(Math.PI*i/(path.length-1))**.5)),8,color,kind,0)
}

// Each cross section specifies the keel, dorsal crest and half-width.
// The narrow triangular casque and flank are one continuous skin each.
function shell(g:MeshData,rings:number[][],kind:number,top:number,belly:number){
  for(const [i,[a,b,h,w]] of rings.entries()){
    for(let j=0;j<=32;j++){
      const theta=j*tau/32,v=cos(theta)
      const p=V(a,b+(h-b)*(.5+.5*v),w*sin(theta)*(1-.21*v))
      const id=g.point(p,v<-.64?belly:v>.67?top:green,kind)
      if(i && j)g.quad(id-34,id-33,id,id-1)
    }
  }
}

function torso(){
  const g=new MeshData()
  const rings=[[-.72,-.03,-.02,.002],[-.621,-.145,.116,.108],[-.51,-.2,.22,.158],
    [-.36,-.246,.315,.205],[-.18,-.293,.375,.232],[.02,-.294,.404,.224],
    [.19,-.268,.387,.212],[.33,-.227,.315,.193],[.44,-.204,.234,.185],
    [.53,-.154,.148,.114],[.56,-.025,-.01,.006]]
  shell(g,rings,pattern,lime,0xffdd86)
  for(let i=1;i<8;i++)for(let k=0;k<3;k++){
    const a=rings[i],b=rings[i+1],f=k/3
    const h=a[2]+(b[2]-a[2])*f,p=a[0]+(b[0]-a[0])*f
    const l=.035+.021*sin((i+f-1)*.42)
    sweep(g,[V(p,h-.036,0),V(p-.01,h+.014,0),V(p-.032,h+l,0)],[.033,.024,.002],7,i%3?lime:ivory,skin,0)
  }
  for(const side of [-1,1]){
    ridge(g,[V(-.59,-.047,.13*side),V(-.29,-.079,.216*side),V(.065,-.086,.236*side),
      V(.28,-.047,.212*side),V(.48,-.036,.169*side)],.021,ivory)
    for(let i=0;i<9;i++){
      const a=i*.093-.38
      oval(g,V(a,-.119+.033*sin(i*2),(.206-.28*a*a)*side),V(.028,.02,.025),gold)
    }
  }
  return g
}

function face(){
  const g=new MeshData()
  oval(g,V(.174,-.12,0),V(.158,.098,.148),0x762539,detail)
  shell(g,[[-.235,.53,.542,.003],[-.195,.225,.541,.058],[-.145,.024,.51,.118],
    [-.071,-.092,.46,.183],[.038,-.136,.391,.229],[.15,-.114,.327,.258],
    [.28,-.098,.269,.231],[.398,-.073,.18,.186],[.501,-.059,.112,.14],
    [.567,-.053,.06,.079],[.584,-.03,.016,.005]],skin,lime,teal)
  for(const s of [-1,1]){
    // High brow, fine wrinkles, cheek scales and the stripe below the eye.
    ridge(g,[V(-.218,.538,.019*s),V(-.06,.423,.101*s),V(.13,.338,.161*s),
      V(.31,.274,.202*s),V(.465,.131,.119*s)],.035,ivory)
    ridge(g,[V(-.145,.342,.116*s),V(-.083,.19,.179*s),V(.01,.048,.236*s),V(.138,-.035,.262*s)],.023,teal)
    ridge(g,[V(-.109,.128,.16*s),V(.017,-.013,.24*s),V(.195,-.058,.24*s),
      V(.419,-.012,.185*s),V(.55,-.009,.088*s)],.024,0xffe38b)
    for(let i=0;i<7;i++){
      oval(g,V(.024+.031*i,.019-.005*i,(.235+.011*sin(i*.41))*s),V(.016,.018,.012),i%2?gold:ivory)
    }
    oval(g,V(.47,.087,.132*s),V(.047,.03,.01),lime)
    oval(g,V(.479,.085,.142*s),V(.024,.012,.008),ink,detail,.31)
  }
  oval(g,V(.292,-.071,0),V(.274,.037,.197),0x6b2837,detail)
  return g
}

function chin(){
  const g=new MeshData()
  oval(g,V(.22,-.122,0),V(.348,.095,.206),ivory,skin,.11)
  oval(g,V(.088,-.176,0),V(.208,.131,.155),0xffc665,skin,.39)
  // Pale, pleated dewlap.
  for(let i=0;i<8;i++){
    const a=i*.038-.05,h=.08-.006*i
    sweep(g,[V(a,-.225,0),V(a-.02,-.267+i*.01,0),V(a-.052,-.27+i*.01-h,0)],
      [.049,.034,.003],8,i%2?ivory:0xd5d69b,skin,0)
  }
  for(const s of [-1,1]){
    ridge(g,[V(.005,-.067,.212*s),V(.115,-.1,.244*s),V(.284,-.087,.23*s),
      V(.423,-.068,.17*s),V(.564,-.049,.062*s),V(.577,-.042,0)],.017,ink,detail)
  }
  return g
}

function turret(){
  const g=new MeshData()
  oval(g,V(0,0,0),V(.175,.18,.17),teal)
  // Nested ridges leave a small gold iris exposed at the turret's tip.
  for(let i=0;i<6;i++){
    const h=.052+i*.021,r=.172-.009*i-.0014*i*i
    const p=Array.from({length:33},(_,j)=>V(r*cos(j*tau/32),r*sin(j*tau/32),h))
    sweep(g,p,p.map(()=>.0145),8,[pine,green,lime,green,teal,pine][i],skin,0)
  }
  oval(g,V(0,0,.159),V(.099,.101,.026),ink,detail)
  oval(g,V(0,0,.176),V(.081,.081,.023),gold,detail)
  oval(g,V(0,0,.193),V(.055,.061,.021),0x111320,gloss)
  oval(g,V(-.027,.029,.214),V(.019,.019,.006),0xfffef0,gloss)
  oval(g,V(.032,-.02,.213),V(.008,.008,.005),ivory,gloss)
  return g
}

function coil(){
  const g=new MeshData(),points=[V(-.46,0,0),V(-.64,-.031,0),V(-.77,-.126,.06)]
  const sizes=[.143,.123,.109]
  // The taper follows a tightening spiral, leaving daylight between turns.
  for(let i=0;i<=94;i++){
    const t=i/94,r=.451-.405*t,angle=-.64-t*3.84*Math.PI
    points.push(V(-1.22+r*cos(angle),.061+r*sin(angle),.125+.09*t))
    sizes.push(.095*(1-t)**1.25+.012)
  }
  sweep(g,points,sizes,15,teal,pattern,0)
  return g
}

function paint(uniforms:Uniforms){
  return new ShaderMaterial({
    side:DoubleSide,uniforms:{...uniforms,mood:{value:new Vector3()},cover:{value:0},stoneBlend:{value:0},famished:{value:false},robe:{value:0}},
    vertexShader:`
      attribute vec3 tint;
      attribute vec4 detail;
      varying vec3 base,p,n,local;
      varying float kind;
      #include <morphtarget_pars_vertex>
      void main(){
        vec3 transformed=position,objectNormal=normal;
        #include <morphtarget_vertex>
        #include <morphnormal_vertex>
        base=tint;
        kind=detail.x;
        local=transformed;
        p=(modelMatrix*vec4(transformed,1.)).xyz;
        n=normalMatrix*objectNormal;
        n=vec3(vec4(n,0.)*viewMatrix);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:atmosphere+`
      uniform vec3 sun,mood;
      uniform bool famished;
      uniform float mirrorSide,cover,stoneBlend,robe;
      varying vec3 base,p,n,local;
      varying float kind;
      void main(){
        if(p.y*mirrorSide<0.)discard;
        vec3 N=normalize(n),V=normalize(cameraPosition-p);
        if(dot(N,V)<0.)N=-N;
        float edge=dot(N,V),d=dot(sun,N);
        vec3 c=base;
        float shine=dot(normalize(sun+V),N);
        if(kind>10.5){
          c*=.68+.33*smoothstep(-.32,.15,d);
          c+=vec3(.38,.21,.17)*smoothstep(.86,.93,shine);
          c=mix(vec3(.118,.047,.081),c,smoothstep(.05,.19,edge));
        }else if(kind<8.5){
          vec2 q=local.xy+local.z*vec2(.47,.27);
          float fine=noise(q*164.);
          float grain=noise(q*29.);
          float bar=smoothstep(.18,.44,sin(q.x*34.+2.*sin(q.y*10.)+grain*1.37));
          if(kind>7.5){
            c=mix(c,vec3(.027,.428,.39),bar*.79);
            c=mix(c,vec3(1.,.77,.18),smoothstep(.72,.8,grain)*.93);
          }
          float pale=smoothstep(.5,.95,base.r);
          vec3 coverColor=mix(vec3(.51,.301,.156),vec3(.28,.485,.154),cover);
          coverColor=mix(coverColor,mix(vec3(.22,.32,.34),vec3(.42,.55,.145),
            smoothstep(.34,.7,grain)),stoneBlend);
          c=mix(c,coverColor*(.44+.6*grain+.59*c.g)+.08*pale,mood.x*.94);
          c=mix(c,vec3(.97,.17,.34)*(.64+.58*c.g)+.16*pale,mood.y*.81);
          c=mix(c,vec3(.77,.31,.09)*(.43+.79*c.g)+.18*pale,mood.z*.73);
          // Ochre bars and a saffron crest stay visible through every
          // mood and on every surface until a real meal breaks the lock.
          if(famished){
            c=mix(vec3(1.,.56,.065),vec3(.60,.145,.055),kind>7.5?bar:.36);
            c=c*(.73+.4*grain)+vec3(.17,.26,.21)*pale;
          }else if(robe>0.){
            // Keep his own bars underneath the blanket's blue and gold.
            vec3 blue=mix(vec3(.12,.39,.99),vec3(.06,.14,.63),kind>7.5?bar:.18);
            float gold=max(smoothstep(.55,.76,base.r),smoothstep(.71,.78,grain));
            c=mix(c,mix(blue,vec3(1.,.86,.17),gold)*(.84+.32*grain),robe);
          }
          // Staggered pebble scales and a stippled highlight along the sunward edge.
          vec2 cell=q*43.;
          cell.x+=.5*mod(floor(cell.y),2.);
          float scale=length(fract(cell)-.5);
          c*=.87+.22*fine-.19*smoothstep(.39,.53,scale);
          c+=vec3(.23,.26,.13)*step(.63,d)*step(.79,fine);
          c*=.58+.21*smoothstep(-.22,-.14,d)+.26*smoothstep(.31,.4,d)+.14*step(.8,d);
          c+=vec3(.21,.23,.17)*smoothstep(.89,.96,shine);
          c=mix(vec3(.029,.061,.088),c,smoothstep(.063,.185,edge));
        }
        gl_FragColor=vec4(mist(c,p,-(viewMatrix*vec4(p,1.)).z),1.);
      }`,
  })
}

// The two pads oppose one another across the limb. Three digits share
// the inside pad of a forefoot and the outside pad of a hindfoot. Only
// the last knuckles and the tiny hooks separate at the tip.
function mitten(front:number,side:number,radius:number,raised=false){
  const g=new MeshData(),flat=!radius && !raised
  oval(g,V(0,.027,0),V(.088,.059,.077),green)
  for(const bank of [-1,1]){
    const count=bank*front*side>0?2:3
    const arc=radius+.029
    const bend=flat?0:raised?.58:Math.min(2.23,.36/arc)
    const length=flat?.194:raised?.245:arc*bend
    const width=count===3?.085:.066
    const path=(u:number,offset=0,thickness=0)=>{
      const a=bend*u
      const h=bend?length*(cos(a)-1)/bend:0
      const across=bend?length*sin(a)/bend:length*u
      return V(offset+front*(flat?.107:.026)*u*u,
        h+thickness*cos(a)+.008+.012*(1-u),
        bank*(across+thickness*sin(a)))
    }
    // Oval sections keep each pad fleshy at the palm and narrower
    // under the branch. Vary the bend without scaling up the wrist.
    for(let i=0;i<=10;i++){
      const u=i*.086
      for(let k=0;k<=12;k++){
        const a=k*tau/12
        const id=g.point(path(u,width*cos(a)*(.86+.18*sin(u*4)),(.044-.018*u)*sin(a)),
          sin(a)<-.28?teal:i>5?lime:green,skin)
        if(i && k)g.quad(id-14,id-13,id,id-1)
      }
    }
    for(let i=0;i<count;i++){
      const s=i-(count-1)*.5
      const tip=1-.065*Math.abs(s)
      const pad=Array.from({length:8},(_,j)=>{
        const u=.55+(tip-.55)*j/7
        return path(u,s*(.044+u*(flat?.04:.012)),.006)
      })
      sweep(g,pad,[.031,.033,.033,.032,.031,.029,.026,.019],9,i===1?green:lime,skin,0)
      const edge=s*(flat?.084:.056)
      sweep(g,[pad[7],path(tip+.065,edge,0),path(tip+.12,edge,-.023),
        path(tip+.132,edge,-.046)],[.02,.016,.009,.001],7,ivory,detail,0)
    }
  }
  return g
}

export function chameleonModel(c:Chameleon,uniforms:Uniforms){
  const group=new Group(),body=new Group(),head=new Group()
  group.name='Gandalf'
  group.add(body,head)
  const cap=hat(uniforms)
  const cover=blanket(c.branch.map,uniforms)
  cover.raycast=()=>{}
  group.add(cover)
  head.add(cap)
  const material=paint(uniforms)
  function part(data:MeshData,parent:Group=group){
    const m=new Mesh(data.build(),material)
    parent.add(m)
    return m
  }
  const trunk=part(torso(),body),tail=part(coil(),body)
  part(face(),head)
  const jaw=part(chin(),head)
  const eyes=[-1,1].map(side=>{
    const eye=part(turret(),head)
    eye.position.set(.213,.162,.216*side)
    return eye
  })
  function link(size:number,color:number,kind=skin){
    const g=new MeshData()
    oval(g,V(0,0,0),V(size,.5,size),color,kind)
    const m=part(g)
    const direction=new Vector3()
    return (a:Vector3,b:Vector3)=>{
      const length=direction.subVectors(b,a).length()
      m.visible=length>.001
      m.position.lerpVectors(a,b,.5)
      m.scale.y=length+size*1.16
      m.quaternion.setFromUnitVectors(y,direction.normalize())
    }
  }
  const pink=link(.034,rose,tongue)
  const pad=new MeshData()
  oval(pad,V(0,0,0),V(.082,.074,.07),0xff9197,tongue)
  const tip=part(pad)
  const legs=c.feet.map(foot=>{
    const {side,front}=foot
    const fingers=part(mitten(front,side,.17))
    fingers.name=(side>0?'right ':'left ')+(front>0?'forefoot':'hind foot')
    const shapes=[mitten(front,side,.08),mitten(front,side,.32),
      mitten(front,side,0),mitten(front,side,0,true),mitten(front,side,.46)].map(data=>data.build())
    fingers.geometry.morphAttributes.position=shapes.map(g=>g.attributes.position)
    fingers.geometry.morphAttributes.normal=shapes.map(g=>g.attributes.normal)
    fingers.updateMorphTargets()
    const upper=link(.087,green),lower=link(.065,lime)
    const start=new Vector3(),elbow=new Vector3(),wrist=new Vector3(),end=new Vector3()
    const q=new Quaternion()
    return ()=>{
      start.set(.353*front,-.086,.146*side).applyQuaternion(c.rotation).add(c.position)
      end.copy(foot.point)
      const fold=front>0?c.tuck:0
      if(fold){
        wrist.set(.214,.143,.391*side).applyQuaternion(c.gaze).add(c.head)
        end.lerp(wrist,fold)
      }
      elbow.lerpVectors(start,end,.49)
      wrist.set(-.169*front,.056+.12*fold,.219*side).applyQuaternion(c.rotation)
      elbow.add(wrist)
      upper(start,elbow)
      lower(elbow,end)
      fingers.position.copy(end)
      fingers.quaternion.copy(foot.rotation)
      if(foot.reversed)fingers.quaternion.multiply(reverse)
      fingers.quaternion.slerp(q.copy(c.gaze).multiply(qTurn),fold)
      const weights=fingers.morphTargetInfluences!,r=foot.radius
      const release=foot.open*(1-fold)
      const flat=c.branch.onTraverse?1-Math.min(1,r/.08):0
      const grip=(1-release)*(1-flat)*(1-fold)
      weights[0]=grip*Math.min(1,Math.max(0,(.17-r)/.09))
      weights[4]=grip*Math.min(1,Math.max(0,(r-.32)/.14))
      weights[1]=grip*Math.min(1,Math.max(0,(r-.17)/.15))-weights[4]
      weights[2]=(1-release)*flat*(1-fold)
      weights[3]=release
      fingers.scale.setScalar(1-.22*fold)
    }
  })
  const reverse=new Quaternion().setFromAxisAngle(y,Math.PI)
  const qTurn=new Quaternion().setFromAxisAngle(x,Math.PI/2)
  const local=new Vector3(),inverse=new Quaternion()
  function update(){
    body.position.copy(c.position)
    body.quaternion.copy(c.rotation)
    head.position.copy(c.head)
    head.quaternion.copy(c.gaze)
    cap.visible=c.hat>0
    if(cap.visible){
      const f=MathUtils.smoothstep(c.hat,0,1)
      cap.position.set(-.073+.33*(1-f),-.5+.923*f+.54*sin(f*Math.PI),.46*(1-f))
      cap.rotation.z=.11-.85*(1-f)+.025*sin(c.time*2)
      cap.scale.setScalar(MathUtils.smoothstep(f,0,.62))
    }
    jaw.rotation.z=-c.jaw*.52
    trunk.scale.y=1+.032*sin(c.time*2.7)-.26*c.tuck
    tail.rotation.x=.087*sin(c.time*1.9)+c.speed*.12
    tail.rotation.y=.1+.1*c.speed*sin(c.time*3)
    // Raise the coil when the bark curves up behind him. Pivot at the hip.
    const radius=c.branch.frame(c.distance-1.28*c.facingAlongBranch,local)
    local.sub(c.position).applyQuaternion(inverse.copy(c.rotation).invert())
    tail.rotation.z=-Math.max(0,Math.min(.68,(local.y+radius+.53)*1.15))
    tail.position.set(.46,0,0).applyQuaternion(tail.quaternion)
    tail.position.x-=.46
    material.uniforms.mood.value.set(c.camo,c.blush,c.embarrassment/155)
    material.uniforms.famished.value=c.famished
    material.uniforms.robe.value=onBlanket(c.branch)
    material.uniforms.cover.value=c.cover
    material.uniforms.stoneBlend.value=c.stoneBlend
    inverse.copy(c.gaze).invert()
    for(const [i,eye] of eyes.entries()){
      const side=i?1:-1
      local.copy(c.eyes[i]).applyQuaternion(inverse)
      local.z=side*Math.max(.45,side*local.z)
      eye.quaternion.setFromUnitVectors(z,local.normalize())
      eye.scale.y=1-.93*Math.max(c.blink,c.tuck)
    }
    for(const leg of legs)leg()
    tip.visible=c.extension>.01
    if(tip.visible)tip.position.copy(c.tongue)
    // Anchor behind the lips so the base stays inside the opening jaw.
    local.set(.152,-.143,0).applyQuaternion(c.gaze).add(c.head)
    pink(local,tip.visible?c.tongue:local)
  }
  update()
  return {
    group,update,
    hit:(ray:Raycaster)=>ray.intersectObject(group,true).find(hit=>hit.object.visible),
    speechAnchor:(out:Vector3)=>out.copy(c.head).addScaledVector(y,.66+.72*c.hat),
  }
}
