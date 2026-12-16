import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, type Material, type Vector3 } from 'three'
import { bead, enamel } from './crabModel.ts'
import { MeshData, sweep, V } from './mesh.ts'
import type { Uniforms } from './space.ts'
import { arch, porch, type Drain, type Neighbour } from './drain.ts'
import { boulder } from './terrain.ts'
import { box, colours, parts } from './drainData.ts'
import { leader } from './broadcast.ts'

const {sin,cos,PI}=Math,tau=2*PI
const ink=0x201a25,ivory=0xffedbd,gold=0xf9b139,skin=0x789444,olive=0x344728
const fur=0x86726c,pink=0xe68c7a,rust=0x9f4828,iron=0x49535c
const round=new SphereGeometry(1,10,7)
function ball(g:MeshData,p:Vector3,x:number,y:number,z:number,c:number,tilt=0){
  bead(g,p,V(x,y,z),c,15,tilt,round)
}
function line(g:MeshData,c:number,r:number,...points:Vector3[]){
  sweep(g,points,points.map(()=>r),6,c,15,0)
}
function loop(g:MeshData,p:Vector3,x:number,y:number,c:number,r:number,flat=false){
  const points=Array.from({length:33},(_,i)=>V(x*cos(i*PI/16),flat?0:y*sin(i*PI/16),flat?y*sin(i*PI/16):0).add(p))
  line(g,c,r,...points)
}
function block(g:MeshData,x:number,y:number,z:number,w:number,h:number,d:number,c:number){
  const geo=new BoxGeometry(w,h,d),first=g.xyz.length/3
  for(let i=0;i<24;i++)g.point(V(x,y,z).add(V(0,0,0).fromBufferAttribute(geo.attributes.position,i)),c,15)
  for(const n of geo.index!.array)g.indices.push(first+n)
  geo.dispose()
}
function part(parent:Group,g:MeshData,mat:Material){
  const mesh=new Mesh(g.build(),mat)
  parent.add(mesh)
  return mesh
}

