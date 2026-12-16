import { CatmullRomCurve3, BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, type Material, type Vector3 } from 'three'
import { bead, enamel } from './crabModel.ts'
import { MeshData, sweep, V } from './mesh.ts'
import type { Uniforms } from './space.ts'
import { arch, porch, type Drain, type Neighbour } from './drain.ts'
import { boulder, timber } from './terrain.ts'
import { keepsake, rubber, salvage, card } from './keepsakes.ts'
import { randomSource } from './habitat.ts'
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
  // Only the upper half domes. The plastron has a broad flat underside,
  // a small bevel at the rim and clearance above the planted feet.
  const rings=[[.018,-.055,.01],[.278,-.055,.222],[.341,-.041,.272],[.38,.026,.302],
    [.395,.067,.32],...[.25,.54,.84,1.14,1.38,1.57].map(a=>[.395*cos(a),.067+.239*sin(a),.32*cos(a)])]
  for(const [i,[rx,y,rz]] of rings.entries())for(let j=0;j<=32;j++){
    const t=j*tau/32
    const k=g.point(V(-.016+rx*cos(t),y,rz*sin(t)),i<3?0xe1af5c:i===3?0xffda86:olive,15)
    if(i && j)g.quad(k-34,k-1,k,k-33)
  }
  for(let j=-2;j<=2;j++){
    const x=j*.106,z=.27*Math.sqrt(1-(x/.35)**2)
    line(g,0x916135,.005,V(x,-.042,-z),V(x,-.056,0),V(x,-.042,z))
  }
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
    pivot.position.y=.004*sin(t*3)+move*(limp?.047:.007)*Math.abs(cos(stride))+.15*(1-cos(roll))*.5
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
// A half crushed sleeve with one end torn open. All the printing is
// on the sloping broad side, like a carton caught between roots.
function carton(){
  const g=new MeshData()
  const paper=(a:Vector3,b:Vector3,c:Vector3,d:Vector3,color:number)=>{
    const j=g.point(a,color,card)
    for(const p of [b,c,d])g.point(p,color,card)
    g.quad(j,j+1,j+2,j+3)
  }
  const lt=V(-.64,.79,.02),rt=V(1.4,.89,-.07),lb=V(-.78,-.12,.04),rb=V(1.46,-.09,-.05)
  const back=V(.06,-.13,-1.02),fold=(p:Vector3)=>p.clone().add(back)
  paper(lt,fold(lt),fold(rt),rt,0xba833e)
  paper(fold(lt),fold(rt),fold(rb),fold(lb),0x6b4425)
  paper(rt,rb,fold(rb),fold(rt),0xab642b)
  paper(lb,rb,fold(rb),fold(lb),0x6d4824)
  paper(lt,lb,fold(lb),fold(lt),0x835329)
  const edge=[lb,V(-.43,-.08,.01),V(-.46,.13,.07),V(-.34,.19,.04),
    V(-.35,.33,-.02),V(-.17,.5,.09),V(.01,.45,.02),V(.09,.49,.08),V(.35,.32,.01),
    V(.36,.19,.08),V(.51,.14,.04),V(.46,-.08,.01),rb]
  for(let i=1;i<edge.length;i++){
    const a=edge[i-1],b=edge[i],top=(p:Vector3)=>lt.clone().lerp(rt,(p.x+.78)/2.24)
    paper(a,b,top(b),top(a),i%3===0?0xb86c2d:0xca8739)
    line(g,0xe2c687,.019,a,b)
  }
  paper(lt,fold(lt),V(-1.22,.34,-.78),V(-1.02,.53,.14),0xb28550)
  paper(lt,V(-.93,.77,.34),V(-.85,.23,.27),lb,0x936036)
  paper(rt,fold(rt),V(1.55,.83,-.72),V(1.59,.68,-.22),0x98603d)
  line(g,0xd8b372,.021,lt,rt)
  for(let j=0;j<4;j++)loop(g,V(.64+.195*j,.146,-.018),.082,.071,j%2?0xeac374:0x7a3f28,.025)
  for(let j=0;j<5;j++)line(g,0x613219,.009,V(-.67+j*.038,.59,.052),V(-.64+j*.038,.36,.062))
  return g
}
function brand(group:Group){
  if(typeof document==='undefined')return
  const canvas=document.createElement('canvas')
  canvas.width=384;canvas.height=160
  const c=canvas.getContext('2d')!
  c.fillStyle='#853327';c.fillRect(0,0,384,160)
  c.fillStyle='#e3b96e';c.textAlign='center';c.font='italic 900 83px Georgia'
  c.fillText('OATIES',192,96,356)
  c.font='bold 26px sans-serif';c.fillText('•  WHOLE GRAIN  •',192,138)
  const random=randomSource(423)
  for(let i=0;i<5400;i++){
    const x=random()*384,y=random()*160
    c.fillStyle=i%3?'#794d2a55':'#ead2927a'
    c.fillRect(x,y,random()*5,random()*3)
  }
  for(let j=0;j<270;j++)c.clearRect(random()*384,random()*160,random()*19,random()*4)
  for(let i=0;i<384;i++){
    c.clearRect(i,0,1,random()*9+21*(1+sin(i*.046))**2*.33)
    c.clearRect(i,160-random()*10-29*Math.max(0,cos(i*.05)),1,80)
  }
  const tex=new CanvasTexture(canvas);tex.colorSpace=SRGBColorSpace
  const label=new Mesh(new PlaneGeometry(1.1,.45),new MeshBasicMaterial({map:tex,alphaTest:.45,color:0xc5b69c}))
  label.position.set(.77,.585,.012)
  label.rotation.set(0,.045,.05)
  group.add(label)
}

