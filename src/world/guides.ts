import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import { Navigation } from './navigation.ts'
import { Swimmer } from './roaming.ts'
import type { Sight } from './sight.ts'
import type { Place } from './places.ts'
import type { SwimSpace } from './swim.ts'

export function guides(sight:Sight,space:SwimSpace,sites:Place[]){
  const group = new Group()
  group.visible=false
  let refresh=0
  const markers=[.26,.4].map((radius,i)=>{
    const swimmer=new Swimmer(new Vector3(i?1:-1,-3.7,4),new Navigation(space,radius,sites),sites,
      {radius,speed:i?1.54:1.96,turnRate:i?2.5:4.3})
    swimmer.goTo(sites.find(p=>p.id===(i?'roots':'tunnel'))!)
    const color = new Color(i===0?0xffd965:0xff8567)
    const dots=new InstancedMesh(new SphereGeometry(.043,7,5),
      new MeshBasicMaterial({color,transparent:true,opacity:.92,depthWrite:false}),300)
    dots.frustumCulled=false
    const probe = new Mesh(new SphereGeometry(radius,24,16),new ShaderMaterial({
      uniforms:{ dye:{ value:color } },
      vertexShader:`
        varying vec3 direction;
        void main(){
          direction=normalMatrix*normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader:`
        uniform vec3 dye;
        varying vec3 direction;
        void main(){
          vec3 n=normalize(direction);
          float direct=dot(n,normalize(vec3(-.45,.84,.48)));
          vec3 tint=dye*(.49+.26*step(-.28,direct)+.28*step(.32,direct));
          float flash=step(.954,dot(n,normalize(vec3(-.33,.51,.79))));
          gl_FragColor=vec4(mix(tint,vec3(1.,1.,.88),flash),1.);
        }
      `
    }))

    const status=document.querySelector<HTMLElement>('#route-'+i)!
    group.add(dots,probe)
    return {swimmer,status,dots,probe}
  })
  const matrix=new Matrix4(), point=new Vector3()

  function hide(i:number){
    const ok=markers[i].swimmer.seekCover(markers[1-i].swimmer,sight)
    refresh=0
    return ok
  }

  function update(visible:boolean,dt:number,night:boolean){
    const changed=visible!==group.visible || (visible && refresh<=0)
    group.visible=visible
    if(!visible || (!dt && !changed))return changed
    refresh-=dt
    markers.forEach(({swimmer,status,dots,probe},i)=>{
      const other=markers[1-i].swimmer
      swimmer.update(dt,other,sight,night)
      probe.position.copy(swimmer.position)
      let count=0
      let prev=swimmer.position
      for(let j=swimmer.next;j<swimmer.route.length;j++){
        const p=swimmer.route[j], n=Math.ceil(prev.distanceTo(p)/.27)
        for(let k=1;k<=n && count<300;k++){
          point.lerpVectors(prev,p,k/n)
          dots.setMatrixAt(count++,matrix.makeTranslation(point))
        }
        prev=p
      }
      dots.count=count
      dots.instanceMatrix.needsUpdate=true
      if(refresh<=0){
        const hidden=sight.hidden(other.position,swimmer.position,swimmer.radius)
        const action=swimmer.moving?(swimmer.hiding?'Seeking cover':'Swimming'):'Resting'
        status.textContent=(swimmer.destination?.name??'Open pool')+' · '+action+' · '+(hidden?'Hidden':'In sight')
      }
    })
    if(refresh<=0)refresh=.25
    return changed
  }
  return {group,update,hide,position:(i:number)=>markers[i].swimmer.position}
}
