import test from 'node:test'
import assert from 'node:assert/strict'
import { DoubleSide, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Vector3 } from 'three'
import { habitat, bed, bedCeiling, bounds } from '../src/world/habitat.ts'
import { SwimSpace, passages, bodyRadius } from '../src/world/swim.ts'
import { hardscape } from '../src/world/terrain.ts'
import { cameraBounds, frameCamera } from '../src/world/view.ts'

const layout=habitat()
const space=new SwimSpace(layout)
const blockers=new Mesh(hardscape(layout,-20,20),new MeshBasicMaterial({side:DoubleSide}))
const front=new Vector3(0,1.06,23)

test('the cheap mid-water check always clears both sand mounds and the rear bank',()=>{
  for(let z=bounds.back;z<=bounds.front;z+=.125){
    for(let x=bounds.left;x<=bounds.right;x+=.125){
      assert.ok(bed(x,z)<bedCeiling(z))
    }
  }
})

for (const route of passages()) {
  test(route.name+' has continuous clearance for a 6 cm sphere',()=>{
    let distance=0
    const failures=new Set()
    for (const [i,p] of route.points.entries()){
      if(i===0)continue
      const a=route.points[i-1]
      distance+=p.distanceTo(a)
      if(!space.clear(a,p,bodyRadius)){
        failures.add(space.obstacle(p,bodyRadius+.09)+' at '+p.toArray().map(n=>n.toFixed(1)))
      }
    }
    assert.ok(distance>10)
    assert.deepEqual([...failures].slice(0,10),[])
    assert.equal(space.obstacle(route.hide,bodyRadius),null)
  })
  test(route.name+' hides a swimmer from the front through actual mesh occlusion',()=>{
    for(const offset of [[0,0,0],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]]){
      const p=route.hide.clone().addScaledVector(new Vector3(...offset),bodyRadius)
      const dir=p.clone().sub(front)
      const ray=new Raycaster(front,dir.clone().normalize(),0,dir.length()-bodyRadius)
      assert.ok(ray.intersectObject(blockers).length>0,`Visible through cover at ${p.toArray()}`)
    }
  })
}
test('solid rocks, roots, bed, surface and the glass reject shortcuts',()=>{
  for(const p of [[-5.2,-5.61,.18],[6,-2.18,1.08],[0,-9,0],[0,-.01,0],[61,-2,0]]){
    assert.ok(space.obstacle(new Vector3(...p),bodyRadius))
  }
  assert.ok(!space.clear(new Vector3(-5,-5,5),new Vector3(-5,-5,-4),bodyRadius))
  assert.ok(!space.clear(new Vector3(-7.12,-5.7,3),new Vector3(-7.12,-5.7,-2),.98))
})

test('both shelters connect to an 11 metre open lane along the glass',()=>{
  const lane=x=>new Vector3(x,-2.6,7)
  assert.ok(space.clear(lane(-55),lane(55),bodyRadius))
  for(const route of passages())assert.ok(space.clear(route.points[0],lane(0),bodyRadius))
})

test('the pool and canopy keep their proportions and the wider screens reveal more habitat',()=>{
  const camera=new PerspectiveCamera()
  for(const [w,h] of [[1280,800],[1440,900],[2556,1247],[3439,1247],[3440,1440],[5120,1440]]){
    frameCamera(camera,w,h)
    const project=(x,y)=>new Vector3(x,y,0).project(camera)
    const surface=project(0,0)
    const waterline=(1-surface.y)/2
    assert.ok(waterline>.63 && waterline<.68)
    assert.ok(project(0,-8.3).y>-1 && project(0,17).y<1)
    const dx=(project(1,0).x-surface.x)*w
    const dy=(project(0,1).y-surface.y)*h
    assert.ok(Math.abs(dx-dy)<1e-9)
    assert.ok(Math.abs(dy/h-2/26.6)<1e-9)
  }
})

test('wide and angled sightlines stay between the end banks',()=>{
  const camera=new PerspectiveCamera()
  for(const aspect of [1.6,16/9,21/9,32/9])for(const zoom of [1,1.5,2,3,5]){
    const limit=cameraBounds(aspect,zoom,0)
    for (let angle=-limit.maxTurn;angle<=limit.maxTurn;angle++) {
      const {left,right}=cameraBounds(aspect,zoom,angle)
      const yaw=angle*Math.PI/180
      for(const side of [-1,1]){
        frameCamera(camera,900*aspect,900,side<0?left:right,0,yaw,zoom)
        const origin=camera.position
        const ray=new Vector3(side,0,0).unproject(camera).sub(origin)
        const x=origin.x+ray.x*(6-origin.z)/ray.z
        assert.ok(Math.abs(x)<=58)
      }
    }
  }
})
