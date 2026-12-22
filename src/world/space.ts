import {
  DataTexture, Group, LinearFilter, Matrix4, MirroredRepeatWrapping, RepeatWrapping, Sphere, Texture, Vector2, Vector3, Vector4, type Frustum,
} from 'three'
import { mudHoles, randomSource } from './habitat.ts'

// Only for scene-only rigs. Residents drawn into the mirror also need
// their reflection frustum. Always test the live simulation position.
const bounds=new Sphere()
export function inView(lens:Frustum|undefined,p:Vector3,radius:number){
  return !lens || lens.intersectsSphere(bounds.set(p,radius))
}

// Three traverses hidden children for matrix updates too. These rigs are
// picked and followed by simulation coordinates, so their limbs only
// need world matrices on frames where the body can actually be drawn.
export class ResidentRig extends Group {
  override updateMatrixWorld(force?:boolean){
    if(this.visible)super.updateMatrixWorld(force)
  }
}

function makeNoise() {
  const random = randomSource(751)
  const bytes = Uint8Array.from({length: 256 * 256 * 4}, () => random() * 256)
  const tex = new DataTexture(bytes, 256, 256)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.magFilter = tex.minFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

export function makeUniforms(stone: Texture, bark: Texture) {
  for(const tex of [stone,bark]){
    tex.wrapS=tex.wrapT=MirroredRepeatWrapping
    tex.anisotropy=4
  }
  return {
    stone: {value: stone},
    bark: {value: bark},
    noiseTex: {value: makeNoise()},
    time: {value: 0},
    rain: {value: 0},
    frog: {value: new Vector4(0,100,0,0)},
    climber: {value: new Vector4(0,100,0,0)},
    sentries: {value: [new Vector3(0,100,0),new Vector3(0,100,0)]},
    baskets: {value: [new Vector3(0,100,0),new Vector3(0,100,0)]},
    octa: {value: new Vector4(0,100,0,0)},
    jar: {value: new Vector4(0,100,0,0)},
    mudHoles: {value: mudHoles.map(([x,z])=>new Vector2(x,z))},
    mistLevel: {value: 0},
    sky: {value: new Vector4(0, 1, 0, 0)},
    pixels: {value: 1},
    shadowView: {value:new Matrix4()},
    reflectionView: {value:new Matrix4()},
    reflection: {value:null as Texture | null},
    mirrorSide: {value:0},
    sunDepth: {value:null as Texture | null},
    sun: {value:new Vector3(.45,1,.34).normalize()},
    ripples: {value: Array.from({length: 8}, () => new Vector4(0, 0, -10, 0))},
  }
}
export type Uniforms = ReturnType<typeof makeUniforms>

export const atmosphere = `
  uniform float time;
  uniform float rain, mistLevel;
  uniform vec4 sky;
  uniform sampler2D noiseTex;
  float noise(vec2 p) { return textureLod(noiseTex, (p + 0.5) / 256.,0.).r; }

  vec3 light(vec3 c, float wet, float sunlit) {
    float l = luminance(c);
    float direct = smoothstep(.22, .94, l);
    vec3 dawn = mix(c, vec3(l), .18) * mix(vec3(.84,.72,.95),vec3(1.34,1.05,.83),direct)
      + vec3(.089,.051,.108) * (1.-l) + vec3(.17,.058,.022)*sunlit;
    vec3 dusk = mix(c, vec3(l), .19) * mix(vec3(.47,.38,.62),vec3(1.45,.67,.4),direct)
      + vec3(.066,.009,.059) + sunlit * vec3(.35,.079,.014);
    vec3 night = mix(c, vec3(l), .57) * mix(vec3(.11,.24,.45),vec3(.46,.76,1.07),direct*direct)
      + vec3(.01,.018,.051) + vec3(.01,.059,.14)*sunlit;
    dusk = mix(dusk, c * vec3(.52,.55,.74) + vec3(.022,.002,.04) + (sunlit+l*l)*vec3(.32,.07,.015), wet*.82);
    night *= mix(vec3(1.),vec3(.61,1.13,1.18),wet);
    vec3 lit=sky.x*dawn + sky.y*c + sky.z*dusk + sky.w*night;
    return lit*mix(vec3(1.),vec3(.71,.83,.92),rain*(1.-wet*.57));
  }

  vec3 mist(vec3 color, vec3 p, float distanceToEye) {
    float wet = 1.-smoothstep(-.09,.01,p.y);
    float fog = smoothstep(18.,mix(53.,37.,wet),distanceToEye);
    float depth = smoothstep(-10.,0.,p.y);
    vec3 water = mix(vec3(.008,.23,.35),vec3(.013,.72,.77),depth);
    vec3 haze = mix(vec3(.18,.56,.49),vec3(.98,.94,.66),smoothstep(.5,11.,p.y));
    float rayX = p.x-p.y*.42+p.z*.25;
    float rays = noise(vec2(rayX*1.43,time*.17))*.6+noise(vec2(rayX*4.37,time*-.12))*.4;
    float beam = smoothstep(.31,.94,rays)*(.35+.65*depth);
    color = mix(color,mix(haze,water,wet),fog);
    color += vec3(.012,.13,.135)*wet*depth*smoothstep(23.,30.,distanceToEye);
    color += mix(vec3(1.,.83,.45),vec3(.39,.92,1.),wet)*beam*fog*.36;
    if(mistLevel>.001 && wet<1.){
      float wisp=noise(vec2(p.x*.13-time*.11,p.y*.65+p.z*.09+time*.026));
      float low=1.-smoothstep(1.,13.,p.y+wisp*3.);
      float veil=(.22+low*.49+wisp*.21)*smoothstep(14.,35.,distanceToEye);
      color=mix(color,vec3(.78,.89,.83),veil*mistLevel*(1.-wet));
    }
    return light(color,wet,beam*fog+fog*.5);
  }
`
