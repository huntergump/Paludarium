import { DoubleSide, Group, MathUtils, Mesh, ShaderMaterial, SphereGeometry, Vector3, Vector4 } from 'three'
import type { Gecko } from './gecko.ts'
import { toePads } from './glass.ts'
import { MeshData, sweep, V } from './mesh.ts'
import { bead } from './crabModel.ts'
import { line } from './keepsakes.ts'
import { atmosphere, type Uniforms } from './space.ts'

const {sin,cos,PI}=Math
const ink=0x25132a,cream=0xffe6ae,caramel=0xd57838,spot=0x572d36,gold=0xffbb3c
const small=new SphereGeometry(1,9,6)
function dot(g:MeshData,x:number,y:number,z:number,r:number,c:number){
  bead(g,V(x,y,z),V(r,r,r),c,15,0,small)
}
function skin(uniforms:Uniforms){
  return new ShaderMaterial({
    side:DoubleSide,uniforms:{...uniforms,visor:{value:0},variant:{value:new Vector3()},pane:{value:new Vector4()}},
    vertexShader:`
      uniform vec4 pane;
      attribute vec3 tint;
      attribute vec4 detail;
      varying vec3 base,p,n;
      varying float kind;
      void main(){
        kind=detail.x;base=tint;
        p=(modelMatrix*vec4(position,1.)).xyz;
        n=vec3(vec4(normalMatrix*normal,0.)*viewMatrix);
        vec4 eye=modelViewMatrix*vec4(position,1.);
        // Parallel projection onto the pane removes toe parallax from
        // the shifting Ambient lens. Keep real depth for the ink pass.
        if(pane.w>0.){
          float centre=(viewMatrix*vec4(pane.xyz,1.)).z;
          eye.xy*=mix(1.,eye.z/centre,pane.w);
        }
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:atmosphere+`
      uniform float visor,mirrorSide;
      uniform vec4 pane;
      uniform vec3 sun,variant;
      varying vec3 base,p,n;
      varying float kind;
      void main(){
        if(p.y*mirrorSide<0.)discard;
        vec3 N=normalize(n),V=normalize(cameraPosition-p);
        V=normalize(mix(V,vec3(0.,0.,1.)*mat3(viewMatrix),pane.w));
        if(dot(N,V)<0.)N=-N;
        float edge=dot(N,V),diff=dot(N,sun);
        vec3 c=kind<11.5?variant:base;
        float sheen=dot(N,normalize(sun+V));
        c*=.76+.18*step(-.15,diff)+.16*smoothstep(.37,.4,diff);
        if(kind<12.5)c*=.94+.1*noise(gl_FragCoord.xy*.77);
        c+=.29*smoothstep(.91,.96,sheen);
        if(kind>13.5&&kind<14.5)c=base;
        c=mix(vec3(.056,.027,.067),c,smoothstep(.08,.20,edge));
        vec3 lit=mist(c,p,-(viewMatrix*vec4(p,1.)).z);
        lit=mix(lit,light(c,visor,0.),pane.w);
        lit=mix(lit,c*vec3(.54,.91,1.08)+vec3(.0,.05,.09),visor*.64);
        gl_FragColor=vec4(lit,1.);
      }`,
  })
}

// Local +X is the snout, +Y is the back. On the glass the entire skeleton
// turns over, exposing soft pads, belly scales and the underside of the jaw.
function torso(){
  const g=new MeshData()
  bead(g,V(-.01,0,0),V(.242,.088,.114),caramel,11)
  bead(g,V(.167,.003,0),V(.128,.068,.083),caramel,11)
  bead(g,V(-.005,-.037,0),V(.21,.059,.096),cream,15)
  for(let i=0;i<6;i++){
    const x=-.138+i*.052,y=.092-.012*((i-2.5)/2.5)**2
    line(g,[V(x-.018,y-.026,-.063),V(x+.01,y,0),V(x-.018,y-.026,.063)],.011,spot)
    line(g,[V(x,-y+.003,-.046),V(x-.009,-y-.006,0),V(x,-y+.003,.046)],.003,0xd89b68)
    for(const s of [-1,1]){
      const r=.112*Math.sqrt(1-(x/.246)**2)
      dot(g,x,.016,s*r,.011,cream)
      dot(g,x+.015,-.049,s*(r-.018),.009,spot)
    }
  }
  return g
}
function face(){
  const g=new MeshData()
  bead(g,V(.036,.001,0),V(.136,.085,.122),caramel,11)
  bead(g,V(.117,-.008,0),V(.087,.058,.092),caramel,11)
  bead(g,V(.067,-.042,0),V(.127,.04,.103),cream,15)
  for(const s of [-1,1]){
    const z=(v:number)=>v*s
    line(g,[V(.21,-.023,0),V(.187,-.024,z(.059)),V(.146,-.026,z(.089)),
      V(.08,-.029,z(.111)),V(.028,-.015,z(.115))],.0048,ink)
    line(g,[V(-.049,.016,z(.084)),V(.01,.052,z(.103)),V(.072,.068,z(.078))],.014,spot)
    dot(g,.186,.019,z(.044),.008,ink)
    dot(g,.091,-.04,z(.097),.006,spot)
    dot(g,.062,-.044,z(.106),.004,spot)
    dot(g,.045,-.046,z(.103),.005,spot)
  }
  return g
}
function eyes(){
  const g=new MeshData()
  for(const s of [-1,1]){
    const p=V(.078,.021,.103*s)
    dot(g,p.x,p.y,p.z,.062,ink)
    bead(g,p.clone().add(V(.011,0,.009*s)),V(.053,.052,.052),gold,14)
    bead(g,p.clone().add(V(.036,-.002,.042*s)),V(.018,.047,.016),ink)
    dot(g,.118,.043,.151*s,.011,0xfffdf0)
    dot(g,.109,-.002,.16*s,.005,cream)
  }
  return g
}
function mask(){
  const g=new MeshData()
  bead(g,V(-.047,0,0),V(.028,.084,.106),ink,15)
  for(const s of [-1,1]){
    const paint=0x22dace
    line(g,[V(-.068,.006,.091*s),V(.013,.021,.13*s),V(.066,.022,.16*s)],.014,ink)
    line(g,[V(-.055,.006,.104*s),V(-.004,.019,.134*s)],.006,paint)
    for(const [r,w,c] of [[.074,.015,ink],[.074,.009,paint]]){
      const ring=Array.from({length:23},(_,i)=>{
        const a=2*PI*i/22
        return V(.106+.88*r*cos(a),.016+r*sin(a),s*(.164-.47*r*cos(a)+(c===ink?0:.011)))
      })
      sweep(g,ring,ring.map(()=>w),8,c,15,0)
    }
    line(g,[V(.079,.069,.195*s),V(.095,.076,.187*s),V(.113,.074,.181*s)],.005,0xc8ffff)
    // Wrap the lower rim under the jaw so the dive mask reads from the glass.
    line(g,[V(.048,-.044,.186*s),V(.116,-.071,.15*s),V(.186,-.047,.092*s)],.012,ink)
    line(g,[V(.048,-.053,.186*s),V(.116,-.08,.15*s),V(.186,-.056,.092*s)],.007,paint)
  }
  line(g,[V(.165,.02,-.134),V(.194,.044,0),V(.165,.02,.134)],.012,ink)
  sweep(g,[V(.194,-.03,0),V(.242,-.03,0),V(.253,-.03,0)],[.03,.034,.027],12,ink,15,0)
  bead(g,V(.25,-.03,0),V(.007,.026,.026),gold,15)
  const hose=[V(.233,-.033,0),V(.199,-.079,.083),V(.121,-.083,.159),V(.022,-.048,.19),V(-.09,.05,.116),V(-.18,.08,.067)]
  line(g,hose,.014,ink);line(g,hose.map(v=>v.clone().add(V(0,-.005,.006))),.007,0x48bfc1)
  return g
}
function limb(front:number,s:number){
  const g=new MeshData(),k=-front
  const wrist=V(.025*front,-.079,s*.145)
  sweep(g,[V(0,0,0),V(k*.055,-.004,s*.07),V(k*.063,-.022,s*.087),wrist],
    [.037,.032,.023,.018],10,caramel,11,0)
  dot(g,k*.058,-.014,s*.08,.029,caramel)
  const hand=new MeshData(),palm=V(0,0,0)
  bead(hand,palm,V(.033,.014,.031),0xf5aa63,15)
  // Five fan-shaped toes, each ending in an enlarged adhesive disc.
  for(const toe of toePads(front,s)){
    const tip=V(toe.x,-.008,toe.y)
    const mid=palm.clone().lerp(tip,.56);mid.y+=.008
    sweep(hand,[palm,mid,tip],[.011,.009,.007],7,cream,15,0)
    bead(hand,tip,V(.017,.007,.018),spot,15,0,small)
    bead(hand,tip.clone().add(V(0,-.004,0)),V(.014,.006,.015),cream,15,0,small)
  }
  return {arm:g,hand,wrist}
}
function chute(){
  const g=new MeshData(),n=10
  const at=(i:number,t:number)=>{
    const a=2*PI*i/n,r=.85*sin(t*1.47)
    return V(r*cos(a),1.47+.62*cos(t*1.47)+.06*t*sin(i*PI)**2,r*sin(a))
  }
  for(let i=0;i<n;i++){
    const edge:Vector3[]=[]
    for(let j=0;j<=5;j++){
      const t=j/5
      edge.push(at(i,t))
      if(!j)continue
      for(let k=0;k<5;k++){
        if(i===3 && j===4 && k===2 || i===7 && j===5 && k<2)continue
        const a=i+k/5,b=a+.2
        const c=i===2 && j===4?0x517266:i%2?0xe76938:0xd5b577
        const row=g.point(at(a,t-.2),c,12)
        g.point(at(b,t-.2),c,12);g.point(at(b,t),c,12);g.point(at(a,t),c,12)
        g.quad(row,row+1,row+2,row+3)
      }
    }
    line(g,edge,.009,spot)
    line(g,[at(i,1),V(i<3||i>7?.12:-.11,.055,i<5?.056:-.056)],.006,0x694f37)
    if(i===7)line(g,[at(i+.42,1),at(i+.48,1).add(V(.04,-.19,.03))],.026,0xc0a978)
  }
  return g
}

const variants=[[.83,.51,.21],[.23,.71,.63],[.85,.4,.46],[.71,.66,.31],[.56,.48,.82]]
export function geckoModel(a:Gecko,uniforms:Uniforms){
  const group=new Group(),mat=skin(uniforms)
  const part=(g:MeshData,parent:Group|Mesh=group)=>{
    const m=new Mesh(g.build(),mat)
    parent.add(m)
    return m
  }
  const body=part(torso()),head=part(face()),goggles=part(mask(),head),eyesOpen=part(eyes(),head)
  const silk=part(chute())
  head.position.set(.178,.004,0)
  const feet=a.grip.feet.map(pad=>{
    const {front,side}=pad
    const bones=limb(front,side),foot=new Group()
    group.add(foot)
    foot.position.set(front*.136,0,side*.064)
    const arm=part(bones.arm,foot),hand=part(bones.hand,foot)
    arm.matrixAutoUpdate=false
    return {foot,pad,arm,hand,wrist:bones.wrist}
  })
  const tail:Mesh[]=[]
  for(let i=0;i<6;i++){
    const g=new MeshData()
    const r=.061-.009*i
    sweep(g,[V(.012,0,0),V(-.024,0,0),V(-.087,0,0)],[r,r-.003,r-.009],11,caramel,11,0)
    bead(g,V(-.017,0,0),V(.022,r+.002,r+.002),spot,15)
    bead(g,V(-.04,0,0),V(.011,r-.002,r-.002),cream,15)
    const joint=part(g,tail.at(-1)??group)
    joint.position.x=i?-.078:-.176
    tail.push(joint)
  }
  function update(){
    group.visible=a.state!=='away'
    if(!group.visible)return
    group.position.copy(a.position)
    group.scale.setScalar(a.scale)
    group.quaternion.copy(a.rotation)
    const glass=a.state==='glass'
    const contact=glass?1:a.state==='launch'?MathUtils.smoothstep(a.age,.55,.65):
      a.state==='fall'||a.state==='back'?1-MathUtils.smoothstep(a.age,0,.12):0
    mat.uniforms.pane.value.set(a.position.x,a.position.y,a.position.z,contact)
    mat.uniforms.variant.value.set(...variants[(a.version-1)%variants.length] as [number,number,number])
    mat.uniforms.visor.value=a.mask?1:0
    const t=a.time,limp=a.state==='float'||a.state==='rest'||a.state==='fall'&&a.air===0
    const sleep=limp||a.sleeping
    const jump=a.state==='launch'||a.state==='back'||a.state==='fall'
    const s=a.stride
    body.scale.z=1+.038*sin(4*t)
    body.rotation.y=a.walking?.082*sin(s):0
    head.rotation.set(0,sleep?0:a.walking?.13*sin(s):.16*sin(t*2),sleep?-.12:.043*sin(t*3))
    eyesOpen.scale.y=sleep?.06:.12+.88*Math.min(1,Math.abs(sin(t*1.45))*18)
    goggles.visible=a.mask
    for(const {foot,pad,arm,hand,wrist} of feet){
      const {front,side}=pad
      if(glass){
        foot.position.y=0
        foot.rotation.set(0,0,0)
        hand.position.set(pad.x-foot.position.x,wrist.y+.055*pad.lift,pad.z-foot.position.z)
        hand.rotation.y=pad.twist
        // Bend the limb to meet the hand without stretching the toes.
        const p=hand.position
        arm.matrix.set(1,0,(p.x-wrist.x)/wrist.z,0,
                       0,1,(p.y-wrist.y)/wrist.z,0,
                       0,0,p.z/wrist.z,0,
                       0,0,0,1)
        continue
      }
      arm.matrix.identity()
      hand.position.copy(wrist)
      hand.rotation.y=0
      const phase=s+(front===side?0:PI)
      const lift=a.walking?Math.max(0,sin(phase)):0
      foot.position.y=.041*lift
      foot.rotation.y=side*(limp?-.75:jump?front*.42:a.walking?.37*cos(phase):.08*sin(t+front))
      foot.rotation.x=side*(limp?-.71:jump?-.24:.13*lift)
    }
    for(const [i,joint] of tail.entries()){
      joint.rotation.y=(a.sleeping?.43:.105)+.18*sin((a.walking?s:t*2)-i*.74)
      joint.rotation.z=limp?.063:jump?.13*sin(6*t+i*.45):0
    }
    silk.visible=a.state==='chute'
    if(silk.visible){
      // Keep the lines attached during deployment and collapse on touchdown.
      const inflation=MathUtils.smoothstep(a.age,.55,1)*(1-MathUtils.smoothstep(a.age,4.55,5))
      silk.scale.set(inflation,.05+.95*inflation,inflation)
      silk.rotation.z=-.18*sin(a.age*4)
    }
  }
  return {group,update}
}