// Rolled iron sheet around a curved outfall. Missing quads leave actual
// jagged openings with a second, much darker inner wall visible through them.
function drain(){
  const g=new MeshData(),path=new CatmullRomCurve3([
    V(0,.37,.05),V(.03,.38,-1.5),V(1,.31,-2.97),V(3.58,.03,-3.45),
    V(5.63,-1.2,-3.74),V(6.73,-4.76,-3.9),V(8.62,-6.1,-3.7),V(12.2,-6.3,-3.72)])
  const n=64,m=48,frames=path.computeFrenetFrames(n,false),random=randomSource(292)
  const ring=(i:number,j:number,r:number)=>{
    const a=tau*j/m
    return path.getPointAt(i/n).addScaledVector(frames.normals[i],r*cos(a)).addScaledVector(frames.binormals[i],r*sin(a))
  }
  const holes=[[12,10,3,4],[20,36,4,3],[25,13,2,4],[33,9,3,4],[44,37,3,5],[37,17,2,3],[16,7,2,2]]
  for(const inner of [false,true]){
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const edge=holes.reduce((v,[x,y,a,b])=>Math.min(v,((i-x)/a)**2+((j-y)/b)**2),10)
      const p=ring(i,j,(inner?1.145:1.205)+.018*cos(j*PI/3))
      const id=g.point(p,inner?0x271c20:edge<1.8?0x8c3b1c:0x546062,inner?rubber:salvage)
      if(i && j && edge>.7+random()*.7)g.quad(id-m-2,id-m-1,id,id-1)
    }
  }
  for(const i of [0,2,10,27,29,40,51,59]){
    line(g,i%2?0x8b4f2c:0x536361,i?.091:.148,...Array.from({length:m+1},(_,j)=>ring(i,j,1.22)))
    if(i<2 || i===27 || i===51)for(let j=0;j<m;j+=4)ball(g,ring(i,j,1.35),.078,.08,.083,0x8c5830)
  }
  // Silt inside the broken grille forms two sleeping shelves.
  ball(g,V(0,-.18,.12),1.28,.19,1.08,0x44372b)
  ball(g,V(0,.03,-.38),1.04,.218,.66,0x504831)
  for(let j=-3;j<=3;j++){
    const x=j*.293,y=.37+Math.sqrt(1.36-x*x)
    line(g,0x5a4031,.046,V(x,y,.08),V(x-.04,.96+.17*sin(j),.14),V(x+.12*sin(j),.84+.21*sin(j),.165))
  }
  for(let i=0;i<37;i++){
    const x=random()*2.23-1.12
    ball(g,V(x,-.05,.94-x*x*.32),.05+random()*.119,.065,.091,i%2?0x53622e:0x786043)
  }
  return g
}
function receiver(){
  const g=new MeshData()
  block(g,0,.48,0,.84,.97,.42,0x313634)
  block(g,0,.47,.11,.77,.91,.36,0xc97b38)
  block(g,0,.7,.303,.58,.202,.06,0xabc1a2)
  for(let i=-3;i<=3;i++)block(g,i*.073,.716,.34,.012,i%2?.04:.082,.013,ink)
  block(g,.048,.69,.35,.025,.16,.02,0xcc3716)
  line(g,0x283431,.009,V(-.21,.8,.339),V(-.14,.71,.34),V(-.17,.67,.34),V(-.1,.61,.34))
  for(let j=0;j<6;j++)block(g,-.078,.14+.071*j,.296,.46,.036,.04,0x1b1e20)
  for(const s of [-1,1]){
    ball(g,V(.252,.327+s*.113,.316),.09,.09,.08,0x34322a)
    loop(g,V(.252,.327+s*.113,.356),.074,.074,0xb5a378,.014)
    for(const t of [-1,1])ball(g,V(.336*s,.47+.393*t,.296),.021,.022,.02,iron)
  }
  line(g,iron,.032,V(-.25,.94,0),V(-.32,1.5,0),V(-.56,1.72,0))
  line(g,0xaaa995,.016,V(-.56,1.72,0),V(-.59,1.97,0))
  for(let j=0;j<4;j++)loop(g,V(-.295,1.34+j*.038,0),.056,.049,ink,.022,true)
  ball(g,V(.21,1,0),.1,.09,.09,ink)
  return g
}
function tire(){
  const g=new MeshData()
  loop(g,V(0,0,0),.641,.641,0x393838,.201,true)
  for(let i=0;i<36;i++){
    const a=tau*i/36
    const p=(r:number,y:number,turn:number)=>V(r*cos(a+turn),y,r*sin(a+turn))
    for(const side of [-1,1]){
      line(g,0x1f2225,.036,p(.821,0,0),p(.797,side*.1,.052),p(.75,side*.147,.066))
    }
    if(i<20 && i%2)line(g,0xa59978,.019,p(.594,.199,0),p(.626,.202,.035))
  }
  for(const r of [.47,.658,.687])loop(g,V(0,r<.5?.106:.196,0),r,r,0x171b1c,.016,true)
  // A piece of driftwood caught in the rim gives tiny feet a dry landing.
  line(g,0x775338,.098,V(-.53,.053,.058),V(.026,.091,0),V(.593,.08,-.13))
  return g
}
function cooler(){
  const g=new MeshData()
  block(g,0,-.07,0,1.49,.44,.92,0x498d8b)
  block(g,.016,.129,.022,1.53,.109,.97,0xe7dcc0)
  block(g,.19,.053,.512,.282,.163,.059,0x444a4a)
  for(const x of [-.71,.71])line(g,iron,.04,V(x,.16,-.39),V(x+.128,.224,0),V(x,.18,.47))
  for(let i=0;i<3;i++)block(g,-.48+.11*i,.19,.16,.056,.017,.304,0xbb5d37)
  return g
}
function horn(){
  const g=new MeshData()
  const rings=[[.118,-.394],[.145,-.22],[.176,-.066],[.274,.125],[.413,.256],[.394,.277],[.216,.104],[.104,-.038]]
  for(const [i,[r,z]] of rings.entries())for(let j=0;j<=32;j++){
    const a=tau*j/32
    const k=g.point(V(r*cos(a),r*sin(a),z),i>5?0x28272a:i===5?0x893e27:0xb2ad87,salvage)
    if(i && j)g.quad(k-34,k-33,k,k-1)
  }
  loop(g,V(0,0,.274),.41,.411,0x73391d,.027)
  ball(g,V(0,0,.064),.089,.09,.129,0x77604c)
  line(g,iron,.034,V(-.17,0,-.11),V(-.185,.32,-.13),V(.16,.32,-.13),V(.17,0,-.11))
  for(const s of [-1,1])ball(g,V(.181*s,0,-.11),.06,.06,.06,0xaa6119)
  return g
}
function housing(){
  const g=new MeshData()
  block(g,0,.086,0,.86,.248,.645,0x706b51)
  block(g,0,.198,0,.786,.091,.579,0xa78245)
  loop(g,V(0,.243,0),.294,.231,0x3a3932,.041,true)
  for(const side of [-1,1]){
    for(const z of [-.22,.22])ball(g,V(.33*side,.247,z),.037,.022,.037,iron)
    line(g,rust,.033,V(side*.318,.24,-.172),V(.33*side,.36,-.133),V(.34*side,.35,.13),V(.318*side,.2,.157))
  }
  for(let i=-3;i<=3;i++)line(g,ink,.024,V(i*.101-.04,.018,.324),V(i*.101+.04,.134,.324))
  line(g,ink,.034,V(.417,.078,-.075),V(.63,.084,-.156),V(.813,-.053,-.098),V(.846,-.41,.124))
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
  const aged=keepsake(u)
  const old=(parent:Group,g:MeshData,kind=salvage)=>{
    for(let j=0;j<g.info.length;j+=4)if(g.info[j]===15)g.info[j]=kind
    return part(parent,g,aged)
  }
  const home=new Group(),end=porch(d.paths),start=d.paths.point(box)
  home.position.copy(end);home.position.z-=.24
  home.rotation.set(-.17,-.28,-.18)
  brand(home);old(home,carton(),card);props.add(home)
  const roots=new MeshData(),rocks=new MeshData()
  const p=start.clone().lerp(end,.44)
  timber(roots,{points:[start.clone().add(V(0,-.2,0)),p.add(V(.08,-.18,0)),end.clone().add(V(0,-.23,0)),end.clone().add(V(-.47,-.22,-1.28))],
    radii:[.226,.196,.287,.16],seed:702})
  timber(roots,{points:[p,p.clone().add(V(-.4,.06,-.4)),p.clone().add(V(-.53,.51,-.8))],radii:[.13,.088,.013],seed:413})
  boulder(rocks,{center:end.clone().add(V(.16,-.6,-.29)),radii:V(1.63,.62,1.19),moss:.62,seed:341})
  boulder(rocks,{center:end.clone().add(V(1.36,-.16,.28)),radii:V(.66,.58,.82),moss:.63,seed:340})
  const outlet=arch(d.paths)
  old(props,drain()).position.copy(outlet)
  boulder(rocks,{center:outlet.clone().add(V(0,-1.16,-.26)),radii:V(1.69,.85,1.35),moss:.63,seed:344})
  boulder(rocks,{center:outlet.clone().add(V(.42,-2.92,-.68)),radii:V(1.43,1.76,1.19),moss:.43,seed:347})
  const pager=old(props,receiver())
  pager.position.copy(r.antenna).z-=.42
  pager.rotation.set(-.09,.075,-.16)
  const peg=part(group,woodenLeg(),mat)
  const scraps=parts.map((p,i)=>{
    const a=old(group,scrap(i))
    a.position.copy(d.paths.point(p)).add(V(.16,.079,.06))
    return a
  })
  const pads=r.landings.map(({pad,bank,wood},i)=>{
    const g=new MeshData()
    if(wood)timber(roots,wood)
    const foot=bank.clone().add(V(0,-.097,0)),tip=pad.clone().add(V(0,-.102,0))
    timber(roots,{points:[foot,foot.clone().lerp(tip,.58),tip],radii:[.097,.112,.095],seed:317+i})
    let piece:Mesh
    if(i===1)piece=old(group,tire(),rubber)
    else if(i===4)piece=old(group,cooler())
    else{
      const length=[1.49,0,.88,1.22,0,1.06][i],radius=.162+.012*i
      timber(g,{points:[V(-length,-.02,-.128),V(-length*.56,.02,-.047),V(0,0,0),V(.48,.008,.082),V(length,.041,.048)],
        radii:[radius*.89,radius*1.08,radius,radius*.78,radius*.67],seed:512+i})
      timber(g,{points:[V(-.31,.04,0),V(-.48,.13,-.19),V(-.62,.24,-.31)],radii:[.119,.075,.038],seed:827+i})
      if(i%2===0)timber(g,{points:[V(-.51,.012,.23),V(.23,-.01,.31),V(length*.77,.04,.34)],radii:[.104,.157,.118],seed:428+i})
      piece=part(group,g,stone??mat)
    }
    piece.position.copy(pad)
    piece.rotation.y=[.36,-.28,.14,-.68,.57,-.27][i]
    return piece
  })
  part(props,roots,stone??mat)
  const lamps=[] as Mesh[]
  const orange=new MeshBasicMaterial({color:0xff8232}),blue=new MeshBasicMaterial({color:0x78eeff})
  const lamp=(p:Vector3)=>{
    const m=new Mesh(round,orange)
    m.position.copy(p);m.scale.setScalar(.116);lamps.push(m);group.add(m)
    return m
  }
  const calls:Mesh[]=[]
  for(const [i,{position:p}] of r.speakers.entries()){
    const hanger=new MeshData(),height=[1.52,2.38,1.84][i]
    const top=V(0,height,0)
    line(hanger,ink,.028,top,V(-.062,.71*height,-.02),V(.05,.53,-.12),V(0,.3,-.12))
    line(hanger,0x854223,.017,top,V(.191,.6*height,-.08),V(.14,.35,-.16),V(.38,.17,-.26),V(.37,-.19,-.26))
    loop(hanger,V(0,.33,-.12),.06,.083,iron,.025)
    old(props,hanger).position.copy(p)
    const pa=old(props,horn())
    pa.position.copy(p)
    pa.rotation.set(.35,i===1?-.51:.48,i===1?-.19:.14)
    const ring=new MeshData()
    loop(ring,V(0,0,0),.3,.3,ivory,.014)
    const wave=part(group,ring,orange)
    wave.rotation.copy(pa.rotation)
    wave.position.copy(p).add(V(0,0,.33).applyQuaternion(pa.quaternion))
    calls.push(wave)
    lamp(p.clone().add(V(0,.367,0)))
  }
  const switches:Mesh[]=[]
  for(const kind of ['lava','ice'] as const){
    const tint=kind==='ice'?0x2593cf:0xed5125
    const cap=new MeshData()
    ball(cap,V(0,0,0),.271,.126,.22,tint)
    const p=r.alarms[kind].clone().add(V(.15,.01,-.223))
    const height=kind==='ice'?.739:.448
    boulder(rocks,{center:p.clone().add(V(.17,-height*.76,-.092)),radii:V(.822,height,.729),moss:.46,seed:kind==='ice'?749:762})
    old(props,housing()).position.copy(p)
    const button=part(group,cap,mat)
    button.position.copy(p).y+=.254
    switches.push(button)
    lamp(p.add(V(0,.34,0)))
  }
  part(props,rocks,stone??mat)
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
    pads.forEach((m,i)=>{m.position.y=-.047+.021*sin(d.time*2+i);m.rotation.z=.028*sin(d.time+i)})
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
