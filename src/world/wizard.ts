import { MathUtils, Vector3 } from 'three'
import { MeshData, V } from './mesh.ts'
import { cloth, line, prop, thread } from './keepsakes.ts'
import type { Uniforms } from './space.ts'
import type { Climber, LandMap } from './land.ts'

const {sin,cos,PI}=Math
const navy=0x0b124a,blue=0x153bae,gold=0xffbd26,light=0xffe984

function star(g:MeshData,point:(x:number,y:number)=>Vector3,r:number,angle:number,flex=0){
  const center=g.point(point(0,0),light,thread,0,0,flex)
  for(let j=0;j<=10;j++){
    const a=angle+j*PI/5,d=j%2?r*.43:r
    const i=g.point(point(d*sin(a),d*cos(a)),j%2?gold:light,thread,0,0,flex)
    if(j)g.indices.push(center,i-1,i)
  }
}

const blanketWidth=2.42
const blanketCentre=(map:LandMap)=>map.limbs.get('loft')!.length-2.05

// The cloth extends beyond the spot where he stops to put on the hat.
export function onBlanket(branch:Climber){
  if(branch.trail!=='loft')return 0
  const edge=blanketWidth/2-Math.abs(branch.at-blanketCentre(branch.map))
  return MathUtils.smoothstep(edge,0,.58)
}

export function blanket(map:LandMap,u:Uniforms){
  const g=new MeshData(),b=map.limbs.get('loft')!
  const centre=blanketCentre(map)
  // Over the branch, then two uneven tails, with frayed cutouts in the hem.
  function fabric(x:number,v:number,side=1){
    const p=new Vector3(),r=b.frame(centre-x,p)+.041
    const a=Math.min(1,v/.16)*PI/2
    const hang=Math.max(0,v-.16)/.84
    const folds=.078*sin(9*x+v)+.034*sin(17*x-2*v)
    p.z+=side*((r+.038)*sin(a)+hang*(.11+folds)+.15*folds*sin(a))
    p.y+=r*cos(a)-hang*(side>0?1.8+.15*sin(4*x)+.05*cos(16*x):1.11+.13*cos(7*x))
    p.x+=hang*(.08*cos(3*x)+.06*sin(v*3))
    return p
  }
  const cuts=[[-.93,.09,.16],[-.48,.047,.1],[.19,.063,.22],[.75,.08,.075],[1.14,.046,.13]]
  const torn=(x:number)=>cuts.reduce((v,[c,w,d])=>v-d*Math.max(0,1-Math.abs(x-c)/w),1)
  for(const s of [-1,1]){
    for(let i=0;i<=84;i++)for(let j=0;j<=36;j++){
      const x=(i/84-.5)*blanketWidth,v=j/36*torn(x)
      const color=i<2 || i>82 || j===34?gold:j===32 || j===35 || i===3 || i===81?navy:blue
      const k=g.point(fabric(x,v,s),color,cloth,0,v*v,.88+.25*cos(9*x+v))
      if(i && j)g.quad(k-38,k-37,k,k-1)
    }
  }
  for(let i=0;i<44;i++){
    const x=1.19-2.38*i/43,v=torn(x)
    const p=fabric(x,v)
    const n=g.point(p,navy,cloth,0,v*v)
    g.point(fabric(x+.018,v),i%4?blue:gold,cloth,0,v*v)
    g.point(p.clone().add(V(.04,-.044-.13*sin(i*432)**2,.022)),i%2?blue:gold,cloth,0,v*v)
    g.indices.push(n,n+1,n+2)
  }
  for(const [x,y,r] of [[-.79,.39,.18],[-.16,.37,.092],[.47,.36,.2],[.89,.56,.075],
    [-.5,.62,.098],[.06,.61,.255],[-.87,.8,.09],[.68,.73,.14],[-.2,.86,.06]]){
    star(g,(dx,dy)=>fabric(x+dx,y-dy/2.1).add(V(0,0,.021)),r,x*3,y*y)
  }
  return prop(g,u,'Star blanket')
}

export function hat(u:Uniforms){
  const g=new MeshData(),n=36
  // Soft crumpled brim and a cone that folds over backwards at the tip.
  const rows=[[0,0,.18],[0,-.04,.395],[0,-.026,.421],[0,.021,.37],[0,.08,.275],
    [-.014,.21,.252],[-.037,.24,.257],[-.025,.27,.233],[-.066,.426,.16],
    [-.082,.565,.128],[-.14,.68,.093],[-.263,.75,.06],[-.39,.716,.035],[-.46,.62,.003]]
  rows.forEach(([x,y,r],i)=>{
    for(let j=0;j<=n;j++){
      const a=j*2*PI/n,w=i<4?.048:.014
      const edge=i>0 && i<4 && (j===6 || j===24 || j===29)?.83:1
      const p=V(x+r*cos(a)*edge,y+w*(cos(a*3)+.42*sin(a*7)),r*sin(a)*edge)
      const k=g.point(p,i===2 || i===6?gold:i===4 || i===5?navy:blue,cloth)
      if(i && j)g.quad(k-n-2,k-n-1,k,k-1)
    }
  })
  for(let i=0;i<7;i++){
    const a=i*2*PI/7
    star(g,(x,y)=>V(x,y,.205-y*.44).applyAxisAngle(V(0,1,0),a).add(V(-.05,.369,0)),.079,a)
  }
  for(const s of [-1,1]){
    line(g,[V(-.081,.15,.286*s),V(-.01,.222,.286*s),V(.061,.15,.286*s),
      V(-.01,.095,.286*s),V(-.081,.15,.286*s)],.016,gold)
  }
  return prop(g,u,'Secret hat')
}
