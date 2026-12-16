import assert from 'node:assert/strict'
import test from 'node:test'
import { BufferGeometry, Vector3 } from 'three'
import { ContactField } from '../src/world/contactField.ts'
import { randomSource } from '../src/world/habitat.ts'
import { pipe } from '../src/world/shrimp.ts'
import { pipeGeometry } from '../src/world/shrimpModel.ts'

test('dense pipe contacts match an ordered linear scan on both sides of the rim',()=>{
  const mesh=pipeGeometry(),indexed=new ContactField(),linear=new ContactField()
  mesh.computeBoundingBox()
  indexed.add(mesh)
  // The same triangles, split into pieces too small to use the tree.
  for(let i=0;i<mesh.index.count;i+=192){
    const piece=new BufferGeometry()
    piece.setAttribute('position',mesh.attributes.position)
    piece.setIndex(Array.from(mesh.index.array.slice(i,i+192)))
    piece.boundingBox=mesh.boundingBox
    linear.add(piece)
  }
  const mouth=pipe.points.at(-1),rng=randomSource(6405)
  const expected=new Vector3(),actual=new Vector3()
  for(let i=0;i<240;i++){
    const t=i*Math.PI/13,r=.19+.18*rng()
    const p=mouth.clone().add(new Vector3(r*Math.sin(t),r*Math.cos(t),rng()*.75-.36))
    if(i%8===0)p.fromBufferAttribute(mesh.attributes.position,mesh.index.getX(i*3))
    for(const range of [.19,.24,.32,.66]){
      actual.setScalar(0)
      expected.setScalar(0)
      assert.equal(indexed.distance(p,range,actual),linear.distance(p,range,expected))
      assert.deepEqual(actual,expected)
    }
  }
})