// A domed carapace with a dark seam between the vertebral, costal and
// marginal scutes. The accent occupies the inner scales and cheek stripes.
function turtle(accent:number){
  const g=new MeshData()
  ball(g,V(0,.001,0),.36,.124,.29,0xe6bb69)
  bead(g,V(-.016,.067,0),V(.395,.239,.32),olive,15)
  loop(g,V(-.015,.033,0),.38,.316,ink,.024,true)
  loop(g,V(-.015,.024,0),.385,.317,0xf2c66d,.016,true)
  const shell=(x:number,z:number)=>V(x-.016,.071+.239*Math.sqrt(Math.max(.04,1-(x/.395)**2-(z/.32)**2)),z)
  for(const side of [-1,0,1]){
    const count=side?4:5
    for(let j=0;j<count;j++){
      const x=(j-(count-1)/2)*.14,z=side*.155*(1-.9*Math.abs(x))
      const cap=shell(x,z)
      cap.y+=.009
      const center=g.point(cap,side?0x7a903f:accent,15)
      const edge:Vector3[]=[]
      for(let k=0;k<=6;k++){
        const a=(k+.5)*tau/6
        const v=shell(x+.077*cos(a),z+(.091-.092*Math.abs(x))*sin(a))
        edge.push(v)
        const id=g.point(v,side?0x556631:0x775739,15)
        if(k)g.indices.push(center,id-1,id)
      }
      line(g,0x293324,.006,...edge)
      line(g,side?accent:0xf7dc8c,.005,...edge.slice(1,5).map(p=>p.clone().lerp(cap,.41).add(V(0,.008,0))))
    }
  }
  for(let j=0;j<24;j++){
    const a=tau*j/24
    ball(g,V(-.014+.375*cos(a),.063,.303*sin(a)),.04,.032,.036,j%3?0x8b9e51:accent)
  }
  sweep(g,[V(-.26,-.032,0),V(-.409,-.06,0),V(-.5,-.047,.04)],[.063,.039,.003],8,skin,15,0)
  return g
}
function turtleHead(col:number,asleep=false){
  const g=new MeshData()
  ball(g,V(.05,.005,0),.16,.085,.092,skin,.18)
  bead(g,V(.176,.067,0),V(.173,.149,.152),0x8aab51,15)
  ball(g,V(.21,.001,0),.141,.071,.128,0xffda83)
  for(const s of [-1,1]){
    line(g,col,.016,V(.048,.045,.085*s),V(.12,.08,.139*s),V(.18,.062,.15*s))
    line(g,ivory,.009,V(.054,.014,.088*s),V(.16,.029,.147*s),V(.27,.022,.118*s))
    ball(g,V(.237,.12,.111*s),.069,.077,.05,0xd4c971)
    if(asleep)line(g,ink,.009,V(.19,.122,.146*s),V(.237,.106,.163*s),V(.288,.122,.149*s))
    else{
      ball(g,V(.252,.122,.131*s),.051,.063,.04,ink)
      ball(g,V(.273,.148,.159*s),.015,.016,.01,0xfffbe9)
    }
    ball(g,V(.331,.081,.044*s),.012,.011,.009,ink)
    line(g,0x45341d,.006,V(.346,.033,0),V(.33,.029,.067*s),V(.287,.046,.109*s))
  }
  return g
}
function mouse(){
  const g=new MeshData()
  bead(g,V(-.085,.083,0),V(.406,.244,.229),fur,15,-.12)
  ball(g,V(-.067,.018,0),.365,.148,.213,0xc5ac96)
  for(let i=0;i<27;i++){
    const x=-.37+(i%9)*.062,y=.23+.06*sin(i*.35),z=(Math.floor(i/9)-1)*.11
    line(g,i%3?0x72605a:0xab9485,.009,V(x,y,z),V(x-.047,y+.026,z))
  }
  return g
}
function mouseHead(asleep=false){
  const g=new MeshData()
  bead(g,V(.093,0,0),V(.217,.206,.207),fur,15)
  ball(g,V(.236,-.056,0),.19,.121,.139,0xd2b59d,-.2)
  ball(g,V(.416,-.074,0),.049,.034,.05,pink)
  for(const s of [-1,1]){
    ball(g,V(-.005,.13,.154*s),.13,.149,.066,0x604951,.22)
    ball(g,V(.006,.135,.19*s),.106,.121,.047,pink)
    if(asleep)line(g,ink,.008,V(.163,.04,.173*s),V(.197,.027,.176*s),V(.233,.04,.174*s))
    else{
      ball(g,V(.197,.04,.153*s),.032,.035,.034,ink)
      ball(g,V(.209,.049,.179*s),.009,.01,.009,ivory)
    }
    ball(g,V(.177,.095,.164*s),.082,.021,.027,0xddd4bd,-.12)
    loop(g,V(.202,.029,.198*s),.079,.069,0xd39b46,.008)
    line(g,0xbc8c47,.006,V(.207,.087,.169*s),V(.023,.037,.198*s))
    for(let j=0;j<3;j++)line(g,ivory,.003,V(.325,-.059,.093*s),V(.328-j*.063,-.046-j*.035,(.33+j*.04)*s))
  }
  return g
}
function woodenLeg(){
  const g=new MeshData()
  line(g,0x985120,.039,V(0,0,0),V(-.05,-.124,.075))
  ball(g,V(-.05,-.119,.075),.056,.026,.044,0x633726)
  ball(g,V(-.01,-.034,.022),.051,.021,.053,gold)
  return g
}
function animal(d:Drain,a:Neighbour,parent:Group,mat:Material){
  const m=a===d.mouse,col=colours[a.index],root=new Group(),pivot=new Group()
  parent.add(root);root.add(pivot)
  root.name=a.name
  part(pivot,m?mouse():turtle(col),mat)
  const head=part(pivot,m?mouseHead():turtleHead(col),mat)
  const awake=head.geometry,asleep=(m?mouseHead(true):turtleHead(col,true)).build()
  head.position.set(m?.19:.258,m?.09:.027,0)
  const legs:{limb:Mesh,s:number,front:number,peg:boolean}[]=[]
  for(const s of [-1,1])for(const front of [-1,1]){
    const peg=m && front<0 && s>0,g=peg?woodenLeg():new MeshData()
    if(!peg){
      ball(g,V(.018,-.05,.052*s),m?.062:.081,.065,.083,m?fur:skin,-.25)
      ball(g,V(.067,-.1,.103*s),.088,.031,.059,m?pink:skin)
      for(let k=-1;k<=1;k++)line(g,ivory,.007,V(.11,-.09,(.1+.023*k)*s),V(.155,-.116,(.103+.031*k)*s))
    }
    const limb=part(pivot,g,mat)
    limb.position.set(front*(m?.217:.219),-.019,s*(m?.126:.172))
    legs.push({limb,s,front,peg})
  }
  const tail=new MeshData()
  if(m)sweep(tail,[V(0,0,0),V(-.24,-.128,0),V(-.46,-.14,.156),V(-.69,-.11,.17),V(-.84,-.086,.07)],[.036,.031,.019,.012,.004],7,pink,15,0)
  const swish=m?part(pivot,tail,mat):undefined
  swish?.position.set(-.36,.031,0)
  return ()=>{
    const t=d.time,stride=a.stride*(m?15:11),move=Math.min(1,a.speed*1.8),limp=m && !!d.peg
    root.position.copy(a.position)
    root.quaternion.copy(a.facing)
    const roll=a.roll
    pivot.rotation.x=roll+move*sin(stride)*(limp?.19:.066)
    pivot.rotation.z=(m?-.074:0)+.03*move*cos(stride)+.013*sin(t*2)
    pivot.position.y=.006*sin(t*3)+move*(limp?.047:.014)*Math.abs(cos(stride))+.15*(1-cos(roll))*.5
    pivot.rotation.y=m && d.radio.holding && a.position.y>.35?.21*sin(t*5):0
    if(swish)swish.rotation.y=.16*sin(t*4)
    head.rotation.z=.034*sin(t*3.7)+(m?-.11:.055)-(a.gesture?.25*Math.abs(sin(t*7)):0)
    head.rotation.y=.22*sin(t*1.5+a.index)
    const sleeping=a.inside>.7 && !d.radio.holding
    head.geometry=sleeping?asleep:awake
    if(sleeping){head.rotation.y=0;head.rotation.z=-.16}
    head.position.x=(m?.19:.25)+(sleeping?-.12:.018*sin(t*2)+.016*move*sin(stride))
    for(const {limb,front,s,peg} of legs){
      limb.visible=!peg || !d.peg
      const phase=stride+(front===s?0:PI)
      limb.rotation.z=.46*cos(phase)*move+(a.gesture && front>0?.62:0)
      limb.rotation.y=s*(a.swimming?.94*sin(phase):.22*cos(phase))*move
      limb.position.y=-.019+.055*Math.max(0,sin(phase))*move
      if(a.beat==='back')limb.rotation.z+=.77*sin(t*8+s*front)
    }
  }
}
function carton(){
  const g=new MeshData()
  block(g,0,.92,-.54,1.65,1.97,1.08,0xce6a32)
  block(g,0,.91,.023,1.54,1.87,.065,0xeab349)
  block(g,0,1.91,-.45,1.7,.1,1.2,0x9b4d24)
  block(g,.12,2.02,-.78,1.33,.19,.074,0xf5cc7a)
  ball(g,V(0,.19,.056),.499,.51,.052,0x693c20)
  ball(g,V(.02,.168,.079),.445,.473,.045,0x221924)
  for(let i=0;i<12;i++)loop(g,V((i%6-2.5)*.248,.81+.19*Math.floor(i/6),.095),.085,.079,i%2?ivory:0x9b5229,.024)
  return g
}
function brand(group:Group){
  if(typeof document==='undefined')return
  const canvas=document.createElement('canvas')
  canvas.width=384;canvas.height=160
  const c=canvas.getContext('2d')!
  c.fillStyle='#972d27';c.fillRect(0,0,384,160)
  c.fillStyle='#fff3b4';c.textAlign='center';c.font='italic 900 82px Georgia'
  c.fillText('OATIES',192,96,360)
  c.font='bold 28px sans-serif';c.fillText('•  WHOLE GRAIN  •',192,138)
  const tex=new CanvasTexture(canvas);tex.colorSpace=SRGBColorSpace
  const label=new Mesh(new PlaneGeometry(1.47,.66),new MeshBasicMaterial({map:tex}))
  label.position.set(0,1.437,.076)
  group.add(label)
}
function drain(){
  const g=new MeshData()
  block(g,0,-.12,-.17,2.61,.22,2.26,0x45494b)
  block(g,0,.11,-.33,2.06,.28,.99,0x635647)
  for(let j=-3;j<=3;j++){
    block(g,.365*j,-.086,.966,.355,.174,.063,[0x65544b,0x544844,0x77685a][(j+3)%3])
    ball(g,V(.36*j,-.044,1.003),.026,.026,.016,rust)
  }
  ball(g,V(0,.39,-.94),1.39,1.11,.53,0x22252c)
  for(let j=0;j<5;j++)loop(g,V(0,.36,-1.24+j*.238),1.34,1.13,j===4?0x715345:iron,.16)
  ball(g,V(0,.3,-.71),1.24,1.08,.062,0x111521)
  loop(g,V(0,.36,-.12),1.17,.98,0x90968b,.055)
  for(let j=-4;j<=4;j++){
    const x=j*.245,y=.36+Math.sqrt(1-x*x)*.99
    line(g,j%2?rust:iron,.056,V(x,y,-.04),V(x,.74-.035*(j%3),-.04))
  }
  for(let j=0;j<12;j++){
    const a=j*PI/6
    ball(g,V(1.33*cos(a),.36+1.12*sin(a),-.073),.067,.067,.09,0xb58657)
  }
  for(const s of [-1,1]){
    for(let i=0;i<12;i++){
      const a=.41+i*.089
      ball(g,V(s*1.42*cos(a),.4+1.12*sin(a),-.12),.11,.082+.04*sin(i),.134,i%3?0x50762b:0x81a338)
    }
    for(let j=0;j<7;j++){
      const p=V(s*1.38,.76-.127*j,.062)
      line(g,0x4a6221,.018,p,p.clone().add(V(0,-.13,0)))
      ball(g,p.add(V(.09*(j%2?1:-1),0,0)),.114,.06,.031,j%2?0x8fad36:0x619333,(j%2?.7:-.7))
    }
  }
  return g
}
function receiver(){
  const g=new MeshData()
  block(g,0,.48,0,.84,.97,.42,ink)
  block(g,0,.47,.11,.77,.91,.36,0xb5652e)
  block(g,0,.7,.303,.58,.202,.06,0xcbe0a4)
  for(let i=-3;i<=3;i++)block(g,i*.073,.716,.34,.012,i%2?.04:.082,.013,ink)
  block(g,.048,.69,.35,.025,.16,.02,0xec3213)
  for(let j=0;j<5;j++)block(g,-.067,.178+.078*j,.296,.53,.034,.04,ink)
  line(g,iron,.032,V(-.25,.94,0),V(-.32,1.5,0),V(-.56,1.72,0))
  line(g,ivory,.016,V(-.56,1.72,0),V(-.59,2,0))
  ball(g,V(.21,1,0),.1,.09,.09,ink)
  return g
}
function scrap(i:number){
  const g=new MeshData()
  if(i%3===0)loop(g,V(0,0,0),.115,.11,i?iron:gold,.038)
  else if(i%3===1){
    line(g,i===1?0x969492:0xed673a,.03,V(-.15,.045,0),V(-.09,.06,0),V(.143,-.036,0))
    if(i===1)ball(g,V(-.119,.039,0),.046,.07,.061,iron)
  }else{
    line(g,i===2?0xd57730:0xa4b29d,.015,...Array.from({length:36},(_,k)=>V(k*.009-.15,.071*sin(k*.75),.071*cos(k*.75))))
  }
  return g
}
function crown(col:number){
  const g=new MeshData()
  loop(g,V(0,0,0),.154,.151,gold,.035,true)
  for(let j=0;j<7;j++){
    const a=j*tau/7,p=V(.191*cos(a),.183,.191*sin(a))
    sweep(g,[V(.124*cos(a),0,.124*sin(a)),p],[.069,.012],7,0xffd05b,14,0)
    ball(g,p,.026,.029,.026,col)
  }
  return g
}
export function drainModel(d:Drain,u:Uniforms,stone?:Material){
  const group=new Group(),mat=enamel(u),props=new Group(),r=d.radio
  const actors=d.crew.map(a=>animal(d,a,group,mat))
  const home=new Group()
  home.position.copy(porch(d.paths));home.position.z-=.28
  brand(home);part(home,carton(),mat);props.add(home)
  const bridge=new MeshData(),end=porch(d.paths),start=d.paths.point(box)
  for(let i=-1;i<=1;i++)line(bridge,0x745039,.134,start.clone().add(V(i*.222,-.119,0)),end.clone().add(V(i*.222,-.119,0)))
  for(let i=0;i<=8;i++){
    const p=start.clone().lerp(end,i/8)
    line(bridge,i%2?0x926244:0x86573f,.047,p.clone().add(V(-.39,.012,0)),p.clone().add(V(.39,.012,0)))
  }
  part(props,bridge,mat)
  const outlet=arch(d.paths)
  part(props,drain(),mat).position.copy(outlet)
  const rocks=new MeshData()
  boulder(rocks,{center:end.clone().add(V(0,-.48,-.49)),radii:V(1.27,.5,1.1),moss:.45,seed:341})
  boulder(rocks,{center:outlet.clone().add(V(0,-.93,-.14)),radii:V(1.8,.82,1.37),moss:.54,seed:344})
  boulder(rocks,{center:outlet.clone().add(V(.39,-2.76,-.68)),radii:V(1.21,1.78,1.13),moss:.38,seed:347})
  part(props,rocks,stone??mat)
  const pager=part(props,receiver(),mat)
  pager.position.copy(r.antenna).z-=.42
  pager.rotation.z=-.09
  const peg=part(group,woodenLeg(),mat)
  const scraps=parts.map((p,i)=>{
    const a=part(group,scrap(i),mat)
    a.position.copy(d.paths.point(p)).add(V(.16,.079,.06))
    return a
  })
  const pads=r.pads.map((p,i)=>{
    const g=new MeshData()
    for(let j=-1;j<=1;j++){
      const x=.73-.055*Math.abs(j)
      line(g,j===0?0xdbae5f:0xb27c45,.156,V(-x,0,j*.276),V(x,0,j*.276))
      for(const s of [-1,1])ball(g,V(x*s,0,j*.276),.022,.155,.155,0xe3bf7d)
    }
    for(const x of [-.43,.43])line(g,0x614836,.033,V(x,.086,-.4),V(x,.152,0),V(x,.086,.4))
    const pad=part(group,g,mat)
    pad.position.copy(p);pad.position.y-=.115
    return pad
  })
  const lamps=[] as Mesh[]
  const orange=new MeshBasicMaterial({color:0xff8232}),blue=new MeshBasicMaterial({color:0x78eeff})
  const lamp=(p:Vector3)=>{
    const m=new Mesh(round,orange)
    m.position.copy(p);m.scale.setScalar(.116);lamps.push(m);group.add(m)
    return m
  }
  const calls:Mesh[]=[]
  for(const {position:p} of r.speakers){
    const g=new MeshData()
    block(g,0,-.59,0,.089,1.16,.106,rust)
    ball(g,V(0,0,0),.34,.34,.3,iron)
    ball(g,V(0,0,.22),.269,.262,.103,ink)
    loop(g,V(0,0,.269),.29,.281,0xc9b384,.033)
    for(let i=-2;i<=2;i++)block(g,0,i*.073,.341,.44,.019,.014,0x8c867c)
    part(props,g,mat).position.copy(p)
    const ring=new MeshData()
    loop(ring,V(0,0,0),.3,.3,ivory,.014)
    const wave=part(group,ring,orange)
    wave.position.copy(p).z+=.35
    calls.push(wave)
    lamp(p.clone().add(V(0,.367,0)))
  }
  const switches:Mesh[]=[]
  for(const kind of ['lava','ice'] as const){
    const g=new MeshData(),tint=kind==='ice'?0x2593cf:0xed5125
    block(g,0,.11,0,.72,.256,.59,iron)
    const cap=new MeshData()
    ball(cap,V(0,0,0),.271,.126,.22,tint)
    loop(g,V(0,.23,0),.289,.235,ivory,.028,true)
    const p=r.alarms[kind].clone().add(V(.24,0,-.21))
    part(props,g,mat).position.copy(p)
    const button=part(group,cap,mat)
    button.position.copy(p).y+=.254
    switches.push(button)
    lamp(p.add(V(0,.34,0)))
  }
  const led=lamp(r.antenna.clone().add(V(-.29,.94,-.19)))
  const crowns=[part(group,crown(0xff7644),mat),part(group,crown(0x67edff),mat)]
  let revision=-1,refresh=0,holders:ReturnType<Drain['cast']>=[]
  const update=()=>{
    actors.forEach(animate=>animate())
    peg.visible=!!d.peg
    if(d.peg){peg.position.copy(d.paths.point(d.peg)).add(V(0,.07,.22));peg.rotation.z=1.57}
    scraps.forEach((m,i)=>{
      m.visible=i===d.part
      if(!m.visible)return
      if(d.cargo)m.position.set(.415,.038,0).applyQuaternion(d.ditto.facing).add(d.ditto.position)
      else m.position.copy(d.paths.point(parts[i])).add(V(.16,.079,.06))
    })
    pads.forEach((m,i)=>{m.position.y=-.036+.029*sin(d.time*2+i);m.rotation.z=.038*sin(d.time+i)})
    for(const [i,wave] of calls.entries()){
      const phase=(r.age-i*.34)%1.6
      wave.visible=r.stage==='race' && phase>0 && phase<.65
      wave.material=r.pending==='ice'?blue:orange
      wave.scale.setScalar(1+phase*1.65)
    }
    for(const [i,button] of switches.entries()){
      const down=r.stage==='race' && r.pending===(i?'ice':'lava') && r.age<.68
      button.scale.y=down?.35:1
    }
    for(const [i,m] of lamps.entries()){
      const on=m===led?(d.ditto.beat==='static'||r.stage==='call'||r.stage==='listen'):
        r.stage==='race' && (i<3 || i===(r.pending==='lava'?3:4))
      m.visible=on
      m.material=r.pending==='ice'?blue:orange
      m.scale.setScalar((m===led?.062:.124)*(1+.29*sin(d.time*7+i)))
    }
    const serial=r.rounds[0]+r.rounds[1]
    if(serial!==revision || (serial && d.time>=refresh)){
      refresh=d.time+.5
      revision=serial
      const all=d.cast()
      holders=(['lava','ice'] as const).map(kind=>{
        const id=leader(r.scores,kind)
        return all.find(a=>a.id===id)!
      })
    }
    crowns.forEach((m,i)=>{
      const a=holders[i]
      m.visible=!!a
      if(!a)return
      m.position.copy(a.position).y+=a.height+.015*sin(d.time*4)+((i && holders[0]===a)?.19:0)
      m.scale.setScalar(Math.min(1.2,a.height*2.8))
      m.rotation.y=d.time*.42
      m.rotation.z=i?.16:-.14
    })
  }
  return {group,props,update}
}
