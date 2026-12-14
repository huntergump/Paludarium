import { type Vector3 } from 'three'
import { type Habitat, randomSource, tau } from './habitat.ts'
import { MeshData, LEAF, STEM, V, sweep } from './mesh.ts'

const greens=[0x77b735,0x419743,0x94c73d,0x23885a,0x59ad38,0x2a8650]
const emerald=[0x249352,0x2c9662,0x439e45,0x87bd31,0x159068,0x326c42]
const reds=[0xff4a30,0xfa3720,0xe52337,0xff8322,0xfe5e26,0xec2346]
const russet=[0xd65828,0xdd7629,0x983137,0xbb3731,0xf4993d,0xee5435]

// A leaf unfurls along a curved midrib. The two sides cup, roll and taper
// independently of the stem. UVs carry distance to the midrib and to the tip.
export function blade(g:MeshData,p:Vector3,vector:Vector3,bow:Vector3,side:Vector3,width:number,
               color:number,segments:number,shape:number,flex:number,twist:number) {
  const cross=vector.clone().cross(side).normalize()
  const point=V(0,0,0)
  for(let j=0;j<=segments;j++){
    const t=j/segments, s=Math.sin(t*Math.PI)
    const w=width*Math.pow(Math.max(.002,s),shape)*(1+.12*Math.sin(26*t+twist))
    const mid=p.clone().addScaledVector(vector,t).addScaledVector(bow,s)
      .addScaledVector(side,width*.19*Math.sin(t*9+twist)*t)
    const angle=twist*(t-.17)
    for(let k=-1;k<=1;k++){
      point.copy(mid).addScaledVector(side,k*w*Math.cos(angle))
        .addScaledVector(cross,k*w*Math.sin(angle)+Math.abs(k)*w*.32)
      const n=g.point(point,color,LEAF,k,t,flex*t*t,.59+t*.53+.09*k)
      if(j && k>-1)g.quad(n-4,n-3,n,n-1)
    }
  }
}

export function frond(g:MeshData,p:Vector3,a:number,len:number,rng:()=>number) {
  const dir=V(Math.cos(a),0,Math.sin(a)), side=V(-dir.z,.1,dir.x)
  const rise=(rng()*.91-.38)*len
  const arch=(.29+rng()*.23)*len
  const points:Vector3[]=[], radii:number[]=[]
  const steps=14
  for(let i=0;i<=steps;i++){
    const t=i/steps
    const base=p.clone().addScaledVector(dir,len*t)
    base.y+=rise*t+Math.sin(t*Math.PI*.92)*arch
    points.push(base)
    radii.push(len*(.008-.006*t))
    if(i<2)continue
    const size=(.037+.16*Math.sin(Math.PI*t)**.78)*len
    for(const sign of [-1,1]){
      const leaf=side.clone().multiplyScalar(sign).addScaledVector(dir,.48+t*.9).normalize().multiplyScalar(size)
      leaf.y=len*(.035-.063*t)
      blade(g,base,leaf,V(0,size*.18,0),dir,len*(.043+.017*rng()),greens[i%3],3,.69,.025,sign*.4)
    }
  }
  sweep(g,points,radii,4,0xa8c952,STEM,0,.032)
}

export function vine(g:MeshData,p:Vector3,size:number,rng:()=>number) {
  for(let j=0;j<3;j++){
    const len=size*(1-j*.21), dx=(rng()-.5)*.78
    const count=Math.ceil(len*5.9)
    const points:Vector3[]=[],radii:number[]=[]
    for(let i=0;i<=count;i++){
      const t=i/count
      const start=p.clone().add(V(dx*(1-Math.exp(-8*t))+.05*Math.sin(12*t),-len*t,.18*Math.sin(3*t)+.16*j))
      points.push(start)
      radii.push(.028-.021*t)
      const a=i*2.42+j*.7
      const w=(.29+rng()*.18)*(1-.64*t)
      blade(g,start,V(Math.cos(a)*w,-w*.7,Math.sin(a)*w),V(0,w*.23,0),
        V(-Math.sin(a),0,Math.cos(a)),w*.45,greens[i%3],5,.63,.023,rng()-.5)
    }
    sweep(g,points,radii,4,0x56652a,STEM,0,.052)
  }
}

export function garden(layout:Habitat,x0:number,x1:number) {
  const g=new MeshData()
  for (const {p,kind,size,seed} of layout.plants){
    if(p.x<x0 || p.x>=x1)continue
    const rng=randomSource(seed)
    if(kind==='vine') { vine(g,p,size,rng);continue }
    if(kind==='fern'){
      for(let i=0;i<(p.z<-8?4:8);i++)frond(g,p,i*2.4+rng()*.3,size*(.52+.6*rng()),rng)
      continue
    }
    const palm=kind==='palm', flame=kind==='flame', sword=kind==='sword', grass=kind==='grass'
    const count = flame?26:palm?17:grass?13:12
    for(let i=0;i<count;i++){
      const a=2.4*i+seed+rng()*.5
      const warm=p.y<0 && (seed%8===0 || (p.x<-9 && p.x>-12 || p.x>10 && p.x<12) && p.z>3)
      const color=flame && i>9 ? reds[i%6] : (warm?russet:palm || kind==='lotus'?emerald:greens)[i%6]
      const len=size*(.69+.54*rng())
      const t=(i+.5)/count
      const rise=grass?.53+t*.49 : sword?.29+.81*t : flame?.08+t*.97 : t*1.35-.23
      const lean= (1-t*.78)*(sword?.68:grass?.42:1)
      const v=V(Math.cos(a)*lean,rise,Math.sin(a)*lean).multiplyScalar(len)
      const bow=V(-Math.sin(a)*.08,grass?.08:flame?.11:sword?.125:.24,Math.cos(a)*.08).multiplyScalar(len)
      const side=V(-Math.sin(a),0,Math.cos(a))
      const width=len*(palm?.16:grass?.034:flame?.1:sword?.067:.18)
      const start=p.clone().addScaledVector(side,(rng()-.5)*size*.19)
      blade(g,start,v,bow,side,width,color,grass?5:palm||sword?13:8,palm?.72:flame?.88:grass?1:.74,
        Math.min(.17,len*(p.y<0?.061:.027)),(rng()-.5)*2.45)
    }
  }
  return g.build()
}
