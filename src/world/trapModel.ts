import { Group, Mesh, type Material } from 'three'
import { MeshData, sweep, V } from './mesh.ts'
import type { Sergeant } from './shellGame.ts'

const {PI,sin,cos}=Math
const brass=0xe4a144,iron=0x455567,ink=0x22192b
function hoop(g:MeshData,r:number,y:number,width:number,c:number){
  const points=Array.from({length:25},(_,i)=>V(r*sin(i*PI/12),y,r*cos(i*PI/12)))
  sweep(g,points,points.map(()=>width),7,c,15,0)
}
function bolt(g:MeshData,x:number,y:number,scale:number,color:number,depth:number){
  const points=[[.1,.42],[-.105,.13],[-.017,.13],[-.132,-.076],[.122,.21],[.03,.21],[.21,.42]]
  const start=g.xyz.length/3
  for(const [a,b] of points)g.point(V(x+a*scale,y+b*scale,depth),color,14)
  for(const i of [0,1,5,0,5,6,1,2,5,2,4,5,2,3,4])g.indices.push(start+i)
}

export function trapModel(c:Sergeant,rig:Group,trigger:Group,material:Material){
  const mesh=(g:MeshData,parent=rig)=>{
    const m=new Mesh(g.build(),material)
    parent.add(m)
    return m
  }
  const g=new MeshData()
  hoop(g,.395,-.106,.024,iron)
  hoop(g,.392,-.081,.012,brass)
  hoop(g,.383,.297,.021,brass)
  hoop(g,.124,.476,.024,iron)
  for(let j=0;j<12;j++){
    const a=(j+.5)*PI/6
    const points=[[-.1,.388],[.28,.382],[.365,.354],[.465,.131],[.477,0]].map(([y,r])=>V(r*sin(a),y,r*cos(a)))
    sweep(g,points,[.015,.014,.014,.012,.01],7,iron,15,0)
  }
  const loop=Array.from({length:19},(_,i)=>V(.07*sin(i*PI/9),.554+.07*cos(i*PI/9),0))
  sweep(g,loop,loop.map(()=>.015),6,brass,15,0)
  const cage=mesh(g)
  cage.name='Brass rescue cage'
  const plate=new MeshData()
  for(let i=0;i<3;i++)hoop(plate,.24-i*.04,i*.022,.017,i===1?brass:iron)
  const coil=mesh(plate,trigger)
  const switchPlate=new MeshData()
  hoop(switchPlate,.204,.017,.028,ink)
  hoop(switchPlate,.191,.032,.017,0x70ebff)
  bolt(switchPlate,0,-.016,.38,0xffef46,.108)
  const spark=mesh(switchPlate,trigger)
  const flash=new MeshData()
  bolt(flash,0,.233,1.37,0xffc218,.04)
  bolt(flash,0,.26,1.19,0xffffb1,.065)
  const zap=mesh(flash)
  const stars=new MeshData()
  for(let j=0;j<13;j++){
    const a=j*PI*2/13,r=.51+.22*sin(j*91)**2
    const i=stars.point(V(.278*cos(a-.14),.278*sin(a-.14),0),0xffc224,14)
    stars.point(V(r*cos(a),r*sin(a),0),0xffff87,14)
    stars.point(V(.278*cos(a+.14),.278*sin(a+.14),0),0x88faff,14)
    stars.indices.push(i,i+1,i+2)
  }
  const burst=mesh(stars)
  burst.position.z=.048
  return (time:number)=>{
    coil.visible=c.trapKind==='cage'
    spark.visible=c.trapKind==='spark'
    cage.visible=!!(c.caged || c.opening)
    if(cage.visible){
      const f=c.opening?1-c.opening/.72:0
      cage.position.y=Math.max(0,1-c.caged/.32)*(c.caged?.76:0)+f*f*1.27
      cage.scale.setScalar(1-f**4)
      cage.rotation.z=.027*sin(time*16)
    }
    const age=1.6-c.shock
    zap.visible=age<.34
    zap.position.y=Math.max(0,.24-age)*1.6
    burst.visible=age>.21 && age<1.12
    burst.rotation.z=age*.82
    burst.scale.setScalar(.98+.16*sin(age*25))
  }
}
