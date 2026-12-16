import { BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3 } from 'three'
import type { Derby } from './derby'
import { atmosphere, type Uniforms } from './space'
import { bed, fall, lips, randomSource } from './habitat'

// Each point has a world diameter, a material ID, an age and a unique phase.
const BUBBLE = 0, AIR = 1, SILT = 2, SPRAY = 3, FOAM = 4, WARM = 5
const capacity = 2032

export function particles(uniforms: Uniforms,vent:Vector3) {
  const pos = new BufferAttribute(new Float32Array(capacity*3),3)
  const meta = new BufferAttribute(new Float32Array(capacity*4),4)
  const geo = new BufferGeometry().setAttribute('position',pos).setAttribute('meta',meta)
  const mat = new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec4 meta;
      uniform float pixels;
      varying vec4 info;
      void main(){
        vec4 view = modelViewMatrix*vec4(position,1.);
        gl_Position = projectionMatrix*view;
        gl_PointSize = max(1., pixels*meta.x/(-view.z));
        info = meta;
      }
    `,
    fragmentShader: atmosphere + `
      varying vec4 info;
      void main(){
        vec2 p = gl_PointCoord*2.-1.;
        float r = length(p);
        if (r>1.) discard;
        float age = info.z;
        float a = smoothstep(0.,.09,age)*(1.-smoothstep(.8,1.,age));
        vec3 c = vec3(.87,.99,1.);
        if (info.y<.5 || info.y>4.5) {
          float rim = smoothstep(.5,.84,r) * (1.-smoothstep(.84,1.,r));
          float shine = 1.-smoothstep(.06,.36,distance(p,vec2(.23,-.57)));
          c = mix(vec3(.28,.55,.58),vec3(.91,1.,1.),rim);
          c += shine+.23*max(p.y,0.);
          a *= .15+rim*.56+shine;
          if(info.y>5.5){
            vec3 silk=info.y<6.5?vec3(1.,.34,.65):info.y<7.5?vec3(1.,.63,.12):vec3(.2,.97,1.);
            gl_FragColor=vec4(silk+shine+.23*rim,a+.26*(1.-age));
            return;
          }
          if(info.y>4.5){
            // A little reflected amber keeps the warm spring visible at night.
            c=mix(vec3(.61,.46,.23),vec3(1.,.94,.7),rim)+shine;
            gl_FragColor=vec4(c,a*.74);
            return;
          }
        } else if (info.y<1.5) {
          float glow = dot(sky,vec4(.43,.23,.89,1.))*(1.-rain*.64);
          c = vec3(1.25,1.09,.59);
          a *= (exp(-r*r*4.)*.45+exp(-r*r*48.)) * glow;
          gl_FragColor = vec4(c,a);
          return;
        } else {
          float density = info.y<2.5?.39:.90;
          a *= density*(1.-smoothstep(.1,1.,r));
        }
        gl_FragColor = vec4(light(c,1.,.1),a);
      }
    `,
  })
  const group = new Points(geo,mat)
  group.renderOrder = lips.length+2
  group.frustumCulled = false

  const random = randomSource(1391)
  const drifting = Array.from({length: 355}, (_,i) => {
    const air = i < 103
    const p=new Vector3((random()-.5)*(i%2?120:36),air ? 18*random() : -.3-random()*7,random()*16-10)
    return {p,air,phase:random(), speed:.03+random()*.07,size:.035+random()**3*(air?.29:.077)}
  })
  const spray = Array.from({length: 260+60*(lips.length-1)}, (_,i) => {
    const level = i<260 ? 0 : 1+Math.floor((i-260)/60)
    const [x,y,z]=lips[level]
    const p = level===0 ? new Vector3(fall.x,.045,fall.z) : new Vector3(x,y+.02,z)
    const scale = level===0 ? 1.5 : 1
    p.x += (random()-.5)*scale*1.75
    p.z += random()*.3
    return {p, phase: random(), vx:(random()-.45)*scale*2.9, vy:(.25+random()**2*2.36)*scale,
      vz: random()*.8, size:.022+random()**2*.064}
  })
  const foam = Array.from({length: 445}, () => ({
    phase:random(), size:.023+random()**2*.08, x:(random()-.5)*2.4, z:random()*.94,
    speed:.33+random()*.41, deep: .38+random()**2*2.25,
  }))
  const springs = [-53,-39,-25,-16,-8.62,-4.92,4.8,8.4,17,22,34,42,51].map((x,i)=>{
    const z=2.6+Math.sin(i)*1.43
    return new Vector3(x,bed(x,z),z)
  })
  const streams = Array.from({length: 175}, (_,i) => ({
    p: springs[i%springs.length], phase: random(), size:.036+random()**3*.151,
    side:(random()-.5)*.52, speed:.15+random()*.16,
  }))
  const bursts: {start:number, p:Vector3, phase:number, speed:number, size:number}[] = []

  function emit(p: Vector3) {
    for (let i=0;i<18;i++) bursts.push({start:uniforms.time.value,
      p: p.clone(), phase: random()*6.28, speed:1.3+random()*1.4, size:.059+random()**2*.21})
    if (bursts.length>300) bursts.splice(0,bursts.length-300)
  }

  const wake=new Vector3()
  function update(t: number, bubbles: boolean, derby?:Derby) {
    let n = 0
    function add(x:number, y:number, z:number, size:number, kind:number, age:number) {
      pos.setXYZ(n,x,y,z)
      meta.setXYZW(n,size,kind,age,n)
      n++
    }
    for (const {p,air,phase,speed,size} of drifting) {
      const age = (phase+t*speed)%1
      const x = p.x+Math.sin(t*.53+phase*34)*.09 + age*.52
      const y = p.y+(air ? .68 : -.42)*age
      const glow = uniforms.sky.value
      add(x,y,p.z,air ? size*(1+glow.z+glow.w) : size,air ? AIR : SILT,age)
    }
    for (const {p,phase,vx,vy,vz,size} of spray) {
      const age = (phase+t*5.8/vy)%1
      const s = age*vy/5.8
      add(p.x+vx*s,p.y+s*(vy-5.8*s),p.z+vz*s,size,SPRAY,age)
    }
    for (const {phase,size,x,z,speed,deep} of foam) {
      const age = (phase+t*speed)%1
      const y = -deep*Math.sin(age*2.48)
      add(fall.x+x*(.8+age)+Math.sin(age*24+phase*14)*.066,y,z+fall.z-.2,size,FOAM,age)
    }
    if (bubbles) {
      // A short string of bubbles in each racer's colours follows the
      // curves in world space. Rocks and roots occlude it like the rider.
      if(derby && (derby.live || derby.stage==='solo'))for(const r of derby.racers){
        if(r.progress===1 || !derby.live && r.id!==2)continue
        for(let j=0;j<7;j++){
          const age=(t*.78+j/7)%1,f=r.progress-age*r.pace*1.28/r.lane.getLength()
          if(f<0)continue
          r.lane.getPointAt(f,wake)
          add(wake.x+.06*Math.sin(j*32+age*5),wake.y+age*.42,wake.z,.086+.072*(j%3)/2,6+r.id,age)
        }
      }
      // A few irregular, short-lived puffs just above the broken panel.
      for(let i=0;i<12;i++){
        const age=(t*.37+i*.247+i*i*.037)%1
        const x=vent.x+.25*Math.cos(9*i)+.085*Math.sin(9*age+i)
        const y=vent.y-.21+(1.42+.13*Math.cos(i))*age
        const z=vent.z+.13+.23*Math.sin(4*age)+.08*Math.sin(7*i)
        add(x,y,z,(.046+.033*(i%4))*(.8+.51*age),WARM,age)
      }
      for (const {p,phase,size,side,speed} of streams) {
        const age = (phase+t*speed)%1
        const drift = Math.sin(phase*48+t*2.5)*.05 + Math.sin(age*9)*.08
        add(p.x+side+drift,p.y*(1-age),p.z+side,size*(.75+age*.49),BUBBLE,age)
      }
    }
    for (let i=bursts.length-1;i>=0;i--) {
      const {p,phase,speed,size,start} = bursts[i]
      const s = t-start, rise = s*speed + .15*s*s
      if (rise>=-p.y || !bubbles) {
        bursts.splice(i,1)
        continue
      }
      const drift = (.39+speed*.12)*(1-Math.exp(-2.2*s))
      add(p.x+drift*Math.cos(phase)+.058*Math.sin(phase+6*s), p.y+rise, p.z+drift*Math.sin(phase),
        size*(1+.16*s),BUBBLE,rise/-p.y)
    }
    geo.setDrawRange(0,n)
    pos.needsUpdate = meta.needsUpdate = true
  }
  return {group,update,emit}
}
